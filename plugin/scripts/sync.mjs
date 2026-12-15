import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const isHook = process.argv.includes('--hook');
const dataDirArg = process.argv.find((a) => a.startsWith('--data-dir='));
const DEFAULT_DATA_DIR = path.join(os.homedir(), '.gemini', 'antigravity', 'plugin_data', 'antigravity-shelf');
const DATA_DIR = dataDirArg
  ? path.resolve(dataDirArg.slice('--data-dir='.length))
  : process.env.PLUGIN_DATA || DEFAULT_DATA_DIR;

fs.mkdirSync(DATA_DIR, { recursive: true });

const CACHE_PATH = path.join(DATA_DIR, 'conversations_cache.json');
const BOOKMARKS_PATH = path.join(DATA_DIR, 'bookmarks.json');
const PENDING_PATH = path.join(DATA_DIR, 'pending_updates.json');
const PENDING_DELETES_PATH = path.join(DATA_DIR, 'pending_deletes.json');
const SYNC_META_PATH = path.join(DATA_DIR, 'sync_meta.json');

const DEFAULT_CATEGORIES = [
  { name: '工作', color: '#3b82f6' },
  { name: '项目', color: '#8b5cf6' },
  { name: '学习', color: '#10b981' },
];

const ALLOWED_METHODS = new Set([
  'ListConversations',
  'GetConversation',
  'UpdateConversation',
  'DeleteConversation',
]);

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

function normalizeConversation(conv) {
  const ann = conv.annotations || {};
  const st = conv.state || {};
  return {
    id: conv.id,
    title: ann.title || st.summary || '(无标题)',
    customTitle: ann.title || '',
    summary: st.summary || '',
    tags: Array.isArray(ann.tags) ? ann.tags : [],
    archived: Boolean(ann.archived),
    pinned: Boolean(ann.pinned),
    starred: Boolean(ann.starred),
    runState: st.runState || 'RUN_STATE_IDLE',
    updateTime: st.updateTime || conv.metadata?.createTime || '',
    createTime: conv.metadata?.createTime || '',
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
  atomicWriteJson(BOOKMARKS_PATH, { version: 1, folders, assignments });
}

function syncBookmarksWithConversations(conversations) {
  initBookmarksIfNeeded(conversations);
  const bm = readJsonSafe(BOOKMARKS_PATH, { version: 1, folders: [], assignments: {} });
  const liveIds = new Set(conversations.map((c) => c.id));
  const folderIdSet = new Set((bm.folders || []).map((f) => f.id));
  const nameToId = new Map((bm.folders || []).map((f) => [f.name, f.id]));
  const assignments = {};

  for (const [cid, fid] of Object.entries(bm.assignments || {})) {
    if (liveIds.has(cid) && folderIdSet.has(fid)) {
      assignments[cid] = fid;
    }
  }
  for (const conv of conversations) {
    if (assignments[conv.id]) continue;
    for (const t of conv.tags || []) {
      const fid = nameToId.get(t);
      if (fid) {
        assignments[conv.id] = fid;
        break;
      }
    }
  }
  atomicWriteJson(BOOKMARKS_PATH, { version: 1, folders: bm.folders || [], assignments });
}

async function main() {
  if (isHook) {
    try {
      fs.readFileSync(0, 'utf8');
    } catch {
      // ignore stdin
    }
  }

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

  // 0. Process pending permanent deletions confirmed by user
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
      // retry on next sync
    }
  }
  atomicWriteJson(PENDING_PATH, { updates: pendingMap });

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

  const conversations = rawAll.map(normalizeConversation);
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
