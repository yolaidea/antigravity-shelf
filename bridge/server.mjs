import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const portArg = process.argv.find((a) => a.startsWith('--port='));
const PORT = portArg ? Number(portArg.slice('--port='.length)) : 18766;

const DATA_DIR = path.join(os.homedir(), '.gemini', 'antigravity', 'plugin_data', 'antigravity-shelf');
const BRAIN_DIR = path.join(os.homedir(), '.gemini', 'antigravity', 'brain');
const CACHE_PATH = path.join(DATA_DIR, 'conversations_cache.json');
const BOOKMARKS_PATH = path.join(DATA_DIR, 'bookmarks.json');
const PENDING_PATH = path.join(DATA_DIR, 'pending_updates.json');
const PENDING_DELETES_PATH = path.join(DATA_DIR, 'pending_deletes.json');

fs.mkdirSync(DATA_DIR, { recursive: true });

const DEFAULT_CATEGORIES = [
  { name: '工作', color: '#3b82f6' },
  { name: '项目', color: '#8b5cf6' },
  { name: '学习', color: '#10b981' },
];

const FOLDER_PALETTE = ['#3b82f6', '#8b5cf6', '#06b6d4', '#f59e0b', '#10b981', '#ec4899', '#64748b'];

const ALLOWED_METHODS = new Set([
  'ListConversations',
  'GetConversation',
  'UpdateConversation',
  'DeleteConversation',
]);

function readJsonSafe(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function atomicWriteJson(filePath, data) {
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function isValidConvId(id) {
  return typeof id === 'string' && /^[a-zA-Z0-9_-]+$/.test(id);
}

function isValidSingleFilename(name) {
  return (
    typeof name === 'string' &&
    name.length > 0 &&
    name.length <= 255 &&
    !name.includes('/') &&
    !name.includes('\\') &&
    !name.includes('..') &&
    !name.includes('\0')
  );
}

function countBrainFiles(convId) {
  if (!isValidConvId(convId)) return 0;
  const dir = path.join(BRAIN_DIR, convId);
  try {
    return fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isFile()).length;
  } catch {
    return 0;
  }
}

// Incremental in-memory index keyed by file path -> { mtimeMs, entries: [{ kind, label, text, lower }] }
const contentIndexCache = new Map();

function normalizePlainText(raw) {
  if (typeof raw === 'string') {
    return raw
      .replace(/<\/?(?:USER_REQUEST|ADDITIONAL_METADATA)>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  if (Array.isArray(raw)) {
    return raw
      .map((part) => (typeof part === 'string' ? part : part?.text || part?.content || ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  return '';
}

function getCachedFileEntries(filePath, parserFn) {
  try {
    const st = fs.statSync(filePath);
    if (!st.isFile() || st.size > 8 * 1024 * 1024) return [];
    const cached = contentIndexCache.get(filePath);
    if (cached && cached.mtimeMs === st.mtimeMs) {
      return cached.entries;
    }
    const entries = parserFn(filePath);
    contentIndexCache.set(filePath, { mtimeMs: st.mtimeMs, entries });
    return entries;
  } catch {
    contentIndexCache.delete(filePath);
    return [];
  }
}

function parseTranscriptFile(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const lines = raw.split(/\r?\n/);
  const entries = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    let obj;
    try {
      obj = JSON.parse(trimmed);
    } catch {
      continue;
    }
    if (!obj || typeof obj !== 'object') continue;
    const src = String(obj.source || '');
    const typ = String(obj.type || '');
    let label = '';
    if (typ === 'USER_INPUT' || src.startsWith('USER')) {
      label = '我的消息';
    } else if (typ === 'PLANNER_RESPONSE' && obj.content) {
      label = 'AI 回复';
    } else {
      continue;
    }
    const text = normalizePlainText(obj.content);
    if (!text) continue;
    entries.push({ kind: 'transcript', label, text, lower: text.toLowerCase() });
  }
  return entries;
}

function parseMarkdownFile(filePath) {
  const label = path.basename(filePath);
  const text = normalizePlainText(fs.readFileSync(filePath, 'utf8'));
  if (!text) return [];
  return [{ kind: 'brain', label, text, lower: text.toLowerCase() }];
}

function buildSnippet(text, lower, firstTerm) {
  const idx = lower.indexOf(firstTerm);
  if (idx === -1) return text.slice(0, 110);
  const start = Math.max(0, idx - 36);
  const end = Math.min(text.length, idx + firstTerm.length + 74);
  return (start > 0 ? '...' : '') + text.slice(start, end) + (end < text.length ? '...' : '');
}

function searchConversationsContent(query, scope = 'all') {
  const hits = {};
  const terms = String(query || '')
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  if (terms.length === 0 || !fs.existsSync(BRAIN_DIR)) return hits;

  const dirs = fs.readdirSync(BRAIN_DIR, { withFileTypes: true });
  for (const d of dirs) {
    if (!d.isDirectory() || !isValidConvId(d.name)) continue;
    const convDir = path.join(BRAIN_DIR, d.name);
    const convEntries = [];

    if (scope === 'all' || scope === 'transcript') {
      const tPath = path.join(convDir, '.system_generated', 'logs', 'transcript.jsonl');
      if (fs.existsSync(tPath)) {
        convEntries.push(...getCachedFileEntries(tPath, parseTranscriptFile));
      }
    }

    if (scope === 'all' || scope === 'brain') {
      try {
        const files = fs.readdirSync(convDir, { withFileTypes: true });
        for (const f of files) {
          if (!f.isFile() || !f.name.toLowerCase().endsWith('.md')) continue;
          const mPath = path.join(convDir, f.name);
          convEntries.push(...getCachedFileEntries(mPath, parseMarkdownFile));
        }
      } catch {
        // skip
      }
    }

    if (convEntries.length === 0) continue;

    const convHits = [];
    // Prefer single-entry match for all terms
    for (const entry of convEntries) {
      if (terms.every((t) => entry.lower.includes(t))) {
        const anchor = terms.find((t) => entry.lower.includes(t)) || terms[0];
        convHits.push({
          kind: entry.kind,
          file: entry.label,
          snippet: buildSnippet(entry.text, entry.lower, anchor),
        });
        if (convHits.length >= 3) break;
      }
    }

    // Fallback: multi-term match across entries in the same conversation
    if (convHits.length === 0 && terms.length > 1) {
      const allPresent = terms.every((t) => convEntries.some((e) => e.lower.includes(t)));
      if (allPresent) {
        const firstMatch = convEntries.find((e) => e.lower.includes(terms[0]));
        if (firstMatch) {
          convHits.push({
            kind: firstMatch.kind,
            file: firstMatch.label,
            snippet: buildSnippet(firstMatch.text, firstMatch.lower, terms[0]),
          });
        }
      }
    }

    if (convHits.length > 0) {
      hits[d.name] = convHits;
    }
  }
  return hits;
}

function sanitizeBookmarks(raw) {
  const defaultColorMap = new Map(DEFAULT_CATEGORIES.map((c) => [c.name, c.color]));
  const folders = Array.isArray(raw?.folders)
    ? raw.folders
        .filter((f) => f && typeof f.id === 'string' && typeof f.name === 'string')
        .map((f, idx) => {
          const name = f.name.trim() || '未命名分组';
          const color =
            typeof f.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(f.color)
              ? f.color
              : defaultColorMap.get(name) || FOLDER_PALETTE[idx % FOLDER_PALETTE.length];
          return {
            id: f.id,
            name,
            color,
            parentId: typeof f.parentId === 'string' && f.parentId ? f.parentId : null,
            collapsed: Boolean(f.collapsed),
            order: typeof f.order === 'number' ? f.order : idx,
          };
        })
    : [];

  const folderIdSet = new Set(folders.map((f) => f.id));
  for (const f of folders) {
    if (f.parentId && (!folderIdSet.has(f.parentId) || f.parentId === f.id)) {
      f.parentId = null;
    }
  }

  const assignments = {};
  if (raw?.assignments && typeof raw.assignments === 'object') {
    for (const [convId, folderId] of Object.entries(raw.assignments)) {
      if (typeof folderId === 'string' && folderIdSet.has(folderId)) {
        assignments[convId] = folderId;
      }
    }
  }

  return { version: 1, folders, assignments };
}

function loadOrInitBookmarks(conversations) {
  if (fs.existsSync(BOOKMARKS_PATH)) {
    return sanitizeBookmarks(readJsonSafe(BOOKMARKS_PATH, { version: 1, folders: [], assignments: {} }));
  }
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
  const initial = { version: 1, folders, assignments };
  atomicWriteJson(BOOKMARKS_PATH, initial);
  return initial;
}

async function tryDirectUpdateConversation(convId, annotations) {
  const addr = process.env.ANTIGRAVITY_LS_ADDRESS;
  const token = process.env.ANTIGRAVITY_CSRF_TOKEN;
  if (!addr || !token) return false;
  const method = 'UpdateConversation';
  if (!ALLOWED_METHODS.has(method)) return false;

  const resp = await fetch(`http://${addr}/product.v1.ConversationService/${method}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Connect-Protocol-Version': '1',
      'x-antigravity-csrf-token': token,
    },
    body: JSON.stringify({ conversationId: convId, annotations }),
  });
  return resp.ok;
}

async function tryDirectDeleteConversation(convId) {
  const addr = process.env.ANTIGRAVITY_LS_ADDRESS;
  const token = process.env.ANTIGRAVITY_CSRF_TOKEN;
  if (!addr || !token) return false;
  const method = 'DeleteConversation';
  if (!ALLOWED_METHODS.has(method)) return false;

  const resp = await fetch(`http://${addr}/product.v1.ConversationService/${method}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Connect-Protocol-Version': '1',
      'x-antigravity-csrf-token': token,
    },
    body: JSON.stringify({ conversationId: convId }),
  });
  return resp.ok;
}

function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

function sendJson(res, status, data) {
  setCorsHeaders(res);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(data), 'utf8');
}

function readJsonBody(req, maxBytes = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Request body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? JSON.parse(text) : {});
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === 'OPTIONS') {
      setCorsHeaders(res);
      res.writeHead(204);
      res.end();
      return;
    }

    const url = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`);
    const pathname = url.pathname;

    if (req.method === 'GET' && pathname === '/api/health') {
      sendJson(res, 200, { ok: true, port: PORT });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/state') {
      const cache = readJsonSafe(CACHE_PATH, { version: 1, syncedAt: null, conversations: [] });
      const conversations = (Array.isArray(cache.conversations) ? cache.conversations : []).map((c) => ({
        ...c,
        brainCount: countBrainFiles(c.id),
      }));
      const bookmarks = loadOrInitBookmarks(conversations);
      const pending = readJsonSafe(PENDING_PATH, { updates: {} });
      sendJson(res, 200, {
        conversations,
        bookmarks,
        defaultCategories: DEFAULT_CATEGORIES.map((c) => c.name),
        pendingCount: Object.keys(pending?.updates || {}).length,
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/bookmarks') {
      const body = await readJsonBody(req);
      const sanitized = sanitizeBookmarks(body);
      atomicWriteJson(BOOKMARKS_PATH, sanitized);
      sendJson(res, 200, { ok: true, bookmarks: sanitized });
      return;
    }

    const updateMatch = pathname.match(/^\/api\/conversations\/([^/]+)\/update$/);
    if (req.method === 'POST' && updateMatch) {
      const convId = decodeURIComponent(updateMatch[1]);
      if (!isValidConvId(convId)) {
        sendJson(res, 400, { error: 'Invalid conversationId' });
        return;
      }
      const body = await readJsonBody(req);
      const patch = {};
      if (typeof body.title === 'string') patch.title = body.title;
      if (Array.isArray(body.tags)) {
        patch.tags = body.tags.map((t) => String(t).trim()).filter(Boolean);
      }
      if (typeof body.archived === 'boolean') patch.archived = body.archived;
      if (typeof body.pinned === 'boolean') patch.pinned = body.pinned;
      if (typeof body.starred === 'boolean') patch.starred = body.starred;

      if (Object.keys(patch).length === 0) {
        sendJson(res, 400, { error: 'No valid update fields' });
        return;
      }

      const cache = readJsonSafe(CACHE_PATH, { version: 1, syncedAt: null, conversations: [] });
      const list = Array.isArray(cache.conversations) ? cache.conversations : [];
      const idx = list.findIndex((c) => c.id === convId);
      let updatedConv = null;
      if (idx !== -1) {
        updatedConv = { ...list[idx] };
        if (patch.title !== undefined) {
          updatedConv.title = patch.title;
          updatedConv.customTitle = patch.title;
        }
        if (patch.tags !== undefined) updatedConv.tags = patch.tags;
        if (patch.archived !== undefined) updatedConv.archived = patch.archived;
        if (patch.pinned !== undefined) updatedConv.pinned = patch.pinned;
        if (patch.starred !== undefined) updatedConv.starred = patch.starred;
        list[idx] = updatedConv;
        atomicWriteJson(CACHE_PATH, { ...cache, conversations: list });
      }

      let synced = false;
      try {
        synced = await tryDirectUpdateConversation(convId, patch);
      } catch {
        synced = false;
      }

      const pending = readJsonSafe(PENDING_PATH, { updates: {} });
      const updates = pending?.updates && typeof pending.updates === 'object' ? { ...pending.updates } : {};
      if (!synced) {
        updates[convId] = { ...(updates[convId] || {}), ...patch, updatedAt: new Date().toISOString() };
        atomicWriteJson(PENDING_PATH, { updates });
      } else if (updates[convId]) {
        delete updates[convId];
        atomicWriteJson(PENDING_PATH, { updates });
      }

      sendJson(res, 200, {
        ok: true,
        conversation: updatedConv ? { ...updatedConv, brainCount: countBrainFiles(convId) } : null,
        synced,
        pendingCount: Object.keys(updates).length,
      });
      return;
    }

    const deleteMatch = pathname.match(/^\/api\/conversations\/([^/]+)\/delete$/);
    if (req.method === 'POST' && deleteMatch) {
      const convId = decodeURIComponent(deleteMatch[1]);
      if (!isValidConvId(convId)) {
        sendJson(res, 400, { error: 'Invalid conversationId' });
        return;
      }
      const body = await readJsonBody(req);
      if (body?.confirmed !== true) {
        sendJson(res, 400, { error: 'Deletion requires confirmed: true' });
        return;
      }

      const cache = readJsonSafe(CACHE_PATH, { version: 1, syncedAt: null, conversations: [] });
      const list = Array.isArray(cache.conversations) ? cache.conversations : [];
      const nextList = list.filter((c) => c.id !== convId);
      if (nextList.length !== list.length) {
        atomicWriteJson(CACHE_PATH, { ...cache, conversations: nextList });
      }

      if (fs.existsSync(BOOKMARKS_PATH)) {
        const bm = readJsonSafe(BOOKMARKS_PATH, { version: 1, folders: [], assignments: {} });
        if (bm.assignments && bm.assignments[convId]) {
          delete bm.assignments[convId];
          atomicWriteJson(BOOKMARKS_PATH, bm);
        }
      }

      let deleted = false;
      try {
        deleted = await tryDirectDeleteConversation(convId);
      } catch {
        deleted = false;
      }

      if (!deleted) {
        const pd = readJsonSafe(PENDING_DELETES_PATH, { ids: [] });
        const ids = Array.isArray(pd?.ids) ? pd.ids : [];
        if (!ids.includes(convId)) ids.push(convId);
        atomicWriteJson(PENDING_DELETES_PATH, { ids });
      }

      sendJson(res, 200, { ok: true, deleted });
      return;
    }

    if (req.method === 'GET' && (pathname === '/api/search-content' || pathname === '/api/search-brain')) {
      const q = (url.searchParams.get('q') || '').trim();
      const defaultScope = pathname === '/api/search-brain' ? 'brain' : 'all';
      const scope = url.searchParams.get('scope') || defaultScope;
      const hits = searchConversationsContent(q, scope);
      sendJson(res, 200, { query: q, scope, hits });
      return;
    }

    const filesMatch = pathname.match(/^\/api\/brain\/([^/]+)\/files$/);
    if (req.method === 'GET' && filesMatch) {
      const convId = decodeURIComponent(filesMatch[1]);
      if (!isValidConvId(convId)) {
        sendJson(res, 400, { error: 'Invalid conversationId' });
        return;
      }
      const dir = path.join(BRAIN_DIR, convId);
      if (!fs.existsSync(dir)) {
        sendJson(res, 200, { files: [] });
        return;
      }
      const files = fs
        .readdirSync(dir, { withFileTypes: true })
        .filter((e) => e.isFile())
        .map((e) => {
          const st = fs.statSync(path.join(dir, e.name));
          return {
            name: e.name,
            size: st.size,
            mtime: st.mtime.toISOString(),
            isMarkdown: e.name.toLowerCase().endsWith('.md'),
          };
        })
        .sort((a, b) => b.mtime.localeCompare(a.mtime));
      sendJson(res, 200, { files });
      return;
    }

    const fileMatch = pathname.match(/^\/api\/brain\/([^/]+)\/file$/);
    if (req.method === 'GET' && fileMatch) {
      const convId = decodeURIComponent(fileMatch[1]);
      const filename = url.searchParams.get('name') || '';
      if (!isValidConvId(convId) || !isValidSingleFilename(filename)) {
        sendJson(res, 400, { error: 'Invalid conversationId or filename' });
        return;
      }
      const fullPath = path.join(BRAIN_DIR, convId, filename);
      if (!fs.existsSync(fullPath)) {
        sendJson(res, 404, { error: 'File not found' });
        return;
      }
      const stat = fs.statSync(fullPath);
      const MAX_BYTES = 200 * 1024;
      let content;
      let truncated = false;
      if (stat.size > MAX_BYTES) {
        const fd = fs.openSync(fullPath, 'r');
        const buf = Buffer.alloc(MAX_BYTES);
        fs.readSync(fd, buf, 0, MAX_BYTES, 0);
        fs.closeSync(fd);
        content = buf.toString('utf8');
        truncated = true;
      } else {
        content = fs.readFileSync(fullPath, 'utf8');
      }
      sendJson(res, 200, { name: filename, size: stat.size, truncated, content });
      return;
    }

    sendJson(res, 404, { error: 'Not Found' });
  } catch (err) {
    sendJson(res, 500, { error: err.message || 'Internal Server Error' });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Antigravity Shelf Bridge listening at http://127.0.0.1:${PORT}`);
});
