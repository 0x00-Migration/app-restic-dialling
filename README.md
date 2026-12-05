# Restic Backup for Dopame OS

将开源去重加密备份工具 [restic](https://github.com/restic/restic)（`v0.20.0`）完整迁移至 **Dopame OS**（`acdev 1.2.3` + Bun 后端 + 自研 60 FPS 图形界面）：随包内置官方静态编译二进制，由后端通过 `restic ... --json` 实时流式解析进度、快照与恢复结果，提供面向 Dopame OS 的全语义化桌面图形界面与总管 AI 能力。

## 原项目

- **仓库地址**：https://github.com/restic/restic
- **版本**：`v0.20.0`（官方发布二进制 `restic_0.20.0_linux_amd64` 与 `restic_0.20.0_darwin_arm64`）
- **许可证**：BSD-2-Clause（见根目录 [LICENSE](./LICENSE)）

## 改了什么

1. **零外部依赖的 Bun 后端封装（`src/server.ts`）**
   - 随包携带 `bin/restic-linux-amd64`（验收环境 Linux x86_64）与 `bin/restic-darwin-arm64`（macOS 本地开发），按运行平台自动选择，无需系统预装 `restic`。
   - 所有仓库初始化、备份、快照列举、文件树浏览、恢复、差异对比、保留策略清理与完整性体检均调用真实 `restic --json` 输出并解析 NDJSON；备份与恢复任务通过 **SSE（`/api/jobs/:id/stream`）** 实时推送进度百分比、已处理文件数、字节数与当前文件路径。
   - **严格遵守密码不落盘原则**：仓库加密密码仅通过界面输入并暂存于后端进程内存中，经 `RESTIC_PASSWORD` 环境变量传递给子进程，绝不写入 `$ACDE_APP_DATA/restic-state.json` 或任何磁盘文件；锁定仓库或退出应用后内存密码自动清空。
2. **完全自研的 Dopame OS 60 FPS 图形界面（`index.html`、`src/app.css`、`src/app.js`）**
   - 原项目为纯命令行工具（`界面 2`），本次从零设计并实现轻量、零依赖、支持深浅色主题的五标签桌面工作台，内置本地目录浏览器弹窗与测试源目录生成器，全程使用页面内对话框（零 `confirm()`/`prompt()`）。

## 服务

- **随包带的**：
  - `src/server.ts`：单进程 Bun HTTP 后端（监听 `8080`，由 Dopame OS 自动映射到 `$ACDE_APP_SOCKETS/8080.sock`）。
  - `bin/restic-linux-amd64` & `bin/restic-darwin-arm64`：由后端按需拉起的 `restic v0.20.0` 子进程（通过管道 `stdout`/`stderr` JSON 通信，缓存目录定向至 `$ACDE_APP_DATA/restic-cache`）。
- **现场安装的**：无。

## 安装与运行

```sh
bun install
acdev check --platform linux
acdev build
acdev dev
```

全部依赖与二进制均随仓库打包，按上述命令即可一次性构建运行，无需手动配置。

## 核心功能怎么验

1. **在本地目录初始化一个备份仓库**
   - 打开应用后点击左侧「＋ 初始化仓库」→ 填写或浏览选择本地目录（默认在 `$ACDE_APP_DATA/default-repo`）→ 输入并确认仓库加密密码 → 点击「初始化仓库」→ 左侧列表出现该仓库且状态为「已解锁」，磁盘目录下生成真实的 `config`、`keys/`、`data/`、`snapshots/` 结构，且 `$ACDE_APP_DATA/restic-state.json` 中不含任何密码。
2. **备份一个目录，进度实时显示**
   - 在「📦 仓库与备份」页点击「🧪 生成示例源目录」（或输入/浏览任意本地目录）→ 点击「▶ 立即备份」→ 顶部弹出实时任务进度卡片，进度条（`role="progressbar"`）、百分比、文件数、字节数与详细日志流式更新直至 `100%` 并显示生成的快照 ID。
3. **列出快照并浏览其中的文件**
   - 切换到「📸 快照浏览与恢复」标签 → 左侧列出仓库中所有快照（含短 ID、时间、源路径与标签）→ 点击任意快照的「浏览文件」→ 右侧展示该快照内全部目录与文件（含大小、权限、修改时间），支持按文件名实时过滤。
4. **把一个文件恢复到另一个目录**
   - 在快照文件浏览器中找到任意文件，点击该行右侧「恢复到此目录外」→ 在弹窗中输入或浏览选择另一个目标目录（如 `$ACDE_APP_DATA/restored-output`）→ 点击「立即恢复」→ 实时显示恢复进度并在完成后列出目标目录中已恢复的真实文件。

## 新功能

1. **快照差异对比器（`🔀 快照差异对比`）**
   - **用途**：调用原生 `restic diff <snapA> <snapB> --json`，按新增（`+`）、修改（`M`）、删除（`-`）对比任意两个快照的文件变化与数量统计。
   - **验证步骤**：对源目录增删/修改文件后再执行一次备份 → 切到「🔀 快照差异对比」选择新旧两个快照点「开始对比差异」→ 展示变更清单与统计徽章。
2. **智能保留策略与仓库瘦身（`🧹 保留策略与瘦身`）**
   - **用途**：可视化设置 `--keep-last` / `--keep-daily` / `--keep-weekly` / `--keep-monthly`，支持先执行 `--dry-run` 演练预览将保留与移除的快照，再一键执行 `restic forget --prune` 回收磁盘空间。
   - **验证步骤**：切到「🧹 保留策略与瘦身」填入保留数量 → 点「🔍 演练预览」查看 JSON 计划 → 点「🗑️ 执行清理并 Prune 瘦身」完成真实清理。
3. **仓库去重统计与完整性体检（`📊 体检与去重统计`）**
   - **用途**：并行调用 `restic stats --mode restore-size --json` 与 `raw-data` 计算逻辑恢复体积、去重后实际物理占用、节省空间与去重倍率，并支持一键执行 `restic check --json` 验证仓库块完整性。
   - **验证步骤**：切到「📊 体检与去重统计」→ 点「计算去重统计」查看四项指标卡 → 点「🛡️ 运行完整性体检」确认返回 `0 错误`。
4. **备份方案配置与模拟演练（`📦 仓库与备份` 右侧面板 + `🔍 模拟演练`）**
   - **用途**：将常用源目录、标签与排除规则持久化保存至 `$ACDE_APP_DATA/restic-state.json`（不含密码），关闭重开应用后完整保留；支持一键 `--dry-run` 模拟演练预估增量数据。
   - **验证步骤**：填写源目录与标签点「💾 保存为常用方案」→ 重启应用后方案仍在 → 解锁仓库后点击「🔍 模拟演练」或方案右侧「运行」。

## 总管

- **总管能操作**：全界面使用原生 `<button>`、`<input>`、`<select>`、`role="tablist"`、`role="tab"`、`role="dialog"`、`role="progressbar"` 与清晰中文 `aria-label`，总管 AI 可直接通过语义操作走完全部 4 条核心功能。
- **总管能调用**：在 `acde.config.jsonc` 中声明并在 `src/app.js` 中注册了 **8 个**动作：
  1. `get_status`（只读）：返回 restic 版本、已保存仓库（含解锁状态）、备份方案、默认路径与运行中任务。
  2. `init_repository`：在指定目录初始化加密仓库，参数 `{ repoPath, password, name? }`。
  3. `run_backup`：备份源目录并等待完成返回快照 ID 与统计，参数 `{ repoPath, sourcePath, password?, tags?, excludes?, dryRun? }`。
  4. `list_snapshots`（只读）：列出仓库全部快照，参数 `{ repoPath, password? }`。
  5. `browse_snapshot_files`（只读）：浏览快照内文件清单，参数 `{ repoPath, snapshotId, password?, subPath? }`。
  6. `restore_files`：将指定文件或整个快照恢复至目标目录，参数 `{ repoPath, snapshotId, targetPath, includePath?, password? }`。
  7. `diff_snapshots`（只读）：对比两个快照之间的文件变更，参数 `{ repoPath, snapshotA, snapshotB, password? }`。
  8. `get_repo_stats`（只读）：统计去重压缩比并可选执行完整性检查，参数 `{ repoPath, password?, runCheck? }`。

  本地测试命令示例：
  ```sh
  acdev action restic get_status '{}'
  acdev action restic init_repository '{"repoPath":"/tmp/restic-demo-repo","password":"DemoPassword123!"}'
  acdev action restic run_backup '{"repoPath":"/tmp/restic-demo-repo","sourcePath":"/tmp/restic-demo-src","tags":["cli-test"]}'
  acdev action restic list_snapshots '{"repoPath":"/tmp/restic-demo-repo"}'
  ```

## 已知差异与说明

- 本应用围绕官方 `restic v0.20.0` 二进制构建，聚焦本地目录仓库的初始化、实时进度备份、快照浏览、精准恢复与维护分析；远端云存储后端（S3/B2/Azure）配置界面不在本次核心验收范围内。
- 重启应用后已保存的仓库列表、备份方案、历史记录与主题设置均完整保留，但遵循「密码不写进文件」的安全原则，仓库会在重开后自动回到锁定状态，需要重新输入密码解锁。

## AI 工具

- 使用了 **Antigravity（Gemini）** 辅助完成 Bun 后端 `--json` 流式封装、60 FPS Dopame 原生界面编写、总管 `actions` 与新功能开发及端到端验证。
