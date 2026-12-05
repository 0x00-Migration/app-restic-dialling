import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";
import { spawn } from "node:child_process";

const PORT = Number(process.env.PORT || 8080);
const DATA_DIR = process.env.ACDE_APP_DATA
    ? path.resolve(process.env.ACDE_APP_DATA)
    : path.join(os.homedir(), ".local", "share", "acde", "apps", "restic");

fs.mkdirSync(DATA_DIR, { recursive: true });

const STATE_FILE = path.join(DATA_DIR, "restic-state.json");
const CACHE_DIR = path.join(DATA_DIR, "restic-cache");
fs.mkdirSync(CACHE_DIR, { recursive: true });

function resolveResticBinary(): string {
    const binDir = path.resolve(import.meta.dir, "../bin");
    const candidates: string[] = [];
    if (process.platform === "linux") {
        candidates.push(path.join(binDir, "restic-linux-amd64"));
    } else if (process.platform === "darwin") {
        candidates.push(path.join(binDir, "restic-darwin-arm64"));
    }
    candidates.push(path.join(binDir, "restic"));
    for (const c of candidates) {
        if (fs.existsSync(c)) return c;
    }
    throw new Error(`Bundled restic binary not found in ${binDir} for platform ${process.platform}/${process.arch}`);
}

const RESTIC_BIN = resolveResticBinary();

interface SavedRepo {
    id: string;
    name: string;
    path: string;
    createdAt: string;
    lastUsedAt: string;
}

interface BackupProfile {
    id: string;
    name: string;
    repoPath: string;
    sourcePath: string;
    tags: string[];
    excludes: string[];
    createdAt: string;
}

interface TaskHistoryItem {
    id: string;
    type: "init" | "backup" | "restore" | "forget" | "check";
    repoPath: string;
    detail: string;
    status: "done" | "error";
    startedAt: string;
    finishedAt: string;
    summary?: Record<string, unknown>;
    error?: string;
}

interface PersistedState {
    theme: "light" | "dark";
    repos: SavedRepo[];
    profiles: BackupProfile[];
    history: TaskHistoryItem[];
}

function loadState(): PersistedState {
    try {
        if (fs.existsSync(STATE_FILE)) {
            const parsed = JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
            return {
                theme: parsed?.theme === "dark" ? "dark" : "light",
                repos: Array.isArray(parsed?.repos) ? parsed.repos : [],
                profiles: Array.isArray(parsed?.profiles) ? parsed.profiles : [],
                history: Array.isArray(parsed?.history) ? parsed.history.slice(0, 60) : []
            };
        }
    } catch {
        // fallback to default
    }
    return { theme: "light", repos: [], profiles: [], history: [] };
}

function saveState(st: PersistedState) {
    // Passwords are NEVER included in PersistedState or written to disk.
    const tmp = `${STATE_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(st, null, 2), "utf8");
    fs.renameSync(tmp, STATE_FILE);
}

let appState = loadState();

// In-memory ONLY password map (cleared when repo is locked or process exits; NEVER written to disk).
const unlockedPasswords = new Map<string, string>();

function normalizeRepoPath(p: string): string {
    const trimmed = String(p || "").trim();
    if (!trimmed) return "";
    if (trimmed.startsWith("~/")) {
        return path.resolve(os.homedir(), trimmed.slice(2));
    }
    return path.resolve(trimmed);
}

function resolvePassword(repoPath: string, supplied?: string): string {
    if (supplied && supplied.length > 0) {
        return supplied;
    }
    const cached = unlockedPasswords.get(repoPath);
    if (cached && cached.length > 0) {
        return cached;
    }
    throw new Error("仓库未解锁：请先在界面输入仓库密码（密码仅暂存于内存，不落盘）。");
}

function upsertRepo(repoPath: string, name?: string) {
    const now = new Date().toISOString();
    const existing = appState.repos.find((r) => r.path === repoPath);
    if (existing) {
        if (name && name.trim()) existing.name = name.trim();
        existing.lastUsedAt = now;
    } else {
        appState.repos.unshift({
            id: crypto.randomBytes(6).toString("hex"),
            name: (name && name.trim()) || path.basename(repoPath) || "本地仓库",
            path: repoPath,
            createdAt: now,
            lastUsedAt: now
        });
    }
    saveState(appState);
}

function recordHistory(item: TaskHistoryItem) {
    appState.history.unshift(item);
    appState.history = appState.history.slice(0, 50);
    saveState(appState);
}

function buildResticEnv(repoPath: string, password: string): NodeJS.ProcessEnv {
    return {
        ...process.env,
        RESTIC_REPOSITORY: repoPath,
        RESTIC_PASSWORD: password,
        RESTIC_CACHE_DIR: CACHE_DIR
    };
}

function runRestic(
    args: string[],
    repoPath: string,
    password: string,
    onLine?: (line: string, isErr: boolean) => void
): Promise<{ code: number; stdout: string; stderr: string }> {
    return new Promise((resolve, reject) => {
        const child = spawn(RESTIC_BIN, args, {
            env: buildResticEnv(repoPath, password),
            stdio: ["ignore", "pipe", "pipe"]
        });
        let stdout = "";
        let stderr = "";
        let outBuf = "";
        let errBuf = "";

        child.stdout.on("data", (chunk: Buffer) => {
            const text = chunk.toString("utf8");
            stdout += text;
            if (onLine) {
                outBuf += text;
                const lines = outBuf.split("\n");
                outBuf = lines.pop() || "";
                for (const l of lines) {
                    if (l.trim()) onLine(l, false);
                }
            }
        });
        child.stderr.on("data", (chunk: Buffer) => {
            const text = chunk.toString("utf8");
            stderr += text;
            if (onLine) {
                errBuf += text;
                const lines = errBuf.split("\n");
                errBuf = lines.pop() || "";
                for (const l of lines) {
                    if (l.trim()) onLine(l, true);
                }
            }
        });
        child.on("error", reject);
        child.on("close", (code) => {
            if (onLine) {
                if (outBuf.trim()) onLine(outBuf, false);
                if (errBuf.trim()) onLine(errBuf, true);
            }
            resolve({ code: code ?? 1, stdout, stderr });
        });
    });
}

let cachedResticVersion = "";
async function getResticVersion(): Promise<string> {
    if (cachedResticVersion) return cachedResticVersion;
    const res = await new Promise<string>((resolve) => {
        const child = spawn(RESTIC_BIN, ["version"], { stdio: ["ignore", "pipe", "pipe"] });
        let out = "";
        child.stdout.on("data", (c: Buffer) => { out += c.toString("utf8"); });
        child.on("close", () => resolve(out.trim() || "restic 0.20.0"));
        child.on("error", () => resolve("restic (unknown)"));
    });
    cachedResticVersion = res;
    return res;
}

// ============================================================
// Live Streaming Job Manager (SSE + Polling)
// ============================================================
interface LiveJob {
    id: string;
    type: "backup" | "restore" | "forget" | "check";
    repoPath: string;
    detail: string;
    status: "running" | "done" | "error";
    startedAt: string;
    finishedAt: string | null;
    percentDone: number;
    filesDone: number;
    totalFiles: number;
    bytesDone: number;
    totalBytes: number;
    currentFiles: string[];
    secondsElapsed: number;
    secondsRemaining: number | null;
    summary: Record<string, unknown> | null;
    logs: string[];
    error: string | null;
    extra: Record<string, unknown>;
    listeners: Set<http.ServerResponse>;
}

const jobs = new Map<string, LiveJob>();

function serializeJob(j: LiveJob) {
    return {
        id: j.id,
        type: j.type,
        repoPath: j.repoPath,
        detail: j.detail,
        status: j.status,
        startedAt: j.startedAt,
        finishedAt: j.finishedAt,
        percentDone: j.percentDone,
        filesDone: j.filesDone,
        totalFiles: j.totalFiles,
        bytesDone: j.bytesDone,
        totalBytes: j.totalBytes,
        currentFiles: j.currentFiles,
        secondsElapsed: j.secondsElapsed,
        secondsRemaining: j.secondsRemaining,
        summary: j.summary,
        logs: j.logs.slice(-80),
        error: j.error,
        extra: j.extra
    };
}

function broadcastJob(j: LiveJob) {
    const payload = `data: ${JSON.stringify(serializeJob(j))}\n\n`;
    for (const res of j.listeners) {
        try {
            res.write(payload);
            if (j.status !== "running") {
                res.end();
                j.listeners.delete(res);
            }
        } catch {
            j.listeners.delete(res);
        }
    }
}

function createJob(type: LiveJob["type"], repoPath: string, detail: string): LiveJob {
    const job: LiveJob = {
        id: `${type}-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`,
        type,
        repoPath,
        detail,
        status: "running",
        startedAt: new Date().toISOString(),
        finishedAt: null,
        percentDone: 0,
        filesDone: 0,
        totalFiles: 0,
        bytesDone: 0,
        totalBytes: 0,
        currentFiles: [],
        secondsElapsed: 0,
        secondsRemaining: null,
        summary: null,
        logs: [],
        error: null,
        extra: {},
        listeners: new Set()
    };
    jobs.set(job.id, job);
    // Keep last 40 jobs in memory
    if (jobs.size > 40) {
        const firstKey = jobs.keys().next().value;
        if (firstKey) jobs.delete(firstKey);
    }
    return job;
}

function listRestoredFiles(dir: string, limit = 100): Array<{ path: string; size: number; isDir: boolean }> {
    const out: Array<{ path: string; size: number; isDir: boolean }> = [];
    function walk(cur: string) {
        if (out.length >= limit) return;
        let entries: fs.Dirent[];
        try {
            entries = fs.readdirSync(cur, { withFileTypes: true });
        } catch {
            return;
        }
        for (const ent of entries) {
            if (out.length >= limit) break;
            const full = path.join(cur, ent.name);
            const rel = path.relative(dir, full);
            if (ent.isDirectory()) {
                out.push({ path: rel, size: 0, isDir: true });
                walk(full);
            } else {
                let sz = 0;
                try { sz = fs.statSync(full).size; } catch {}
                out.push({ path: rel, size: sz, isDir: false });
            }
        }
    }
    if (fs.existsSync(dir)) walk(dir);
    return out;
}

// ============================================================
// HTTP Helpers
// ============================================================
function sendJson(res: http.ServerResponse, status: number, data: unknown) {
    const body = Buffer.from(JSON.stringify(data), "utf8");
    res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Length": String(body.length),
        "Cache-Control": "no-store"
    });
    res.end(body);
}

async function readJsonBody(req: http.IncomingMessage): Promise<Record<string, any>> {
    const chunks: Buffer[] = [];
    for await (const c of req) {
        chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c));
    }
    const raw = Buffer.concat(chunks).toString("utf8").trim();
    if (!raw) return {};
    return JSON.parse(raw);
}

function parseJsonLines(text: string): any[] {
    const items: any[] = [];
    for (const line of text.split("\n")) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        try {
            items.push(JSON.parse(trimmed));
        } catch {
            // ignore non-json line
        }
    }
    return items;
}

function extractErrorMsg(stderr: string, stdout: string): string {
    const lines = parseJsonLines(stderr + "\n" + stdout);
    for (let i = lines.length - 1; i >= 0; i--) {
        if (lines[i]?.message_type === "exit_error" || lines[i]?.message_type === "error") {
            return String(lines[i].message || lines[i].error?.message || JSON.stringify(lines[i]));
        }
    }
    const raw = (stderr || stdout || "restic 执行失败").trim();
    return raw.slice(0, 400);
}

// ============================================================
// API Route Handler
// ============================================================
async function handleApi(req: http.IncomingMessage, res: http.ServerResponse) {
    const url = new URL(req.url || "/", "http://acde.local");
    const pathname = url.pathname;
    const method = req.method || "GET";

    // 1. Status
    if (method === "GET" && pathname === "/api/status") {
        const version = await getResticVersion();
        const defaultRepoPath = path.join(DATA_DIR, "default-repo");
        const defaultSamplePath = path.join(DATA_DIR, "sample-documents");
        const defaultRestorePath = path.join(DATA_DIR, "restored-output");
        return sendJson(res, 200, {
            ok: true,
            version,
            platform: `${process.platform}/${process.arch}`,
            binary: path.basename(RESTIC_BIN),
            dataDir: DATA_DIR,
            homeDir: os.homedir(),
            theme: appState.theme,
            defaultPaths: {
                repo: defaultRepoPath,
                sampleSource: defaultSamplePath,
                restoreTarget: defaultRestorePath
            },
            repos: appState.repos.map((r) => ({
                ...r,
                exists: fs.existsSync(path.join(r.path, "config")),
                unlocked: unlockedPasswords.has(r.path)
            })),
            profiles: appState.profiles,
            history: appState.history.slice(0, 20),
            activeJobs: Array.from(jobs.values()).slice(-10).map(serializeJob)
        });
    }

    // 2. Preferences (theme)
    if (method === "POST" && pathname === "/api/prefs") {
        const body = await readJsonBody(req);
        if (body.theme === "dark" || body.theme === "light") {
            appState.theme = body.theme;
            saveState(appState);
        }
        return sendJson(res, 200, { ok: true, theme: appState.theme });
    }

    // 3. Filesystem Browser & Sample Creator
    if (method === "GET" && pathname === "/api/fs/browse") {
        const rawPath = url.searchParams.get("path") || DATA_DIR;
        const target = normalizeRepoPath(rawPath) || DATA_DIR;
        if (!fs.existsSync(target)) {
            return sendJson(res, 200, {
                ok: true,
                path: target,
                exists: false,
                parent: path.dirname(target),
                entries: []
            });
        }
        const stat = fs.statSync(target);
        const dir = stat.isDirectory() ? target : path.dirname(target);
        let dirents: fs.Dirent[] = [];
        try {
            dirents = fs.readdirSync(dir, { withFileTypes: true });
        } catch (err: any) {
            return sendJson(res, 403, { ok: false, error: `无权限读取目录：${err?.message || err}` });
        }
        const entries = dirents
            .filter((d) => !d.name.startsWith(".DS_Store"))
            .map((d) => {
                const full = path.join(dir, d.name);
                let size = 0;
                let mtime = "";
                try {
                    const s = fs.statSync(full);
                    size = s.size;
                    mtime = s.mtime.toISOString();
                } catch {}
                return {
                    name: d.name,
                    path: full,
                    isDir: d.isDirectory(),
                    isResticRepo: d.isDirectory() && fs.existsSync(path.join(full, "config")) && fs.existsSync(path.join(full, "keys")),
                    size,
                    mtime
                };
            })
            .sort((a, b) => (a.isDir !== b.isDir ? (a.isDir ? -1 : 1) : a.name.localeCompare(b.name)));

        return sendJson(res, 200, {
            ok: true,
            path: dir,
            exists: true,
            parent: path.dirname(dir) !== dir ? path.dirname(dir) : null,
            entries: entries.slice(0, 300)
        });
    }

    if (method === "POST" && pathname === "/api/fs/mkdir") {
        const body = await readJsonBody(req);
        const dirPath = normalizeRepoPath(body.path);
        if (!dirPath) return sendJson(res, 400, { ok: false, error: "目录路径不能为空" });
        fs.mkdirSync(dirPath, { recursive: true });
        return sendJson(res, 200, { ok: true, path: dirPath });
    }

    if (method === "POST" && pathname === "/api/fs/create-sample") {
        const body = await readJsonBody(req);
        const target = normalizeRepoPath(body.path || path.join(DATA_DIR, "sample-documents"));
        fs.mkdirSync(path.join(target, "notes"), { recursive: true });
        fs.mkdirSync(path.join(target, "assets"), { recursive: true });
        fs.writeFileSync(
            path.join(target, "README.txt"),
            `Restic Dopame OS 示例备份源目录\n创建时间：${new Date().toISOString()}\n用于演示初始化、增量备份、快照浏览与单文件恢复。\n`,
            "utf8"
        );
        fs.writeFileSync(
            path.join(target, "notes", "project-plan.md"),
            `# 备份演练文档\n\n- 目标：验证 restic 去重快照与单文件精准恢复。\n- 版本时间戳：${Date.now()}\n`,
            "utf8"
        );
        fs.writeFileSync(
            path.join(target, "notes", "config.json"),
            JSON.stringify({ app: "restic-dopame", compression: "auto", verified: true, updatedAt: new Date().toISOString() }, null, 2),
            "utf8"
        );
        // Create a deterministic 256 KB binary fixture so backup progress & dedup stats are meaningful
        const buf = Buffer.alloc(256 * 1024);
        for (let i = 0; i < buf.length; i++) buf[i] = (i * 31 + 17) & 0xff;
        fs.writeFileSync(path.join(target, "assets", "sample-data.bin"), buf);

        return sendJson(res, 200, {
            ok: true,
            path: target,
            files: ["README.txt", "notes/project-plan.md", "notes/config.json", "assets/sample-data.bin"]
        });
    }

    // 4. Repository Init / Open / Lock / Forget-from-list
    if (method === "POST" && pathname === "/api/repos/init") {
        const body = await readJsonBody(req);
        const repoPath = normalizeRepoPath(body.repoPath);
        const password = String(body.password || "");
        const name = String(body.name || "").trim();
        if (!repoPath) return sendJson(res, 400, { ok: false, error: "请输入仓库目录路径" });
        if (!password) return sendJson(res, 400, { ok: false, error: "请输入仓库加密密码" });

        fs.mkdirSync(repoPath, { recursive: true });
        const startedAt = new Date().toISOString();
        const resCmd = await runRestic(["init", "--json"], repoPath, password);
        if (resCmd.code !== 0) {
            const msg = extractErrorMsg(resCmd.stderr, resCmd.stdout);
            recordHistory({
                id: `init-${Date.now()}`,
                type: "init",
                repoPath,
                detail: `初始化仓库 ${repoPath}`,
                status: "error",
                startedAt,
                finishedAt: new Date().toISOString(),
                error: msg
            });
            return sendJson(res, 400, { ok: false, error: msg });
        }

        const lines = parseJsonLines(resCmd.stdout);
        const initInfo = lines.find((l) => l.message_type === "initialized") || lines[0] || {};
        unlockedPasswords.set(repoPath, password);
        upsertRepo(repoPath, name || path.basename(repoPath));
        recordHistory({
            id: `init-${Date.now()}`,
            type: "init",
            repoPath,
            detail: `初始化新仓库 (${initInfo.id ? String(initInfo.id).slice(0, 10) : "ok"})`,
            status: "done",
            startedAt,
            finishedAt: new Date().toISOString(),
            summary: initInfo
        });
        return sendJson(res, 200, {
            ok: true,
            repoPath,
            repositoryId: initInfo.id || "",
            unlocked: true
        });
    }

    if (method === "POST" && pathname === "/api/repos/open") {
        const body = await readJsonBody(req);
        const repoPath = normalizeRepoPath(body.repoPath);
        const password = String(body.password || "");
        const name = String(body.name || "").trim();
        if (!repoPath) return sendJson(res, 400, { ok: false, error: "请输入仓库目录路径" });
        if (!password) return sendJson(res, 400, { ok: false, error: "请输入仓库密码以解锁" });

        const resCmd = await runRestic(["snapshots", "--json"], repoPath, password);
        if (resCmd.code !== 0) {
            return sendJson(res, 401, { ok: false, error: extractErrorMsg(resCmd.stderr, resCmd.stdout) });
        }
        let snaps: any[] = [];
        try { snaps = JSON.parse(resCmd.stdout || "[]") || []; } catch {}
        unlockedPasswords.set(repoPath, password);
        upsertRepo(repoPath, name || path.basename(repoPath));
        return sendJson(res, 200, {
            ok: true,
            repoPath,
            unlocked: true,
            snapshotCount: snaps.length
        });
    }

    if (method === "POST" && pathname === "/api/repos/lock") {
        const body = await readJsonBody(req);
        const repoPath = normalizeRepoPath(body.repoPath);
        unlockedPasswords.delete(repoPath);
        return sendJson(res, 200, { ok: true, repoPath, unlocked: false });
    }

    if (method === "DELETE" && pathname === "/api/repos") {
        const body = await readJsonBody(req);
        const repoPath = normalizeRepoPath(body.repoPath);
        unlockedPasswords.delete(repoPath);
        appState.repos = appState.repos.filter((r) => r.path !== repoPath);
        saveState(appState);
        return sendJson(res, 200, { ok: true });
    }

    // 5. List Snapshots
    if (method === "GET" && pathname === "/api/snapshots") {
        const repoPath = normalizeRepoPath(url.searchParams.get("repoPath") || "");
        if (!repoPath) return sendJson(res, 400, { ok: false, error: "缺少 repoPath" });
        const password = resolvePassword(repoPath, req.headers["x-restic-password"] ? String(req.headers["x-restic-password"]) : undefined);
        const resCmd = await runRestic(["snapshots", "--json"], repoPath, password);
        if (resCmd.code !== 0) {
            return sendJson(res, 400, { ok: false, error: extractErrorMsg(resCmd.stderr, resCmd.stdout) });
        }
        const snapshots = JSON.parse(resCmd.stdout.trim() || "[]") || [];
        snapshots.sort((a: any, b: any) => String(b.time || "").localeCompare(String(a.time || "")));
        return sendJson(res, 200, { ok: true, repoPath, snapshots });
    }

    // 6. Browse Snapshot Files (restic ls --json)
    const lsMatch = pathname.match(/^\/api\/snapshots\/([^/]+)\/ls$/);
    if (method === "GET" && lsMatch) {
        const snapshotId = decodeURIComponent(lsMatch[1]);
        const repoPath = normalizeRepoPath(url.searchParams.get("repoPath") || "");
        const subPath = String(url.searchParams.get("subPath") || "").trim();
        if (!repoPath) return sendJson(res, 400, { ok: false, error: "缺少 repoPath" });
        const password = resolvePassword(repoPath, req.headers["x-restic-password"] ? String(req.headers["x-restic-password"]) : undefined);
        const args = ["ls", "--json", snapshotId];
        if (subPath) args.push(subPath);
        const resCmd = await runRestic(args, repoPath, password);
        if (resCmd.code !== 0) {
            return sendJson(res, 400, { ok: false, error: extractErrorMsg(resCmd.stderr, resCmd.stdout) });
        }
        const lines = parseJsonLines(resCmd.stdout);
        let snapshotMeta: any = null;
        const nodes: any[] = [];
        for (const item of lines) {
            if (item.struct_type === "snapshot" || item.message_type === "snapshot") {
                snapshotMeta = item;
            } else if (item.struct_type === "node" || item.message_type === "node") {
                nodes.push({
                    name: item.name,
                    type: item.type,
                    path: item.path,
                    size: item.size || 0,
                    mode: item.permissions || "",
                    mtime: item.mtime || ""
                });
            }
        }
        return sendJson(res, 200, {
            ok: true,
            snapshotId,
            snapshot: snapshotMeta,
            count: nodes.length,
            nodes: nodes.slice(0, 2000)
        });
    }

    // 7. Backup (Live Streaming Progress + Optional Wait)
    if (method === "POST" && pathname === "/api/backup") {
        const body = await readJsonBody(req);
        const repoPath = normalizeRepoPath(body.repoPath);
        const sourcePath = normalizeRepoPath(body.sourcePath);
        if (!repoPath) return sendJson(res, 400, { ok: false, error: "请选择备份仓库" });
        if (!sourcePath) return sendJson(res, 400, { ok: false, error: "请选择要备份的源目录" });
        if (!fs.existsSync(sourcePath)) {
            return sendJson(res, 400, { ok: false, error: `源目录不存在：${sourcePath}` });
        }
        const password = resolvePassword(repoPath, body.password ? String(body.password) : undefined);
        if (body.password) unlockedPasswords.set(repoPath, String(body.password));

        const tags: string[] = Array.isArray(body.tags)
            ? body.tags.map((t: any) => String(t).trim()).filter(Boolean)
            : [];
        const excludes: string[] = Array.isArray(body.excludes)
            ? body.excludes.map((e: any) => String(e).trim()).filter(Boolean)
            : [];
        const dryRun = Boolean(body.dryRun);
        const wait = Boolean(body.wait);

        const args = ["backup", "--json", "--verbose"];
        if (dryRun) args.push("--dry-run");
        for (const t of tags) args.push("--tag", t);
        for (const ex of excludes) args.push("--exclude", ex);
        args.push(sourcePath);

        const job = createJob("backup", repoPath, `${dryRun ? "[演练] " : ""}备份 ${sourcePath}`);
        job.extra = { sourcePath, tags, excludes, dryRun };

        const runPromise = runRestic(args, repoPath, password, (line, isErr) => {
            try {
                const msg = JSON.parse(line);
                if (msg.message_type === "status") {
                    job.percentDone = Math.round((Number(msg.percent_done || 0)) * 1000) / 10;
                    job.filesDone = Number(msg.files_done || 0);
                    job.totalFiles = Number(msg.total_files || 0);
                    job.bytesDone = Number(msg.bytes_done || 0);
                    job.totalBytes = Number(msg.total_bytes || 0);
                    job.secondsElapsed = Number(msg.seconds_elapsed || 0);
                    job.secondsRemaining = msg.seconds_remaining != null ? Number(msg.seconds_remaining) : null;
                    job.currentFiles = Array.isArray(msg.current_files) ? msg.current_files : [];
                } else if (msg.message_type === "summary") {
                    job.percentDone = 100;
                    job.summary = msg;
                    job.filesDone = Number(msg.total_files_processed || job.filesDone);
                    job.totalFiles = Number(msg.total_files_processed || job.totalFiles);
                    job.bytesDone = Number(msg.total_bytes_processed || job.bytesDone);
                    job.totalBytes = Number(msg.total_bytes_processed || job.totalBytes);
                    job.logs.push(`完成：处理 ${msg.total_files_processed} 个文件，新增数据 ${msg.data_added_packed ?? msg.data_added} B，快照 ID: ${msg.snapshot_id || "(dry-run)"}`);
                } else if (msg.message_type === "verbose_status") {
                    job.logs.push(`[${msg.action}] ${msg.item}`);
                } else if (msg.message_type === "error" || msg.message_type === "exit_error") {
                    job.logs.push(`[错误] ${msg.message || JSON.stringify(msg)}`);
                }
            } catch {
                job.logs.push(isErr ? `[stderr] ${line}` : line);
            }
            if (job.logs.length > 200) job.logs = job.logs.slice(-150);
            broadcastJob(job);
        }).then((resCmd) => {
            job.finishedAt = new Date().toISOString();
            if (resCmd.code === 0) {
                job.status = "done";
                job.percentDone = 100;
                upsertRepo(repoPath);
                recordHistory({
                    id: job.id,
                    type: "backup",
                    repoPath,
                    detail: job.detail,
                    status: "done",
                    startedAt: job.startedAt,
                    finishedAt: job.finishedAt,
                    summary: job.summary || undefined
                });
            } else {
                job.status = "error";
                job.error = extractErrorMsg(resCmd.stderr, resCmd.stdout);
                recordHistory({
                    id: job.id,
                    type: "backup",
                    repoPath,
                    detail: job.detail,
                    status: "error",
                    startedAt: job.startedAt,
                    finishedAt: job.finishedAt,
                    error: job.error
                });
            }
            broadcastJob(job);
            return job;
        });

        if (wait) {
            const doneJob = await runPromise;
            return sendJson(res, doneJob.status === "done" ? 200 : 400, {
                ok: doneJob.status === "done",
                job: serializeJob(doneJob),
                error: doneJob.error || undefined
            });
        }

        return sendJson(res, 200, { ok: true, jobId: job.id, job: serializeJob(job) });
    }

    // 8. Restore (Live Streaming Progress + Optional Wait)
    if (method === "POST" && pathname === "/api/restore") {
        const body = await readJsonBody(req);
        const repoPath = normalizeRepoPath(body.repoPath);
        const snapshotId = String(body.snapshotId || "").trim();
        const targetPath = normalizeRepoPath(body.targetPath);
        const includePath = String(body.includePath || "").trim();
        const wait = Boolean(body.wait);

        if (!repoPath) return sendJson(res, 400, { ok: false, error: "缺少仓库路径" });
        if (!snapshotId) return sendJson(res, 400, { ok: false, error: "请选择要恢复的快照" });
        if (!targetPath) return sendJson(res, 400, { ok: false, error: "请输入恢复目标目录" });

        const password = resolvePassword(repoPath, body.password ? String(body.password) : undefined);
        if (body.password) unlockedPasswords.set(repoPath, String(body.password));

        fs.mkdirSync(targetPath, { recursive: true });
        const args = ["restore", snapshotId, "--target", targetPath, "--json"];
        if (includePath) args.push("--include", includePath);

        const job = createJob(
            "restore",
            repoPath,
            `恢复快照 ${snapshotId.slice(0, 8)} ${includePath ? `(${includePath})` : "(全量)"} → ${targetPath}`
        );
        job.extra = { snapshotId, targetPath, includePath };

        const runPromise = runRestic(args, repoPath, password, (line, isErr) => {
            try {
                const msg = JSON.parse(line);
                if (msg.message_type === "status") {
                    job.percentDone = Math.round((Number(msg.percent_done || 0)) * 1000) / 10;
                    job.filesDone = Number(msg.files_restored || 0);
                    job.totalFiles = Number(msg.total_files || 0);
                    job.bytesDone = Number(msg.bytes_restored || 0);
                    job.totalBytes = Number(msg.total_bytes || 0);
                    job.secondsElapsed = Number(msg.seconds_elapsed || 0);
                } else if (msg.message_type === "summary") {
                    job.percentDone = 100;
                    job.summary = msg;
                    job.filesDone = Number(msg.files_restored || job.filesDone);
                    job.totalFiles = Number(msg.total_files || job.totalFiles);
                    job.bytesDone = Number(msg.bytes_restored || job.bytesDone);
                    job.totalBytes = Number(msg.total_bytes || job.totalBytes);
                    job.logs.push(`恢复完成：共恢复 ${msg.files_restored ?? 0} 个文件 (${msg.bytes_restored ?? 0} B)`);
                } else if (msg.message_type === "error" || msg.message_type === "exit_error") {
                    job.logs.push(`[错误] ${msg.message || JSON.stringify(msg)}`);
                }
            } catch {
                job.logs.push(isErr ? `[stderr] ${line}` : line);
            }
            broadcastJob(job);
        }).then((resCmd) => {
            job.finishedAt = new Date().toISOString();
            if (resCmd.code === 0) {
                job.status = "done";
                job.percentDone = 100;
                const restoredFiles = listRestoredFiles(targetPath);
                job.extra.restoredFiles = restoredFiles;
                recordHistory({
                    id: job.id,
                    type: "restore",
                    repoPath,
                    detail: job.detail,
                    status: "done",
                    startedAt: job.startedAt,
                    finishedAt: job.finishedAt,
                    summary: { ...(job.summary || {}), restoredCount: restoredFiles.filter((f) => !f.isDir).length }
                });
            } else {
                job.status = "error";
                job.error = extractErrorMsg(resCmd.stderr, resCmd.stdout);
                recordHistory({
                    id: job.id,
                    type: "restore",
                    repoPath,
                    detail: job.detail,
                    status: "error",
                    startedAt: job.startedAt,
                    finishedAt: job.finishedAt,
                    error: job.error
                });
            }
            broadcastJob(job);
            return job;
        });

        if (wait) {
            const doneJob = await runPromise;
            return sendJson(res, doneJob.status === "done" ? 200 : 400, {
                ok: doneJob.status === "done",
                job: serializeJob(doneJob),
                error: doneJob.error || undefined
            });
        }

        return sendJson(res, 200, { ok: true, jobId: job.id, job: serializeJob(job) });
    }

    // 9. Job Polling & SSE Stream
    const jobStreamMatch = pathname.match(/^\/api\/jobs\/([^/]+)\/stream$/);
    if (method === "GET" && jobStreamMatch) {
        const job = jobs.get(decodeURIComponent(jobStreamMatch[1]));
        if (!job) return sendJson(res, 404, { ok: false, error: "任务不存在" });
        res.writeHead(200, {
            "Content-Type": "text/event-stream; charset=utf-8",
            "Cache-Control": "no-cache",
            Connection: "keep-alive"
        });
        res.write(`data: ${JSON.stringify(serializeJob(job))}\n\n`);
        if (job.status !== "running") {
            res.end();
            return;
        }
        job.listeners.add(res);
        req.on("close", () => {
            job.listeners.delete(res);
        });
        return;
    }

    const jobPollMatch = pathname.match(/^\/api\/jobs\/([^/]+)$/);
    if (method === "GET" && jobPollMatch) {
        const job = jobs.get(decodeURIComponent(jobPollMatch[1]));
        if (!job) return sendJson(res, 404, { ok: false, error: "任务不存在" });
        return sendJson(res, 200, { ok: true, job: serializeJob(job) });
    }

    // 10. New Feature 1: Snapshot Diff Inspector (restic diff --json)
    if (method === "POST" && pathname === "/api/diff") {
        const body = await readJsonBody(req);
        const repoPath = normalizeRepoPath(body.repoPath);
        const snapshotA = String(body.snapshotA || "").trim();
        const snapshotB = String(body.snapshotB || "").trim();
        if (!repoPath || !snapshotA || !snapshotB) {
            return sendJson(res, 400, { ok: false, error: "请选择仓库和两个待对比的快照" });
        }
        const password = resolvePassword(repoPath, body.password ? String(body.password) : undefined);
        const resCmd = await runRestic(["diff", "--json", snapshotA, snapshotB], repoPath, password);
        if (resCmd.code !== 0) {
            return sendJson(res, 400, { ok: false, error: extractErrorMsg(resCmd.stderr, resCmd.stdout) });
        }
        const lines = parseJsonLines(resCmd.stdout);
        const changes: any[] = [];
        let stats: any = null;
        for (const item of lines) {
            if (item.message_type === "change") {
                changes.push({ path: item.path, modifier: item.modifier });
            } else if (item.message_type === "statistics") {
                stats = item;
            }
        }
        return sendJson(res, 200, { ok: true, snapshotA, snapshotB, changes, statistics: stats });
    }

    // 11. New Feature 2: Retention Policy & Prune Wizard (restic forget --prune --json)
    if (method === "POST" && pathname === "/api/forget") {
        const body = await readJsonBody(req);
        const repoPath = normalizeRepoPath(body.repoPath);
        if (!repoPath) return sendJson(res, 400, { ok: false, error: "请选择仓库" });
        const password = resolvePassword(repoPath, body.password ? String(body.password) : undefined);

        const keepLast = Number(body.keepLast || 0);
        const keepDaily = Number(body.keepDaily || 0);
        const keepWeekly = Number(body.keepWeekly || 0);
        const keepMonthly = Number(body.keepMonthly || 0);
        const prune = Boolean(body.prune);
        const dryRun = Boolean(body.dryRun);

        if (keepLast <= 0 && keepDaily <= 0 && keepWeekly <= 0 && keepMonthly <= 0) {
            return sendJson(res, 400, { ok: false, error: "请至少设置一项保留策略（如 keep-last >= 1）" });
        }

        const args = ["forget", "--json"];
        if (keepLast > 0) args.push("--keep-last", String(keepLast));
        if (keepDaily > 0) args.push("--keep-daily", String(keepDaily));
        if (keepWeekly > 0) args.push("--keep-weekly", String(keepWeekly));
        if (keepMonthly > 0) args.push("--keep-monthly", String(keepMonthly));
        if (prune) args.push("--prune");
        if (dryRun) args.push("--dry-run");

        const startedAt = new Date().toISOString();
        const resCmd = await runRestic(args, repoPath, password);
        if (resCmd.code !== 0) {
            return sendJson(res, 400, { ok: false, error: extractErrorMsg(resCmd.stderr, resCmd.stdout) });
        }
        let groups: any[] = [];
        try {
            const firstLine = resCmd.stdout.trim().split("\n")[0] || "[]";
            groups = JSON.parse(firstLine);
        } catch {
            groups = parseJsonLines(resCmd.stdout);
        }
        if (!dryRun) {
            recordHistory({
                id: `forget-${Date.now()}`,
                type: "forget",
                repoPath,
                detail: `执行保留策略 (last=${keepLast}, daily=${keepDaily}${prune ? ", +prune" : ""})`,
                status: "done",
                startedAt,
                finishedAt: new Date().toISOString()
            });
        }
        return sendJson(res, 200, { ok: true, dryRun, prune, groups, rawOutput: resCmd.stdout.slice(0, 4000) });
    }

    // 12. New Feature 3: Repository Health Check & Deduplication Stats
    if (method === "POST" && pathname === "/api/stats") {
        const body = await readJsonBody(req);
        const repoPath = normalizeRepoPath(body.repoPath);
        if (!repoPath) return sendJson(res, 400, { ok: false, error: "请选择仓库" });
        const password = resolvePassword(repoPath, body.password ? String(body.password) : undefined);

        const [restoreRes, rawRes] = await Promise.all([
            runRestic(["stats", "--mode", "restore-size", "--json"], repoPath, password),
            runRestic(["stats", "--mode", "raw-data", "--json"], repoPath, password)
        ]);
        if (restoreRes.code !== 0) {
            return sendJson(res, 400, { ok: false, error: extractErrorMsg(restoreRes.stderr, restoreRes.stdout) });
        }
        if (rawRes.code !== 0) {
            return sendJson(res, 400, { ok: false, error: extractErrorMsg(rawRes.stderr, rawRes.stdout) });
        }

        const restoreStats = JSON.parse(restoreRes.stdout.trim() || "{}");
        const rawStats = JSON.parse(rawRes.stdout.trim() || "{}");
        const logicalBytes = Number(restoreStats.total_size || 0);
        const rawBytes = Number(rawStats.total_size || 0);
        const savedBytes = Math.max(0, logicalBytes - rawBytes);
        const dedupRatio = rawBytes > 0 ? Math.round((logicalBytes / rawBytes) * 100) / 100 : 1;

        let checkResult: any = null;
        if (body.runCheck) {
            const startedAt = new Date().toISOString();
            const chk = await runRestic(["check", "--json"], repoPath, password);
            const lines = parseJsonLines(chk.stdout);
            const summary = lines.find((l) => l.message_type === "summary") || {};
            checkResult = {
                ok: chk.code === 0,
                numErrors: summary.num_errors ?? (chk.code === 0 ? 0 : 1),
                hint: summary.hint || "",
                output: (chk.stdout + "\n" + chk.stderr).trim().slice(0, 2000)
            };
            recordHistory({
                id: `check-${Date.now()}`,
                type: "check",
                repoPath,
                detail: `仓库完整性体检 (${checkResult.ok ? "0 错误" : "发现异常"})`,
                status: checkResult.ok ? "done" : "error",
                startedAt,
                finishedAt: new Date().toISOString(),
                summary: checkResult
            });
        }

        return sendJson(res, 200, {
            ok: true,
            repoPath,
            restoreSize: restoreStats,
            rawData: rawStats,
            logicalBytes,
            rawBytes,
            savedBytes,
            dedupRatio,
            checkResult
        });
    }

    // 13. New Feature 4: Persistent Backup Profiles (NO passwords saved!)
    if (method === "GET" && pathname === "/api/profiles") {
        return sendJson(res, 200, { ok: true, profiles: appState.profiles });
    }

    if (method === "POST" && pathname === "/api/profiles") {
        const body = await readJsonBody(req);
        const name = String(body.name || "").trim();
        const repoPath = normalizeRepoPath(body.repoPath);
        const sourcePath = normalizeRepoPath(body.sourcePath);
        if (!name || !repoPath || !sourcePath) {
            return sendJson(res, 400, { ok: false, error: "方案名称、仓库路径和源目录均不能为空" });
        }
        const profile: BackupProfile = {
            id: `prof-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`,
            name,
            repoPath,
            sourcePath,
            tags: Array.isArray(body.tags) ? body.tags.map((t: any) => String(t).trim()).filter(Boolean) : [],
            excludes: Array.isArray(body.excludes) ? body.excludes.map((e: any) => String(e).trim()).filter(Boolean) : [],
            createdAt: new Date().toISOString()
        };
        appState.profiles.unshift(profile);
        saveState(appState);
        return sendJson(res, 200, { ok: true, profile, profiles: appState.profiles });
    }

    const profDelMatch = pathname.match(/^\/api\/profiles\/([^/]+)$/);
    if (method === "DELETE" && profDelMatch) {
        const id = decodeURIComponent(profDelMatch[1]);
        appState.profiles = appState.profiles.filter((p) => p.id !== id);
        saveState(appState);
        return sendJson(res, 200, { ok: true, profiles: appState.profiles });
    }

    return sendJson(res, 404, { ok: false, error: `Unknown API route: ${method} ${pathname}` });
}

const server = http.createServer((req, res) => {
    handleApi(req, res).catch((err: any) => {
        console.error("[restic-server] error:", err);
        if (!res.headersSent) {
            sendJson(res, 500, { ok: false, error: String(err?.message || err) });
        }
    });
});

server.listen(PORT, () => {
    console.log(`[restic-dopame] backend ready on port ${PORT} using ${RESTIC_BIN} (data: ${DATA_DIR})`);
});
