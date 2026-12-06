const state = {
    status: null,
    activeRepoPath: "",
    activeTab: "backup", // backup | snapshots | diff | prune | stats
    snapshots: [],
    selectedSnapshotId: "",
    snapshotNodes: [],
    snapshotFilter: "",
    activeJob: null,
    jobEventSource: null,
    diffResult: null,
    diffSnapA: "",
    diffSnapB: "",
    pruneResult: null,
    statsResult: null,
    theme: "light",
    lang: (() => {
        try {
            const saved = localStorage.getItem("restic_lang");
            if (saved === "en" || saved === "zh") return saved;
        } catch {}
        return "zh";
    })(),
    // Form state preserved across tab renders
    backupSource: "",
    backupTags: "",
    backupExcludes: ".git, node_modules",
    restoreTarget: ""
};

const RESTIC_I18N = {
    zh: {
        connecting: "正在连接后端...",
        connectFailed: "连接 Restic 后端失败：{msg}",
        retry: "重试",
        unlocked: "已解锁",
        locked: "已锁定",
        notUnlocked: "未解锁",
        lightTheme: "浅色",
        darkTheme: "深色",
        toggleThemeAria: "切换深浅色主题",
        langBtn: "EN",
        langBtnAria: "切换为英文 (Switch to English)",
        sidebarAria: "备份仓库管理",
        reposTitle: "备份仓库",
        initRepoBtn: "+ 初始化仓库",
        initRepoBtnAria: "初始化新备份仓库",
        openRepoBtn: "打开已有",
        openRepoBtnAria: "打开已有仓库",
        noReposHint: "暂无仓库，点上方按钮新建或打开已有目录。",
        lockBtn: "锁定",
        unlockBtn: "解锁",
        removeBtn: "移出列表",
        navAria: "功能导航",
        tabBackup: "备份",
        tabSnapshots: "快照与恢复 ({n})",
        tabDiff: "快照对比",
        tabPrune: "清理策略",
        tabStats: "仓库统计",
        closeDialogAria: "关闭对话框",
        unlockFirstToast: "请先解锁当前仓库",
        browseSnapFail: "浏览快照失败：{msg}",
        pickDirTitle: "选择本地目录",
        readingDir: "正在读取目录...",
        appDataDir: "应用数据目录",
        homeDir: "用户主目录",
        parentDir: "上级目录",
        currentPathAria: "当前路径",
        goBtn: "前往",
        mkdirBtn: "新建子目录",
        noSubDirs: "（此目录下没有子目录）",
        resticRepoBadge: "restic 仓库",
        pickBtn: "选用",
        cancelBtn: "取消",
        chooseCurrentBtn: "选用当前路径",
        mkdirFailed: "新建目录失败：{msg}",
        readDirFailed: "读取目录失败：{msg}",
        defaultRepoName: "本地备份仓库",
        initModalTitle: "初始化新仓库",
        pwMemoryNotice: "密码仅保存在当前进程内存中，不会写入磁盘，重启应用后需要重新输入。",
        repoNameLabel: "仓库显示名称",
        repoNamePh: "例如：本地备份仓库",
        repoPathLabel: "本地仓库目录路径",
        browseDirBtn: "浏览目录",
        browseBtn: "浏览",
        setPwLabel: "设置仓库密码",
        setPwPh: "输入用于 AES-256 加密的仓库密码",
        confirmPwLabel: "确认仓库密码",
        confirmPwPh: "再次输入仓库密码",
        initSubmitBtn: "初始化仓库",
        pickNewRepoDir: "选择新仓库存放目录",
        errNoRepoPath: "请填写本地仓库目录路径",
        errNoPw: "请输入仓库密码",
        errNoPw2: "请再次输入确认密码",
        errPwMismatch: "两次输入的仓库密码不一致",
        initializingBtn: "初始化中...",
        initializingHint: "正在初始化加密仓库（生成密钥约需 2-4 秒），请稍候...",
        initializingToast: "正在初始化仓库...",
        initOkToast: "已初始化并解锁仓库：{path}",
        initFailToast: "初始化失败：{msg}",
        unlockModalTitle: "解锁仓库",
        openModalTitle: "打开已有仓库",
        existingRepoAria: "已有仓库目录路径",
        unlockPwLabel: "仓库密码（仅内存验证，不落盘）",
        unlockPwPh: "输入仓库密码",
        unlockSubmitBtn: "解锁并打开",
        pickExistingRepoDir: "选择已有 restic 仓库目录",
        verifyingBtn: "验证中...",
        unlockOkToast: "仓库已解锁，共发现 {n} 个快照",
        unlockFailToast: "解锁失败：{msg}",
        unlockRepoFirst: "请先解锁仓库",
        restoreFileTitle: "恢复指定文件/目录",
        restoreSnapTitle: "恢复整个快照",
        snapIdLabel: "快照 ID",
        restoreScopeLabel: "恢复范围（留空则恢复整个快照）",
        restoreScopeAria: "恢复范围路径",
        restoreTargetLabel: "恢复目标目录",
        restoreSubmitBtn: "立即恢复",
        pickRestoreDir: "选择恢复目标目录",
        errNoRestoreTarget: "请输入恢复目标目录",
        startingRestoreBtn: "启动恢复中...",
        restoreStartedToast: "恢复任务已开始，请查看实时进度",
        restoreFailToast: "恢复失败：{msg}",
        backupDoneToast: "备份任务已完成！",
        restoreDoneToast: "恢复任务已完成！",
        jobFailedToast: "任务失败：{msg}",
        unknownErr: "未知错误",
        jobRunning: "执行中 {p}%",
        jobDone: "已完成 100%",
        jobFailed: "失败",
        liveJobAria: "实时任务进度",
        jobProgressTitle: "任务进度 · {detail}",
        dismissBtn: "收起",
        jobStatsLine: "进度：<strong>{p}%</strong> · 文件：{done} / {total} · 数据：{bDone} / {bTotal}",
        jobElapsed: "耗时：{sec}s",
        snapIdShort: "快照 ID:",
        currentFile: "当前文件：{file}",
        restoredFilesTitle: "已恢复文件（{path}）：",
        dirCreatedFallback: "（目录已创建）",
        dirBackupTitle: "目录备份",
        noRepoAlert: "请先在左侧初始化新仓库或打开已有仓库。",
        lockedRepoAlert: "当前仓库 <code>{path}</code> 处于锁定状态。",
        enterPwUnlockBtn: "输入密码解锁",
        sourcePathLabel: "源目录或文件路径",
        sourcePathAria: "要备份的源目录路径",
        sampleDirBtn: "示例目录",
        sampleDirAria: "生成示例目录",
        sampleDirTitle: "在应用数据目录创建示例文件",
        tagsLabel: "标签（逗号分隔，可选）",
        tagsPh: "如 daily, docs",
        tagsAria: "快照标签",
        excludesLabel: "排除规则（逗号分隔，可选）",
        excludesAria: "排除规则",
        startBackupBtn: "开始备份",
        dryRunBtn: "模拟演练",
        dryRunAria: "模拟演练备份",
        saveProfileBtn: "保存方案",
        saveProfileAria: "保存备份方案",
        savedProfilesTitle: "已保存方案",
        noProfilesHint: "暂无方案。填好左侧目录和排除规则后可保存为常用方案（不保存密码）。",
        runBtn: "运行",
        deleteBtn: "删除",
        recentHistoryTitle: "最近记录",
        noHistoryHint: "暂无任务记录。",
        colTime: "时间",
        colType: "类型",
        colDetail: "说明",
        colStatus: "状态",
        statusOk: "成功",
        statusFail: "失败",
        needRepoNotice: "请先初始化或打开一个仓库。",
        lockedNotice: "当前仓库 <code>{path}</code> 未解锁。",
        snapListTitle: "快照列表 ({n})",
        refreshBtn: "刷新",
        refreshSnapsAria: "刷新快照列表",
        noSnapsHint: "还没有快照，先到「备份」页执行一次备份。",
        browseFilesBtn: "浏览文件",
        browseSnapAria: "浏览快照 {id} 的文件",
        fullRestoreBtn: "全量恢复",
        restoreSnapAria: "恢复整个快照 {id}",
        snapFilesTitle: "快照文件",
        filterFilesPh: "按路径过滤...",
        filterFilesAria: "过滤快照内文件",
        selectSnapHint: "在左侧选择快照后点「浏览文件」查看其中的目录和文件。",
        noMatchFiles: "无匹配文件或正在加载。",
        dirLabel: "目录",
        restoreBtn: "恢复",
        restoreFileAria: "恢复文件 {name}",
        diffTitle: "快照差异对比",
        needTwoSnaps: "至少需要 2 个快照才能对比（当前 {n} 个）。",
        baseSnapA: "基准快照 A（较早）",
        targetSnapB: "目标快照 B（较新）",
        startDiffBtn: "开始对比",
        startDiffAria: "对比两个快照差异",
        diffResultTitle: "差异结果（{n} 项变更）",
        diffStatsBadge: "新增 {add} · 移除 {rem}",
        noDiffChanges: "两个快照内容一致，无文件变化。",
        pruneTitle: "保留策略与清理",
        keepLastLabel: "保留最近快照数 (--keep-last)",
        keepDailyLabel: "按天保留 (--keep-daily)",
        keepWeeklyLabel: "按周保留 (--keep-weekly)",
        keepMonthlyLabel: "按月保留 (--keep-monthly)",
        pruneDryBtn: "演练预览",
        pruneDryAria: "预览保留与清理策略",
        pruneExecBtn: "执行清理并 Prune",
        pruneExecAria: "执行清理并压缩释放空间",
        pruneDryTitle: "演练结果（未改动仓库）",
        pruneExecTitle: "已执行清理",
        statsTitle: "仓库统计与完整性检查",
        calcStatsBtn: "计算统计",
        calcStatsAria: "计算去重统计",
        runCheckBtn: "完整性检查",
        runCheckAria: "运行仓库完整性检查",
        statsHint: "点击按钮统计逻辑大小、实际去重占用，或执行 restic check。",
        logicalSize: "逻辑大小",
        rawSize: "实际占用",
        savedSpace: "节省空间",
        dedupRatio: "去重倍率",
        checkPass: "完整性校验通过（0 错误）",
        checkFail: "仓库校验发现异常",
        lockedToast: "仓库已锁定（内存密码已清除）",
        lockFailToast: "锁定失败：{msg}",
        removedToast: "已从列表移出（未删除磁盘数据）",
        removeFailToast: "移出失败：{msg}",
        sampleCreatedToast: "已生成示例源目录（4 个文件）：{path}",
        sampleFailToast: "生成示例目录失败：{msg}",
        pickSourceDir: "选择要备份的本地目录",
        needRepoToast: "请先初始化或打开一个仓库",
        needUnlockToast: "当前仓库未解锁，请先输入密码",
        needSourceToast: "请填写或选择要备份的源目录",
        dryRunStartedToast: "已启动备份模拟演练",
        backupStartedToast: "备份任务已开始，实时进度更新中...",
        backupStartFailToast: "启动备份失败：{msg}",
        needSourceForProfile: "请先填写源目录路径",
        profileNameSuffix: "{name} 方案",
        profileDefaultPrefix: "备份",
        profileSavedToast: "已保存备份方案：{name}",
        profileSaveFailToast: "保存方案失败：{msg}",
        profileRepoLockedToast: "该方案所属仓库未解锁，请先输入密码",
        profileRunFailToast: "运行方案失败：{msg}",
        profileDeletedToast: "已删除备份方案",
        profileDeleteFailToast: "删除方案失败：{msg}",
        snapsRefreshedToast: "快照列表已刷新",
        refreshFailToast: "刷新失败：{msg}",
        diffingBtn: "对比中...",
        diffFailToast: "差异对比失败：{msg}",
        runningBtn: "执行中...",
        pruneDryToast: "已生成清理演练预览",
        pruneExecToast: "已完成快照清理与仓库瘦身",
        pruneFailToast: "保留策略执行失败：{msg}",
        checkingBtn: "检查中...",
        calculatingBtn: "统计中...",
        checkingToast: "正在执行完整性检查...",
        calculatingToast: "正在统计仓库占用...",
        checkFailToast: "校验发现异常",
        statsDoneToast: "统计完成",
        statsFailToast: "统计失败：{msg}"
    },
    en: {
        connecting: "Connecting to backend...",
        connectFailed: "Failed to connect to Restic backend: {msg}",
        retry: "Retry",
        unlocked: "Unlocked",
        locked: "Locked",
        notUnlocked: "Locked",
        lightTheme: "Light",
        darkTheme: "Dark",
        toggleThemeAria: "Toggle light/dark theme",
        langBtn: "中文",
        langBtnAria: "Switch to Simplified Chinese (切换为简体中文)",
        sidebarAria: "Backup repositories",
        reposTitle: "Repositories",
        initRepoBtn: "+ Init Repo",
        initRepoBtnAria: "Initialize new backup repository",
        openRepoBtn: "Open",
        openRepoBtnAria: "Open existing repository",
        noReposHint: "No repositories yet. Click above to initialize or open an existing directory.",
        lockBtn: "Lock",
        unlockBtn: "Unlock",
        removeBtn: "Remove",
        navAria: "Navigation",
        tabBackup: "Backup",
        tabSnapshots: "Snapshots ({n})",
        tabDiff: "Diff",
        tabPrune: "Retention",
        tabStats: "Stats",
        closeDialogAria: "Close dialog",
        unlockFirstToast: "Please unlock the active repository first",
        browseSnapFail: "Failed to browse snapshot: {msg}",
        pickDirTitle: "Select Local Directory",
        readingDir: "Reading directory...",
        appDataDir: "App Data",
        homeDir: "Home",
        parentDir: "Up",
        currentPathAria: "Current path",
        goBtn: "Go",
        mkdirBtn: "New Folder",
        noSubDirs: "(No subdirectories)",
        resticRepoBadge: "restic repo",
        pickBtn: "Select",
        cancelBtn: "Cancel",
        chooseCurrentBtn: "Use Current Path",
        mkdirFailed: "Failed to create directory: {msg}",
        readDirFailed: "Failed to read directory: {msg}",
        defaultRepoName: "Local Backup Repo",
        initModalTitle: "Initialize Repository",
        pwMemoryNotice: "Password is kept in process memory only and never written to disk. You will be prompted again after restarting.",
        repoNameLabel: "Display Name",
        repoNamePh: "e.g. Local Backup Repo",
        repoPathLabel: "Local Repository Path",
        browseDirBtn: "Browse",
        browseBtn: "Browse",
        setPwLabel: "Repository Password",
        setPwPh: "Enter password for AES-256 encryption",
        confirmPwLabel: "Confirm Password",
        confirmPwPh: "Re-enter repository password",
        initSubmitBtn: "Initialize",
        pickNewRepoDir: "Select Directory for New Repository",
        errNoRepoPath: "Please enter a local repository path",
        errNoPw: "Please enter a repository password",
        errNoPw2: "Please confirm the password",
        errPwMismatch: "Passwords do not match",
        initializingBtn: "Initializing...",
        initializingHint: "Initializing encrypted repository (key generation takes 2-4s)...",
        initializingToast: "Initializing repository...",
        initOkToast: "Initialized and unlocked: {path}",
        initFailToast: "Initialization failed: {msg}",
        unlockModalTitle: "Unlock Repository",
        openModalTitle: "Open Existing Repository",
        existingRepoAria: "Existing repository path",
        unlockPwLabel: "Repository Password (in-memory only)",
        unlockPwPh: "Enter repository password",
        unlockSubmitBtn: "Unlock & Open",
        pickExistingRepoDir: "Select Existing Restic Repository",
        verifyingBtn: "Verifying...",
        unlockOkToast: "Repository unlocked ({n} snapshot(s) found)",
        unlockFailToast: "Unlock failed: {msg}",
        unlockRepoFirst: "Please unlock repository first",
        restoreFileTitle: "Restore File / Directory",
        restoreSnapTitle: "Restore Full Snapshot",
        snapIdLabel: "Snapshot ID",
        restoreScopeLabel: "Include Path (leave empty for full snapshot)",
        restoreScopeAria: "Include path",
        restoreTargetLabel: "Restore Destination",
        restoreSubmitBtn: "Restore Now",
        pickRestoreDir: "Select Restore Destination",
        errNoRestoreTarget: "Please enter a restore destination directory",
        startingRestoreBtn: "Starting...",
        restoreStartedToast: "Restore started — watch live progress below",
        restoreFailToast: "Restore failed: {msg}",
        backupDoneToast: "Backup completed!",
        restoreDoneToast: "Restore completed!",
        jobFailedToast: "Job failed: {msg}",
        unknownErr: "Unknown error",
        jobRunning: "Running {p}%",
        jobDone: "Completed 100%",
        jobFailed: "Failed",
        liveJobAria: "Live job progress",
        jobProgressTitle: "Job Progress · {detail}",
        dismissBtn: "Dismiss",
        jobStatsLine: "Progress: <strong>{p}%</strong> · Files: {done} / {total} · Data: {bDone} / {bTotal}",
        jobElapsed: "Elapsed: {sec}s",
        snapIdShort: "Snapshot:",
        currentFile: "Current file: {file}",
        restoredFilesTitle: "Restored files ({path}):",
        dirCreatedFallback: "(Directory created)",
        dirBackupTitle: "Directory Backup",
        noRepoAlert: "Initialize or open a repository on the left to begin.",
        lockedRepoAlert: "Repository <code>{path}</code> is currently locked.",
        enterPwUnlockBtn: "Unlock with Password",
        sourcePathLabel: "Source Directory or File",
        sourcePathAria: "Source path to back up",
        sampleDirBtn: "Sample Dir",
        sampleDirAria: "Create sample directory",
        sampleDirTitle: "Create sample files in app data directory",
        tagsLabel: "Tags (comma-separated, optional)",
        tagsPh: "e.g. daily, docs",
        tagsAria: "Snapshot tags",
        excludesLabel: "Excludes (comma-separated, optional)",
        excludesAria: "Exclude patterns",
        startBackupBtn: "Start Backup",
        dryRunBtn: "Dry Run",
        dryRunAria: "Dry run backup",
        saveProfileBtn: "Save Profile",
        saveProfileAria: "Save backup profile",
        savedProfilesTitle: "Saved Profiles",
        noProfilesHint: "No profiles yet. Configure source & excludes on the left to save a reusable profile (passwords are never stored).",
        runBtn: "Run",
        deleteBtn: "Delete",
        recentHistoryTitle: "Recent Jobs",
        noHistoryHint: "No job history yet.",
        colTime: "Time",
        colType: "Type",
        colDetail: "Detail",
        colStatus: "Status",
        statusOk: "Done",
        statusFail: "Failed",
        needRepoNotice: "Initialize or open a repository first.",
        lockedNotice: "Repository <code>{path}</code> is locked.",
        snapListTitle: "Snapshots ({n})",
        refreshBtn: "Refresh",
        refreshSnapsAria: "Refresh snapshots",
        noSnapsHint: "No snapshots yet. Run a backup on the Backup tab first.",
        browseFilesBtn: "Browse Files",
        browseSnapAria: "Browse files in snapshot {id}",
        fullRestoreBtn: "Restore All",
        restoreSnapAria: "Restore full snapshot {id}",
        snapFilesTitle: "Snapshot Files",
        filterFilesPh: "Filter by path...",
        filterFilesAria: "Filter snapshot files",
        selectSnapHint: "Select a snapshot on the left and click Browse Files to inspect its contents.",
        noMatchFiles: "No matching files or still loading.",
        dirLabel: "Dir",
        restoreBtn: "Restore",
        restoreFileAria: "Restore {name}",
        diffTitle: "Snapshot Diff",
        needTwoSnaps: "At least 2 snapshots are required to diff (currently {n}).",
        baseSnapA: "Base Snapshot A (older)",
        targetSnapB: "Target Snapshot B (newer)",
        startDiffBtn: "Compare",
        startDiffAria: "Compare snapshots",
        diffResultTitle: "Diff Result ({n} change(s))",
        diffStatsBadge: "Added {add} · Removed {rem}",
        noDiffChanges: "Both snapshots are identical.",
        pruneTitle: "Retention & Prune Policy",
        keepLastLabel: "Keep Last (--keep-last)",
        keepDailyLabel: "Keep Daily (--keep-daily)",
        keepWeeklyLabel: "Keep Weekly (--keep-weekly)",
        keepMonthlyLabel: "Keep Monthly (--keep-monthly)",
        pruneDryBtn: "Dry Run Preview",
        pruneDryAria: "Preview retention policy",
        pruneExecBtn: "Forget & Prune",
        pruneExecAria: "Run forget and prune",
        pruneDryTitle: "Dry Run Result (repository unchanged)",
        pruneExecTitle: "Prune Completed",
        statsTitle: "Repository Stats & Integrity Check",
        calcStatsBtn: "Compute Stats",
        calcStatsAria: "Compute deduplication stats",
        runCheckBtn: "Integrity Check",
        runCheckAria: "Run repository integrity check",
        statsHint: "Compute logical vs. deduplicated raw storage size, or run restic check.",
        logicalSize: "Logical Size",
        rawSize: "Raw Storage",
        savedSpace: "Space Saved",
        dedupRatio: "Dedup Ratio",
        checkPass: "Integrity check passed (0 errors)",
        checkFail: "Integrity check found errors",
        lockedToast: "Repository locked (in-memory password cleared)",
        lockFailToast: "Lock failed: {msg}",
        removedToast: "Removed from list (disk data untouched)",
        removeFailToast: "Remove failed: {msg}",
        sampleCreatedToast: "Sample directory created (4 files): {path}",
        sampleFailToast: "Failed to create sample directory: {msg}",
        pickSourceDir: "Select Local Directory to Back Up",
        needRepoToast: "Please initialize or open a repository first",
        needUnlockToast: "Repository is locked — enter password first",
        needSourceToast: "Please enter or choose a source directory",
        dryRunStartedToast: "Dry-run backup started",
        backupStartedToast: "Backup started — live progress updating...",
        backupStartFailToast: "Failed to start backup: {msg}",
        needSourceForProfile: "Please enter a source path first",
        profileNameSuffix: "{name} Profile",
        profileDefaultPrefix: "Backup",
        profileSavedToast: "Saved backup profile: {name}",
        profileSaveFailToast: "Failed to save profile: {msg}",
        profileRepoLockedToast: "Target repository is locked — unlock first",
        profileRunFailToast: "Failed to run profile: {msg}",
        profileDeletedToast: "Backup profile deleted",
        profileDeleteFailToast: "Failed to delete profile: {msg}",
        snapsRefreshedToast: "Snapshots refreshed",
        refreshFailToast: "Refresh failed: {msg}",
        diffingBtn: "Comparing...",
        diffFailToast: "Diff failed: {msg}",
        runningBtn: "Running...",
        pruneDryToast: "Prune preview ready",
        pruneExecToast: "Snapshots forgotten and repository pruned",
        pruneFailToast: "Retention policy failed: {msg}",
        checkingBtn: "Checking...",
        calculatingBtn: "Computing...",
        checkingToast: "Running integrity check...",
        calculatingToast: "Computing repository stats...",
        checkFailToast: "Integrity check found errors",
        statsDoneToast: "Stats ready",
        statsFailToast: "Stats failed: {msg}"
    }
};

function t(key, vars = null) {
    const dict = RESTIC_I18N[state.lang] || RESTIC_I18N.zh;
    let out = dict[key] ?? RESTIC_I18N.zh[key] ?? key;
    if (vars) {
        for (const [k, v] of Object.entries(vars)) {
            out = out.replace(new RegExp(`\\{${k}\\}`, "g"), String(v ?? ""));
        }
    }
    return out;
}

function setLang(next) {
    state.lang = next === "en" ? "en" : "zh";
    try { localStorage.setItem("restic_lang", state.lang); } catch {}
    document.documentElement.lang = state.lang === "en" ? "en" : "zh-CN";
    render();
}

const appEl = document.getElementById("app");
const modalRoot = document.getElementById("modal-root");
const toastEl = document.getElementById("toast");

function escapeHtml(s) {
    return String(s ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function formatBytes(bytes) {
    const n = Number(bytes || 0);
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(2)} MB`;
    return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatTime(iso) {
    if (!iso) return "-";
    try {
        const d = new Date(iso);
        const pad = (x) => String(x).padStart(2, "0");
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
    } catch {
        return String(iso);
    }
}

function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.style.display = "block";
    clearTimeout(toastEl._t);
    toastEl._t = setTimeout(() => { toastEl.style.display = "none"; }, 2800);
}

async function api(method, path, body) {
    const resp = await fetch(path, {
        method,
        headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        cache: "no-store"
    });
    const data = await resp.json().catch(() => ({ ok: false, error: `HTTP ${resp.status}` }));
    if (!resp.ok || data.ok === false) {
        throw new Error(data.error || `HTTP ${resp.status}`);
    }
    return data;
}

function getActiveRepo() {
    return (state.status?.repos || []).find((r) => r.path === state.activeRepoPath) || null;
}

async function refreshStatus({ selectFirstIfEmpty = true, retries = 1 } = {}) {
    let lastErr = null;
    for (let i = 0; i < retries; i++) {
        try {
            const data = await api("GET", "/api/status");
            state.status = data;
            state.theme = data.theme || "light";
            document.documentElement.setAttribute("data-theme", state.theme);
            document.documentElement.lang = state.lang === "en" ? "en" : "zh-CN";
            if (!state.backupSource && data.defaultPaths?.sampleSource) {
                state.backupSource = data.defaultPaths.sampleSource;
            }
            if (!state.restoreTarget && data.defaultPaths?.restoreTarget) {
                state.restoreTarget = data.defaultPaths.restoreTarget;
            }
            if (selectFirstIfEmpty && (!state.activeRepoPath || !data.repos.some((r) => r.path === state.activeRepoPath))) {
                state.activeRepoPath = data.repos[0]?.path || "";
            }
            render();
            const active = getActiveRepo();
            if (active && active.unlocked) {
                loadSnapshots().catch(() => {});
            }
            return;
        } catch (err) {
            lastErr = err;
            if (i < retries - 1) {
                await new Promise((r) => setTimeout(r, 250));
            }
        }
    }
    throw lastErr;
}

async function loadSnapshots({ forceRender = false } = {}) {
    const repo = getActiveRepo();
    if (!repo || !repo.unlocked) {
        if (state.snapshots.length > 0 || state.snapshotNodes.length > 0 || forceRender) {
            state.snapshots = [];
            state.snapshotNodes = [];
            render();
        }
        return;
    }
    const prevKey = state.snapshots.map((s) => s.id).join(",");
    const data = await api("GET", `/api/snapshots?repoPath=${encodeURIComponent(repo.path)}`);
    const nextSnaps = data.snapshots || [];
    const nextKey = nextSnaps.map((s) => s.id).join(",");
    state.snapshots = nextSnaps;
    if (state.selectedSnapshotId && !state.snapshots.some((s) => s.id === state.selectedSnapshotId || s.short_id === state.selectedSnapshotId)) {
        state.selectedSnapshotId = "";
        state.snapshotNodes = [];
    }
    if (forceRender || nextKey !== prevKey) {
        render();
    }
}

async function loadSnapshotFiles(snapshotId) {
    const repo = getActiveRepo();
    if (!repo || !repo.unlocked) {
        showToast(t("unlockFirstToast"));
        return;
    }
    state.selectedSnapshotId = snapshotId;
    state.snapshotNodes = [];
    render();
    try {
        const data = await api("GET", `/api/snapshots/${encodeURIComponent(snapshotId)}/ls?repoPath=${encodeURIComponent(repo.path)}`);
        state.snapshotNodes = data.nodes || [];
        render();
    } catch (err) {
        showToast(t("browseSnapFail", { msg: err.message }));
    }
}

function closeModal() {
    modalRoot.style.display = "none";
    modalRoot.innerHTML = "";
}

function openModal(title, renderBodyFn, footerHtml = "") {
    modalRoot.innerHTML = `
      <div class="modal-box">
        <div class="modal-header">
          <span>${escapeHtml(title)}</span>
          <button type="button" class="btn btn-sm" id="modal-close-x" aria-label="${escapeHtml(t("closeDialogAria"))}">✕</button>
        </div>
        <div class="modal-body" id="modal-body-slot"></div>
        ${footerHtml ? `<div class="modal-footer">${footerHtml}</div>` : ""}
      </div>
    `;
    modalRoot.style.display = "flex";
    modalRoot.querySelector("#modal-close-x").addEventListener("click", closeModal);
    renderBodyFn(modalRoot.querySelector("#modal-body-slot"));
}

async function openDirPickerModal({ title = t("pickDirTitle"), initialPath = "", onSelect }) {
    let currentPath = initialPath || state.status?.dataDir || "/";
    openModal(title, (slot) => {
        slot.innerHTML = `<p class="muted">${escapeHtml(t("readingDir"))}</p>`;
    });

    async function loadDir(p) {
        try {
            const res = await api("GET", `/api/fs/browse?path=${encodeURIComponent(p)}`);
            currentPath = res.path;
            const slot = document.getElementById("modal-body-slot");
            if (!slot) return;
            const dirs = (res.entries || []).filter((e) => e.isDir);
            slot.innerHTML = `
              <div class="flex-row" style="margin-bottom:10px;">
                <button type="button" class="btn btn-sm" id="dp-data">${escapeHtml(t("appDataDir"))}</button>
                <button type="button" class="btn btn-sm" id="dp-home">${escapeHtml(t("homeDir"))}</button>
                <button type="button" class="btn btn-sm" id="dp-tmp">/tmp</button>
                ${res.parent ? `<button type="button" class="btn btn-sm" id="dp-up">${escapeHtml(t("parentDir"))}</button>` : ""}
              </div>
              <div class="input-group" style="margin-bottom:10px;">
                <input type="text" class="input mono" id="dp-path-input" value="${escapeHtml(currentPath)}" aria-label="${escapeHtml(t("currentPathAria"))}" />
                <button type="button" class="btn btn-sm" id="dp-go">${escapeHtml(t("goBtn"))}</button>
                <button type="button" class="btn btn-sm" id="dp-mkdir">${escapeHtml(t("mkdirBtn"))}</button>
              </div>
              <div style="border:1px solid var(--border);border-radius:8px;max-height:280px;overflow-y:auto;">
                ${dirs.length === 0 ? `<div style="padding:14px;" class="muted">${escapeHtml(t("noSubDirs"))}</div>` : dirs.map((d) => `
                  <div class="file-row">
                    <button type="button" class="btn btn-sm" style="border:none;background:transparent;padding:2px 4px;font-weight:500;" data-dir="${escapeHtml(d.path)}">
                      ${escapeHtml(d.name)}/ ${d.isResticRepo ? `<span class="badge badge-primary">${escapeHtml(t("resticRepoBadge"))}</span>` : ""}
                    </button>
                    <button type="button" class="btn btn-sm" data-pick="${escapeHtml(d.path)}">${escapeHtml(t("pickBtn"))}</button>
                  </div>
                `).join("")}
              </div>
              <div style="margin-top:12px;display:flex;justify-content:flex-end;gap:8px;">
                <button type="button" class="btn" id="dp-cancel">${escapeHtml(t("cancelBtn"))}</button>
                <button type="button" class="btn btn-primary" id="dp-choose-current">${escapeHtml(t("chooseCurrentBtn"))}</button>
              </div>
            `;
            slot.querySelector("#dp-data").addEventListener("click", () => loadDir(state.status.dataDir));
            slot.querySelector("#dp-home").addEventListener("click", () => loadDir(state.status.homeDir));
            slot.querySelector("#dp-tmp").addEventListener("click", () => loadDir("/tmp"));
            slot.querySelector("#dp-up")?.addEventListener("click", () => loadDir(res.parent));
            slot.querySelector("#dp-go").addEventListener("click", () => loadDir(slot.querySelector("#dp-path-input").value.trim()));
            slot.querySelector("#dp-path-input").addEventListener("keydown", (e) => {
                if (e.key === "Enter") {
                    e.preventDefault();
                    loadDir(slot.querySelector("#dp-path-input").value.trim());
                }
            });
            slot.querySelector("#dp-mkdir").addEventListener("click", async () => {
                try {
                    const sub = `folder-${Date.now().toString().slice(-4)}`;
                    const full = `${currentPath.replace(/\/$/, "")}/${sub}`;
                    await api("POST", "/api/fs/mkdir", { path: full });
                    loadDir(full);
                } catch (err) {
                    showToast(t("mkdirFailed", { msg: err.message }));
                }
            });
            slot.querySelector("#dp-cancel").addEventListener("click", closeModal);
            slot.querySelector("#dp-choose-current").addEventListener("click", () => {
                const chosen = slot.querySelector("#dp-path-input").value.trim() || currentPath;
                closeModal();
                onSelect(chosen);
            });
            for (const b of slot.querySelectorAll("[data-dir]")) {
                b.addEventListener("click", () => loadDir(b.getAttribute("data-dir")));
            }
            for (const b of slot.querySelectorAll("[data-pick]")) {
                b.addEventListener("click", () => {
                    closeModal();
                    onSelect(b.getAttribute("data-pick"));
                });
            }
        } catch (err) {
            showToast(t("readDirFailed", { msg: err.message }));
        }
    }
    loadDir(currentPath);
}

function openInitRepoModal(draft = {}) {
    const defaultPath = draft.path || state.status?.defaultPaths?.newRepo || state.status?.defaultPaths?.repo || "/tmp/restic-repo";
    const defaultName = draft.name !== undefined ? draft.name : (defaultPath.split("/").filter(Boolean).pop() || t("defaultRepoName"));
    openModal(t("initModalTitle"), (slot) => {
        slot.innerHTML = `
          <div class="alert">${escapeHtml(t("pwMemoryNotice"))}</div>
          <form id="init-repo-form" novalidate>
            <div class="form-row">
              <label class="form-label" for="init-repo-name">${escapeHtml(t("repoNameLabel"))}</label>
              <input type="text" id="init-repo-name" class="input" value="${escapeHtml(defaultName)}" placeholder="${escapeHtml(t("repoNamePh"))}" aria-label="${escapeHtml(t("repoNameLabel"))}" />
            </div>
            <div class="form-row">
              <label class="form-label" for="init-repo-path">${escapeHtml(t("repoPathLabel"))}</label>
              <div class="input-group">
                <input type="text" id="init-repo-path" class="input mono" value="${escapeHtml(defaultPath)}" aria-label="${escapeHtml(t("repoPathLabel"))}" />
                <button type="button" class="btn" id="init-repo-browse">${escapeHtml(t("browseDirBtn"))}</button>
              </div>
            </div>
            <div class="form-row">
              <label class="form-label" for="init-repo-pw">${escapeHtml(t("setPwLabel"))}</label>
              <input type="password" id="init-repo-pw" class="input" value="${escapeHtml(draft.pw || "")}" placeholder="${escapeHtml(t("setPwPh"))}" aria-label="${escapeHtml(t("setPwLabel"))}" />
            </div>
            <div class="form-row">
              <label class="form-label" for="init-repo-pw2">${escapeHtml(t("confirmPwLabel"))}</label>
              <input type="password" id="init-repo-pw2" class="input" value="${escapeHtml(draft.pw2 || "")}" placeholder="${escapeHtml(t("confirmPwPh"))}" aria-label="${escapeHtml(t("confirmPwLabel"))}" />
            </div>
            <div id="init-repo-status" class="alert" style="display:none"></div>
            <div id="init-repo-err" class="alert alert-danger" style="display:none"></div>
            <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
              <button type="button" class="btn" id="init-repo-cancel">${escapeHtml(t("cancelBtn"))}</button>
              <button type="submit" class="btn btn-primary" id="init-repo-submit">${escapeHtml(t("initSubmitBtn"))}</button>
            </div>
          </form>
        `;
        slot.querySelector("#init-repo-cancel").addEventListener("click", closeModal);
        slot.querySelector("#init-repo-browse").addEventListener("click", () => {
            const curDraft = {
                name: slot.querySelector("#init-repo-name").value,
                path: slot.querySelector("#init-repo-path").value.trim(),
                pw: slot.querySelector("#init-repo-pw").value,
                pw2: slot.querySelector("#init-repo-pw2").value
            };
            openDirPickerModal({
                title: t("pickNewRepoDir"),
                initialPath: curDraft.path,
                onSelect: (chosen) => {
                    openInitRepoModal({ ...curDraft, path: chosen });
                }
            });
        });
        let submitting = false;
        async function submitInit() {
            if (submitting) return;
            const name = slot.querySelector("#init-repo-name").value.trim();
            const repoPath = slot.querySelector("#init-repo-path").value.trim();
            const pw = slot.querySelector("#init-repo-pw").value;
            const pw2 = slot.querySelector("#init-repo-pw2").value;
            const errEl = slot.querySelector("#init-repo-err");
            const stEl = slot.querySelector("#init-repo-status");
            const showErr = (msg, focusId) => {
                stEl.style.display = "none";
                errEl.textContent = msg;
                errEl.style.display = "block";
                showToast(msg);
                if (focusId) slot.querySelector(`#${focusId}`)?.focus();
            };
            if (!repoPath) return showErr(t("errNoRepoPath"), "init-repo-path");
            if (!pw) return showErr(t("errNoPw"), "init-repo-pw");
            if (!pw2) return showErr(t("errNoPw2"), "init-repo-pw2");
            if (pw !== pw2) return showErr(t("errPwMismatch"), "init-repo-pw2");

            submitting = true;
            const btn = slot.querySelector("#init-repo-submit");
            btn.disabled = true;
            btn.textContent = t("initializingBtn");
            errEl.style.display = "none";
            stEl.textContent = t("initializingHint");
            stEl.style.display = "block";
            showToast(t("initializingToast"));
            try {
                const res = await api("POST", "/api/repos/init", { repoPath, password: pw, name });
                state.activeRepoPath = res.repoPath;
                closeModal();
                showToast(t("initOkToast", { path: res.repoPath }));
                await refreshStatus({ selectFirstIfEmpty: false });
            } catch (err) {
                submitting = false;
                stEl.style.display = "none";
                errEl.textContent = err.message;
                errEl.style.display = "block";
                showToast(t("initFailToast", { msg: err.message }));
                btn.disabled = false;
                btn.textContent = t("initSubmitBtn");
            }
        }
        slot.querySelector("#init-repo-form").addEventListener("submit", (e) => {
            e.preventDefault();
            submitInit();
        });
    });
}

function openUnlockRepoModal(prefillPath = "") {
    openModal(prefillPath ? t("unlockModalTitle") : t("openModalTitle"), (slot) => {
        slot.innerHTML = `
          <form id="unlock-repo-form" novalidate>
            <div class="form-row">
              <label class="form-label" for="unlock-repo-path">${escapeHtml(t("repoPathLabel"))}</label>
              <div class="input-group">
                <input type="text" id="unlock-repo-path" class="input mono" value="${escapeHtml(prefillPath || state.status?.defaultPaths?.repo || "")}" aria-label="${escapeHtml(t("existingRepoAria"))}" />
                <button type="button" class="btn" id="unlock-repo-browse">${escapeHtml(t("browseBtn"))}</button>
              </div>
            </div>
            <div class="form-row">
              <label class="form-label" for="unlock-repo-pw">${escapeHtml(t("unlockPwLabel"))}</label>
              <input type="password" id="unlock-repo-pw" class="input" placeholder="${escapeHtml(t("unlockPwPh"))}" aria-label="${escapeHtml(t("unlockPwPh"))}" />
            </div>
            <div id="unlock-repo-err" class="alert alert-danger" style="display:none"></div>
            <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
              <button type="button" class="btn" id="unlock-repo-cancel">${escapeHtml(t("cancelBtn"))}</button>
              <button type="submit" class="btn btn-primary" id="unlock-repo-submit">${escapeHtml(t("unlockSubmitBtn"))}</button>
            </div>
          </form>
        `;
        slot.querySelector("#unlock-repo-cancel").addEventListener("click", closeModal);
        slot.querySelector("#unlock-repo-browse").addEventListener("click", () => {
            openDirPickerModal({
                title: t("pickExistingRepoDir"),
                initialPath: slot.querySelector("#unlock-repo-path").value.trim(),
                onSelect: (chosen) => openUnlockRepoModal(chosen)
            });
        });
        let submitting = false;
        slot.querySelector("#unlock-repo-form").addEventListener("submit", async (e) => {
            e.preventDefault();
            if (submitting) return;
            const repoPath = slot.querySelector("#unlock-repo-path").value.trim();
            const password = slot.querySelector("#unlock-repo-pw").value;
            const errEl = slot.querySelector("#unlock-repo-err");
            if (!repoPath) {
                errEl.textContent = t("errNoRepoPath");
                errEl.style.display = "block";
                slot.querySelector("#unlock-repo-path")?.focus();
                return;
            }
            if (!password) {
                errEl.textContent = t("errNoPw");
                errEl.style.display = "block";
                slot.querySelector("#unlock-repo-pw")?.focus();
                return;
            }
            submitting = true;
            const btn = slot.querySelector("#unlock-repo-submit");
            btn.disabled = true;
            btn.textContent = t("verifyingBtn");
            errEl.style.display = "none";
            try {
                const res = await api("POST", "/api/repos/open", { repoPath, password });
                state.activeRepoPath = res.repoPath;
                closeModal();
                showToast(t("unlockOkToast", { n: res.snapshotCount }));
                await refreshStatus({ selectFirstIfEmpty: false });
            } catch (err) {
                submitting = false;
                errEl.textContent = err.message;
                errEl.style.display = "block";
                showToast(t("unlockFailToast", { msg: err.message }));
                btn.disabled = false;
                btn.textContent = t("unlockSubmitBtn");
            }
        });
    });
}

function openRestoreModal(snapshotId, includePath = "") {
    const repo = getActiveRepo();
    if (!repo || !repo.unlocked) {
        showToast(t("unlockRepoFirst"));
        return;
    }
    const defaultTarget = state.restoreTarget || state.status?.defaultPaths?.restoreTarget || "/tmp/restic-restored";
    openModal(includePath ? t("restoreFileTitle") : t("restoreSnapTitle"), (slot) => {
        slot.innerHTML = `
          <form id="restore-form" novalidate>
            <div class="form-row">
              <label class="form-label">${escapeHtml(t("snapIdLabel"))}</label>
              <input type="text" class="input mono" value="${escapeHtml(snapshotId)}" readonly />
            </div>
            <div class="form-row">
              <label class="form-label" for="restore-include">${escapeHtml(t("restoreScopeLabel"))}</label>
              <input type="text" id="restore-include" class="input mono" value="${escapeHtml(includePath)}" placeholder="/path/to/file" aria-label="${escapeHtml(t("restoreScopeAria"))}" />
            </div>
            <div class="form-row">
              <label class="form-label" for="restore-target">${escapeHtml(t("restoreTargetLabel"))}</label>
              <div class="input-group">
                <input type="text" id="restore-target" class="input mono" value="${escapeHtml(defaultTarget)}" aria-label="${escapeHtml(t("restoreTargetLabel"))}" />
                <button type="button" class="btn" id="restore-browse">${escapeHtml(t("browseBtn"))}</button>
              </div>
            </div>
            <div id="restore-err" class="alert alert-danger" style="display:none"></div>
            <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
              <button type="button" class="btn" id="restore-cancel">${escapeHtml(t("cancelBtn"))}</button>
              <button type="submit" class="btn btn-primary" id="restore-submit">${escapeHtml(t("restoreSubmitBtn"))}</button>
            </div>
          </form>
        `;
        slot.querySelector("#restore-cancel").addEventListener("click", closeModal);
        slot.querySelector("#restore-browse").addEventListener("click", () => {
            openDirPickerModal({
                title: t("pickRestoreDir"),
                initialPath: slot.querySelector("#restore-target").value.trim(),
                onSelect: (chosen) => {
                    state.restoreTarget = chosen;
                    openRestoreModal(snapshotId, slot.querySelector("#restore-include").value.trim());
                }
            });
        });
        let submitting = false;
        slot.querySelector("#restore-form").addEventListener("submit", async (e) => {
            e.preventDefault();
            if (submitting) return;
            const targetPath = slot.querySelector("#restore-target").value.trim();
            const inc = slot.querySelector("#restore-include").value.trim();
            const errEl = slot.querySelector("#restore-err");
            if (!targetPath) {
                errEl.textContent = t("errNoRestoreTarget");
                errEl.style.display = "block";
                slot.querySelector("#restore-target")?.focus();
                return;
            }
            submitting = true;
            state.restoreTarget = targetPath;
            const btn = slot.querySelector("#restore-submit");
            btn.disabled = true;
            btn.textContent = t("startingRestoreBtn");
            errEl.style.display = "none";
            try {
                const res = await api("POST", "/api/restore", {
                    repoPath: repo.path,
                    snapshotId,
                    targetPath,
                    includePath: inc
                });
                closeModal();
                subscribeToJob(res.job);
                showToast(t("restoreStartedToast"));
            } catch (err) {
                submitting = false;
                errEl.textContent = err.message;
                errEl.style.display = "block";
                showToast(t("restoreFailToast", { msg: err.message }));
                btn.disabled = false;
                btn.textContent = t("restoreSubmitBtn");
            }
        });
    });
}

function subscribeToJob(initialJob) {
    if (state.jobEventSource) {
        try { state.jobEventSource.close(); } catch {}
        state.jobEventSource = null;
    }
    state.activeJob = initialJob;
    render();

    if (!initialJob || initialJob.status !== "running") return;

    try {
        const es = new EventSource(`/api/jobs/${encodeURIComponent(initialJob.id)}/stream`);
        state.jobEventSource = es;
        es.onmessage = (ev) => {
            try {
                const job = JSON.parse(ev.data);
                state.activeJob = job;
                render();
                if (job.status !== "running") {
                    es.close();
                    state.jobEventSource = null;
                    if (job.status === "done") {
                        showToast(job.type === "backup" ? t("backupDoneToast") : t("restoreDoneToast"));
                        refreshStatus({ selectFirstIfEmpty: false });
                    } else {
                        showToast(t("jobFailedToast", { msg: job.error || t("unknownErr") }));
                    }
                }
            } catch {}
        };
        es.onerror = () => {
            es.close();
            state.jobEventSource = null;
            pollJobUntilDone(initialJob.id);
        };
    } catch {
        pollJobUntilDone(initialJob.id);
    }
}

async function pollJobUntilDone(jobId) {
    for (let i = 0; i < 600; i++) {
        await new Promise((r) => setTimeout(r, 300));
        try {
            const res = await api("GET", `/api/jobs/${encodeURIComponent(jobId)}`);
            state.activeJob = res.job;
            render();
            if (res.job.status !== "running") {
                if (res.job.status === "done") {
                    showToast(res.job.type === "backup" ? t("backupDoneToast") : t("restoreDoneToast"));
                    refreshStatus({ selectFirstIfEmpty: false });
                }
                return;
            }
        } catch {
            return;
        }
    }
}

function renderJobPanel() {
    const j = state.activeJob;
    if (!j) return "";
    const statusBadge = j.status === "running"
        ? `<span class="badge badge-primary">${escapeHtml(t("jobRunning", { p: j.percentDone }))}</span>`
        : j.status === "done"
            ? `<span class="badge badge-ok">${escapeHtml(t("jobDone"))}</span>`
            : `<span class="badge badge-danger">${escapeHtml(t("jobFailed"))}</span>`;
    const restoredList = Array.isArray(j.extra?.restoredFiles) ? j.extra.restoredFiles : [];
    return `
      <div class="card" id="live-job-card" aria-label="${escapeHtml(t("liveJobAria"))}">
        <div class="card-header">
          <h3 class="card-title">${escapeHtml(t("jobProgressTitle", { detail: j.detail }))}</h3>
          <div class="flex-row">
            ${statusBadge}
            ${j.status !== "running" ? `<button type="button" class="btn btn-sm" id="btn-dismiss-job">${escapeHtml(t("dismissBtn"))}</button>` : ""}
          </div>
        </div>
        <div class="progress-wrap" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(j.percentDone)}">
          <div class="progress-fill" style="width:${Math.min(100, Math.max(0, j.percentDone))}%"></div>
        </div>
        <div class="flex-row muted" style="justify-content:space-between;margin-bottom:8px;">
          <span>${t("jobStatsLine", { p: j.percentDone, done: j.filesDone, total: j.totalFiles || j.filesDone, bDone: formatBytes(j.bytesDone), bTotal: formatBytes(j.totalBytes || j.bytesDone) })}</span>
          <span>${escapeHtml(t("jobElapsed", { sec: j.secondsElapsed }))} ${j.summary?.snapshot_id ? `· ${escapeHtml(t("snapIdShort"))} <code class="mono">${escapeHtml(String(j.summary.snapshot_id).slice(0, 12))}</code>` : ""}</span>
        </div>
        ${j.currentFiles?.length ? `<div class="muted mono" style="margin-bottom:8px;">${escapeHtml(t("currentFile", { file: j.currentFiles[0] }))}</div>` : ""}
        ${j.error ? `<div class="alert alert-danger">${escapeHtml(j.error)}</div>` : ""}
        ${restoredList.length ? `
          <div class="alert">
            <strong>${escapeHtml(t("restoredFilesTitle", { path: j.extra.targetPath }))}</strong>
            <div class="mono" style="font-size:12px;margin-top:6px;max-height:110px;overflow-y:auto;">
              ${restoredList.filter((f) => !f.isDir).map((f) => `${escapeHtml(f.path)} (${formatBytes(f.size)})`).join("<br>") || escapeHtml(t("dirCreatedFallback"))}
            </div>
          </div>
        ` : ""}
        ${j.logs?.length ? `<div class="log-box">${escapeHtml(j.logs.slice(-25).join("\n"))}</div>` : ""}
      </div>
    `;
}

function renderBackupTab(repo) {
    const profiles = state.status?.profiles || [];
    const history = state.status?.history || [];
    return `
      ${renderJobPanel()}
      <div class="grid-2">
        <div class="card">
          <div class="card-header">
            <h3 class="card-title">${escapeHtml(t("dirBackupTitle"))}</h3>
          </div>
          ${!repo ? `<div class="alert alert-warn">${escapeHtml(t("noRepoAlert"))}</div>` : (!repo.unlocked ? `
            <div class="alert alert-warn">
              ${t("lockedRepoAlert", { path: escapeHtml(repo.path) })}
              <button type="button" class="btn btn-sm btn-primary" id="btn-inline-unlock" style="margin-left:8px;">${escapeHtml(t("enterPwUnlockBtn"))}</button>
            </div>
          ` : "")}
          <form id="backup-form" novalidate>
            <div class="form-row">
              <label class="form-label" for="backup-source-input">${escapeHtml(t("sourcePathLabel"))}</label>
              <div class="input-group">
                <input type="text" id="backup-source-input" class="input mono" value="${escapeHtml(state.backupSource)}" placeholder="/path/to/folder" aria-label="${escapeHtml(t("sourcePathAria"))}" />
                <button type="button" class="btn" id="btn-browse-source">${escapeHtml(t("browseBtn"))}</button>
                <button type="button" class="btn btn-secondary" id="btn-create-sample" aria-label="${escapeHtml(t("sampleDirAria"))}" title="${escapeHtml(t("sampleDirTitle"))}">${escapeHtml(t("sampleDirBtn"))}</button>
              </div>
            </div>
            <div class="form-row">
              <label class="form-label" for="backup-tags-input">${escapeHtml(t("tagsLabel"))}</label>
              <input type="text" id="backup-tags-input" class="input" value="${escapeHtml(state.backupTags)}" placeholder="${escapeHtml(t("tagsPh"))}" aria-label="${escapeHtml(t("tagsAria"))}" />
            </div>
            <div class="form-row">
              <label class="form-label" for="backup-excludes-input">${escapeHtml(t("excludesLabel"))}</label>
              <input type="text" id="backup-excludes-input" class="input mono" value="${escapeHtml(state.backupExcludes)}" placeholder=".git, node_modules, *.tmp" aria-label="${escapeHtml(t("excludesAria"))}" />
            </div>
            <div class="flex-row">
              <button type="submit" class="btn btn-primary" id="btn-start-backup" aria-label="${escapeHtml(t("startBackupBtn"))}">${escapeHtml(t("startBackupBtn"))}</button>
              <button type="button" class="btn btn-secondary" id="btn-dry-run-backup" aria-label="${escapeHtml(t("dryRunAria"))}">${escapeHtml(t("dryRunBtn"))}</button>
              <button type="button" class="btn" id="btn-save-profile" aria-label="${escapeHtml(t("saveProfileAria"))}">${escapeHtml(t("saveProfileBtn"))}</button>
            </div>
          </form>
        </div>

        <div class="card">
          <div class="card-header">
            <h3 class="card-title">${escapeHtml(t("savedProfilesTitle"))}</h3>
            <span class="badge">${profiles.length}</span>
          </div>
          ${profiles.length === 0
            ? `<p class="muted">${escapeHtml(t("noProfilesHint"))}</p>`
            : profiles.map((p) => `
              <div class="file-row">
                <div>
                  <div><strong>${escapeHtml(p.name)}</strong> ${(p.tags || []).map((tg) => `<span class="badge badge-primary">#${escapeHtml(tg)}</span>`).join(" ")}</div>
                  <div class="muted mono">${escapeHtml(p.sourcePath)} -> ${escapeHtml(p.repoPath)}</div>
                </div>
                <div class="flex-row">
                  <button type="button" class="btn btn-sm btn-primary" data-run-profile="${escapeHtml(p.id)}">${escapeHtml(t("runBtn"))}</button>
                  <button type="button" class="btn btn-sm" data-del-profile="${escapeHtml(p.id)}">${escapeHtml(t("deleteBtn"))}</button>
                </div>
              </div>
            `).join("")}
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title">${escapeHtml(t("recentHistoryTitle"))}</h3>
        </div>
        ${history.length === 0 ? `<p class="muted">${escapeHtml(t("noHistoryHint"))}</p>` : `
          <div class="table-wrap">
            <table>
              <thead><tr><th>${escapeHtml(t("colTime"))}</th><th>${escapeHtml(t("colType"))}</th><th>${escapeHtml(t("colDetail"))}</th><th>${escapeHtml(t("colStatus"))}</th></tr></thead>
              <tbody>
                ${history.slice(0, 12).map((h) => `
                  <tr>
                    <td class="mono" style="font-size:12px;">${escapeHtml(formatTime(h.startedAt))}</td>
                    <td><span class="badge">${escapeHtml(h.type)}</span></td>
                    <td>${escapeHtml(h.detail)}</td>
                    <td>${h.status === "done" ? `<span class="badge badge-ok">${escapeHtml(t("statusOk"))}</span>` : `<span class="badge badge-danger" title="${escapeHtml(h.error || "")}">${escapeHtml(t("statusFail"))}</span>`}</td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        `}
      </div>
    `;
}

function renderLockedNotice(repo) {
    if (!repo) {
        return `<div class="card"><div class="flex-row"><span class="muted">${escapeHtml(t("needRepoNotice"))}</span><button type="button" class="btn btn-sm btn-primary" id="btn-tab-init">${escapeHtml(t("initSubmitBtn"))}</button></div></div>`;
    }
    return `<div class="card"><div class="flex-row"><span class="muted">${t("lockedNotice", { path: escapeHtml(repo.path) })}</span><button type="button" class="btn btn-sm btn-primary" id="btn-inline-unlock">${escapeHtml(t("enterPwUnlockBtn"))}</button></div></div>`;
}

function renderSnapshotsTab(repo) {
    if (!repo || !repo.unlocked) {
        return renderLockedNotice(repo);
    }
    const q = state.snapshotFilter.trim().toLowerCase();
    const filteredNodes = q
        ? state.snapshotNodes.filter((n) => String(n.path || "").toLowerCase().includes(q))
        : state.snapshotNodes;

    return `
      ${renderJobPanel()}
      <div class="split-browser">
        <div class="card" style="margin-bottom:0;">
          <div class="card-header">
            <h3 class="card-title">${escapeHtml(t("snapListTitle", { n: state.snapshots.length }))}</h3>
            <button type="button" class="btn btn-sm" id="btn-refresh-snaps" aria-label="${escapeHtml(t("refreshSnapsAria"))}">${escapeHtml(t("refreshBtn"))}</button>
          </div>
          ${state.snapshots.length === 0 ? `<p class="muted">${escapeHtml(t("noSnapsHint"))}</p>` : `
            <div style="max-height:520px;overflow-y:auto;">
              ${state.snapshots.map((s) => {
                  const sid = s.short_id || String(s.id || "").slice(0, 8);
                  const active = state.selectedSnapshotId === s.id || state.selectedSnapshotId === sid;
                  return `
                    <div class="repo-card ${active ? "active" : ""}" style="margin-bottom:8px;" data-snap-id="${escapeHtml(s.id)}">
                      <div class="repo-card-top">
                        <span class="mono">${escapeHtml(sid)}</span>
                        <span class="muted">${escapeHtml(formatTime(s.time))}</span>
                      </div>
                      <div class="repo-path">${escapeHtml((s.paths || []).join(", "))}</div>
                      <div class="flex-row" style="margin-top:6px;">
                        ${(s.tags || []).map((tg) => `<span class="badge badge-primary">#${escapeHtml(tg)}</span>`).join("")}
                        <button type="button" class="btn btn-sm" data-browse-snap="${escapeHtml(s.id)}" aria-label="${escapeHtml(t("browseSnapAria", { id: sid }))}">${escapeHtml(t("browseFilesBtn"))}</button>
                        <button type="button" class="btn btn-sm btn-primary" data-restore-snap="${escapeHtml(s.id)}" aria-label="${escapeHtml(t("restoreSnapAria", { id: sid }))}">${escapeHtml(t("fullRestoreBtn"))}</button>
                      </div>
                    </div>
                  `;
              }).join("")}
            </div>
          `}
        </div>

        <div class="card" style="margin-bottom:0;">
          <div class="card-header">
            <h3 class="card-title">${escapeHtml(t("snapFilesTitle"))} ${state.selectedSnapshotId ? `· ${escapeHtml(state.selectedSnapshotId.slice(0, 8))}` : ""}</h3>
            <input type="search" id="snap-file-filter" class="input" style="max-width:240px;" value="${escapeHtml(state.snapshotFilter)}" placeholder="${escapeHtml(t("filterFilesPh"))}" aria-label="${escapeHtml(t("filterFilesAria"))}" />
          </div>
          ${!state.selectedSnapshotId
            ? `<p class="muted">${escapeHtml(t("selectSnapHint"))}</p>`
            : (filteredNodes.length === 0
                ? `<p class="muted">${escapeHtml(t("noMatchFiles"))}</p>`
                : `
                  <div style="max-height:520px;overflow-y:auto;">
                    ${filteredNodes.map((n) => `
                      <div class="file-row">
                        <div style="min-width:0;flex:1;">
                          <div class="file-path">${escapeHtml(n.path)}${n.type === "dir" ? "/" : ""}</div>
                          <div class="muted">${n.type === "dir" ? escapeHtml(t("dirLabel")) : formatBytes(n.size)} · ${escapeHtml(n.mode)} · ${escapeHtml(formatTime(n.mtime))}</div>
                        </div>
                        <button type="button" class="btn btn-sm btn-primary" data-restore-file="${escapeHtml(n.path)}" aria-label="${escapeHtml(t("restoreFileAria", { name: n.name }))}">${escapeHtml(t("restoreBtn"))}</button>
                      </div>
                    `).join("")}
                  </div>
                `)}
        </div>
      </div>
    `;
}

function renderDiffTab(repo) {
    if (!repo || !repo.unlocked) {
        return renderLockedNotice(repo);
    }
    const opts = state.snapshots.map((s) => {
        const sid = s.short_id || String(s.id).slice(0, 8);
        return `<option value="${escapeHtml(s.id)}">${escapeHtml(sid)} · ${escapeHtml(formatTime(s.time))} · ${escapeHtml((s.paths || []).join(","))}</option>`;
    }).join("");

    return `
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">${escapeHtml(t("diffTitle"))}</h3>
        </div>
        ${state.snapshots.length < 2
          ? `<p class="muted">${escapeHtml(t("needTwoSnaps", { n: state.snapshots.length }))}</p>`
          : `
            <div class="grid-2" style="margin-bottom:12px;">
              <div>
                <label class="form-label" for="diff-snap-a">${escapeHtml(t("baseSnapA"))}</label>
                <select id="diff-snap-a" class="select">${opts}</select>
              </div>
              <div>
                <label class="form-label" for="diff-snap-b">${escapeHtml(t("targetSnapB"))}</label>
                <select id="diff-snap-b" class="select">${opts}</select>
              </div>
            </div>
            <button type="button" class="btn btn-primary" id="btn-run-diff" aria-label="${escapeHtml(t("startDiffAria"))}">${escapeHtml(t("startDiffBtn"))}</button>
          `}
      </div>
      ${state.diffResult ? `
        <div class="card">
          <div class="card-header">
            <h3 class="card-title">${escapeHtml(t("diffResultTitle", { n: state.diffResult.changes.length }))}</h3>
            ${state.diffResult.statistics ? `<span class="badge badge-primary">${escapeHtml(t("diffStatsBadge", { add: state.diffResult.statistics.added?.files || 0, rem: state.diffResult.statistics.removed?.files || 0 }))}</span>` : ""}
          </div>
          ${state.diffResult.changes.length === 0 ? `<p class="muted">${escapeHtml(t("noDiffChanges"))}</p>` : `
            <div style="max-height:420px;overflow-y:auto;">
              ${state.diffResult.changes.map((c) => {
                  const cls = c.modifier === "+" ? "diff-add" : (c.modifier === "-" ? "diff-del" : "diff-mod");
                  return `<div class="file-row"><span class="mono ${cls}">[${escapeHtml(c.modifier)}]</span><span class="file-path" style="flex:1;">${escapeHtml(c.path)}</span></div>`;
              }).join("")}
            </div>
          `}
        </div>
      ` : ""}
    `;
}

function renderPruneTab(repo) {
    if (!repo || !repo.unlocked) {
        return renderLockedNotice(repo);
    }
    return `
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">${escapeHtml(t("pruneTitle"))}</h3>
        </div>
        <div class="grid-2">
          <div class="form-row">
            <label class="form-label" for="keep-last">${escapeHtml(t("keepLastLabel"))}</label>
            <input type="number" min="0" id="keep-last" class="input" value="5" />
          </div>
          <div class="form-row">
            <label class="form-label" for="keep-daily">${escapeHtml(t("keepDailyLabel"))}</label>
            <input type="number" min="0" id="keep-daily" class="input" value="7" />
          </div>
          <div class="form-row">
            <label class="form-label" for="keep-weekly">${escapeHtml(t("keepWeeklyLabel"))}</label>
            <input type="number" min="0" id="keep-weekly" class="input" value="4" />
          </div>
          <div class="form-row">
            <label class="form-label" for="keep-monthly">${escapeHtml(t("keepMonthlyLabel"))}</label>
            <input type="number" min="0" id="keep-monthly" class="input" value="0" />
          </div>
        </div>
        <div class="flex-row" style="margin-top:8px;">
          <button type="button" class="btn btn-secondary" id="btn-prune-dry" aria-label="${escapeHtml(t("pruneDryAria"))}">${escapeHtml(t("pruneDryBtn"))}</button>
          <button type="button" class="btn btn-danger" id="btn-prune-exec" aria-label="${escapeHtml(t("pruneExecAria"))}">${escapeHtml(t("pruneExecBtn"))}</button>
        </div>
      </div>
      ${state.pruneResult ? `
        <div class="card">
          <div class="card-header">
            <h3 class="card-title">${escapeHtml(state.pruneResult.dryRun ? t("pruneDryTitle") : t("pruneExecTitle"))}</h3>
          </div>
          <div class="log-box">${escapeHtml(JSON.stringify(state.pruneResult.groups, null, 2))}</div>
        </div>
      ` : ""}
    `;
}

function renderStatsTab(repo) {
    if (!repo || !repo.unlocked) {
        return renderLockedNotice(repo);
    }
    const st = state.statsResult;
    return `
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">${escapeHtml(t("statsTitle"))}</h3>
          <div class="flex-row">
            <button type="button" class="btn btn-primary" id="btn-load-stats" aria-label="${escapeHtml(t("calcStatsAria"))}">${escapeHtml(t("calcStatsBtn"))}</button>
            <button type="button" class="btn btn-secondary" id="btn-run-check" aria-label="${escapeHtml(t("runCheckAria"))}">${escapeHtml(t("runCheckBtn"))}</button>
          </div>
        </div>
        ${!st ? `<p class="muted">${escapeHtml(t("statsHint"))}</p>` : `
          <div class="stats-row">
            <div class="stat-box"><div class="stat-val">${formatBytes(st.logicalBytes)}</div><div class="stat-lbl">${escapeHtml(t("logicalSize"))}</div></div>
            <div class="stat-box"><div class="stat-val">${formatBytes(st.rawBytes)}</div><div class="stat-lbl">${escapeHtml(t("rawSize"))}</div></div>
            <div class="stat-box"><div class="stat-val">${formatBytes(st.savedBytes)}</div><div class="stat-lbl">${escapeHtml(t("savedSpace"))}</div></div>
            <div class="stat-box"><div class="stat-val">${st.dedupRatio}x</div><div class="stat-lbl">${escapeHtml(t("dedupRatio"))}</div></div>
          </div>
          ${st.checkResult ? `
            <div class="alert ${st.checkResult.ok ? "" : "alert-danger"}">
              <strong>${escapeHtml(st.checkResult.ok ? t("checkPass") : t("checkFail"))}</strong>
              ${st.checkResult.output ? `<div class="log-box" style="margin-top:8px;">${escapeHtml(st.checkResult.output)}</div>` : ""}
            </div>
          ` : ""}
        `}
      </div>
    `;
}

function render() {
    const st = state.status;
    if (!st) {
        appEl.innerHTML = `<div style="padding:32px;text-align:center;" class="muted">${escapeHtml(t("connecting"))}</div>`;
        return;
    }
    const repo = getActiveRepo();
    const verMatch = String(st.version || "").match(/restic\s+([\d.]+)/i);
    const shortVer = verMatch ? `v${verMatch[1]}` : "v0.20.0";
    appEl.innerHTML = `
      <header class="topbar">
        <div class="brand">
          <img src="/restic-icon.svg" alt="Restic" />
          <span>Restic</span>
          <span class="muted mono" style="font-weight:500;">${escapeHtml(shortVer)}</span>
        </div>
        <div class="topbar-right">
          ${repo ? `<span class="badge ${repo.unlocked ? "badge-ok" : "badge-warn"}">${escapeHtml(repo.unlocked ? t("unlocked") : t("locked"))} · ${escapeHtml(repo.name)}</span>` : ""}
          <button type="button" class="btn btn-sm" id="btn-toggle-lang" aria-label="${escapeHtml(t("langBtnAria"))}" title="${escapeHtml(t("langBtnAria"))}">${escapeHtml(t("langBtn"))}</button>
          <button type="button" class="btn btn-sm" id="btn-toggle-theme" aria-label="${escapeHtml(t("toggleThemeAria"))}">${escapeHtml(state.theme === "dark" ? t("lightTheme") : t("darkTheme"))}</button>
        </div>
      </header>
      <div class="layout">
        <aside class="sidebar" aria-label="${escapeHtml(t("sidebarAria"))}">
          <div class="sidebar-section">
            <div class="sidebar-title"><span>${escapeHtml(t("reposTitle"))}</span><span>${st.repos.length}</span></div>
            <div class="flex-row">
              <button type="button" class="btn btn-primary btn-sm" style="flex:1;" id="btn-init-repo" aria-label="${escapeHtml(t("initRepoBtnAria"))}">${escapeHtml(t("initRepoBtn"))}</button>
              <button type="button" class="btn btn-sm" id="btn-open-repo" aria-label="${escapeHtml(t("openRepoBtnAria"))}">${escapeHtml(t("openRepoBtn"))}</button>
            </div>
          </div>
          <div class="repo-list">
            ${st.repos.length === 0 ? `<div class="muted" style="padding:10px;">${escapeHtml(t("noReposHint"))}</div>` : st.repos.map((r) => `
              <div class="repo-card ${r.path === state.activeRepoPath ? "active" : ""}" data-select-repo="${escapeHtml(r.path)}">
                <div class="repo-card-top">
                  <span>${escapeHtml(r.name)}</span>
                  <span class="badge ${r.unlocked ? "badge-ok" : "badge-warn"}">${escapeHtml(r.unlocked ? t("unlocked") : t("notUnlocked"))}</span>
                </div>
                <div class="repo-path">${escapeHtml(r.path)}</div>
                <div class="repo-actions">
                  ${r.unlocked
                    ? `<button type="button" class="btn btn-sm" data-lock-repo="${escapeHtml(r.path)}">${escapeHtml(t("lockBtn"))}</button>`
                    : `<button type="button" class="btn btn-sm btn-primary" data-unlock-repo="${escapeHtml(r.path)}">${escapeHtml(t("unlockBtn"))}</button>`}
                  <button type="button" class="btn btn-sm" data-remove-repo="${escapeHtml(r.path)}">${escapeHtml(t("removeBtn"))}</button>
                </div>
              </div>
            `).join("")}
          </div>
        </aside>

        <main class="main-area">
          <nav class="tabs" role="tablist" aria-label="${escapeHtml(t("navAria"))}">
            <button type="button" role="tab" class="tab-btn ${state.activeTab === "backup" ? "active" : ""}" data-tab="backup" aria-selected="${state.activeTab === "backup"}">${escapeHtml(t("tabBackup"))}</button>
            <button type="button" role="tab" class="tab-btn ${state.activeTab === "snapshots" ? "active" : ""}" data-tab="snapshots" aria-selected="${state.activeTab === "snapshots"}">${escapeHtml(t("tabSnapshots", { n: state.snapshots.length }))}</button>
            <button type="button" role="tab" class="tab-btn ${state.activeTab === "diff" ? "active" : ""}" data-tab="diff" aria-selected="${state.activeTab === "diff"}">${escapeHtml(t("tabDiff"))}</button>
            <button type="button" role="tab" class="tab-btn ${state.activeTab === "prune" ? "active" : ""}" data-tab="prune" aria-selected="${state.activeTab === "prune"}">${escapeHtml(t("tabPrune"))}</button>
            <button type="button" role="tab" class="tab-btn ${state.activeTab === "stats" ? "active" : ""}" data-tab="stats" aria-selected="${state.activeTab === "stats"}">${escapeHtml(t("tabStats"))}</button>
          </nav>
          <div class="content">
            ${state.activeTab === "backup" ? renderBackupTab(repo) : ""}
            ${state.activeTab === "snapshots" ? renderSnapshotsTab(repo) : ""}
            ${state.activeTab === "diff" ? renderDiffTab(repo) : ""}
            ${state.activeTab === "prune" ? renderPruneTab(repo) : ""}
            ${state.activeTab === "stats" ? renderStatsTab(repo) : ""}
          </div>
        </main>
      </div>
    `;
    bindEvents();
}

function bindEvents() {
    document.getElementById("btn-toggle-lang")?.addEventListener("click", () => {
        setLang(state.lang === "zh" ? "en" : "zh");
    });

    document.getElementById("btn-toggle-theme")?.addEventListener("click", async () => {
        const next = state.theme === "dark" ? "light" : "dark";
        state.theme = next;
        document.documentElement.setAttribute("data-theme", next);
        await api("POST", "/api/prefs", { theme: next }).catch(() => {});
        render();
    });

    document.getElementById("btn-init-repo")?.addEventListener("click", () => openInitRepoModal());
    document.getElementById("btn-tab-init")?.addEventListener("click", () => openInitRepoModal());
    document.getElementById("btn-open-repo")?.addEventListener("click", () => openUnlockRepoModal(""));
    document.getElementById("btn-dismiss-job")?.addEventListener("click", () => {
        state.activeJob = null;
        render();
    });

    for (const el of document.querySelectorAll("[data-select-repo]")) {
        el.addEventListener("click", (e) => {
            if (e.target.closest("button")) return;
            state.activeRepoPath = el.getAttribute("data-select-repo");
            state.selectedSnapshotId = "";
            state.snapshotNodes = [];
            state.diffResult = null;
            state.statsResult = null;
            render();
            loadSnapshots().catch(() => {});
        });
    }
    for (const btn of document.querySelectorAll("[data-unlock-repo]")) {
        btn.addEventListener("click", () => openUnlockRepoModal(btn.getAttribute("data-unlock-repo")));
    }
    for (const btn of document.querySelectorAll("[data-lock-repo]")) {
        btn.addEventListener("click", async () => {
            try {
                const p = btn.getAttribute("data-lock-repo");
                await api("POST", "/api/repos/lock", { repoPath: p });
                state.snapshots = [];
                state.snapshotNodes = [];
                showToast(t("lockedToast"));
                await refreshStatus({ selectFirstIfEmpty: false });
            } catch (err) {
                showToast(t("lockFailToast", { msg: err.message }));
            }
        });
    }
    for (const btn of document.querySelectorAll("[data-remove-repo]")) {
        btn.addEventListener("click", async () => {
            try {
                const p = btn.getAttribute("data-remove-repo");
                await api("DELETE", "/api/repos", { repoPath: p });
                showToast(t("removedToast"));
                await refreshStatus();
            } catch (err) {
                showToast(t("removeFailToast", { msg: err.message }));
            }
        });
    }

    for (const tb of document.querySelectorAll("[data-tab]")) {
        tb.addEventListener("click", () => {
            state.activeTab = tb.getAttribute("data-tab");
            render();
            if (state.activeTab === "snapshots" || state.activeTab === "diff") {
                loadSnapshots().catch(() => {});
            }
        });
    }

    // Backup tab handlers
    document.getElementById("btn-inline-unlock")?.addEventListener("click", () => openUnlockRepoModal(state.activeRepoPath));
    document.getElementById("btn-create-sample")?.addEventListener("click", async () => {
        try {
            const res = await api("POST", "/api/fs/create-sample", { path: state.status?.defaultPaths?.sampleSource });
            state.backupSource = res.path;
            showToast(t("sampleCreatedToast", { path: res.path }));
            render();
        } catch (err) {
            showToast(t("sampleFailToast", { msg: err.message }));
        }
    });
    document.getElementById("btn-browse-source")?.addEventListener("click", () => {
        openDirPickerModal({
            title: t("pickSourceDir"),
            initialPath: state.backupSource,
            onSelect: (chosen) => {
                state.backupSource = chosen;
                render();
            }
        });
    });

    const srcInp = document.getElementById("backup-source-input");
    const tagsInp = document.getElementById("backup-tags-input");
    const exInp = document.getElementById("backup-excludes-input");
    srcInp?.addEventListener("input", () => { state.backupSource = srcInp.value; });
    tagsInp?.addEventListener("input", () => { state.backupTags = tagsInp.value; });
    exInp?.addEventListener("input", () => { state.backupExcludes = exInp.value; });

    async function triggerBackup(dryRun = false) {
        const repo = getActiveRepo();
        if (!repo) {
            showToast(t("needRepoToast"));
            openInitRepoModal();
            return;
        }
        if (!repo.unlocked) {
            showToast(t("needUnlockToast"));
            openUnlockRepoModal(repo.path);
            return;
        }
        const sourcePath = (srcInp?.value || state.backupSource || "").trim();
        if (!sourcePath) {
            showToast(t("needSourceToast"));
            srcInp?.focus();
            return;
        }
        const tags = (tagsInp?.value || "").split(",").map((s) => s.trim()).filter(Boolean);
        const excludes = (exInp?.value || "").split(",").map((s) => s.trim()).filter(Boolean);
        try {
            const res = await api("POST", "/api/backup", { repoPath: repo.path, sourcePath, tags, excludes, dryRun });
            subscribeToJob(res.job);
            showToast(dryRun ? t("dryRunStartedToast") : t("backupStartedToast"));
        } catch (err) {
            showToast(t("backupStartFailToast", { msg: err.message }));
        }
    }

    document.getElementById("backup-form")?.addEventListener("submit", (e) => {
        e.preventDefault();
        triggerBackup(false);
    });
    document.getElementById("btn-dry-run-backup")?.addEventListener("click", () => triggerBackup(true));
    document.getElementById("btn-save-profile")?.addEventListener("click", async () => {
        const repo = getActiveRepo();
        if (!repo) {
            showToast(t("needRepoToast"));
            openInitRepoModal();
            return;
        }
        const sourcePath = (srcInp?.value || state.backupSource || "").trim();
        if (!sourcePath) { showToast(t("needSourceForProfile")); srcInp?.focus(); return; }
        try {
            const baseName = sourcePath.split("/").filter(Boolean).pop() || t("profileDefaultPrefix");
            const name = t("profileNameSuffix", { name: baseName });
            const tags = (tagsInp?.value || "").split(",").map((s) => s.trim()).filter(Boolean);
            const excludes = (exInp?.value || "").split(",").map((s) => s.trim()).filter(Boolean);
            await api("POST", "/api/profiles", { name, repoPath: repo.path, sourcePath, tags, excludes });
            showToast(t("profileSavedToast", { name }));
            await refreshStatus({ selectFirstIfEmpty: false });
        } catch (err) {
            showToast(t("profileSaveFailToast", { msg: err.message }));
        }
    });

    for (const btn of document.querySelectorAll("[data-run-profile]")) {
        btn.addEventListener("click", async () => {
            const id = btn.getAttribute("data-run-profile");
            const p = (state.status?.profiles || []).find((x) => x.id === id);
            if (!p) return;
            state.activeRepoPath = p.repoPath;
            state.backupSource = p.sourcePath;
            state.backupTags = (p.tags || []).join(", ");
            state.backupExcludes = (p.excludes || []).join(", ");
            const targetRepo = (state.status?.repos || []).find((r) => r.path === p.repoPath);
            if (targetRepo && !targetRepo.unlocked) {
                showToast(t("profileRepoLockedToast"));
                openUnlockRepoModal(p.repoPath);
                return;
            }
            try {
                const res = await api("POST", "/api/backup", {
                    repoPath: p.repoPath,
                    sourcePath: p.sourcePath,
                    tags: p.tags,
                    excludes: p.excludes
                });
                subscribeToJob(res.job);
            } catch (err) {
                showToast(t("profileRunFailToast", { msg: err.message }));
            }
        });
    }
    for (const btn of document.querySelectorAll("[data-del-profile]")) {
        btn.addEventListener("click", async () => {
            try {
                await api("DELETE", `/api/profiles/${encodeURIComponent(btn.getAttribute("data-del-profile"))}`);
                showToast(t("profileDeletedToast"));
                await refreshStatus({ selectFirstIfEmpty: false });
            } catch (err) {
                showToast(t("profileDeleteFailToast", { msg: err.message }));
            }
        });
    }

    // Snapshots tab handlers
    document.getElementById("btn-refresh-snaps")?.addEventListener("click", async () => {
        try {
            await loadSnapshots({ forceRender: true });
            showToast(t("snapsRefreshedToast"));
        } catch (err) {
            showToast(t("refreshFailToast", { msg: err.message }));
        }
    });
    for (const b of document.querySelectorAll("[data-browse-snap]")) {
        b.addEventListener("click", () => loadSnapshotFiles(b.getAttribute("data-browse-snap")));
    }
    for (const b of document.querySelectorAll("[data-restore-snap]")) {
        b.addEventListener("click", () => openRestoreModal(b.getAttribute("data-restore-snap"), ""));
    }
    for (const b of document.querySelectorAll("[data-restore-file]")) {
        b.addEventListener("click", () => openRestoreModal(state.selectedSnapshotId, b.getAttribute("data-restore-file")));
    }
    const filterInp = document.getElementById("snap-file-filter");
    filterInp?.addEventListener("input", () => {
        state.snapshotFilter = filterInp.value;
        render();
        const f2 = document.getElementById("snap-file-filter");
        if (f2) { f2.focus(); f2.selectionStart = f2.selectionEnd = f2.value.length; }
    });

    // Diff tab handlers
    const diffA = document.getElementById("diff-snap-a");
    const diffB = document.getElementById("diff-snap-b");
    if (diffA && diffB && state.snapshots.length >= 2) {
        if (state.diffSnapA && state.snapshots.some((s) => s.id === state.diffSnapA)) {
            diffA.value = state.diffSnapA;
        } else {
            diffA.selectedIndex = 1;
            state.diffSnapA = diffA.value;
        }
        if (state.diffSnapB && state.snapshots.some((s) => s.id === state.diffSnapB)) {
            diffB.value = state.diffSnapB;
        } else {
            diffB.selectedIndex = 0;
            state.diffSnapB = diffB.value;
        }
        diffA.addEventListener("change", () => { state.diffSnapA = diffA.value; });
        diffB.addEventListener("change", () => { state.diffSnapB = diffB.value; });
    }
    const runDiffBtn = document.getElementById("btn-run-diff");
    runDiffBtn?.addEventListener("click", async () => {
        const repo = getActiveRepo();
        if (!repo) return;
        runDiffBtn.disabled = true;
        runDiffBtn.textContent = t("diffingBtn");
        try {
            const res = await api("POST", "/api/diff", {
                repoPath: repo.path,
                snapshotA: diffA.value,
                snapshotB: diffB.value
            });
            state.diffResult = res;
            render();
        } catch (err) {
            showToast(t("diffFailToast", { msg: err.message }));
            runDiffBtn.disabled = false;
            runDiffBtn.textContent = t("startDiffBtn");
        }
    });

    // Prune tab handlers
    async function runForget(dryRun) {
        const repo = getActiveRepo();
        if (!repo) return;
        const btn = document.getElementById(dryRun ? "btn-prune-dry" : "btn-prune-exec");
        const origText = btn?.textContent || "";
        if (btn) { btn.disabled = true; btn.textContent = t("runningBtn"); }
        try {
            const res = await api("POST", "/api/forget", {
                repoPath: repo.path,
                keepLast: Number(document.getElementById("keep-last")?.value || 0),
                keepDaily: Number(document.getElementById("keep-daily")?.value || 0),
                keepWeekly: Number(document.getElementById("keep-weekly")?.value || 0),
                keepMonthly: Number(document.getElementById("keep-monthly")?.value || 0),
                prune: !dryRun,
                dryRun
            });
            state.pruneResult = res;
            showToast(dryRun ? t("pruneDryToast") : t("pruneExecToast"));
            if (!dryRun) await loadSnapshots();
            render();
        } catch (err) {
            showToast(t("pruneFailToast", { msg: err.message }));
            if (btn) { btn.disabled = false; btn.textContent = origText; }
        }
    }
    document.getElementById("btn-prune-dry")?.addEventListener("click", () => runForget(true));
    document.getElementById("btn-prune-exec")?.addEventListener("click", () => runForget(false));

    // Stats & Check tab handlers
    async function loadStats(runCheck) {
        const repo = getActiveRepo();
        if (!repo) return;
        const btn = document.getElementById(runCheck ? "btn-run-check" : "btn-load-stats");
        const origText = btn?.textContent || "";
        if (btn) { btn.disabled = true; btn.textContent = runCheck ? t("checkingBtn") : t("calculatingBtn"); }
        showToast(runCheck ? t("checkingToast") : t("calculatingToast"));
        try {
            const res = await api("POST", "/api/stats", { repoPath: repo.path, runCheck });
            state.statsResult = res;
            showToast(runCheck ? (res.checkResult?.ok ? t("checkPass") : t("checkFailToast")) : t("statsDoneToast"));
            render();
        } catch (err) {
            showToast(t("statsFailToast", { msg: err.message }));
            if (btn) { btn.disabled = false; btn.textContent = origText; }
        }
    }
    document.getElementById("btn-load-stats")?.addEventListener("click", () => loadStats(false));
    document.getElementById("btn-run-check")?.addEventListener("click", () => loadStats(true));
}

async function registerAcdeActions() {
    let actionsApi = null;
    try {
        const mod = await import("acde:actions");
        actionsApi = mod.actions || mod.default || mod;
    } catch {
        return;
    }
    if (!actionsApi || typeof actionsApi.handle !== "function") return;

    actionsApi.handle("get_status", async () => {
        try {
            const data = await api("GET", "/api/status");
            return { ok: true, output: data };
        } catch (err) {
            return { error: { code: "status_failed", message: err.message } };
        }
    });

    actionsApi.handle("init_repository", async (args) => {
        try {
            const res = await api("POST", "/api/repos/init", {
                repoPath: args?.repoPath,
                password: args?.password,
                name: args?.name
            });
            state.activeRepoPath = res.repoPath;
            await refreshStatus({ selectFirstIfEmpty: false });
            return { ok: true, output: res };
        } catch (err) {
            return { error: { code: "init_failed", message: err.message } };
        }
    });

    actionsApi.handle("run_backup", async (args) => {
        try {
            const res = await api("POST", "/api/backup", {
                repoPath: args?.repoPath,
                sourcePath: args?.sourcePath,
                password: args?.password,
                tags: args?.tags,
                excludes: args?.excludes,
                dryRun: Boolean(args?.dryRun),
                wait: true
            });
            state.activeJob = res.job;
            await refreshStatus({ selectFirstIfEmpty: false });
            return { ok: true, output: res.job };
        } catch (err) {
            return { error: { code: "backup_failed", message: err.message } };
        }
    });

    actionsApi.handle("list_snapshots", async (args) => {
        try {
            const repoPath = String(args?.repoPath || state.activeRepoPath || "");
            const headers = args?.password ? { "x-restic-password": String(args.password) } : undefined;
            const resp = await fetch(`/api/snapshots?repoPath=${encodeURIComponent(repoPath)}`, { headers, cache: "no-store" });
            const data = await resp.json();
            if (!resp.ok || !data.ok) throw new Error(data.error || `HTTP ${resp.status}`);
            state.snapshots = data.snapshots || [];
            render();
            return { ok: true, output: data };
        } catch (err) {
            return { error: { code: "list_snapshots_failed", message: err.message } };
        }
    });

    actionsApi.handle("browse_snapshot_files", async (args) => {
        try {
            const repoPath = String(args?.repoPath || state.activeRepoPath || "");
            const snapshotId = String(args?.snapshotId || "latest");
            const subPath = args?.subPath ? `&subPath=${encodeURIComponent(String(args.subPath))}` : "";
            const headers = args?.password ? { "x-restic-password": String(args.password) } : undefined;
            const resp = await fetch(`/api/snapshots/${encodeURIComponent(snapshotId)}/ls?repoPath=${encodeURIComponent(repoPath)}${subPath}`, { headers, cache: "no-store" });
            const data = await resp.json();
            if (!resp.ok || !data.ok) throw new Error(data.error || `HTTP ${resp.status}`);
            return { ok: true, output: data };
        } catch (err) {
            return { error: { code: "browse_failed", message: err.message } };
        }
    });

    actionsApi.handle("restore_files", async (args) => {
        try {
            const res = await api("POST", "/api/restore", {
                repoPath: args?.repoPath,
                snapshotId: args?.snapshotId,
                targetPath: args?.targetPath,
                includePath: args?.includePath || "",
                password: args?.password,
                wait: true
            });
            state.activeJob = res.job;
            render();
            return { ok: true, output: res.job };
        } catch (err) {
            return { error: { code: "restore_failed", message: err.message } };
        }
    });

    actionsApi.handle("diff_snapshots", async (args) => {
        try {
            const res = await api("POST", "/api/diff", {
                repoPath: args?.repoPath || state.activeRepoPath,
                snapshotA: args?.snapshotA,
                snapshotB: args?.snapshotB,
                password: args?.password
            });
            state.diffResult = res;
            render();
            return { ok: true, output: res };
        } catch (err) {
            return { error: { code: "diff_failed", message: err.message } };
        }
    });

    actionsApi.handle("get_repo_stats", async (args) => {
        try {
            const res = await api("POST", "/api/stats", {
                repoPath: args?.repoPath || state.activeRepoPath,
                password: args?.password,
                runCheck: Boolean(args?.runCheck)
            });
            state.statsResult = res;
            render();
            return { ok: true, output: res };
        } catch (err) {
            return { error: { code: "stats_failed", message: err.message } };
        }
    });
}

window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeModal();
});

registerAcdeActions();
refreshStatus({ retries: 25 }).catch((err) => {
    appEl.innerHTML = `<div style="padding:32px;text-align:center;"><p class="alert alert-danger">${escapeHtml(t("connectFailed", { msg: err?.message || err }))}</p><button type="button" class="btn btn-primary" onclick="location.reload()">${escapeHtml(t("retry"))}</button></div>`;
});
