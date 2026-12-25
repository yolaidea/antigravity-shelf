import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isHook = process.argv.includes('--hook');
const dataDirArg = process.argv.find((a) => a.startsWith('--data-dir='));
const DEFAULT_DATA_DIR = path.join(os.homedir(), '.gemini', 'antigravity', 'plugin_data', 'antigravity-shelf');
const DATA_DIR = dataDirArg
  ? path.resolve(dataDirArg.slice('--data-dir='.length))
  : process.env.PLUGIN_DATA || DEFAULT_DATA_DIR;
const SUMMARIES_DB_PATH = path.join(os.homedir(), '.gemini', 'antigravity', 'conversation_summaries.db');
const BRIDGE_PORT = 18766;

fs.mkdirSync(DATA_DIR, { recursive: true });

const CACHE_PATH = path.join(DATA_DIR, 'conversations_cache.json');
const BOOKMARKS_PATH = path.join(DATA_DIR, 'bookmarks.json');
const PENDING_PATH = path.join(DATA_DIR, 'pending_updates.json');
const PENDING_DELETES_PATH = path.join(DATA_DIR, 'pending_deletes.json');
const SYNC_META_PATH = path.join(DATA_DIR, 'sync_meta.json');

const DEFAULT_CATEGORIES = [
  { name: 'AI配置', color: '#3b82f6' },
  { name: '项目与MCP', color: '#8b5cf6' },
  { name: '外力系统', color: '#14b8a6' },
  { name: '网络与浏览器', color: '#06b6d4' },
  { name: '账号风控', color: '#f59e0b' },
  { name: '学习课程', color: '#10b981' },
  { name: '系统运维', color: '#64748b' },
  { name: '健身', color: '#ec4899' },
];

const ALLOWED_METHODS = new Set([
  'ListConversations',
  'GetConversation',
  'UpdateConversation',
  'DeleteConversation',
]);

let DatabaseSync = null;
try {
  const sqliteMod = await import('node:sqlite');
  if (typeof sqliteMod.DatabaseSync === 'function') {
    DatabaseSync = sqliteMod.DatabaseSync;
  }
} catch {
  DatabaseSync = null;
}

function atomicWriteJson(filePath, data) {
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function readJsonSafe(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function parseWorkspaceInfo(raw) {
  if (!raw || typeof raw !== 'string') return { workspace: '', workspaceUri: '' };
  const trimmed = raw.trim();
  if (!trimmed) return { workspace: '', workspaceUri: '' };
  let items = [];
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) items = parsed.map((x) => String(x || '').trim()).filter(Boolean);
    } catch {
      items = [];
    }
  }
  if (items.length === 0) {
    items = trimmed
      .split(/[\r\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  if (items.length === 0) return { workspace: '', workspaceUri: '' };
  const first = items[0];
  let clean = first;
  try {
    if (clean.startsWith('file://')) {
      clean = decodeURIComponent(new URL(clean).pathname);
      if (/^\/[a-zA-Z]:/.test(clean)) clean = clean.slice(1);
    }
  } catch {}
  clean = clean.replace(/[\\/]+$/, '');
  const parts = clean.split(/[\\/]/).filter(Boolean);
  return {
    workspace: parts.length > 0 ? parts[parts.length - 1] : '',
    workspaceUri: clean,
  };
}

function loadSqliteMetaMap() {
  const metaMap = new Map();
  const subagentIds = new Set();
  if (!DatabaseSync || !fs.existsSync(SUMMARIES_DB_PATH)) {
    return { metaMap, subagentIds };
  }
  let db = null;
  try {
    db = new DatabaseSync(SUMMARIES_DB_PATH, { open: true, readOnly: true });
    const rows = db
      .prepare(
        `SELECT conversation_id, title, preview, step_count, last_modified_time, workspace_uris, parent_conversation_id, nesting_depth FROM conversation_summaries`
      )
      .all();
    for (const r of rows) {
      const isSub = Number(r.nesting_depth || 0) > 0 || Boolean(String(r.parent_conversation_id || '').trim());
      if (isSub) {
        subagentIds.add(r.conversation_id);
        continue;
      }
      const ws = parseWorkspaceInfo(r.workspace_uris);
      metaMap.set(r.conversation_id, {
        title: String(r.title || '').trim(),
        preview: String(r.preview || '').trim(),
        stepCount: Number(r.step_count || 0),
        lastModifiedTime: String(r.last_modified_time || '').trim(),
        workspace: ws.workspace,
        workspaceUri: ws.workspaceUri,
      });
    }
    try {
      const pRows = db.prepare(`SELECT conversation_id FROM conversation_parents`).all();
      for (const pr of pRows) {
        if (pr.conversation_id) subagentIds.add(pr.conversation_id);
      }
    } catch {}
  } catch {
    // 忽略只读探测失败，优雅降级
  } finally {
    if (db) {
      try {
        db.close();
      } catch {}
    }
  }
  return { metaMap, subagentIds };
}

async function ensureBridgeAlive() {
  try {
    const resp = await fetch(`http://127.0.0.1:${BRIDGE_PORT}/api/health`, {
      signal: AbortSignal.timeout(450),
    });
    if (resp.ok) return true;
  } catch {}

  const bridgeScript = path.resolve(__dirname, '..', 'bridge', 'server.mjs');
  if (!fs.existsSync(bridgeScript)) return false;
  try {
    const child = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', bridgeScript, `--port=${BRIDGE_PORT}`], {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    });
    child.unref();
    return true;
  } catch {
    return false;
  }
}

async function callConversationApi(addr, token, method, body = {}) {
  if (!ALLOWED_METHODS.has(method)) {
    throw new Error(`Forbidden ConversationService method: ${method}`);
  }
  const resp = await fetch(`http://${addr}/product.v1.ConversationService/${method}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Connect-Protocol-Version': '1',
      'x-antigravity-csrf-token': token,
    },
    body: JSON.stringify(body),
  });
  if (!resp.ok) {
    const txt = await resp.text();
    throw new Error(`ConversationService/${method} HTTP ${resp.status}: ${txt}`);
  }
  return await resp.json();
}

function normalizeConversation(conv, sqlMeta) {
  const ann = conv.annotations || {};
  const st = conv.state || {};
  const rawTitle = String(ann.title || st.summary || sqlMeta?.title || '').trim();
  const preview = String(sqlMeta?.preview || st.summary || '').trim();
  const stepCount = Number(sqlMeta?.stepCount || 0);
  const runState = st.runState || 'RUN_STATE_IDLE';
  return {
    id: conv.id,
    title: rawTitle || '(无标题)',
    customTitle: ann.title || '',
    summary: st.summary || '',
    preview,
    stepCount,
    workspace: sqlMeta?.workspace || '',
    workspaceUri: sqlMeta?.workspaceUri || '',
    tags: Array.isArray(ann.tags) ? ann.tags : [],
    archived: Boolean(ann.archived),
    pinned: Boolean(ann.pinned),
    starred: Boolean(ann.starred),
    runState,
    updateTime: st.updateTime || sqlMeta?.lastModifiedTime || conv.metadata?.createTime || '',
    createTime: conv.metadata?.createTime || '',
    _hasRawTitle: Boolean(rawTitle),
  };
}

function initBookmarksIfNeeded(conversations) {
  if (fs.existsSync(BOOKMARKS_PATH)) return;
  const folders = DEFAULT_CATEGORIES.map((cat, idx) => ({
    id: `fld_default_${idx + 1}`,
    name: cat.name,
    color: cat.color,
    parentId: null,
    collapsed: true,
    order: idx,
  }));
  const nameToId = new Map(folders.map((f) => [f.name, f.id]));
  const assignments = {};
  for (const conv of conversations) {
    for (const t of conv.tags || []) {
      const fid = nameToId.get(t);
      if (fid) {
        assignments[conv.id] = fid;
        break;
      }
    }
  }
  atomicWriteJson(BOOKMARKS_PATH, { version: 1, updatedAt: Date.now(), folders, assignments });
}

function syncBookmarksWithConversations(conversations) {
  initBookmarksIfNeeded(conversations);
  const bm = readJsonSafe(BOOKMARKS_PATH, { version: 1, updatedAt: 0, folders: [], assignments: {} });
  const liveIds = new Set(conversations.map((c) => c.id));
  const folderIdSet = new Set((bm.folders || []).map((f) => f.id));
  const nameToId = new Map((bm.folders || []).map((f) => [f.name, f.id]));
  const prevAssignments = bm.assignments && typeof bm.assignments === 'object' ? bm.assignments : {};
  const assignments = {};
  let changed = false;

  for (const [cid, fid] of Object.entries(prevAssignments)) {
    if (liveIds.has(cid) && folderIdSet.has(fid)) {
      assignments[cid] = fid;
    } else {
      changed = true;
    }
  }
  for (const conv of conversations) {
    if (assignments[conv.id]) continue;
    for (const t of conv.tags || []) {
      const fid = nameToId.get(t);
      if (fid) {
        assignments[conv.id] = fid;
        changed = true;
        break;
      }
    }
  }

  if (changed) {
    atomicWriteJson(BOOKMARKS_PATH, {
      version: 1,
      updatedAt: Date.now(),
      folders: bm.folders || [],
      assignments,
    });
  }
}

async function main() {
  if (isHook) {
    try {
      fs.readFileSync(0, 'utf8');
    } catch {
      // ignore stdin
    }
  }

  // 无论当前环境变量是否带 LS 地址，先确保本地检索桥 18766 在线
  await ensureBridgeAlive();

  const addr = process.env.ANTIGRAVITY_LS_ADDRESS;
  const token = process.env.ANTIGRAVITY_CSRF_TOKEN;

  if (!addr || !token) {
    if (isHook) {
      process.stdout.write('{}\n');
      process.exit(0);
    }
    console.error('Missing ANTIGRAVITY_LS_ADDRESS or ANTIGRAVITY_CSRF_TOKEN.');
    process.exit(1);
  }

  // 0. 执行已确认的延迟永久删除
  const pendingDel = readJsonSafe(PENDING_DELETES_PATH, { ids: [] });
  const delIds = Array.isArray(pendingDel?.ids) ? pendingDel.ids : [];
  const remainDel = [];
  for (const convId of delIds) {
    if (!/^[a-zA-Z0-9_-]+$/.test(convId)) continue;
    try {
      await callConversationApi(addr, token, 'DeleteConversation', { conversationId: convId });
    } catch {
      remainDel.push(convId);
    }
  }
  atomicWriteJson(PENDING_DELETES_PATH, { ids: remainDel });

  // 1. 推送延迟元信息更新队列
  const pending = readJsonSafe(PENDING_PATH, { updates: {} });
  const pendingMap = pending?.updates && typeof pending.updates === 'object' ? { ...pending.updates } : {};
  let pushedCount = 0;

  for (const [convId, patch] of Object.entries(pendingMap)) {
    if (!/^[a-zA-Z0-9_-]+$/.test(convId) || !patch || typeof patch !== 'object') {
      delete pendingMap[convId];
      continue;
    }
    const annotations = {};
    if (typeof patch.title === 'string') annotations.title = patch.title;
    if (Array.isArray(patch.tags)) annotations.tags = patch.tags;
    if (typeof patch.archived === 'boolean') annotations.archived = patch.archived;
    if (typeof patch.pinned === 'boolean') annotations.pinned = patch.pinned;
    if (typeof patch.starred === 'boolean') annotations.starred = patch.starred;

    if (Object.keys(annotations).length === 0) {
      delete pendingMap[convId];
      continue;
    }

    try {
      await callConversationApi(addr, token, 'UpdateConversation', {
        conversationId: convId,
        annotations,
      });
      delete pendingMap[convId];
      pushedCount++;
    } catch {
      // 下轮重试
    }
  }
  atomicWriteJson(PENDING_PATH, { updates: pendingMap });

  // 2. 拉取最新对话列表并融合 SQLite 摘要字段
  const rawAll = [];
  let pageToken = undefined;
  do {
    const body = { pageSize: 100, includeArchived: true };
    if (pageToken) body.pageToken = pageToken;
    const res = await callConversationApi(addr, token, 'ListConversations', body);
    if (Array.isArray(res.conversations)) {
      rawAll.push(...res.conversations);
    }
    pageToken = res.nextPageToken || undefined;
  } while (pageToken);

  const { metaMap, subagentIds } = loadSqliteMetaMap();
  const existingBm = readJsonSafe(BOOKMARKS_PATH, { assignments: {} });
  const assignedIds = new Set(Object.keys(existingBm?.assignments || {}));

  const conversations = rawAll
    .filter((c) => c && c.id && !subagentIds.has(c.id))
    .map((c) => normalizeConversation(c, metaMap.get(c.id)))
    .filter((c) => {
      // 过滤纯空白新建草稿（无标题无摘要、IDLE 状态且未被用户手动归类）
      const isBlankDraft = !c._hasRawTitle && !c.summary && !c.preview && c.runState === 'RUN_STATE_IDLE' && c.stepCount === 0;
      if (isBlankDraft && !assignedIds.has(c.id)) return false;
      return true;
    })
    .map(({ _hasRawTitle, ...rest }) => rest);

  atomicWriteJson(CACHE_PATH, {
    version: 1,
    syncedAt: new Date().toISOString(),
    conversations,
  });

  syncBookmarksWithConversations(conversations);

  const meta = {
    lastSyncAt: new Date().toISOString(),
    total: conversations.length,
    pushedCount,
    pendingCount: Object.keys(pendingMap).length,
  };
  atomicWriteJson(SYNC_META_PATH, meta);

  if (isHook) {
    process.stdout.write('{}\n');
  } else {
    console.log(JSON.stringify(meta));
  }
}

main().catch((err) => {
  if (isHook) {
    process.stdout.write('{}\n');
    process.exit(0);
  }
  console.error(err);
  process.exit(1);
});
