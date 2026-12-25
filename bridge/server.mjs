import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createShelfInjector } from './injector.mjs';

const portArg = process.argv.find((a) => a.startsWith('--port='));
const PORT = portArg ? Number(portArg.slice('--port='.length)) : 18766;
const modeArg = process.argv.find((a) => a.startsWith('--mode='));
const INJECT_MODE = modeArg ? modeArg.slice('--mode='.length) : process.env.SHELF_INJECT_MODE || 'auto';
const i18nArg = process.argv.find((a) => a.startsWith('--i18n='));
const I18N_MODE = i18nArg ? i18nArg.slice('--i18n='.length) : process.env.SHELF_I18N || 'on';
const srcDirArg = process.argv.find((a) => a.startsWith('--src-dir='));
const SERVER_DIR = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const SRC_DIR = srcDirArg
  ? path.resolve(srcDirArg.slice('--src-dir='.length))
  : fs.existsSync(path.resolve(SERVER_DIR, '..', 'src', 'shelf.js'))
  ? path.resolve(SERVER_DIR, '..', 'src')
  : path.resolve(SERVER_DIR, 'src');

const DATA_DIR = path.join(os.homedir(), '.gemini', 'antigravity', 'plugin_data', 'antigravity-shelf');
const BRAIN_DIR = path.join(os.homedir(), '.gemini', 'antigravity', 'brain');
const SUMMARIES_DB_PATH = path.join(os.homedir(), '.gemini', 'antigravity', 'conversation_summaries.db');
const CACHE_PATH = path.join(DATA_DIR, 'conversations_cache.json');
const BOOKMARKS_PATH = path.join(DATA_DIR, 'bookmarks.json');
const PENDING_PATH = path.join(DATA_DIR, 'pending_updates.json');
const PENDING_DELETES_PATH = path.join(DATA_DIR, 'pending_deletes.json');

fs.mkdirSync(DATA_DIR, { recursive: true });

let DatabaseSync = null;
try {
  const sqliteMod = await import('node:sqlite');
  if (typeof sqliteMod.DatabaseSync === 'function') {
    DatabaseSync = sqliteMod.DatabaseSync;
  }
} catch {
  DatabaseSync = null;
}

const DEFAULT_CATEGORIES = [
  { name: '工作项目', color: '#3b82f6' },
  { name: 'AI 配置', color: '#8b5cf6' },
  { name: '调研学习', color: '#10b981' },
  { name: '问题排查', color: '#f59e0b' },
  { name: '系统工具', color: '#64748b' },
  { name: '日常事务', color: '#06b6d4' },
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
  let clean = items[0];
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

/**
 * 只读短连接打开官方 conversation_summaries.db，查完立刻关闭，0 文件锁驻留
 */
function withSummariesDb(fn) {
  if (!DatabaseSync || !fs.existsSync(SUMMARIES_DB_PATH)) return null;
  let db = null;
  try {
    db = new DatabaseSync(SUMMARIES_DB_PATH, { open: true, readOnly: true });
    return fn(db);
  } catch {
    return null;
  } finally {
    if (db) {
      try {
        db.close();
      } catch {}
    }
  }
}

function getSubagentIdsFromDb(db) {
  const ids = new Set();
  try {
    const sRows = db
      .prepare(
        `SELECT conversation_id FROM conversation_summaries WHERE nesting_depth > 0 OR (parent_conversation_id IS NOT NULL AND parent_conversation_id != '')`
      )
      .all();
    for (const r of sRows) {
      if (r.conversation_id) ids.add(r.conversation_id);
    }
  } catch {}
  try {
    const pRows = db.prepare(`SELECT conversation_id FROM conversation_parents`).all();
    for (const r of pRows) {
      if (r.conversation_id) ids.add(r.conversation_id);
    }
  } catch {}
  return ids;
}

function loadLiveDbSummaries() {
  return withSummariesDb((db) => {
    const subagentIds = getSubagentIdsFromDb(db);
    const rows = db
      .prepare(
        `SELECT conversation_id, title, preview, step_count, last_modified_time, workspace_uris, status, parent_conversation_id, nesting_depth, not_fully_idle FROM conversation_summaries`
      )
      .all();
    const map = new Map();
    for (const r of rows) {
      if (subagentIds.has(r.conversation_id)) continue;
      const ws = parseWorkspaceInfo(r.workspace_uris);
      map.set(r.conversation_id, {
        id: r.conversation_id,
        title: String(r.title || '').trim(),
        preview: String(r.preview || '').trim(),
        stepCount: Number(r.step_count || 0),
        lastModifiedTime: String(r.last_modified_time || '').trim(),
        workspace: ws.workspace,
        workspaceUri: ws.workspaceUri,
        status: String(r.status || ''),
        notFullyIdle: Boolean(r.not_fully_idle),
      });
    }
    return { map, subagentIds };
  });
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

// 有界增量内存缓存（上限 400 条），避免长跑内存单调增长
const MAX_INDEX_CACHE_ENTRIES = 400;
const contentIndexCache = new Map();

function setIndexCache(filePath, value) {
  if (contentIndexCache.has(filePath)) {
    contentIndexCache.delete(filePath);
  }
  contentIndexCache.set(filePath, value);
  while (contentIndexCache.size > MAX_INDEX_CACHE_ENTRIES) {
    const oldestKey = contentIndexCache.keys().next().value;
    if (oldestKey === undefined) break;
    contentIndexCache.delete(oldestKey);
  }
}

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
    if (cached && cached.mtimeMs === st.mtimeMs && cached.size === st.size) {
      // 刷新 LRU 位置
      setIndexCache(filePath, cached);
      return cached.entries;
    }
    const entries = parserFn(filePath);
    setIndexCache(filePath, { mtimeMs: st.mtimeMs, size: st.size, entries });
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
    let kind = '';
    let label = '';
    if (typ === 'USER_INPUT' || src.startsWith('USER')) {
      kind = 'user';
      label = '我的消息';
    } else if (typ === 'PLANNER_RESPONSE' && obj.content) {
      kind = 'agent';
      label = 'AI 回复';
    } else {
      continue;
    }
    const text = normalizePlainText(obj.content);
    if (!text) continue;
    entries.push({ kind, label, text, lower: text.toLowerCase() });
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
  if (idx === -1) return text.slice(0, 96);
  const start = Math.max(0, idx - 30);
  const end = Math.min(text.length, idx + firstTerm.length + 66);
  return (start > 0 ? '...' : '') + text.slice(start, end) + (end < text.length ? '...' : '');
}

function countOccurrences(lower, term) {
  if (!term) return 0;
  let count = 0;
  let pos = 0;
  while (pos <= lower.length - term.length) {
    const idx = lower.indexOf(term, pos);
    if (idx === -1) break;
    count++;
    pos = idx + term.length;
    if (count >= 50) break;
  }
  return count;
}

function escapeLikePattern(term) {
  return String(term || '').replace(/[\\%_]/g, '\\$&');
}

function searchViaSqlite(terms) {
  return withSummariesDb((db) => {
    const subagentIds = getSubagentIdsFromDb(db);
    const hitsByConv = new Map();
    const isAllAsciiAlphaNum = terms.every((t) => /^[a-z0-9_]{2,}$/i.test(t));

    // 先跑 FTS5 前缀通道拿 bm25 分数（纯 ASCII 词最精准最快）
    const bm25Map = new Map();
    if (isAllAsciiAlphaNum) {
      try {
        const ftsExpr = terms.map((t) => `"${t.replace(/"/g, '""')}"*`).join(' AND ');
        const ftsRows = db
          .prepare(
            `SELECT conversation_id, bm25(conversations_fts, 0,0,0,0,0,0,0,0,0,0, 8.0, 5.0, 3.0, 2.0, 1.0) AS rank FROM conversations_fts WHERE conversations_fts MATCH ?`
          )
          .all(ftsExpr);
        for (const r of ftsRows) {
          if (!r.conversation_id || subagentIds.has(r.conversation_id)) continue;
          const prev = bm25Map.get(r.conversation_id);
          const rankNum = Number(r.rank || 0);
          if (prev === undefined || rankNum < prev) bm25Map.set(r.conversation_id, rankNum);
        }
      } catch {}
    }

    // 块级 LIKE 通道：确保中文句中词与代码标点子串 0 漏检（实测 254 chunk 仅 ~3.7ms）
    const whereParts = [];
    const params = [];
    for (const t of terms) {
      const pat = `%${escapeLikePattern(t)}%`;
      whereParts.push(
        `(title LIKE ? ESCAPE '\\' OR workspace LIKE ? ESCAPE '\\' OR project LIKE ? ESCAPE '\\' OR user_body LIKE ? ESCAPE '\\' OR agent_body LIKE ? ESCAPE '\\')`
      );
      params.push(pat, pat, pat, pat, pat);
    }

    const rows = db
      .prepare(
        `SELECT conversation_id, title, workspace, project, user_body, agent_body FROM conversations_fts WHERE ${whereParts.join(' AND ')}`
      )
      .all(...params);

    const priorityMap = { brain: 4, workspace: 3, user: 2, agent: 1 };

    const pushHit = (convId, hitObj) => {
      if (!hitsByConv.has(convId)) {
        hitsByConv.set(convId, { totalHits: 0, scoreBoost: 0, items: [] });
      }
      const bucket = hitsByConv.get(convId);
      bucket.totalHits += hitObj.matchCount || 1;
      const bm25 = bm25Map.get(convId);
      if (bm25 !== undefined) {
        const boost = Math.max(0, Math.min(20, Math.round(-bm25 * 2)));
        if (boost > bucket.scoreBoost) bucket.scoreBoost = boost;
      }
      bucket.items.push(hitObj);
    };

    for (const r of rows) {
      const cid = r.conversation_id;
      if (!cid || subagentIds.has(cid) || !isValidConvId(cid)) continue;

      const wsText = [r.workspace, r.project].filter(Boolean).join(' / ').trim();
      const wsLower = wsText.toLowerCase();
      if (wsText && terms.some((t) => wsLower.includes(t))) {
        const anchor = terms.find((t) => wsLower.includes(t)) || terms[0];
        pushHit(cid, {
          kind: 'workspace',
          file: '工作区',
          snippet: buildSnippet(wsText, wsLower, anchor),
          matchCount: terms.reduce((s, t) => s + countOccurrences(wsLower, t), 0),
        });
      }

      const userText = normalizePlainText(r.user_body || '');
      if (userText) {
        const userLower = userText.toLowerCase();
        const count = terms.reduce((s, t) => s + countOccurrences(userLower, t), 0);
        if (count > 0) {
          const anchor = terms.find((t) => userLower.includes(t)) || terms[0];
          pushHit(cid, {
            kind: 'user',
            file: '我的消息',
            snippet: buildSnippet(userText, userLower, anchor),
            matchCount: count,
          });
        }
      }

      const agentText = normalizePlainText(r.agent_body || '');
      if (agentText) {
        const agentLower = agentText.toLowerCase();
        const count = terms.reduce((s, t) => s + countOccurrences(agentLower, t), 0);
        if (count > 0) {
          const anchor = terms.find((t) => agentLower.includes(t)) || terms[0];
          pushHit(cid, {
            kind: 'agent',
            file: 'AI 回复',
            snippet: buildSnippet(agentText, agentLower, anchor),
            matchCount: count,
          });
        }
      }
    }

    // 跨 chunk 聚合兜底：多词查询时，词分别出现在同一对话的不同 chunk 里也要召回
    if (terms.length > 1) {
      const orParts = [];
      const orParams = [];
      for (const t of terms) {
        const pat = `%${escapeLikePattern(t)}%`;
        orParts.push(
          `(title LIKE ? ESCAPE '\\' OR workspace LIKE ? ESCAPE '\\' OR project LIKE ? ESCAPE '\\' OR user_body LIKE ? ESCAPE '\\' OR agent_body LIKE ? ESCAPE '\\')`
        );
        orParams.push(pat, pat, pat, pat, pat);
      }
      const crossRows = db
        .prepare(
          `SELECT conversation_id, title, workspace, project, user_body, agent_body FROM conversations_fts WHERE ${orParts.join(' OR ')}`
        )
        .all(...orParams);
      const coverage = new Map();
      for (const r of crossRows) {
        const cid = r.conversation_id;
        if (!cid || subagentIds.has(cid) || hitsByConv.has(cid)) continue;
        const combined = normalizePlainText([r.title, r.workspace, r.project, r.user_body, r.agent_body].join(' '));
        const low = combined.toLowerCase();
        if (!coverage.has(cid)) coverage.set(cid, { matched: new Set(), sample: null });
        const cov = coverage.get(cid);
        for (const t of terms) {
          if (low.includes(t)) {
            cov.matched.add(t);
            if (!cov.sample) {
              const userLow = normalizePlainText(r.user_body || '').toLowerCase();
              const isUser = userLow.includes(t);
              cov.sample = {
                kind: isUser ? 'user' : 'agent',
                file: isUser ? '我的消息' : 'AI 回复',
                snippet: buildSnippet(combined, low, t),
                matchCount: 1,
              };
            }
          }
        }
      }
      for (const [cid, cov] of coverage.entries()) {
        if (cov.matched.size === terms.length && cov.sample) {
          pushHit(cid, cov.sample);
        }
      }
    }

    // 对每个命中的对话，按优先级保留前 3 条并附带总次数
    const result = {};
    for (const [cid, bucket] of hitsByConv.entries()) {
      bucket.items.sort((a, b) => (priorityMap[b.kind] || 0) - (priorityMap[a.kind] || 0) || (b.matchCount || 0) - (a.matchCount || 0));
      const top = bucket.items.slice(0, 3).map(({ matchCount, ...rest }) => ({
        ...rest,
        totalHits: bucket.totalHits,
        scoreBoost: bucket.scoreBoost,
      }));
      if (top.length > 0) result[cid] = top;
    }

    return { engine: isAllAsciiAlphaNum ? 'sqlite-fts+like' : 'sqlite-like', subagentIds, hits: result };
  });
}

function searchBrainMarkdown(terms, subagentIds) {
  const brainHits = {};
  if (!fs.existsSync(BRAIN_DIR)) return brainHits;
  let dirs = [];
  try {
    dirs = fs.readdirSync(BRAIN_DIR, { withFileTypes: true });
  } catch {
    return brainHits;
  }
  for (const d of dirs) {
    if (!d.isDirectory() || !isValidConvId(d.name)) continue;
    if (subagentIds && subagentIds.has(d.name)) continue;
    const convDir = path.join(BRAIN_DIR, d.name);
    let files = [];
    try {
      files = fs.readdirSync(convDir, { withFileTypes: true });
    } catch {
      continue;
    }
    const convEntries = [];
    for (const f of files) {
      if (!f.isFile() || !f.name.toLowerCase().endsWith('.md')) continue;
      convEntries.push(...getCachedFileEntries(path.join(convDir, f.name), parseMarkdownFile));
    }
    if (convEntries.length === 0) continue;
    const matched = [];
    let totalHits = 0;
    for (const entry of convEntries) {
      if (terms.every((t) => entry.lower.includes(t))) {
        const count = terms.reduce((s, t) => s + countOccurrences(entry.lower, t), 0);
        totalHits += count;
        const anchor = terms.find((t) => entry.lower.includes(t)) || terms[0];
        matched.push({
          kind: 'brain',
          file: entry.label,
          snippet: buildSnippet(entry.text, entry.lower, anchor),
          matchCount: count,
        });
      }
    }
    if (matched.length > 0) {
      matched.sort((a, b) => b.matchCount - a.matchCount);
      brainHits[d.name] = matched.slice(0, 3).map(({ matchCount, ...rest }) => ({
        ...rest,
        totalHits,
        scoreBoost: 6,
      }));
    }
  }
  return brainHits;
}

function searchTranscriptFallback(terms) {
  const hits = {};
  if (!fs.existsSync(BRAIN_DIR)) return hits;
  const dirs = fs.readdirSync(BRAIN_DIR, { withFileTypes: true });
  for (const d of dirs) {
    if (!d.isDirectory() || !isValidConvId(d.name)) continue;
    const tPath = path.join(BRAIN_DIR, d.name, '.system_generated', 'logs', 'transcript.jsonl');
    if (!fs.existsSync(tPath)) continue;
    const convEntries = getCachedFileEntries(tPath, parseTranscriptFile);
    if (convEntries.length === 0) continue;
    const convHits = [];
    let totalHits = 0;
    for (const entry of convEntries) {
      if (terms.every((t) => entry.lower.includes(t))) {
        const count = terms.reduce((s, t) => s + countOccurrences(entry.lower, t), 0);
        totalHits += count;
        const anchor = terms.find((t) => entry.lower.includes(t)) || terms[0];
        if (convHits.length < 3) {
          convHits.push({
            kind: entry.kind,
            file: entry.label,
            snippet: buildSnippet(entry.text, entry.lower, anchor),
          });
        }
      }
    }
    if (convHits.length > 0) {
      hits[d.name] = convHits.map((h) => ({ ...h, totalHits, scoreBoost: 0 }));
    }
  }
  return hits;
}

function searchConversationsContent(query, scope = 'all') {
  const t0 = performance.now();
  const terms = String(query || '')
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 8);
  if (terms.length === 0) {
    return { engine: 'empty', elapsedMs: 0, hits: {} };
  }

  let engine = 'none';
  let subagentIds = null;
  const merged = {};

  if (scope === 'all' || scope === 'transcript') {
    const sqlRes = searchViaSqlite(terms);
    if (sqlRes) {
      engine = sqlRes.engine;
      subagentIds = sqlRes.subagentIds;
      for (const [cid, arr] of Object.entries(sqlRes.hits)) {
        merged[cid] = arr;
      }
    } else {
      engine = 'transcript-fallback';
      const fb = searchTranscriptFallback(terms);
      for (const [cid, arr] of Object.entries(fb)) {
        merged[cid] = arr;
      }
    }
  }

  if (scope === 'all' || scope === 'brain') {
    if (!subagentIds) {
      const idsRes = withSummariesDb((db) => getSubagentIdsFromDb(db));
      if (idsRes) subagentIds = idsRes;
    }
    const brainHits = searchBrainMarkdown(terms, subagentIds);
    engine = engine === 'none' ? 'brain-cache' : `${engine}+brain`;
    for (const [cid, arr] of Object.entries(brainHits)) {
      if (merged[cid]) {
        const prevTotal = merged[cid][0]?.totalHits || 0;
        const brainTotal = arr[0]?.totalHits || 0;
        const combined = [...arr, ...merged[cid]].slice(0, 3);
        merged[cid] = combined.map((h) => ({ ...h, totalHits: prevTotal + brainTotal }));
      } else {
        merged[cid] = arr;
      }
    }
  }

  const elapsedMs = Number((performance.now() - t0).toFixed(2));
  return { engine, elapsedMs, hits: merged };
}

function sanitizeBookmarks(raw) {
  const defaultColorMap = new Map(DEFAULT_CATEGORIES.map((c) => [c.name, c.color]));
  const rawFolders = Array.isArray(raw?.folders) ? raw.folders : [];
  const folders = rawFolders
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
    });

  const byId = new Map(folders.map((f) => [f.id, f]));
  // 防环 + 最大 2 级深度拍平
  for (const f of folders) {
    if (!f.parentId) continue;
    if (!byId.has(f.parentId) || f.parentId === f.id) {
      f.parentId = null;
      continue;
    }
    const visited = new Set([f.id]);
    let cur = byId.get(f.parentId);
    let topValid = cur;
    let isCycle = false;
    while (cur && cur.parentId) {
      if (visited.has(cur.id)) {
        isCycle = true;
        break;
      }
      visited.add(cur.id);
      const next = byId.get(cur.parentId);
      if (!next) break;
      topValid = next;
      cur = next;
    }
    f.parentId = isCycle || !topValid || topValid.id === f.id ? null : topValid.id;
  }

  const folderIdSet = new Set(folders.map((f) => f.id));
  const assignments = {};
  if (raw?.assignments && typeof raw.assignments === 'object') {
    for (const [convId, folderId] of Object.entries(raw.assignments)) {
      if (typeof folderId === 'string' && folderIdSet.has(folderId)) {
        assignments[convId] = folderId;
      }
    }
  }

  const updatedAt = typeof raw?.updatedAt === 'number' && Number.isFinite(raw.updatedAt) ? raw.updatedAt : 0;
  return { version: 1, updatedAt, folders, assignments };
}

function loadOrInitBookmarks(conversations) {
  if (fs.existsSync(BOOKMARKS_PATH)) {
    return sanitizeBookmarks(readJsonSafe(BOOKMARKS_PATH, { version: 1, updatedAt: 0, folders: [], assignments: {} }));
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
  const initial = { version: 1, updatedAt: Date.now(), folders, assignments };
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

const ALLOWED_CORS_PREFIXES = [
  'http://127.0.0.1',
  'https://127.0.0.1',
  'http://localhost',
  'https://localhost',
  'vscode-file://',
];

function isAllowedCorsOrigin(origin) {
  if (!origin || typeof origin !== 'string') return false;
  return ALLOWED_CORS_PREFIXES.some((prefix) => origin.startsWith(prefix));
}

function setCorsHeaders(res, req) {
  const origin = req?.headers?.origin;
  if (origin && isAllowedCorsOrigin(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

function sendJson(res, status, data) {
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

const injector = createShelfInjector({ srcDir: SRC_DIR, requestedMode: INJECT_MODE, i18nMode: I18N_MODE });

const server = http.createServer(async (req, res) => {
  try {
    setCorsHeaders(res, req);
    if (req.method === 'OPTIONS') {
      const origin = req.headers?.origin;
      if (origin && !isAllowedCorsOrigin(origin)) {
        res.writeHead(403);
        res.end();
        return;
      }
      res.writeHead(204);
      res.end();
      return;
    }

    const url = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`);
    const pathname = url.pathname;

    if (req.method === 'GET' && pathname === '/api/health') {
      sendJson(res, 200, {
        ok: true,
        port: PORT,
        sqlite: Boolean(DatabaseSync && fs.existsSync(SUMMARIES_DB_PATH)),
        injector: injector.getStatus(),
      });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/state') {
      const cache = readJsonSafe(CACHE_PATH, { version: 1, syncedAt: null, conversations: [] });
      const pending = readJsonSafe(PENDING_PATH, { updates: {} });
      const pendingUpdates = pending?.updates && typeof pending.updates === 'object' ? pending.updates : {};
      const pendingDel = readJsonSafe(PENDING_DELETES_PATH, { ids: [] });
      const deletedSet = new Set(Array.isArray(pendingDel?.ids) ? pendingDel.ids : []);

      const dbRes = loadLiveDbSummaries();
      const dbMap = dbRes?.map || new Map();
      const subagentIds = dbRes?.subagentIds || new Set();

      const mergedById = new Map();
      for (const c of Array.isArray(cache.conversations) ? cache.conversations : []) {
        if (!c || !c.id || deletedSet.has(c.id) || subagentIds.has(c.id)) continue;
        mergedById.set(c.id, { ...c });
      }

      // 实时融合 SQLite 摘要（即使 Hook 断更也能拿到最新对话元数据）
      for (const [cid, dbItem] of dbMap.entries()) {
        if (deletedSet.has(cid)) continue;
        const prev = mergedById.get(cid);
        if (prev) {
          mergedById.set(cid, {
            ...prev,
            title: prev.customTitle || prev.title || dbItem.title || '(无标题)',
            preview: dbItem.preview || prev.preview || prev.summary || '',
            stepCount: dbItem.stepCount || prev.stepCount || 0,
            workspace: dbItem.workspace || prev.workspace || '',
            workspaceUri: dbItem.workspaceUri || prev.workspaceUri || '',
            updateTime: dbItem.lastModifiedTime || prev.updateTime || '',
          });
        } else {
          mergedById.set(cid, {
            id: cid,
            title: dbItem.title || dbItem.preview.slice(0, 40) || '(无标题)',
            customTitle: '',
            summary: dbItem.preview.slice(0, 120) || '',
            preview: dbItem.preview || '',
            stepCount: dbItem.stepCount || 0,
            workspace: dbItem.workspace || '',
            workspaceUri: dbItem.workspaceUri || '',
            tags: [],
            archived: false,
            pinned: false,
            starred: false,
            runState: dbItem.notFullyIdle ? 'RUN_STATE_RUNNING' : 'RUN_STATE_IDLE',
            updateTime: dbItem.lastModifiedTime || '',
            createTime: '',
          });
        }
      }

      const conversations = [];
      for (const [cid, item] of mergedById.entries()) {
        const patch = pendingUpdates[cid];
        const finalItem = patch && typeof patch === 'object' ? { ...item, ...patch } : item;
        if (patch && patch.title !== undefined) finalItem.customTitle = patch.title;

        const isBlank =
          Number(finalItem.stepCount || 0) === 0 &&
          (!finalItem.title || finalItem.title === '(无标题)') &&
          !finalItem.customTitle &&
          !finalItem.preview &&
          !finalItem.summary;
        if (isBlank) continue;

        finalItem.brainCount = countBrainFiles(cid);
        conversations.push(finalItem);
      }

      const bookmarks = loadOrInitBookmarks(conversations);
      sendJson(res, 200, {
        conversations,
        bookmarks,
        pendingUpdates,
        defaultCategories: DEFAULT_CATEGORIES.map((c) => c.name),
        pendingCount: Object.keys(pendingUpdates).length,
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/bookmarks') {
      const body = await readJsonBody(req);
      const sanitized = sanitizeBookmarks({ ...body, updatedAt: Date.now() });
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

    if (req.method === 'POST' && pathname === '/api/conversations/batch-update') {
      const body = await readJsonBody(req);
      const items = Array.isArray(body?.items) ? body.items : [];
      const dryRun = body?.dryRun === true;
      const cache = readJsonSafe(CACHE_PATH, { version: 1, syncedAt: null, conversations: [] });
      const list = Array.isArray(cache.conversations) ? [...cache.conversations] : [];
      const byId = new Map(list.map((c, i) => [c.id, i]));

      const futureTitles = new Map();
      for (const c of list) futureTitles.set(c.id, c.title || '');
      for (const it of items) {
        if (!isValidConvId(it?.conversationId)) {
          sendJson(res, 400, { error: `Invalid conversationId: ${it?.conversationId}` });
          return;
        }
        if (it.title !== undefined) futureTitles.set(it.conversationId, String(it.title).trim());
      }
      const seen = new Map();
      for (const [cid, t] of futureTitles.entries()) {
        if (!t) continue;
        if (seen.has(t)) {
          sendJson(res, 409, { error: `Duplicate title: "${t}" (${seen.get(t)} vs ${cid})` });
          return;
        }
        seen.set(t, cid);
      }

      const rollbackItems = items.map((it) => {
        const idx = byId.get(it.conversationId);
        const prev = idx !== undefined ? list[idx] : {};
        return {
          conversationId: it.conversationId,
          title: prev.title,
          tags: prev.tags,
          archived: prev.archived,
          pinned: prev.pinned,
          starred: prev.starred,
        };
      });

      if (dryRun) {
        sendJson(res, 200, { ok: true, dryRun: true, count: items.length, rollbackPreview: rollbackItems });
        return;
      }

      const rbDir = path.join(DATA_DIR, 'rollbacks');
      fs.mkdirSync(rbDir, { recursive: true });
      const rbPath = path.join(rbDir, `rb_${Date.now()}.json`);
      atomicWriteJson(rbPath, { mode: 'rename', createdAt: new Date().toISOString(), items: rollbackItems });

      const pending = readJsonSafe(PENDING_PATH, { updates: {} });
      const updates = pending?.updates && typeof pending.updates === 'object' ? { ...pending.updates } : {};
      let syncedCount = 0;

      for (const it of items) {
        const patch = {};
        if (it.title !== undefined) patch.title = String(it.title).trim();
        if (it.tags !== undefined) patch.tags = it.tags;
        if (it.archived !== undefined) patch.archived = it.archived;
        if (it.pinned !== undefined) patch.pinned = it.pinned;
        if (it.starred !== undefined) patch.starred = it.starred;

        const idx = byId.get(it.conversationId);
        if (idx !== undefined) {
          const u = { ...list[idx], ...patch };
          if (patch.title !== undefined) u.customTitle = patch.title;
          list[idx] = u;
        }

        let synced = false;
        try {
          synced = await tryDirectUpdateConversation(it.conversationId, patch);
        } catch {
          synced = false;
        }
        if (synced) {
          syncedCount += 1;
          if (updates[it.conversationId]) delete updates[it.conversationId];
        } else {
          updates[it.conversationId] = { ...(updates[it.conversationId] || {}), ...patch, updatedAt: new Date().toISOString() };
        }
      }

      atomicWriteJson(CACHE_PATH, { ...cache, conversations: list });
      atomicWriteJson(PENDING_PATH, { updates });
      sendJson(res, 200, { ok: true, dryRun: false, count: items.length, syncedCount, rollbackPath: rbPath, pendingCount: Object.keys(updates).length });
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
        const bm = readJsonSafe(BOOKMARKS_PATH, { version: 1, updatedAt: 0, folders: [], assignments: {} });
        if (bm.assignments && bm.assignments[convId]) {
          delete bm.assignments[convId];
          bm.updatedAt = Date.now();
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
      const result = searchConversationsContent(q, scope);
      sendJson(res, 200, { query: q, scope, engine: result.engine, elapsedMs: result.elapsedMs, hits: result.hits });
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
  console.log(`Antigravity Shelf Bridge listening at http://127.0.0.1:${PORT} (mode=${INJECT_MODE})`);
  injector.start();
});
