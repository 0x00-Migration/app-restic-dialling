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
    // Form state preserved across tab renders
    backupSource: "",
    backupTags: "",
    backupExcludes: ".git, node_modules",
    restoreTarget: ""
};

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
        showToast("请先解锁当前仓库");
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
        showToast(`浏览快照失败：${err.message}`);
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
          <button type="button" class="btn btn-sm" id="modal-close-x" aria-label="关闭对话框">✕</button>
        </div>
        <div class="modal-body" id="modal-body-slot"></div>
        ${footerHtml ? `<div class="modal-footer">${footerHtml}</div>` : ""}
      </div>
    `;
    modalRoot.style.display = "flex";
    modalRoot.querySelector("#modal-close-x").addEventListener("click", closeModal);
    renderBodyFn(modalRoot.querySelector("#modal-body-slot"));
}

async function openDirPickerModal({ title = "选择本地目录", initialPath = "", onSelect }) {
    let currentPath = initialPath || state.status?.dataDir || "/";
    openModal(title, (slot) => {
        slot.innerHTML = `<p class="muted">正在读取目录...</p>`;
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
                <button type="button" class="btn btn-sm" id="dp-data">应用数据目录</button>
                <button type="button" class="btn btn-sm" id="dp-home">用户主目录</button>
                <button type="button" class="btn btn-sm" id="dp-tmp">/tmp</button>
                ${res.parent ? `<button type="button" class="btn btn-sm" id="dp-up">上级目录</button>` : ""}
              </div>
              <div class="input-group" style="margin-bottom:10px;">
                <input type="text" class="input mono" id="dp-path-input" value="${escapeHtml(currentPath)}" aria-label="当前路径" />
                <button type="button" class="btn btn-sm" id="dp-go">前往</button>
                <button type="button" class="btn btn-sm" id="dp-mkdir">新建子目录</button>
              </div>
              <div style="border:1px solid var(--border);border-radius:8px;max-height:280px;overflow-y:auto;">
                ${dirs.length === 0 ? `<div style="padding:14px;" class="muted">（此目录下没有子目录）</div>` : dirs.map((d) => `
                  <div class="file-row">
                    <button type="button" class="btn btn-sm" style="border:none;background:transparent;padding:2px 4px;font-weight:500;" data-dir="${escapeHtml(d.path)}">
                      ${escapeHtml(d.name)}/ ${d.isResticRepo ? '<span class="badge badge-primary">restic 仓库</span>' : ""}
                    </button>
                    <button type="button" class="btn btn-sm" data-pick="${escapeHtml(d.path)}">选用</button>
                  </div>
                `).join("")}
              </div>
              <div style="margin-top:12px;display:flex;justify-content:flex-end;gap:8px;">
                <button type="button" class="btn" id="dp-cancel">取消</button>
                <button type="button" class="btn btn-primary" id="dp-choose-current">选用当前路径</button>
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
                    showToast(`新建目录失败：${err.message}`);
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
            showToast(`读取目录失败：${err.message}`);
        }
    }
    loadDir(currentPath);
}

function openInitRepoModal(draft = {}) {
    const defaultPath = draft.path || state.status?.defaultPaths?.newRepo || state.status?.defaultPaths?.repo || "/tmp/restic-repo";
    const defaultName = draft.name !== undefined ? draft.name : (defaultPath.split("/").filter(Boolean).pop() || "本地备份仓库");
    openModal("初始化新仓库", (slot) => {
        slot.innerHTML = `
          <div class="alert">密码仅保存在当前进程内存中，不会写入磁盘，重启应用后需要重新输入。</div>
          <form id="init-repo-form" novalidate>
            <div class="form-row">
              <label class="form-label" for="init-repo-name">仓库显示名称</label>
              <input type="text" id="init-repo-name" class="input" value="${escapeHtml(defaultName)}" placeholder="例如：本地备份仓库" aria-label="仓库显示名称" />
            </div>
            <div class="form-row">
              <label class="form-label" for="init-repo-path">本地仓库目录路径</label>
              <div class="input-group">
                <input type="text" id="init-repo-path" class="input mono" value="${escapeHtml(defaultPath)}" aria-label="本地仓库目录路径" />
                <button type="button" class="btn" id="init-repo-browse">浏览目录</button>
              </div>
            </div>
            <div class="form-row">
              <label class="form-label" for="init-repo-pw">设置仓库密码</label>
              <input type="password" id="init-repo-pw" class="input" value="${escapeHtml(draft.pw || "")}" placeholder="输入用于 AES-256 加密的仓库密码" aria-label="设置仓库密码" />
            </div>
            <div class="form-row">
              <label class="form-label" for="init-repo-pw2">确认仓库密码</label>
              <input type="password" id="init-repo-pw2" class="input" value="${escapeHtml(draft.pw2 || "")}" placeholder="再次输入仓库密码" aria-label="确认仓库密码" />
            </div>
            <div id="init-repo-status" class="alert" style="display:none"></div>
            <div id="init-repo-err" class="alert alert-danger" style="display:none"></div>
            <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
              <button type="button" class="btn" id="init-repo-cancel">取消</button>
              <button type="submit" class="btn btn-primary" id="init-repo-submit">初始化仓库</button>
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
                title: "选择新仓库存放目录",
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
            if (!repoPath) return showErr("请填写本地仓库目录路径", "init-repo-path");
            if (!pw) return showErr("请输入仓库密码", "init-repo-pw");
            if (!pw2) return showErr("请再次输入确认密码", "init-repo-pw2");
            if (pw !== pw2) return showErr("两次输入的仓库密码不一致", "init-repo-pw2");

            submitting = true;
            const btn = slot.querySelector("#init-repo-submit");
            btn.disabled = true;
            btn.textContent = "初始化中...";
            errEl.style.display = "none";
            stEl.textContent = "正在初始化加密仓库（生成密钥约需 2-4 秒），请稍候...";
            stEl.style.display = "block";
            showToast("正在初始化仓库...");
            try {
                const res = await api("POST", "/api/repos/init", { repoPath, password: pw, name });
                state.activeRepoPath = res.repoPath;
                closeModal();
                showToast(`已初始化并解锁仓库：${res.repoPath}`);
                await refreshStatus({ selectFirstIfEmpty: false });
            } catch (err) {
                submitting = false;
                stEl.style.display = "none";
                errEl.textContent = err.message;
                errEl.style.display = "block";
                showToast(`初始化失败：${err.message}`);
                btn.disabled = false;
                btn.textContent = "初始化仓库";
            }
        }
        slot.querySelector("#init-repo-form").addEventListener("submit", (e) => {
            e.preventDefault();
            submitInit();
        });
    });
}

function openUnlockRepoModal(prefillPath = "") {
    openModal(prefillPath ? "解锁仓库" : "打开已有仓库", (slot) => {
        slot.innerHTML = `
          <form id="unlock-repo-form" novalidate>
            <div class="form-row">
              <label class="form-label" for="unlock-repo-path">本地仓库目录路径</label>
              <div class="input-group">
                <input type="text" id="unlock-repo-path" class="input mono" value="${escapeHtml(prefillPath || state.status?.defaultPaths?.repo || "")}" aria-label="已有仓库目录路径" />
                <button type="button" class="btn" id="unlock-repo-browse">浏览</button>
              </div>
            </div>
            <div class="form-row">
              <label class="form-label" for="unlock-repo-pw">仓库密码（仅内存验证，不落盘）</label>
              <input type="password" id="unlock-repo-pw" class="input" placeholder="输入仓库密码" aria-label="输入仓库密码" />
            </div>
            <div id="unlock-repo-err" class="alert alert-danger" style="display:none"></div>
            <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
              <button type="button" class="btn" id="unlock-repo-cancel">取消</button>
              <button type="submit" class="btn btn-primary" id="unlock-repo-submit">解锁并打开</button>
            </div>
          </form>
        `;
        slot.querySelector("#unlock-repo-cancel").addEventListener("click", closeModal);
        slot.querySelector("#unlock-repo-browse").addEventListener("click", () => {
            openDirPickerModal({
                title: "选择已有 restic 仓库目录",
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
                errEl.textContent = "请填写本地仓库目录路径";
                errEl.style.display = "block";
                slot.querySelector("#unlock-repo-path")?.focus();
                return;
            }
            if (!password) {
                errEl.textContent = "请输入仓库密码";
                errEl.style.display = "block";
                slot.querySelector("#unlock-repo-pw")?.focus();
                return;
            }
            submitting = true;
            const btn = slot.querySelector("#unlock-repo-submit");
            btn.disabled = true;
            btn.textContent = "验证中...";
            errEl.style.display = "none";
            try {
                const res = await api("POST", "/api/repos/open", { repoPath, password });
                state.activeRepoPath = res.repoPath;
                closeModal();
                showToast(`仓库已解锁，共发现 ${res.snapshotCount} 个快照`);
                await refreshStatus({ selectFirstIfEmpty: false });
            } catch (err) {
                submitting = false;
                errEl.textContent = err.message;
                errEl.style.display = "block";
                showToast(`解锁失败：${err.message}`);
                btn.disabled = false;
                btn.textContent = "解锁并打开";
            }
        });
    });
}

function openRestoreModal(snapshotId, includePath = "") {
    const repo = getActiveRepo();
    if (!repo || !repo.unlocked) {
        showToast("请先解锁仓库");
        return;
    }
    const defaultTarget = state.restoreTarget || state.status?.defaultPaths?.restoreTarget || "/tmp/restic-restored";
    openModal(includePath ? `恢复指定文件/目录` : `恢复整个快照`, (slot) => {
        slot.innerHTML = `
          <form id="restore-form" novalidate>
            <div class="form-row">
              <label class="form-label">快照 ID</label>
              <input type="text" class="input mono" value="${escapeHtml(snapshotId)}" readonly />
            </div>
            <div class="form-row">
              <label class="form-label" for="restore-include">恢复范围（留空则恢复整个快照）</label>
              <input type="text" id="restore-include" class="input mono" value="${escapeHtml(includePath)}" placeholder="/path/to/file" aria-label="恢复范围路径" />
            </div>
            <div class="form-row">
              <label class="form-label" for="restore-target">恢复目标目录</label>
              <div class="input-group">
                <input type="text" id="restore-target" class="input mono" value="${escapeHtml(defaultTarget)}" aria-label="恢复目标目录" />
                <button type="button" class="btn" id="restore-browse">浏览</button>
              </div>
            </div>
            <div id="restore-err" class="alert alert-danger" style="display:none"></div>
            <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
              <button type="button" class="btn" id="restore-cancel">取消</button>
              <button type="submit" class="btn btn-primary" id="restore-submit">立即恢复</button>
            </div>
          </form>
        `;
        slot.querySelector("#restore-cancel").addEventListener("click", closeModal);
        slot.querySelector("#restore-browse").addEventListener("click", () => {
            openDirPickerModal({
                title: "选择恢复目标目录",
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
                errEl.textContent = "请输入恢复目标目录";
                errEl.style.display = "block";
                slot.querySelector("#restore-target")?.focus();
                return;
            }
            submitting = true;
            state.restoreTarget = targetPath;
            const btn = slot.querySelector("#restore-submit");
            btn.disabled = true;
            btn.textContent = "启动恢复中...";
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
                showToast("恢复任务已开始，请查看实时进度");
            } catch (err) {
                submitting = false;
                errEl.textContent = err.message;
                errEl.style.display = "block";
                showToast(`恢复失败：${err.message}`);
                btn.disabled = false;
                btn.textContent = "立即恢复";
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
                        showToast(job.type === "backup" ? "备份任务已完成！" : "恢复任务已完成！");
                        refreshStatus({ selectFirstIfEmpty: false });
                    } else {
                        showToast(`任务失败：${job.error || "未知错误"}`);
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
                    showToast(res.job.type === "backup" ? "备份已完成！" : "恢复已完成！");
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
        ? `<span class="badge badge-primary">执行中 ${j.percentDone}%</span>`
        : j.status === "done"
            ? `<span class="badge badge-ok">已完成 100%</span>`
            : `<span class="badge badge-danger">失败</span>`;
    const restoredList = Array.isArray(j.extra?.restoredFiles) ? j.extra.restoredFiles : [];
    return `
      <div class="card" id="live-job-card" aria-label="实时任务进度">
        <div class="card-header">
          <h3 class="card-title">任务进度 · ${escapeHtml(j.detail)}</h3>
          <div class="flex-row">
            ${statusBadge}
            ${j.status !== "running" ? `<button type="button" class="btn btn-sm" id="btn-dismiss-job">收起</button>` : ""}
          </div>
        </div>
        <div class="progress-wrap" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(j.percentDone)}">
          <div class="progress-fill" style="width:${Math.min(100, Math.max(0, j.percentDone))}%"></div>
        </div>
        <div class="flex-row muted" style="justify-content:space-between;margin-bottom:8px;">
          <span>进度：<strong>${j.percentDone}%</strong> · 文件：${j.filesDone} / ${j.totalFiles || j.filesDone} · 数据：${formatBytes(j.bytesDone)} / ${formatBytes(j.totalBytes || j.bytesDone)}</span>
          <span>耗时：${j.secondsElapsed}s ${j.summary?.snapshot_id ? `· 快照 ID: <code class="mono">${escapeHtml(String(j.summary.snapshot_id).slice(0, 12))}</code>` : ""}</span>
        </div>
        ${j.currentFiles?.length ? `<div class="muted mono" style="margin-bottom:8px;">当前文件：${escapeHtml(j.currentFiles[0])}</div>` : ""}
        ${j.error ? `<div class="alert alert-danger">${escapeHtml(j.error)}</div>` : ""}
        ${restoredList.length ? `
          <div class="alert">
            <strong>已恢复文件（${escapeHtml(j.extra.targetPath)}）：</strong>
            <div class="mono" style="font-size:12px;margin-top:6px;max-height:110px;overflow-y:auto;">
              ${restoredList.filter((f) => !f.isDir).map((f) => `${escapeHtml(f.path)} (${formatBytes(f.size)})`).join("<br>") || "（目录已创建）"}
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
            <h3 class="card-title">目录备份</h3>
          </div>
          ${!repo ? `<div class="alert alert-warn">请先在左侧初始化新仓库或打开已有仓库。</div>` : (!repo.unlocked ? `
            <div class="alert alert-warn">
              当前仓库 <code>${escapeHtml(repo.path)}</code> 处于锁定状态。
              <button type="button" class="btn btn-sm btn-primary" id="btn-inline-unlock" style="margin-left:8px;">输入密码解锁</button>
            </div>
          ` : "")}
          <form id="backup-form" novalidate>
            <div class="form-row">
              <label class="form-label" for="backup-source-input">源目录或文件路径</label>
              <div class="input-group">
                <input type="text" id="backup-source-input" class="input mono" value="${escapeHtml(state.backupSource)}" placeholder="/path/to/folder" aria-label="要备份的源目录路径" />
                <button type="button" class="btn" id="btn-browse-source">浏览</button>
                <button type="button" class="btn btn-secondary" id="btn-create-sample" aria-label="生成示例目录" title="在应用数据目录创建示例文件">示例目录</button>
              </div>
            </div>
            <div class="form-row">
              <label class="form-label" for="backup-tags-input">标签（逗号分隔，可选）</label>
              <input type="text" id="backup-tags-input" class="input" value="${escapeHtml(state.backupTags)}" placeholder="如 daily, docs" aria-label="快照标签" />
            </div>
            <div class="form-row">
              <label class="form-label" for="backup-excludes-input">排除规则（逗号分隔，可选）</label>
              <input type="text" id="backup-excludes-input" class="input mono" value="${escapeHtml(state.backupExcludes)}" placeholder=".git, node_modules, *.tmp" aria-label="排除规则" />
            </div>
            <div class="flex-row">
              <button type="submit" class="btn btn-primary" id="btn-start-backup" aria-label="开始备份">开始备份</button>
              <button type="button" class="btn btn-secondary" id="btn-dry-run-backup" aria-label="模拟演练备份">模拟演练</button>
              <button type="button" class="btn" id="btn-save-profile" aria-label="保存备份方案">保存方案</button>
            </div>
          </form>
        </div>

        <div class="card">
          <div class="card-header">
            <h3 class="card-title">已保存方案</h3>
            <span class="badge">${profiles.length}</span>
          </div>
          ${profiles.length === 0
            ? `<p class="muted">暂无方案。填好左侧目录和排除规则后可保存为常用方案（不保存密码）。</p>`
            : profiles.map((p) => `
              <div class="file-row">
                <div>
                  <div><strong>${escapeHtml(p.name)}</strong> ${(p.tags || []).map((t) => `<span class="badge badge-primary">#${escapeHtml(t)}</span>`).join(" ")}</div>
                  <div class="muted mono">${escapeHtml(p.sourcePath)} -> ${escapeHtml(p.repoPath)}</div>
                </div>
                <div class="flex-row">
                  <button type="button" class="btn btn-sm btn-primary" data-run-profile="${escapeHtml(p.id)}">运行</button>
                  <button type="button" class="btn btn-sm" data-del-profile="${escapeHtml(p.id)}">删除</button>
                </div>
              </div>
            `).join("")}
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title">最近记录</h3>
        </div>
        ${history.length === 0 ? `<p class="muted">暂无任务记录。</p>` : `
          <div class="table-wrap">
            <table>
              <thead><tr><th>时间</th><th>类型</th><th>说明</th><th>状态</th></tr></thead>
              <tbody>
                ${history.slice(0, 12).map((h) => `
                  <tr>
                    <td class="mono" style="font-size:12px;">${escapeHtml(formatTime(h.startedAt))}</td>
                    <td><span class="badge">${escapeHtml(h.type)}</span></td>
                    <td>${escapeHtml(h.detail)}</td>
                    <td>${h.status === "done" ? '<span class="badge badge-ok">成功</span>' : `<span class="badge badge-danger" title="${escapeHtml(h.error || "")}">失败</span>`}</td>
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
        return `<div class="card"><div class="flex-row"><span class="muted">请先初始化或打开一个仓库。</span><button type="button" class="btn btn-sm btn-primary" id="btn-tab-init">初始化仓库</button></div></div>`;
    }
    return `<div class="card"><div class="flex-row"><span class="muted">当前仓库 <code>${escapeHtml(repo.path)}</code> 未解锁。</span><button type="button" class="btn btn-sm btn-primary" id="btn-inline-unlock">输入密码解锁</button></div></div>`;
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
            <h3 class="card-title">快照列表 (${state.snapshots.length})</h3>
            <button type="button" class="btn btn-sm" id="btn-refresh-snaps" aria-label="刷新快照列表">刷新</button>
          </div>
          ${state.snapshots.length === 0 ? `<p class="muted">还没有快照，先到「备份」页执行一次备份。</p>` : `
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
                        ${(s.tags || []).map((t) => `<span class="badge badge-primary">#${escapeHtml(t)}</span>`).join("")}
                        <button type="button" class="btn btn-sm" data-browse-snap="${escapeHtml(s.id)}" aria-label="浏览快照 ${escapeHtml(sid)} 的文件">浏览文件</button>
                        <button type="button" class="btn btn-sm btn-primary" data-restore-snap="${escapeHtml(s.id)}" aria-label="恢复整个快照 ${escapeHtml(sid)}">全量恢复</button>
                      </div>
                    </div>
                  `;
              }).join("")}
            </div>
          `}
        </div>

        <div class="card" style="margin-bottom:0;">
          <div class="card-header">
            <h3 class="card-title">快照文件 ${state.selectedSnapshotId ? `· ${escapeHtml(state.selectedSnapshotId.slice(0, 8))}` : ""}</h3>
            <input type="search" id="snap-file-filter" class="input" style="max-width:240px;" value="${escapeHtml(state.snapshotFilter)}" placeholder="按路径过滤..." aria-label="过滤快照内文件" />
          </div>
          ${!state.selectedSnapshotId
            ? `<p class="muted">在左侧选择快照后点「浏览文件」查看其中的目录和文件。</p>`
            : (filteredNodes.length === 0
                ? `<p class="muted">无匹配文件或正在加载。</p>`
                : `
                  <div style="max-height:520px;overflow-y:auto;">
                    ${filteredNodes.map((n) => `
                      <div class="file-row">
                        <div style="min-width:0;flex:1;">
                          <div class="file-path">${escapeHtml(n.path)}${n.type === "dir" ? "/" : ""}</div>
                          <div class="muted">${n.type === "dir" ? "目录" : formatBytes(n.size)} · ${escapeHtml(n.mode)} · ${escapeHtml(formatTime(n.mtime))}</div>
                        </div>
                        <button type="button" class="btn btn-sm btn-primary" data-restore-file="${escapeHtml(n.path)}" aria-label="恢复文件 ${escapeHtml(n.name)}">恢复</button>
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
          <h3 class="card-title">快照差异对比</h3>
        </div>
        ${state.snapshots.length < 2
          ? `<p class="muted">至少需要 2 个快照才能对比（当前 ${state.snapshots.length} 个）。</p>`
          : `
            <div class="grid-2" style="margin-bottom:12px;">
              <div>
                <label class="form-label" for="diff-snap-a">基准快照 A（较早）</label>
                <select id="diff-snap-a" class="select">${opts}</select>
              </div>
              <div>
                <label class="form-label" for="diff-snap-b">目标快照 B（较新）</label>
                <select id="diff-snap-b" class="select">${opts}</select>
              </div>
            </div>
            <button type="button" class="btn btn-primary" id="btn-run-diff" aria-label="对比两个快照差异">开始对比</button>
          `}
      </div>
      ${state.diffResult ? `
        <div class="card">
          <div class="card-header">
            <h3 class="card-title">差异结果（${state.diffResult.changes.length} 项变更）</h3>
            ${state.diffResult.statistics ? `<span class="badge badge-primary">新增 ${state.diffResult.statistics.added?.files || 0} · 移除 ${state.diffResult.statistics.removed?.files || 0}</span>` : ""}
          </div>
          ${state.diffResult.changes.length === 0 ? `<p class="muted">两个快照内容一致，无文件变化。</p>` : `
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
          <h3 class="card-title">保留策略与清理</h3>
        </div>
        <div class="grid-2">
          <div class="form-row">
            <label class="form-label" for="keep-last">保留最近快照数 (--keep-last)</label>
            <input type="number" min="0" id="keep-last" class="input" value="5" />
          </div>
          <div class="form-row">
            <label class="form-label" for="keep-daily">按天保留 (--keep-daily)</label>
            <input type="number" min="0" id="keep-daily" class="input" value="7" />
          </div>
          <div class="form-row">
            <label class="form-label" for="keep-weekly">按周保留 (--keep-weekly)</label>
            <input type="number" min="0" id="keep-weekly" class="input" value="4" />
          </div>
          <div class="form-row">
            <label class="form-label" for="keep-monthly">按月保留 (--keep-monthly)</label>
            <input type="number" min="0" id="keep-monthly" class="input" value="0" />
          </div>
        </div>
        <div class="flex-row" style="margin-top:8px;">
          <button type="button" class="btn btn-secondary" id="btn-prune-dry" aria-label="预览保留与清理策略">演练预览</button>
          <button type="button" class="btn btn-danger" id="btn-prune-exec" aria-label="执行清理并压缩释放空间">执行清理并 Prune</button>
        </div>
      </div>
      ${state.pruneResult ? `
        <div class="card">
          <div class="card-header">
            <h3 class="card-title">${state.pruneResult.dryRun ? "演练结果（未改动仓库）" : "已执行清理"}</h3>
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
          <h3 class="card-title">仓库统计与完整性检查</h3>
          <div class="flex-row">
            <button type="button" class="btn btn-primary" id="btn-load-stats" aria-label="计算去重统计">计算统计</button>
            <button type="button" class="btn btn-secondary" id="btn-run-check" aria-label="运行仓库完整性检查">完整性检查</button>
          </div>
        </div>
        ${!st ? `<p class="muted">点击按钮统计逻辑大小、实际去重占用，或执行 restic check。</p>` : `
          <div class="stats-row">
            <div class="stat-box"><div class="stat-val">${formatBytes(st.logicalBytes)}</div><div class="stat-lbl">逻辑大小</div></div>
            <div class="stat-box"><div class="stat-val">${formatBytes(st.rawBytes)}</div><div class="stat-lbl">实际占用</div></div>
            <div class="stat-box"><div class="stat-val">${formatBytes(st.savedBytes)}</div><div class="stat-lbl">节省空间</div></div>
            <div class="stat-box"><div class="stat-val">${st.dedupRatio}x</div><div class="stat-lbl">去重倍率</div></div>
          </div>
          ${st.checkResult ? `
            <div class="alert ${st.checkResult.ok ? "" : "alert-danger"}">
              <strong>${st.checkResult.ok ? "完整性校验通过（0 错误）" : "仓库校验发现异常"}</strong>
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
        appEl.innerHTML = `<div style="padding:32px;text-align:center;" class="muted">正在连接后端...</div>`;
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
          ${repo ? `<span class="badge ${repo.unlocked ? "badge-ok" : "badge-warn"}">${repo.unlocked ? "已解锁" : "已锁定"} · ${escapeHtml(repo.name)}</span>` : ""}
          <button type="button" class="btn btn-sm" id="btn-toggle-theme" aria-label="切换深浅色主题">${state.theme === "dark" ? "浅色" : "深色"}</button>
        </div>
      </header>
      <div class="layout">
        <aside class="sidebar" aria-label="备份仓库管理">
          <div class="sidebar-section">
            <div class="sidebar-title"><span>备份仓库</span><span>${st.repos.length}</span></div>
            <div class="flex-row">
              <button type="button" class="btn btn-primary btn-sm" style="flex:1;" id="btn-init-repo" aria-label="初始化新备份仓库">+ 初始化仓库</button>
              <button type="button" class="btn btn-sm" id="btn-open-repo" aria-label="打开已有仓库">打开已有</button>
            </div>
          </div>
          <div class="repo-list">
            ${st.repos.length === 0 ? `<div class="muted" style="padding:10px;">暂无仓库，点上方按钮新建或打开已有目录。</div>` : st.repos.map((r) => `
              <div class="repo-card ${r.path === state.activeRepoPath ? "active" : ""}" data-select-repo="${escapeHtml(r.path)}">
                <div class="repo-card-top">
                  <span>${escapeHtml(r.name)}</span>
                  <span class="badge ${r.unlocked ? "badge-ok" : "badge-warn"}">${r.unlocked ? "已解锁" : "未解锁"}</span>
                </div>
                <div class="repo-path">${escapeHtml(r.path)}</div>
                <div class="repo-actions">
                  ${r.unlocked
                    ? `<button type="button" class="btn btn-sm" data-lock-repo="${escapeHtml(r.path)}">锁定</button>`
                    : `<button type="button" class="btn btn-sm btn-primary" data-unlock-repo="${escapeHtml(r.path)}">解锁</button>`}
                  <button type="button" class="btn btn-sm" data-remove-repo="${escapeHtml(r.path)}">移出列表</button>
                </div>
              </div>
            `).join("")}
          </div>
        </aside>

        <main class="main-area">
          <nav class="tabs" role="tablist" aria-label="功能导航">
            <button type="button" role="tab" class="tab-btn ${state.activeTab === "backup" ? "active" : ""}" data-tab="backup" aria-selected="${state.activeTab === "backup"}">备份</button>
            <button type="button" role="tab" class="tab-btn ${state.activeTab === "snapshots" ? "active" : ""}" data-tab="snapshots" aria-selected="${state.activeTab === "snapshots"}">快照与恢复 (${state.snapshots.length})</button>
            <button type="button" role="tab" class="tab-btn ${state.activeTab === "diff" ? "active" : ""}" data-tab="diff" aria-selected="${state.activeTab === "diff"}">快照对比</button>
            <button type="button" role="tab" class="tab-btn ${state.activeTab === "prune" ? "active" : ""}" data-tab="prune" aria-selected="${state.activeTab === "prune"}">清理策略</button>
            <button type="button" role="tab" class="tab-btn ${state.activeTab === "stats" ? "active" : ""}" data-tab="stats" aria-selected="${state.activeTab === "stats"}">仓库统计</button>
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
                showToast("仓库已锁定（内存密码已清除）");
                await refreshStatus({ selectFirstIfEmpty: false });
            } catch (err) {
                showToast(`锁定失败：${err.message}`);
            }
        });
    }
    for (const btn of document.querySelectorAll("[data-remove-repo]")) {
        btn.addEventListener("click", async () => {
            try {
                const p = btn.getAttribute("data-remove-repo");
                await api("DELETE", "/api/repos", { repoPath: p });
                showToast("已从列表移出（未删除磁盘数据）");
                await refreshStatus();
            } catch (err) {
                showToast(`移出失败：${err.message}`);
            }
        });
    }

    for (const t of document.querySelectorAll("[data-tab]")) {
        t.addEventListener("click", () => {
            state.activeTab = t.getAttribute("data-tab");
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
            showToast(`已生成示例源目录（4 个文件）：${res.path}`);
            render();
        } catch (err) {
            showToast(`生成示例目录失败：${err.message}`);
        }
    });
    document.getElementById("btn-browse-source")?.addEventListener("click", () => {
        openDirPickerModal({
            title: "选择要备份的本地目录",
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
            showToast("请先初始化或打开一个仓库");
            openInitRepoModal();
            return;
        }
        if (!repo.unlocked) {
            showToast("当前仓库未解锁，请先输入密码");
            openUnlockRepoModal(repo.path);
            return;
        }
        const sourcePath = (srcInp?.value || state.backupSource || "").trim();
        if (!sourcePath) {
            showToast("请填写或选择要备份的源目录");
            srcInp?.focus();
            return;
        }
        const tags = (tagsInp?.value || "").split(",").map((s) => s.trim()).filter(Boolean);
        const excludes = (exInp?.value || "").split(",").map((s) => s.trim()).filter(Boolean);
        try {
            const res = await api("POST", "/api/backup", { repoPath: repo.path, sourcePath, tags, excludes, dryRun });
            subscribeToJob(res.job);
            showToast(dryRun ? "已启动备份模拟演练" : "备份任务已开始，实时进度更新中...");
        } catch (err) {
            showToast(`启动备份失败：${err.message}`);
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
            showToast("请先初始化或打开一个仓库");
            openInitRepoModal();
            return;
        }
        const sourcePath = (srcInp?.value || state.backupSource || "").trim();
        if (!sourcePath) { showToast("请先填写源目录路径"); srcInp?.focus(); return; }
        try {
            const name = `${sourcePath.split("/").filter(Boolean).pop() || "备份"} 方案`;
            const tags = (tagsInp?.value || "").split(",").map((s) => s.trim()).filter(Boolean);
            const excludes = (exInp?.value || "").split(",").map((s) => s.trim()).filter(Boolean);
            await api("POST", "/api/profiles", { name, repoPath: repo.path, sourcePath, tags, excludes });
            showToast(`已保存备份方案：${name}`);
            await refreshStatus({ selectFirstIfEmpty: false });
        } catch (err) {
            showToast(`保存方案失败：${err.message}`);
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
                showToast("该方案所属仓库未解锁，请先输入密码");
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
                showToast(`运行方案失败：${err.message}`);
            }
        });
    }
    for (const btn of document.querySelectorAll("[data-del-profile]")) {
        btn.addEventListener("click", async () => {
            try {
                await api("DELETE", `/api/profiles/${encodeURIComponent(btn.getAttribute("data-del-profile"))}`);
                showToast("已删除备份方案");
                await refreshStatus({ selectFirstIfEmpty: false });
            } catch (err) {
                showToast(`删除方案失败：${err.message}`);
            }
        });
    }

    // Snapshots tab handlers
    document.getElementById("btn-refresh-snaps")?.addEventListener("click", async () => {
        try {
            await loadSnapshots({ forceRender: true });
            showToast("快照列表已刷新");
        } catch (err) {
            showToast(`刷新失败：${err.message}`);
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
        runDiffBtn.textContent = "对比中...";
        try {
            const res = await api("POST", "/api/diff", {
                repoPath: repo.path,
                snapshotA: diffA.value,
                snapshotB: diffB.value
            });
            state.diffResult = res;
            render();
        } catch (err) {
            showToast(`差异对比失败：${err.message}`);
            runDiffBtn.disabled = false;
            runDiffBtn.textContent = "开始对比";
        }
    });

    // Prune tab handlers
    async function runForget(dryRun) {
        const repo = getActiveRepo();
        if (!repo) return;
        const btn = document.getElementById(dryRun ? "btn-prune-dry" : "btn-prune-exec");
        const origText = btn?.textContent || "";
        if (btn) { btn.disabled = true; btn.textContent = "执行中..."; }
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
            showToast(dryRun ? "已生成清理演练预览" : "已完成快照清理与仓库瘦身");
            if (!dryRun) await loadSnapshots();
            render();
        } catch (err) {
            showToast(`保留策略执行失败：${err.message}`);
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
        if (btn) { btn.disabled = true; btn.textContent = runCheck ? "检查中..." : "统计中..."; }
        showToast(runCheck ? "正在执行完整性检查..." : "正在统计仓库占用...");
        try {
            const res = await api("POST", "/api/stats", { repoPath: repo.path, runCheck });
            state.statsResult = res;
            showToast(runCheck ? (res.checkResult?.ok ? "完整性校验通过（0 错误）" : "校验发现异常") : "统计完成");
            render();
        } catch (err) {
            showToast(`统计失败：${err.message}`);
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
    appEl.innerHTML = `<div style="padding:32px;text-align:center;"><p class="alert alert-danger">连接 Restic 后端失败：${escapeHtml(err?.message || err)}</p><button type="button" class="btn btn-primary" onclick="location.reload()">重试</button></div>`;
});
