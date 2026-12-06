# Restic Backup (Dopame OS)

给命令行备份工具 [restic](https://github.com/restic/restic) `v0.20.0` 做了一套本地桌面图形界面，跑在 Dopame OS 上。包里自带 Linux x86_64 和 macOS arm64 的官方静态二进制，由 Bun 后端调 `restic --json` 并通过 SSE 推送实时进度。

## 原项目

- 仓库：https://github.com/restic/restic
- 版本：`v0.20.0`（官方发布 `restic_0.20.0_linux_amd64` / `restic_0.20.0_darwin_arm64`）
- 许可证：BSD-2-Clause（见 [LICENSE](./LICENSE)）

## 改了什么

- **Bun 后端封装**（`src/server.ts`）
  - 按当前系统自动选择 `bin/restic-linux-amd64` 或 `bin/restic-darwin-arm64`，不用系统预装。
  - 初始化、备份、列快照、文件浏览、恢复、diff、forget/prune、stats 和 check 全部走真实 `restic --json`；备份和恢复通过 `/api/jobs/:id/stream`（SSE）持续回传进度百分比、文件数、字节数与当前文件路径。
  - 密码不落盘：仓库密码只存在进程内存 Map 里并通过 `RESTIC_PASSWORD` 传给子进程，`$ACDE_APP_DATA/restic-state.json` 只记仓库路径、方案、历史和主题。锁定或重启后内存密码清空，需要重新输入解锁。
- **前端界面**（`index.html`、`src/app.css`、`src/app.js`）
  - 原项目只有 CLI，这里用原生 HTML/CSS/JS 写了 5 个标签页（备份、快照与恢复、快照对比、清理策略、仓库统计），附带目录选择器弹窗、中英文一键切换和深浅色切换，没有调用浏览器 `confirm()` / `prompt()`。

## 服务

- 随包带的：`src/server.ts`（Bun HTTP 后端，监听 `8080` 并映射到 `$ACDE_APP_SOCKETS/8080.sock`）和 `bin/restic-*`（按需拉起的子进程，缓存目录在 `$ACDE_APP_DATA/restic-cache`）。
- 现场安装的：无。

## 安装与运行

```sh
bun install
acdev check --platform linux
acdev build
acdev dev
```

## 核心功能怎么验

1. **初始化本地备份仓库**
   点左侧「+ 初始化仓库」，选好目录（默认 `$ACDE_APP_DATA/default-repo`），输入并确认密码后提交。左侧显示已解锁，对应目录下生成 `config`、`keys/`、`data/`、`snapshots/`，`restic-state.json` 里不保存密码。
2. **备份目录并看实时进度**
   在「备份」页点「示例目录」（或自己选本地目录），点「开始备份」。顶部进度条、百分比、已处理文件数、字节数和日志实时刷新直到 100%，完成后输出快照 ID。
3. **列快照并浏览内容**
   切到「快照与恢复」，左侧列出所有快照，点任意一条的「浏览文件」，右侧展示目录和文件清单（含大小、权限、修改时间），支持顶部框按路径过滤。
4. **恢复单文件到其他目录**
   在文件列表里找一个文件点「恢复」，弹窗里指定另一个目标目录（例如 `$ACDE_APP_DATA/restored-output`），点「立即恢复」，完成后卡片列出目标目录里实际恢复出来的文件。

## 新功能

1. **快照对比**（「快照对比」页）
   调 `restic diff <A> <B> --json`，按 `+` / `M` / `-` 列出两个快照之间的文件变更和数量统计。改动源目录后再备份一次，选定两个快照点「开始对比」即可看到结果。
2. **保留策略与清理**（「清理策略」页）
   设置 `--keep-last` / `--keep-daily` / `--keep-weekly` / `--keep-monthly`，先点「演练预览」（`--dry-run`）看保留计划，确认后再点「执行清理并 Prune」实际清理并回收空间。
3. **仓库统计与完整性检查**（「仓库统计」页）
   同时跑 `restic stats --mode restore-size` 和 `raw-data` 算出逻辑大小、实际去重占用、节省空间与去重倍率；点「完整性检查」执行 `restic check --json`。
4. **常用备份方案与演练**（「备份」页右侧 +「模拟演练」按钮）
   把源目录、标签、排除规则存到 `restic-state.json`（不含密码），重启后仍在；「模拟演练」跑 `restic backup --dry-run` 预估本次改动。
5. **中英文与深浅色一键切换**（右上角顶栏 `EN` / `中文`、`深色` / `浅色`）
   全量标签页、弹窗、表格空状态与操作提示即时双语切换并持久化保存。

## 总管

- **界面操作**：界面控件均使用原生按钮、输入框、下拉框和 `role="tablist"` / `role="tab"` / `role="dialog"` / `role="progressbar"`，并补了中文 `aria-label`。
- **动作接口**：在 `acde.config.jsonc` 声明并注册了 8 个 action：
  - `get_status`（只读）：restic 版本、仓库与解锁状态、备份方案、默认路径和当前任务
  - `init_repository`：初始化仓库，`{ repoPath, password, name? }`
  - `run_backup`：同步等待备份完成并返回快照摘要，`{ repoPath, sourcePath, password?, tags?, excludes?, dryRun? }`
  - `list_snapshots`（只读）：列出仓库快照，`{ repoPath, password? }`
  - `browse_snapshot_files`（只读）：查看快照内文件，`{ repoPath, snapshotId, password?, subPath? }`
  - `restore_files`：恢复单个文件或整份快照，`{ repoPath, snapshotId, targetPath, includePath?, password? }`
  - `diff_snapshots`（只读）：对比两个快照，`{ repoPath, snapshotA, snapshotB, password? }`
  - `get_repo_stats`（只读）：计算去重统计，可选执行 `check`，`{ repoPath, password?, runCheck? }`

```sh
acdev action restic get_status '{}'
acdev action restic init_repository '{"repoPath":"/tmp/restic-demo-repo","password":"DemoPassword123!"}'
acdev action restic run_backup '{"repoPath":"/tmp/restic-demo-repo","sourcePath":"/tmp/restic-demo-src","tags":["cli-test"]}'
acdev action restic list_snapshots '{"repoPath":"/tmp/restic-demo-repo"}'
```

## 说明

- 目前面向本地目录仓库，未做 S3 / B2 / Azure 等远端后端配置表单。
- 应用重开后仓库列表、方案和历史记录都会保留，但密码不存文件，需要重新解锁。

## AI 工具

调试 `restic --json` 输出格式和部分脚本问题时参考过 Gemini。
