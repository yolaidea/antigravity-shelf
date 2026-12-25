// === ANTIGRAVITY-SHELF:START ===
/**
 * Antigravity Shelf - WorkBuddy-style Left Native Sidebar Tree
 * Hot-reloaded by antigravity-codex-theme user/custom.js
 */
(function () {
  if (typeof window.__AG_SHELF_DISPOSE__ === 'function') {
    try {
      window.__AG_SHELF_DISPOSE__();
    } catch {}
  }

  const BRIDGE_BASE = 'http://127.0.0.1:18766';
  const STORAGE_KEY = 'ag_shelf_bookmarks_v1';
  const BOOKMARKS_DIRTY_KEY = 'ag_shelf_bookmarks_dirty_v1';
  const RECENT_COLLAPSED_KEY = 'ag_shelf_recent_collapsed';
  const GROUPS_COLLAPSED_KEY = 'ag_shelf_groups_collapsed';
  const SEARCH_HISTORY_KEY = 'ag_shelf_search_history_v1';
  const PENDING_FOLDER_KEY = 'ag_shelf_pending_folder_id';
  const DONE_DOT_TTL_MS = 3 * 60 * 1000;
  const OPTIMISTIC_TTL_MS = 25 * 1000;

  // 统一 8 大默认分组（与后端 DEFAULT_CATEGORIES 严格一致）
  const DEFAULT_FOLDERS = [
    { id: 'fld_default_1', name: 'AI配置', color: '#3b82f6', parentId: null, collapsed: true, order: 0 },
    { id: 'fld_default_2', name: '项目与MCP', color: '#8b5cf6', parentId: null, collapsed: true, order: 1 },
    { id: 'fld_default_3', name: '外力系统', color: '#14b8a6', parentId: null, collapsed: true, order: 2 },
    { id: 'fld_default_4', name: '网络与浏览器', color: '#06b6d4', parentId: null, collapsed: true, order: 3 },
    { id: 'fld_default_5', name: '账号风控', color: '#f59e0b', parentId: null, collapsed: true, order: 4 },
    { id: 'fld_default_6', name: '学习课程', color: '#10b981', parentId: null, collapsed: true, order: 5 },
    { id: 'fld_default_7', name: '系统运维', color: '#64748b', parentId: null, collapsed: true, order: 6 },
    { id: 'fld_default_8', name: '健身', color: '#ec4899', parentId: null, collapsed: true, order: 7 },
  ];

  const ICONS = {
    search: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5L13.8 13.8" stroke-linecap="round"/></svg>',
    plus: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M8 3.2v9.6M3.2 8h9.6"/></svg>',
    folder: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M2 4.5a1 1 0 0 1 1-1h3.2l1.3 1.5H13a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-7.5z"/></svg>',
    subFolder: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><path d="M2.2 4.2a1 1 0 0 1 1-1h2.8l1.2 1.3h5.6a1 1 0 0 1 1 1v5.8a1 1 0 0 1-1 1H3.2a1 1 0 0 1-1-1V4.2z"/><path d="M8 6.8v3.6M6.2 8.6h3.6" stroke-linecap="round"/></svg>',
    newChat: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4.2A1.7 1.7 0 0 1 4.7 2.5h6.6A1.7 1.7 0 0 1 13 4.2v5.1a1.7 1.7 0 0 1-1.7 1.7H6.8L4 13.3V11H4.7A1.7 1.7 0 0 1 3 9.3V4.2z"/><path d="M8 5.2v3.2M6.4 6.8h3.2"/></svg>',
    more: '<svg viewBox="0 0 16 16" fill="currentColor"><circle cx="3.5" cy="8" r="1.1"/><circle cx="8" cy="8" r="1.1"/><circle cx="12.5" cy="8" r="1.1"/></svg>',
    close: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M4 4l8 8M12 4l-8 8"/></svg>',
    native: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M2.5 4h11M2.5 8h11M2.5 12h7"/></svg>',
    chevDown: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M4.5 6.2L8 9.8l3.5-3.6"/></svg>',
    chevRight: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M6.2 4.5L9.8 8l-3.6 3.5"/></svg>',
    trash: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4.5h10M6.2 4.5V3h3.6v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5"/></svg>',
    archive: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><rect x="2" y="2.5" width="12" height="3" rx="1"/><path d="M3.2 5.5v7.5a1 1 0 0 0 1 1h7.6a1 1 0 0 0 1-1V5.5"/><path d="M6.5 8.8h3" stroke-linecap="round"/></svg>',
    locate: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="8" cy="8" r="4.2"/><circle cx="8" cy="8" r="1.2" fill="currentColor"/><path d="M8 1.8v1.6M8 12.6v1.6M1.8 8h1.6M12.6 8h1.6"/></svg>',
    workspace: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5.2 5.3L2.5 8l2.7 2.7M10.8 5.3L13.5 8l-2.7 2.7M9.1 3.5L6.9 12.5"/></svg>',
    clock: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="8" cy="8" r="5.5"/><path d="M8 4.8v3.4l2.2 1.3" stroke-linecap="round"/></svg>',
    layers: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><path d="M8 2.4L13.5 5.3 8 8.2 2.5 5.3 8 2.4z"/><path d="M2.5 8.2L8 11.1l5.5-2.9M2.5 11.1L8 14l5.5-2.9" stroke-linecap="round"/></svg>',
  };

  let disposed = false;
  let cachedStore = null;
  let cachedRouter = null;
  let storeUnsub = null;
  let routerUnsub = null;
  let domObserver = null;
  let domObserverTimer = null;
  let pollTimer = null;
  let reduxThrottleTimer = null;
  let searchTimer = null;
  let hoverCardTimer = null;
  let hoverCardHideTimer = null;
  let hoverCardConvId = null;
  let isComposing = false;
  let searchSeq = 0;
  let knownIdsBeforeCreate = new Set();
  let lastReduxRefs = { summaries: null, indexes: null, selectedId: null };
  let lastReduxDataSig = '';
  let lastBridgeFingerprint = '';

  const locallyDeletedIds = new Set();
  const prevRunningIds = new Set();
  const recentFinishedMap = new Map();
  const doneDotTimers = new Map();
  const optimisticPatches = new Map();

  function sanitizeFoldersLocal(rawFolders) {
    const folders = (Array.isArray(rawFolders) ? rawFolders : [])
      .filter((f) => f && typeof f.id === 'string' && typeof f.name === 'string')
      .map((f, idx) => ({
        id: f.id,
        name: f.name.trim() || '未命名分组',
        color: typeof f.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(f.color) ? f.color : '#64748b',
        parentId: typeof f.parentId === 'string' && f.parentId ? f.parentId : null,
        collapsed: Boolean(f.collapsed),
        order: typeof f.order === 'number' && Number.isFinite(f.order) ? f.order : idx,
      }));
    const byId = new Map(folders.map((f) => [f.id, f]));
    // 防环并强制拍平为最多 2 级树结构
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
    return folders;
  }

  function hasChildFolders(folderId, folders) {
    return (folders || []).some((f) => f.parentId === folderId);
  }

  function canBecomeChildOf(dragId, targetParentId, folders) {
    if (!dragId || !targetParentId || dragId === targetParentId) return false;
    const list = folders || [];
    const target = list.find((f) => f.id === targetParentId);
    if (!target || target.parentId) return false;
    if (hasChildFolders(dragId, list)) return false;
    return true;
  }

  function getFolderDisplayPath(folderId, folders) {
    if (!folderId) return null;
    const list = folders || [];
    const folder = list.find((f) => f.id === folderId);
    if (!folder) return null;
    const parent = folder.parentId ? list.find((f) => f.id === folder.parentId) || null : null;
    return {
      folder,
      parent,
      label: parent ? `${parent.name} / ${folder.name}` : folder.name,
    };
  }

  function loadLocalBookmarks() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.folders)) {
          return {
            version: 1,
            updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : 0,
            folders: sanitizeFoldersLocal(parsed.folders),
            assignments: parsed.assignments && typeof parsed.assignments === 'object' ? { ...parsed.assignments } : {},
          };
        }
      }
    } catch {}
    return { version: 1, updatedAt: 0, folders: DEFAULT_FOLDERS.map((f) => ({ ...f })), assignments: {} };
  }

  function saveLocalBookmarks(bm) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(bm));
    } catch {}
  }

  function saveSearchHistory(arr) {
    state.searchHistory = arr.slice(0, 8);
    try {
      localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(state.searchHistory));
    } catch {}
  }

  function loadSearchHistory() {
    try {
      const raw = localStorage.getItem(SEARCH_HISTORY_KEY);
      if (raw) {
        const arr = JSON.parse(raw);
        return Array.isArray(arr) ? arr.slice(0, 8) : [];
      }
    } catch {}
    return [];
  }

  const state = {
    nativeMode: false,
    bridgeOnline: false,
    bridgeCheckedOnce: false,
    bookmarksDirty: (() => {
      try {
        return localStorage.getItem(BOOKMARKS_DIRTY_KEY) === '1';
      } catch {
        return false;
      }
    })(),
    recentCollapsed: localStorage.getItem(RECENT_COLLAPSED_KEY) === '1',
    groupsCollapsed: localStorage.getItem(GROUPS_COLLAPSED_KEY) === '1',
    recentLimit: 5,
    searchFocused: false,
    searchQuery: '',
    searchFilter: 'all', // 'all' | 'brain' | 'archived' | 'pinned'
    searchContent: true,
    contentHits: {},
    searchHistory: loadSearchHistory(),
    kbIndex: -1,
    bookmarks: loadLocalBookmarks(),
    remoteConvs: [],
    selectedId: null,
  };

  function setBookmarksDirty(dirty) {
    state.bookmarksDirty = Boolean(dirty);
    try {
      if (state.bookmarksDirty) localStorage.setItem(BOOKMARKS_DIRTY_KEY, '1');
      else localStorage.removeItem(BOOKMARKS_DIRTY_KEY);
    } catch {}
  }

  function recordSearchHistory(term) {
    const t = String(term || '').trim();
    if (!t || t.length < 2) return;
    saveSearchHistory([t, ...state.searchHistory.filter((x) => x !== t)]);
  }

  function removeSearchHistoryItem(term) {
    saveSearchHistory(state.searchHistory.filter((x) => x !== term));
    renderHeaderControls();
  }

  function clearSearchHistory() {
    saveSearchHistory([]);
    renderHeaderControls();
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function escapeRegExp(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function highlightText(text, terms) {
    const esc = escapeHtml(text);
    if (!terms || terms.length === 0) return esc;
    const valid = terms.filter(Boolean).map(escapeRegExp);
    if (valid.length === 0) return esc;
    try {
      const re = new RegExp(`(${valid.join('|')})`, 'gi');
      return esc.replace(re, '<mark class="ag-shelf-hl">$1</mark>');
    } catch {
      return esc;
    }
  }

  function buildLocalSnippet(text, terms) {
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    if (!clean) return '';
    if (!terms || terms.length === 0) return clean.slice(0, 90);
    const low = clean.toLowerCase();
    const anchor = terms.find((t) => low.includes(t)) || '';
    if (!anchor) return '';
    const idx = low.indexOf(anchor);
    const start = Math.max(0, idx - 26);
    const end = Math.min(clean.length, idx + anchor.length + 62);
    return (start > 0 ? '...' : '') + clean.slice(start, end) + (end < clean.length ? '...' : '');
  }

  function parseQuerySyntax(rawQuery) {
    const input = String(rawQuery || '').trim();
    const filters = {
      folders: [],
      tags: [],
      workspaces: [],
      starred: false,
      pinned: false,
      archived: false,
      running: false,
      hasBrain: false,
    };
    const terms = [];
    let hasOperators = false;
    const tokenRe = /([a-z]+):(?:"([^"]+)"|(\S+))|(\S+)/gi;
    let match;
    while ((match = tokenRe.exec(input)) !== null) {
      if (match[1]) {
        const key = match[1].toLowerCase();
        const val = String(match[2] || match[3] || '').trim().toLowerCase();
        if (!val) continue;
        if (key === 'in') {
          filters.folders.push(val);
          hasOperators = true;
        } else if (key === 'tag') {
          filters.tags.push(val);
          hasOperators = true;
        } else if (key === 'ws') {
          filters.workspaces.push(val);
          hasOperators = true;
        } else if (key === 'is') {
          if (val === 'starred') {
            filters.starred = true;
            hasOperators = true;
          } else if (val === 'pinned') {
            filters.pinned = true;
            hasOperators = true;
          } else if (val === 'archived') {
            filters.archived = true;
            hasOperators = true;
          } else if (val === 'running') {
            filters.running = true;
            hasOperators = true;
          } else {
            terms.push(match[0].toLowerCase());
          }
        } else if (key === 'has' && val === 'brain') {
          filters.hasBrain = true;
          hasOperators = true;
        } else {
          terms.push(match[0].toLowerCase());
        }
      } else if (match[4]) {
        terms.push(match[4].toLowerCase());
      }
    }
    return { raw: input, filters, terms, freeText: terms.join(' '), hasOperators };
  }

  function compactAsciiFuzzyScore(needle, hayLower) {
    if (!needle || !hayLower || needle.length < 2 || !/^[a-z0-9_./-]+$/i.test(needle)) return 0;
    if (hayLower.includes(needle)) return 0;
    const maxSpan = Math.ceil(needle.length * 2.5) + 3;
    let bestSpan = Infinity;
    let bestBoundary = false;
    const first = needle[0];
    for (let start = 0; start < hayLower.length; start++) {
      if (hayLower[start] !== first) continue;
      let j = 1;
      let end = start;
      for (let i = start + 1; i < hayLower.length && j < needle.length; i++) {
        if (i - start > maxSpan) break;
        if (hayLower[i] === needle[j]) {
          end = i;
          j++;
        }
      }
      if (j === needle.length) {
        const span = end - start + 1;
        if (span <= maxSpan && span < bestSpan) {
          bestSpan = span;
          bestBoundary = start === 0 || /[\s/_.-]/.test(hayLower[start - 1]);
        }
      }
    }
    if (!Number.isFinite(bestSpan)) return 0;
    const ratio = needle.length / bestSpan;
    return Math.round(12 + ratio * 7 + (bestBoundary ? 3 : 0));
  }

  function scoreConversationMatch(conv, parsed, folderMeta, contentHitArr) {
    const f = parsed.filters;
    const folderLabel = folderMeta ? `${folderMeta.parent ? folderMeta.parent.name + ' ' : ''}${folderMeta.folder.name}`.toLowerCase() : '';
    const tagsLower = (conv.tags || []).map((t) => String(t).toLowerCase());
    const wsLower = `${conv.workspace || ''} ${conv.workspaceUri || ''}`.toLowerCase();

    if (f.folders.length > 0 && !f.folders.every((kw) => folderLabel.includes(kw))) {
      return { matched: false, score: -1 };
    }
    if (f.tags.length > 0 && !f.tags.every((kw) => tagsLower.some((t) => t.includes(kw)))) {
      return { matched: false, score: -1 };
    }
    if (f.workspaces.length > 0 && !f.workspaces.every((kw) => wsLower.includes(kw))) {
      return { matched: false, score: -1 };
    }
    if (f.starred && !conv.starred) return { matched: false, score: -1 };
    if (f.pinned && !conv.pinned) return { matched: false, score: -1 };
    if (f.archived && !conv.archived) return { matched: false, score: -1 };
    if (f.running && !conv.running) return { matched: false, score: -1 };
    if (f.hasBrain && !(conv.brainCount > 0)) return { matched: false, score: -1 };

    const terms = parsed.terms;
    if (terms.length === 0) return { matched: true, score: 1 };

    const titleLow = String(conv.title || '').toLowerCase();
    const previewLow = String(conv.preview || conv.summary || '').toLowerCase();
    const idLow = String(conv.id || '').toLowerCase();
    const tagJoin = tagsLower.join(' ');
    const hasContentArr = Array.isArray(contentHitArr) && contentHitArr.length > 0;

    let totalScore = 0;
    let allTermsHitLocally = true;

    for (const term of terms) {
      let termScore = 0;
      if (titleLow === term) termScore += 120;
      else if (titleLow.startsWith(term)) termScore += 85;
      else if (titleLow.includes(term)) termScore += 34;
      else termScore += compactAsciiFuzzyScore(term, titleLow);

      if (wsLower && wsLower.includes(term)) termScore += 28;
      else if (wsLower) termScore += compactAsciiFuzzyScore(term, wsLower);

      if (folderLabel.includes(term) || tagJoin.includes(term)) termScore += 24;
      if (previewLow.includes(term)) termScore += 20;
      if (idLow.includes(term)) termScore += 25;

      if (termScore === 0) allTermsHitLocally = false;
      totalScore += termScore;
    }

    if (!allTermsHitLocally && !hasContentArr) {
      return { matched: false, score: -1 };
    }

    if (hasContentArr) {
      const top = contentHitArr[0] || {};
      const totalHits = Number(top.totalHits || contentHitArr.length || 1);
      const boost = Number(top.scoreBoost || 0);
      totalScore += 26 + boost + Math.min(18, Math.round(Math.log2(1 + totalHits) * 5));
      if (contentHitArr.some((h) => h.kind === 'brain')) totalScore += 8;
      if (contentHitArr.some((h) => h.kind === 'user')) totalScore += 5;
    }

    if (conv.running) totalScore += 4;
    if (conv.pinned || conv.starred) totalScore += 3;
    const updMs = conv.updateMs || 0;
    if (updMs > 0) {
      const ageDays = Math.max(0, (Date.now() - updMs) / 86400000);
      if (ageDays < 1) totalScore += 5;
      else if (ageDays < 7) totalScore += 3;
      else if (ageDays < 30) totalScore += 1;
    }
    return { matched: true, score: totalScore };
  }

  function renderSimpleMd(md) {
    const esc = escapeHtml(md);
    const parts = esc.split(/```([^\n]*)\n([\s\S]*?)```/g);
    let out = '';
    for (let i = 0; i < parts.length; i += 3) {
      const p = (parts[i] || '')
        .replace(/^### (.*)$/gm, '<h4>$1</h4>')
        .replace(/^## (.*)$/gm, '<h3>$1</h3>')
        .replace(/^# (.*)$/gm, '<h2>$1</h2>')
        .replace(/^[-*] (.*)$/gm, '<li>$1</li>')
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/\n{2,}/g, '<br><br>')
        .replace(/\n/g, '<br>');
      out += p;
      if (i + 2 < parts.length) out += `<pre><code>${parts[i + 2]}</code></pre>`;
    }
    return out;
  }

  function showToast(msg) {
    const old = document.getElementById('ag-shelf-toast');
    if (old) old.remove();
    const t = document.createElement('div');
    t.id = 'ag-shelf-toast';
    t.className = 'ag-shelf-toast';
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2200);
  }

  function parseTimestampMs(raw) {
    if (raw === null || raw === undefined) return 0;
    if (typeof raw === 'number') {
      if (!Number.isFinite(raw) || raw <= 0) return 0;
      return raw < 1e12 ? Math.round(raw * 1000) : Math.round(raw);
    }
    if (typeof raw === 'bigint') {
      const n = Number(raw);
      if (!Number.isFinite(n) || n <= 0) return 0;
      return n < 1e12 ? Math.round(n * 1000) : Math.round(n);
    }
    if (typeof raw === 'string') {
      const trimmed = raw.trim();
      if (!trimmed) return 0;
      const num = Number(trimmed);
      if (Number.isFinite(num) && num > 0) return num < 1e12 ? Math.round(num * 1000) : Math.round(num);
      const parsed = Date.parse(trimmed);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    }
    if (typeof raw === 'object') {
      const sec = Number(raw.seconds);
      if (!Number.isFinite(sec) || sec <= 0) return 0;
      const nanos = Number(raw.nanos || 0);
      return Math.round(sec * 1000 + (Number.isFinite(nanos) ? nanos / 1e6 : 0));
    }
    return 0;
  }

  function formatRelativeTime(ms) {
    if (!ms || ms <= 0) return '';
    const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
    if (diffSec < 60) return '刚刚';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}分钟前`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}小时前`;
    const diffDay = Math.floor(diffHr / 24);
    if (diffDay <= 7) return `${diffDay}天前`;
    const d = new Date(ms);
    return `${d.getMonth() + 1}月${d.getDate()}日`;
  }

  function formatClock(ms) {
    if (!ms || ms <= 0) return '';
    const d = new Date(ms);
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function discoverFibers() {
    const anchors = [
      document.querySelector('[data-testid="conversation-list-sidebar"]'),
      document.querySelector('[data-testid="conversation-row-sidebar"]'),
      document.body,
    ];
    for (const el of anchors) {
      if (!el) continue;
      let fk = '';
      try {
        fk = Object.keys(el).find(
          (k) => k.startsWith('__reactFiber$') || k.startsWith('__reactInternalInstance$')
        );
      } catch {}
      if (!fk || !el[fk]) continue;
      let f = el[fk];
      for (let i = 0; i < 240 && f; i++, f = f.return) {
        const v = f.memoizedProps && f.memoizedProps.value;
        if (!v || typeof v !== 'object') continue;
        if (!cachedStore && v.store && typeof v.store.getState === 'function') cachedStore = v.store;
        if (!cachedRouter && typeof v.navigate === 'function' && v.routesByPath) cachedRouter = v;
        if (cachedStore && cachedRouter) break;
      }
    }
    if (cachedStore && !storeUnsub && typeof cachedStore.subscribe === 'function') {
      try { storeUnsub = cachedStore.subscribe(onReduxUpdate); } catch {}
    }
    if (cachedRouter && !routerUnsub && typeof cachedRouter.subscribe === 'function') {
      try {
        const unsub = cachedRouter.subscribe('onResolved', onRouteChange);
        if (typeof unsub === 'function') routerUnsub = unsub;
      } catch {}
    }
  }

  function findFocusedPaneCascadeId(node, focusedPaneId) {
    if (!node || typeof node !== 'object') return null;
    if (node.type === 'pane') {
      if (!focusedPaneId || node.id === focusedPaneId) return node.cascadeId || null;
      return null;
    }
    if (Array.isArray(node.children)) {
      for (const ch of node.children) {
        const hit = findFocusedPaneCascadeId(ch, focusedPaneId);
        if (hit) return hit;
      }
    }
    if (node.first) {
      const hit = findFocusedPaneCascadeId(node.first, focusedPaneId);
      if (hit) return hit;
    }
    if (node.second) {
      const hit = findFocusedPaneCascadeId(node.second, focusedPaneId);
      if (hit) return hit;
    }
    return null;
  }

  function syncSelectedHighlight(nextId) {
    state.selectedId = nextId || null;
    lastReduxRefs.selectedId = state.selectedId;
    const rows = document.querySelectorAll('#ag-shelf-body .ag-shelf-task-row');
    for (const r of rows) {
      r.classList.toggle('selected', Boolean(state.selectedId && r.dataset.cid === state.selectedId));
    }
  }

  function onRouteChange() {
    if (disposed) return;
    const nextId = resolveSelectedId(cachedStore ? cachedStore.getState() || null : null);
    if (nextId !== state.selectedId) {
      syncSelectedHighlight(nextId);
      renderBody();
    }
  }

  function resolveSelectedId(st) {
    const fromRedux =
      st?.conversation?.convoState?.cascadeId ||
      st?.conversation?.activeCascadeId ||
      st?.conversation?.cascadeId ||
      findFocusedPaneCascadeId(st?.multiConvoLayout?.rootNode, st?.multiConvoLayout?.focusedPaneId) ||
      null;
    if (fromRedux) return fromRedux;
    const m = String(window.location.pathname || '').match(/\/c\/([a-zA-Z0-9_-]+)/);
    if (m) return m[1];
    const activeLink =
      document.querySelector('[data-testid="conversation-row-sidebar"] a[aria-current="page"]') ||
      document.querySelector('[data-testid="conversation-row-sidebar"][data-selected="true"] a[href^="/c/"]');
    const href = activeLink?.getAttribute('href') || '';
    const m2 = href.match(/\/c\/([a-zA-Z0-9_-]+)/);
    return m2 ? m2[1] : null;
  }

  function applyOptimisticPatch(convId, patch) {
    if (!convId || !patch || typeof patch !== 'object') return;
    const prev = optimisticPatches.get(convId);
    const merged = prev ? { ...prev.patch, ...patch } : { ...patch };
    optimisticPatches.set(convId, { patch: merged, expireAt: Date.now() + OPTIMISTIC_TTL_MS });
  }

  function mergeWithOptimistic(conv) {
    const rec = optimisticPatches.get(conv.id);
    if (!rec) return conv;
    if (Date.now() > rec.expireAt) {
      optimisticPatches.delete(conv.id);
      return conv;
    }
    const p = rec.patch;
    const remaining = {};
    let stillPending = false;
    for (const [k, v] of Object.entries(p)) {
      if (conv[k] !== v) {
        remaining[k] = v;
        stillPending = true;
      }
    }
    if (!stillPending) {
      optimisticPatches.delete(conv.id);
      return conv;
    }
    rec.patch = remaining;
    const out = { ...conv, ...remaining };
    if (remaining.title !== undefined) out.customTitle = remaining.title;
    return out;
  }

  function readReduxLiveState() {
    if (!cachedStore) discoverFibers();
    const list = [];
    let loaded = false;
    if (!cachedStore) {
      state.selectedId = resolveSelectedId(null);
      return { loaded: false, list };
    }
    try {
      const st = cachedStore.getState() || {};
      state.selectedId = resolveSelectedId(st);
      const ts = st.trajectorySummaries;
      if (ts && typeof ts === 'object') {
        const summaries = ts.summaries && typeof ts.summaries === 'object' ? ts.summaries : {};
        const idx = ts.indexes && typeof ts.indexes === 'object' ? ts.indexes : {};
        const activeMap = idx.active || {};
        const pinnedMap = idx.pinned || {};
        const archivedMap = idx.archived || {};
        const topKeys =
          idx.topLevel && typeof idx.topLevel === 'object'
            ? Object.keys(idx.topLevel)
            : Object.keys(summaries);
        loaded = Object.keys(summaries).length > 0 || topKeys.length > 0;
        for (const id of topKeys) {
          const s = summaries[id];
          if (!s || typeof s !== 'object') continue;
          const rawTitle = String((s.annotations && s.annotations.title) || s.summary || '').trim();
          const stepCount = Number(s.stepCount || s.numSteps || 0);
          const isRunning = Boolean(
            Number(s.status) === 2 ||
              s.hasActiveChildren ||
              s.hasRunningSubagents ||
              s.notFullyIdle ||
              activeMap[id]
          );
          if (!rawTitle && stepCount === 0 && !isRunning) continue;
          const createdMs = parseTimestampMs(s.createdTime);
          const updateMs = parseTimestampMs(s.lastModifiedTime) || createdMs;
          let wsUri = '';
          let wsName = '';
          if (Array.isArray(s.workspaces) && s.workspaces.length > 0) {
            const firstWs = s.workspaces.find((w) => w && (typeof w === 'string' || w.workspaceFolderAbsoluteUri || w.uri || w.folderUri || w.name));
            if (typeof firstWs === 'string') {
              wsUri = firstWs;
            } else if (firstWs && typeof firstWs === 'object') {
              wsUri = String(firstWs.workspaceFolderAbsoluteUri || firstWs.uri || firstWs.folderUri || '');
              wsName = String(firstWs.name || '');
            }
            if (!wsName && wsUri) {
              const cleaned = wsUri.replace(/^file:\/\//i, '').replace(/[\\/]+$/, '');
              const seg = cleaned.split(/[\\/]/).filter(Boolean).pop() || '';
              try { wsName = decodeURIComponent(seg); } catch { wsName = seg; }
            }
          }
          list.push({
            id,
            title: rawTitle || '未命名对话',
            customTitle: s.annotations?.title || '',
            summary: s.summary || '',
            stepCount,
            workspace: wsName,
            workspaceUri: wsUri,
            tags: Array.isArray(s.annotations?.tags) ? s.annotations.tags : [],
            archived: Boolean(archivedMap[id] || s.annotations?.archived),
            pinned: Boolean(pinnedMap[id] || s.annotations?.pinned),
            starred: Boolean(s.annotations?.starred),
            running: isRunning,
            updateMs,
            createdMs,
            updateTime: updateMs ? new Date(updateMs).toISOString() : '',
          });
        }
      }
    } catch {}
    return { loaded, list };
  }

  function computeReduxDataSig(list) {
    const parts = [state.selectedId || ''];
    for (const c of list) {
      parts.push(`${c.id}:${c.updateMs}:${c.running ? 1 : 0}:${c.archived ? 1 : 0}:${c.pinned ? 1 : 0}:${c.starred ? 1 : 0}:${c.stepCount}:${c.title}`);
    }
    return parts.join('|');
  }

  function getMergedConversations() {
    const { loaded: reduxLoaded, list: reduxList } = readReduxLiveState();
    const remoteMap = new Map(state.remoteConvs.map((c) => [c.id, c]));
    const parsedQuery = parseQuerySyntax(state.searchQuery);
    const isSearchOrArchived =
      Boolean(state.searchQuery.trim()) || state.searchFilter === 'archived' || parsedQuery.filters.archived;

    if (reduxLoaded) {
      const merged = reduxList.map((r) => {
        const rem = remoteMap.get(r.id);
        return mergeWithOptimistic({
          ...r,
          preview: rem?.preview || r.summary || '',
          stepCount: Math.max(Number(r.stepCount || 0), Number(rem?.stepCount || 0)),
          workspace: rem?.workspace || r.workspace || '',
          workspaceUri: rem?.workspaceUri || r.workspaceUri || '',
          tags: r.tags.length > 0 ? r.tags : rem?.tags || [],
          brainCount: rem?.brainCount || 0,
        });
      });

      if (isSearchOrArchived) {
        const liveSet = new Set(merged.map((m) => m.id));
        for (const rem of state.remoteConvs) {
          if (!liveSet.has(rem.id)) {
            if (!state.searchQuery.trim() && state.searchFilter === 'archived' && !rem.archived) continue;
            const uMs = parseTimestampMs(rem.updateTime) || parseTimestampMs(rem.createTime);
            const cMs = parseTimestampMs(rem.createTime) || uMs;
            merged.push(mergeWithOptimistic({ ...rem, running: false, updateMs: uMs, createdMs: cMs }));
          }
        }
      }

      return merged
        .filter((c) => !locallyDeletedIds.has(c.id))
        .sort((a, b) => (b.updateMs || 0) - (a.updateMs || 0));
    }

    return [...state.remoteConvs]
      .filter((c) => !locallyDeletedIds.has(c.id))
      .map((c) => {
        const uMs = parseTimestampMs(c.updateTime) || parseTimestampMs(c.createTime);
        const cMs = parseTimestampMs(c.createTime) || uMs;
        return mergeWithOptimistic({
          ...c,
          running: c.runState === 'RUN_STATE_RUNNING',
          updateMs: uMs,
          createdMs: cMs,
        });
      })
      .sort((a, b) => (b.updateMs || 0) - (a.updateMs || 0));
  }

  function autoAssignByTagsAndPending(convs) {
    let changed = false;
    const pendingFid = sessionStorage.getItem(PENDING_FOLDER_KEY);
    if (pendingFid && state.bookmarks.folders.some((f) => f.id === pendingFid)) {
      const created = convs.find((c) => !knownIdsBeforeCreate.has(c.id));
      if (created) {
        sessionStorage.removeItem(PENDING_FOLDER_KEY);
        state.bookmarks.assignments[created.id] = pendingFid;
        changed = true;
        showToast('新任务已自动归入分组');
      }
    }

    const nameToId = new Map((state.bookmarks.folders || []).map((f) => [f.name, f.id]));
    for (const c of convs) {
      if (state.bookmarks.assignments[c.id]) continue;
      for (const t of c.tags || []) {
        const fid = nameToId.get(t);
        if (fid) {
          state.bookmarks.assignments[c.id] = fid;
          changed = true;
          break;
        }
      }
    }
    if (changed) persistBookmarks();
  }

  function navigateToConversation(cid) {
    if (!cid) return;
    syncSelectedHighlight(cid);
    if (!cachedRouter) discoverFibers();
    if (cachedRouter && typeof cachedRouter.navigate === 'function') {
      try {
        cachedRouter.navigate({ to: '/c/$cascadeId', params: { cascadeId: cid } });
        return;
      } catch {}
    }
    const nativeLink = document.querySelector(`[data-testid="conversation-row-sidebar"] a[href="/c/${cid}"]`);
    if (nativeLink) {
      nativeLink.click();
      return;
    }
    try {
      window.history.pushState({}, '', `/c/${cid}`);
      window.dispatchEvent(new PopStateEvent('popstate'));
    } catch {}
  }

  function triggerNewChatInFolder(folderId) {
    const allBefore = getMergedConversations();
    knownIdsBeforeCreate = new Set(allBefore.map((c) => c.id));
    sessionStorage.setItem(PENDING_FOLDER_KEY, folderId);

    const btn =
      document.querySelector('[data-testid="new-conversation-button"]') ||
      Array.from(document.querySelectorAll('button, a')).find((el) =>
        /^(新建对话|New Conversation|\+\s*新建对话)$/i.test((el.textContent || '').trim())
      );
    if (btn && typeof btn.click === 'function') {
      btn.click();
      showToast('已发起新对话，发送内容后将自动归入该分组');
    } else {
      sessionStorage.removeItem(PENDING_FOLDER_KEY);
      showToast('未找到原生新建对话按钮');
    }
  }

  function computeBridgeFingerprint(convs, bm) {
    const parts = [String(bm?.updatedAt || 0), String((bm?.folders || []).length), String(Object.keys(bm?.assignments || {}).length)];
    for (const c of convs || []) {
      parts.push(`${c.id}:${c.updateTime || ''}:${c.title || ''}:${c.archived ? 1 : 0}:${c.pinned ? 1 : 0}:${c.starred ? 1 : 0}:${c.stepCount || 0}:${c.brainCount || 0}:${c.workspace || ''}`);
    }
    return parts.join('|');
  }

  async function persistBookmarks() {
    state.bookmarks.folders = sanitizeFoldersLocal(state.bookmarks.folders);
    state.bookmarks.updatedAt = Date.now();
    saveLocalBookmarks(state.bookmarks);
    setBookmarksDirty(true);
    if (!state.bridgeOnline) return false;
    try {
      const r = await fetch(`${BRIDGE_BASE}/api/bookmarks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(state.bookmarks),
      });
      if (!r.ok) return false;
      const data = await r.json();
      if (data?.bookmarks && typeof data.bookmarks.updatedAt === 'number') {
        state.bookmarks.updatedAt = data.bookmarks.updatedAt;
        saveLocalBookmarks(state.bookmarks);
      }
      setBookmarksDirty(false);
      return true;
    } catch {
      return false;
    }
  }

  async function fetchBridgeState(opts = {}) {
    const prevOnline = state.bridgeOnline;
    const prevChecked = state.bridgeCheckedOnce;
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 1200);
      const resp = await fetch(`${BRIDGE_BASE}/api/state`, { signal: ctrl.signal });
      clearTimeout(t);
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      const data = await resp.json();
      state.bridgeOnline = true;
      state.bridgeCheckedOnce = true;

      const remoteConvs = Array.isArray(data.conversations) ? data.conversations : [];
      let shouldRenderBody = false;

      if (data.bookmarks && Array.isArray(data.bookmarks.folders)) {
        const remoteBm = {
          version: 1,
          updatedAt: typeof data.bookmarks.updatedAt === 'number' ? data.bookmarks.updatedAt : 0,
          folders: sanitizeFoldersLocal(data.bookmarks.folders),
          assignments: data.bookmarks.assignments && typeof data.bookmarks.assignments === 'object' ? data.bookmarks.assignments : {},
        };
        const localUpdatedAt = typeof state.bookmarks.updatedAt === 'number' ? state.bookmarks.updatedAt : 0;
        const hasLocalFolders = Array.isArray(state.bookmarks.folders) && state.bookmarks.folders.length > 0;
        if (state.bookmarksDirty || (localUpdatedAt > remoteBm.updatedAt && hasLocalFolders)) {
          await persistBookmarks();
        } else {
          state.bookmarks = remoteBm;
          saveLocalBookmarks(state.bookmarks);
          setBookmarksDirty(false);
        }
      }

      const nextFp = computeBridgeFingerprint(remoteConvs, state.bookmarks);
      if (opts.force || !prevOnline || nextFp !== lastBridgeFingerprint) {
        lastBridgeFingerprint = nextFp;
        state.remoteConvs = remoteConvs;
        shouldRenderBody = true;
      }

      if (!prevChecked || !prevOnline || shouldRenderBody) {
        renderHeaderControls();
      }
      if (shouldRenderBody) {
        renderBody();
      }
    } catch {
      state.bridgeOnline = false;
      state.bridgeCheckedOnce = true;
      if (!prevChecked || prevOnline) {
        renderHeaderControls();
      }
    }
  }

  function closePopover() {
    const p = document.getElementById('ag-shelf-popover');
    if (p) p.remove();
  }

  function showPopover(anchorEl, sections) {
    closePopover();
    const rect = anchorEl.getBoundingClientRect();
    const pop = document.createElement('div');
    pop.id = 'ag-shelf-popover';
    pop.style.top = `${Math.min(window.innerHeight - 280, rect.bottom + 4)}px`;
    pop.style.left = `${Math.min(window.innerWidth - 185, rect.left)}px`;

    sections.forEach((sec, sIdx) => {
      if (sIdx > 0) {
        const sep = document.createElement('div');
        sep.className = 'ag-shelf-menu-sep';
        pop.appendChild(sep);
      }
      if (sec.title) {
        const lbl = document.createElement('div');
        lbl.className = 'ag-shelf-menu-label';
        lbl.textContent = sec.title;
        pop.appendChild(lbl);
      }
      for (const item of sec.items) {
        const b = document.createElement('button');
        b.className = 'ag-shelf-menu-item' + (item.danger ? ' danger' : '');
        b.textContent = item.label;
        b.onclick = (e) => {
          e.stopPropagation();
          closePopover();
          item.onClick();
        };
        pop.appendChild(b);
      }
    });

    document.body.appendChild(pop);
    setTimeout(() => {
      document.addEventListener('click', closePopover, { once: true });
    }, 0);
  }

  function closeModal() {
    const m = document.getElementById('ag-shelf-modal-backdrop');
    if (m) m.remove();
  }

  async function toggleArchiveConversation(conv) {
    const nextArchived = !conv.archived;
    if (!state.bridgeOnline) {
      showToast('桥接服务未启动，无法归档');
      return;
    }
    applyOptimisticPatch(conv.id, { archived: nextArchived });
    const idx = state.remoteConvs.findIndex((c) => c.id === conv.id);
    if (idx !== -1) state.remoteConvs[idx] = { ...state.remoteConvs[idx], archived: nextArchived };
    else state.remoteConvs.push({ ...conv, archived: nextArchived });
    renderBody();

    try {
      const r = await fetch(`${BRIDGE_BASE}/api/conversations/${encodeURIComponent(conv.id)}/update`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ archived: nextArchived }),
      });
      if (!r.ok) {
        optimisticPatches.delete(conv.id);
        await fetchBridgeState({ force: true });
        showToast('归档请求失败');
        return;
      }
      const j = await r.json();
      if (nextArchived) showToast(j.synced ? '已归档' : '已归档（下轮自动同步）');
      else showToast(j.synced ? '已取消归档' : '已取消归档（下轮自动同步）');
      await fetchBridgeState({ force: true });
    } catch {
      optimisticPatches.delete(conv.id);
      renderBody();
      showToast('归档请求失败');
    }
  }

  function confirmDeleteConversation(conv) {
    closeModal();
    const bd = document.createElement('div');
    bd.id = 'ag-shelf-modal-backdrop';
    bd.innerHTML = `
      <div class="ag-shelf-modal" style="max-width:400px;">
        <div class="ag-shelf-modal-head">
          <span style="color:#dc2626;">永久删除对话</span>
          <button class="ag-shelf-icon-btn" id="ag-del-close"><span class="ag-shelf-ico">${ICONS.close}</span></button>
        </div>
        <div style="font-size:13px;line-height:1.55;margin-bottom:14px;">
          确定要永久删除对话「<strong>${escapeHtml(conv.title)}</strong>」吗？<br>
          <span style="font-size:12px;opacity:0.72;">此操作不可恢复，将从本地列表与历史记录中移除。</span>
        </div>
        <div class="ag-shelf-btn-row" style="justify-content:flex-end;margin-bottom:0;">
          <button class="ag-shelf-btn" id="ag-del-cancel">取消</button>
          <button class="ag-shelf-btn" id="ag-del-ok" style="background:#dc2626;color:#ffffff;border-color:#dc2626;">确认永久删除</button>
        </div>
      </div>`;
    document.body.appendChild(bd);
    bd.onclick = (e) => {
      if (e.target === bd) closeModal();
    };
    document.getElementById('ag-del-close').onclick = closeModal;
    document.getElementById('ag-del-cancel').onclick = closeModal;
    document.getElementById('ag-del-ok').onclick = async () => {
      closeModal();
      locallyDeletedIds.add(conv.id);
      if (state.bookmarks.assignments[conv.id]) {
        delete state.bookmarks.assignments[conv.id];
        await persistBookmarks();
      }
      state.remoteConvs = state.remoteConvs.filter((c) => c.id !== conv.id);
      renderBody();
      if (!state.bridgeOnline) {
        showToast('已从本地视图移除（未连桥接服务，远端保留）');
        return;
      }
      try {
        const r = await fetch(`${BRIDGE_BASE}/api/conversations/${encodeURIComponent(conv.id)}/delete`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ confirmed: true }),
        });
        const j = await r.json();
        showToast(j.deleted ? '已永久删除该对话' : '已移除，下轮自动同步删除');
      } catch {
        showToast('删除请求失败，已从当前视图隐藏');
      }
    };
  }

  function openPromptModal(title, defaultVal, onSubmit) {
    closeModal();
    const bd = document.createElement('div');
    bd.id = 'ag-shelf-modal-backdrop';
    bd.innerHTML = `
      <div class="ag-shelf-modal">
        <div class="ag-shelf-modal-head">
          <span>${escapeHtml(title)}</span>
          <button class="ag-shelf-icon-btn" id="ag-m-close"><span class="ag-shelf-ico">${ICONS.close}</span></button>
        </div>
        <input class="ag-shelf-input" id="ag-m-input" value="${escapeHtml(defaultVal)}" />
        <div class="ag-shelf-btn-row" style="justify-content:flex-end;">
          <button class="ag-shelf-btn" id="ag-m-cancel">取消</button>
          <button class="ag-shelf-btn primary" id="ag-m-ok">确定</button>
        </div>
      </div>`;
    document.body.appendChild(bd);
    const inp = document.getElementById('ag-m-input');
    inp.focus();
    inp.select();
    const submit = () => {
      const val = inp.value.trim();
      closeModal();
      if (val) onSubmit(val);
    };
    document.getElementById('ag-m-close').onclick = closeModal;
    document.getElementById('ag-m-cancel').onclick = closeModal;
    document.getElementById('ag-m-ok').onclick = submit;
    inp.onkeydown = (e) => {
      if (e.key === 'Enter') submit();
      if (e.key === 'Escape') closeModal();
    };
  }

  function getOrderedFolderOptions() {
    const folders = sanitizeFoldersLocal(state.bookmarks.folders);
    const tops = folders.filter((f) => !f.parentId).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    const opts = [];
    for (const top of tops) {
      opts.push({ id: top.id, label: top.name, menuLabel: `移动到 · ${top.name}` });
      const kids = folders.filter((f) => f.parentId === top.id).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
      for (const kid of kids) {
        opts.push({ id: kid.id, label: `  ↳ ${kid.name}`, menuLabel: `移动到 · ${top.name} / ${kid.name}` });
      }
    }
    return opts;
  }

  async function openTaskDetailModal(conv) {
    closeModal();
    const bd = document.createElement('div');
    bd.id = 'ag-shelf-modal-backdrop';
    const curFolder = state.bookmarks.assignments[conv.id] || '';
    const folderOpts = getOrderedFolderOptions()
      .map(
        (f) => `<option value="${escapeHtml(f.id)}" ${curFolder === f.id ? 'selected' : ''}>${escapeHtml(f.label)}</option>`
      )
      .join('');

    bd.innerHTML = `
      <div class="ag-shelf-modal">
        <div class="ag-shelf-modal-head">
          <span>任务详情与产物</span>
          <button class="ag-shelf-icon-btn" id="ag-d-close"><span class="ag-shelf-ico">${ICONS.close}</span></button>
        </div>
        <input class="ag-shelf-input" id="ag-d-title" value="${escapeHtml(conv.title)}" />
        <select class="ag-shelf-select" id="ag-d-folder">
          <option value="">（未归类）</option>
          ${folderOpts}
        </select>
        <div class="ag-shelf-btn-row">
          <button class="ag-shelf-btn primary" id="ag-d-save">保存标题</button>
          <button class="ag-shelf-btn" id="ag-d-arch">${conv.archived ? '取消归档' : '归档'}</button>
          <button class="ag-shelf-btn" id="ag-d-copy">复制 ID</button>
          <button class="ag-shelf-btn" id="ag-d-jump">跳转对话</button>
        </div>
        <div style="font-size:11.5px;opacity:0.7;margin-bottom:6px;">ID: ${escapeHtml(conv.id)}${conv.workspace ? ` · 工作区: ${escapeHtml(conv.workspace)}` : ''}${conv.stepCount ? ` · ${conv.stepCount} 步` : ''}</div>
        <div id="ag-d-artifacts"><span style="font-size:12px;opacity:0.65;">正在加载 brain/ 产物...</span></div>
        <div id="ag-d-preview"></div>
      </div>`;
    document.body.appendChild(bd);

    bd.onclick = (e) => {
      if (e.target === bd) closeModal();
    };
    document.getElementById('ag-d-close').onclick = closeModal;
    document.getElementById('ag-d-jump').onclick = () => {
      closeModal();
      navigateToConversation(conv.id);
    };
    document.getElementById('ag-d-copy').onclick = async () => {
      await navigator.clipboard.writeText(conv.id);
      showToast('已复制任务 ID');
    };
    document.getElementById('ag-d-folder').onchange = async (e) => {
      const v = e.target.value;
      if (v) state.bookmarks.assignments[conv.id] = v;
      else delete state.bookmarks.assignments[conv.id];
      await persistBookmarks();
      renderBody();
      showToast('已更新分组');
    };

    const pushConvPatch = async (patch) => {
      if (!state.bridgeOnline) return showToast('桥接服务未启动，仅支持本地分组');
      applyOptimisticPatch(conv.id, patch);
      renderBody();
      const r = await fetch(`${BRIDGE_BASE}/api/conversations/${encodeURIComponent(conv.id)}/update`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (r.ok) {
        await fetchBridgeState({ force: true });
        showToast('已保存，下轮自动同步');
      } else {
        optimisticPatches.delete(conv.id);
        renderBody();
      }
    };

    document.getElementById('ag-d-save').onclick = async () => {
      const next = document.getElementById('ag-d-title').value.trim();
      if (next) await pushConvPatch({ title: next });
    };
    document.getElementById('ag-d-arch').onclick = async () => {
      await pushConvPatch({ archived: !conv.archived });
      closeModal();
    };

    const artWrap = document.getElementById('ag-d-artifacts');
    const prevWrap = document.getElementById('ag-d-preview');
    if (!state.bridgeOnline) {
      artWrap.innerHTML = '<span style="font-size:12px;opacity:0.65;">桥接服务未连接（127.0.0.1:18766）</span>';
      return;
    }
    try {
      const fRes = await fetch(`${BRIDGE_BASE}/api/brain/${encodeURIComponent(conv.id)}/files`);
      const fJson = await fRes.json();
      const files = fJson.files || [];
      if (files.length === 0) {
        artWrap.innerHTML = '<span style="font-size:12px;opacity:0.65;">暂无 brain/ 产物文件</span>';
        return;
      }
      artWrap.innerHTML = files
        .map(
          (f) =>
            `<div class="ag-shelf-artifact-row" data-fname="${escapeHtml(f.name)}">
              <span>${escapeHtml(f.name)}</span>
              <span style="opacity:0.6;">${(f.size / 1024).toFixed(1)} KB</span>
            </div>`
        )
        .join('');
      artWrap.querySelectorAll('.ag-shelf-artifact-row').forEach((row) => {
        row.onclick = async () => {
          const fname = row.dataset.fname;
          const r = await fetch(
            `${BRIDGE_BASE}/api/brain/${encodeURIComponent(conv.id)}/file?name=${encodeURIComponent(fname)}`
          );
          const data = await r.json();
          prevWrap.innerHTML = `<div class="ag-shelf-md">${
            fname.toLowerCase().endsWith('.md') ? renderSimpleMd(data.content || '') : `<pre>${escapeHtml(data.content || '')}</pre>`
          }</div>`;
        };
      });
    } catch {
      artWrap.innerHTML = '<span style="font-size:12px;opacity:0.65;">读取产物失败</span>';
    }
  }

  function normalizeSiblingOrders(folders, parentId) {
    const sibs = folders
      .filter((f) => (f.parentId || null) === (parentId || null))
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    sibs.forEach((f, i) => {
      f.order = i;
    });
  }

  function createSubfolder(parentFolder) {
    if (!parentFolder || parentFolder.parentId) {
      showToast('子分组最多支持 2 级');
      return;
    }
    openPromptModal(`在「${parentFolder.name}」下新建子分组`, '', async (name) => {
      const folders = sanitizeFoldersLocal(state.bookmarks.folders);
      const kidsCount = folders.filter((f) => f.parentId === parentFolder.id).length;
      folders.push({
        id: `fld_${Date.now()}`,
        name,
        color: parentFolder.color || '#3b82f6',
        parentId: parentFolder.id,
        collapsed: false,
        order: kidsCount,
      });
      const realParent = folders.find((f) => f.id === parentFolder.id);
      if (realParent) realParent.collapsed = false;
      state.bookmarks.folders = folders;
      await persistBookmarks();
      renderBody();
      showToast(`已新建子分组「${name}」`);
    });
  }

  async function promoteFolderToTop(folder) {
    const folders = sanitizeFoldersLocal(state.bookmarks.folders);
    const target = folders.find((f) => f.id === folder.id);
    if (!target || !target.parentId) return;
    const oldParentId = target.parentId;
    const tops = folders.filter((f) => !f.parentId).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    const pIdx = tops.findIndex((f) => f.id === oldParentId);
    target.parentId = null;
    tops.splice(pIdx === -1 ? tops.length : pIdx + 1, 0, target);
    tops.forEach((f, i) => {
      f.order = i;
    });
    normalizeSiblingOrders(folders, oldParentId);
    state.bookmarks.folders = folders;
    await persistBookmarks();
    renderBody();
    showToast(`已将「${target.name}」移为顶层分组`);
  }

  async function handleFolderDropOnFolder(dragId, targetFolder, dropZone) {
    if (!dragId || !targetFolder || dragId === targetFolder.id) return;
    const folders = sanitizeFoldersLocal(state.bookmarks.folders);
    const drag = folders.find((f) => f.id === dragId);
    const target = folders.find((f) => f.id === targetFolder.id);
    if (!drag || !target) return;

    const oldParentId = drag.parentId || null;

    if (dropZone === 'nest') {
      const targetParentId = target.parentId || target.id;
      if (drag.id === targetParentId) return;
      if (!canBecomeChildOf(drag.id, targetParentId, folders)) {
        showToast(hasChildFolders(drag.id, folders) ? '含子分组的目录不能再嵌套（最多 2 级）' : '无法嵌套到该分组');
        return;
      }
      const targetParent = folders.find((f) => f.id === targetParentId);
      if (!targetParent) return;
      drag.parentId = targetParentId;
      targetParent.collapsed = false;
      const kids = folders
        .filter((f) => f.parentId === targetParentId && f.id !== drag.id)
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
      kids.push(drag);
      kids.forEach((f, i) => {
        f.order = i;
      });
      if (oldParentId !== targetParentId) normalizeSiblingOrders(folders, oldParentId);
      state.bookmarks.folders = folders;
      await persistBookmarks();
      renderBody();
      showToast(`已移入「${targetParent.name}」作为子分组`);
      return;
    }

    // above / below 同级排序（防止含子目录的顶层组被拖进子层造成 3 级）
    let nextParentId = target.parentId || null;
    let anchorId = target.id;
    if (nextParentId && hasChildFolders(drag.id, folders)) {
      anchorId = nextParentId;
      nextParentId = null;
    }
    drag.parentId = nextParentId;
    const sibs = folders
      .filter((f) => (f.parentId || null) === nextParentId && f.id !== drag.id)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    let insertIdx = sibs.findIndex((f) => f.id === anchorId);
    if (insertIdx === -1) insertIdx = sibs.length;
    else if (dropZone === 'below') insertIdx += 1;
    sibs.splice(insertIdx, 0, drag);
    sibs.forEach((f, i) => {
      f.order = i;
    });
    if (oldParentId !== nextParentId) normalizeSiblingOrders(folders, oldParentId);
    state.bookmarks.folders = folders;
    await persistBookmarks();
    renderBody();
  }

  function moveFolderByOffset(folderId, delta) {
    const folders = sanitizeFoldersLocal(state.bookmarks.folders);
    const target = folders.find((f) => f.id === folderId);
    if (!target) return;
    const parentId = target.parentId || null;
    const sibs = folders
      .filter((f) => (f.parentId || null) === parentId)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    const idx = sibs.findIndex((f) => f.id === folderId);
    const nextIdx = idx + delta;
    if (idx === -1 || nextIdx < 0 || nextIdx >= sibs.length) return;
    const [moved] = sibs.splice(idx, 1);
    sibs.splice(nextIdx, 0, moved);
    sibs.forEach((f, i) => {
      f.order = i;
    });
    state.bookmarks.folders = folders;
    persistBookmarks();
    renderBody();
  }

  async function deleteFolderSafe(folder) {
    const folders = sanitizeFoldersLocal(state.bookmarks.folders);
    const hasKids = hasChildFolders(folder.id, folders);
    const nextFolders = folders
      .filter((f) => f.id !== folder.id)
      .map((f) => (f.parentId === folder.id ? { ...f, parentId: null } : f));
    for (const [cid, fid] of Object.entries(state.bookmarks.assignments || {})) {
      if (fid === folder.id) delete state.bookmarks.assignments[cid];
    }
    normalizeSiblingOrders(nextFolders, null);
    state.bookmarks.folders = nextFolders;
    await persistBookmarks();
    renderBody();
    showToast(hasKids ? '已删除分组，子分组已提升为顶层，任务已移回最近' : '已删除分组，任务已移回最近');
  }

  async function triggerSearchQuery(options = {}) {
    const seq = ++searchSeq;
    const parsed = parseQuerySyntax(state.searchQuery);
    state.kbIndex = -1;
    if (parsed.freeText && state.searchContent && state.bridgeOnline) {
      try {
        const scopeParam =
          state.searchFilter === 'brain' || parsed.filters.hasBrain ? '&scope=brain' : '';
        const r = await fetch(
          `${BRIDGE_BASE}/api/search-content?q=${encodeURIComponent(parsed.freeText)}${scopeParam}`
        );
        const json = await r.json();
        if (seq !== searchSeq || disposed) return;
        state.contentHits = json?.hits || {};
      } catch {
        if (seq !== searchSeq || disposed) return;
        state.contentHits = {};
      }
    } else {
      state.contentHits = {};
    }
    if (parsed.raw && options.recordHistory) recordSearchHistory(parsed.raw);
    renderHeaderControls();
    renderBody();
  }

  function ensureShell() {
    if (disposed) return null;
    const nativeList = document.querySelector('[data-testid="conversation-list-sidebar"]');
    if (!nativeList || !nativeList.parentElement) return null;

    nativeList.style.display = state.nativeMode ? '' : 'none';

    let root = document.getElementById('ag-shelf-root');
    if (root) return root;

    root = document.createElement('div');
    root.id = 'ag-shelf-root';

    const header = document.createElement('div');
    header.id = 'ag-shelf-header';
    header.innerHTML = `
      <div class="ag-shelf-toolbar">
        <div class="ag-shelf-search-wrap">
          <span class="ag-shelf-ico" style="opacity:0.6">${ICONS.search}</span>
          <input id="ag-shelf-search-input" class="ag-shelf-search-input" placeholder="搜索任务 (in: ws: tag: is:)" autocomplete="off" />
          <kbd id="ag-shelf-kbd-hint" class="ag-shelf-kbd">Alt+K</kbd>
          <button id="ag-shelf-clear-btn" class="ag-shelf-icon-btn ag-shelf-hidden" title="清空">
            <span class="ag-shelf-ico">${ICONS.close}</span>
          </button>
        </div>
        <span id="ag-shelf-bridge-dot" class="ag-shelf-bridge-dot ag-shelf-hidden" title="检索桥未连接 (127.0.0.1:18766)，点击重试"></span>
        <button id="ag-shelf-native-btn" class="ag-shelf-icon-btn" title="切换原生任务栏">
          <span class="ag-shelf-ico">${ICONS.native}</span>
        </button>
      </div>
      <div id="ag-shelf-search-ext" class="ag-shelf-search-ext ag-shelf-hidden">
        <div class="ag-shelf-pills" id="ag-shelf-pills">
          <button class="ag-shelf-pill active" data-f="all">全部</button>
          <button class="ag-shelf-pill" data-f="brain">有产物</button>
          <button class="ag-shelf-pill" data-f="pinned">重点</button>
          <button class="ag-shelf-pill" data-f="archived">已归档</button>
          <button class="ag-shelf-pill" id="ag-shelf-brain-pill" title="搜索聊天记录与 brain/ 产物内容">搜内容</button>
        </div>
        <div id="ag-shelf-bridge-hint" class="ag-shelf-bridge-hint ag-shelf-hidden">桥接服务未连接（仅搜标题，启动 bridge 后可搜对话内容）</div>
        <div id="ag-shelf-hist-row" class="ag-shelf-history ag-shelf-hidden"></div>
      </div>`;

    const body = document.createElement('div');
    body.id = 'ag-shelf-body';

    root.append(header, body);
    nativeList.parentElement.insertBefore(root, nativeList);

    const inp = document.getElementById('ag-shelf-search-input');
    inp.addEventListener('compositionstart', () => {
      isComposing = true;
    });
    inp.addEventListener('compositionend', () => {
      isComposing = false;
      state.searchQuery = inp.value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(triggerSearchQuery, 120);
    });
    inp.addEventListener('input', () => {
      state.searchQuery = inp.value;
      document.getElementById('ag-shelf-clear-btn').classList.toggle('ag-shelf-hidden', !state.searchQuery);
      if (isComposing) return;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(triggerSearchQuery, 180);
    });
    inp.addEventListener('focus', () => {
      state.searchFocused = true;
      renderHeaderControls();
    });
    inp.addEventListener('blur', () => {
      if (state.searchQuery.trim()) recordSearchHistory(state.searchQuery);
      setTimeout(() => {
        const hdr = document.getElementById('ag-shelf-header');
        if (!hdr || !hdr.contains(document.activeElement)) {
          state.searchFocused = false;
          renderHeaderControls();
        }
      }, 140);
    });
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const rows = Array.from(document.querySelectorAll('#ag-shelf-body .ag-shelf-task-row'));
        if (rows.length === 0) return;
        e.preventDefault();
        if (e.key === 'ArrowDown') state.kbIndex = (state.kbIndex + 1) % rows.length;
        else state.kbIndex = (state.kbIndex - 1 + rows.length) % rows.length;
        rows.forEach((r, i) => r.classList.toggle('kb-focus', i === state.kbIndex));
        rows[state.kbIndex]?.scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'Enter' && e.altKey && !isComposing) {
        e.preventDefault();
        const rows = Array.from(document.querySelectorAll('#ag-shelf-body .ag-shelf-task-row'));
        const target = rows[state.kbIndex] || rows[0];
        const cid = target?.dataset?.cid || state.selectedId;
        if (cid) {
          if (state.searchQuery.trim()) recordSearchHistory(state.searchQuery);
          inp.value = '';
          state.searchQuery = '';
          state.searchFilter = 'all';
          state.contentHits = {};
          state.kbIndex = -1;
          inp.blur();
          renderHeaderControls();
          locateConversationInShelf(cid);
        }
      } else if (e.key === 'Enter' && !isComposing) {
        if (state.searchQuery.trim()) {
          recordSearchHistory(state.searchQuery);
          renderHeaderControls();
        }
        const rows = Array.from(document.querySelectorAll('#ag-shelf-body .ag-shelf-task-row'));
        const target = rows[state.kbIndex] || rows[0];
        if (target && target.dataset.cid) {
          e.preventDefault();
          navigateToConversation(target.dataset.cid);
        }
      } else if (e.key === 'Escape') {
        if (state.searchQuery) {
          inp.value = '';
          state.searchQuery = '';
          state.contentHits = {};
          triggerSearchQuery();
        } else {
          state.searchFocused = false;
          inp.blur();
          renderHeaderControls();
        }
      }
    });

    document.getElementById('ag-shelf-clear-btn').onclick = () => {
      inp.value = '';
      state.searchQuery = '';
      state.contentHits = {};
      triggerSearchQuery();
      inp.focus();
    };

    document.getElementById('ag-shelf-bridge-dot').onclick = async () => {
      showToast('正在重连检索桥 127.0.0.1:18766...');
      await fetchBridgeState({ force: true });
      if (state.bridgeOnline) showToast('检索桥已连接');
    };

    document.getElementById('ag-shelf-native-btn').onclick = () => {
      state.nativeMode = !state.nativeMode;
      nativeList.style.display = state.nativeMode ? '' : 'none';
      renderHeaderControls();
      renderBody();
    };

    document.querySelectorAll('#ag-shelf-pills .ag-shelf-pill[data-f]').forEach((btn) => {
      btn.onclick = () => {
        state.searchFilter = btn.dataset.f;
        if (state.searchQuery.trim()) triggerSearchQuery();
        else {
          renderHeaderControls();
          renderBody();
        }
      };
    });

    document.getElementById('ag-shelf-brain-pill').onclick = () => {
      state.searchContent = !state.searchContent;
      triggerSearchQuery();
    };

    return root;
  }

  function hideHoverCardNow() {
    clearTimeout(hoverCardTimer);
    clearTimeout(hoverCardHideTimer);
    hoverCardConvId = null;
    const card = document.getElementById('ag-shelf-hover-card');
    if (card) card.remove();
  }

  function scheduleHideHoverCard() {
    clearTimeout(hoverCardTimer);
    clearTimeout(hoverCardHideTimer);
    hoverCardHideTimer = setTimeout(() => {
      hideHoverCardNow();
    }, 90);
  }

  function showHoverCard(rowEl, conv) {
    clearTimeout(hoverCardHideTimer);
    const old = document.getElementById('ag-shelf-hover-card');
    if (old && hoverCardConvId === conv.id) return;
    if (old) old.remove();
    hoverCardConvId = conv.id;

    const root = document.getElementById('ag-shelf-root');
    const rowRect = rowEl.getBoundingClientRect();
    const rootRect = root ? root.getBoundingClientRect() : rowRect;

    const fid = state.bookmarks.assignments?.[conv.id];
    const folderMeta = getFolderDisplayPath(fid, state.bookmarks.folders);
    const folderLabel = folderMeta ? folderMeta.label : '未归类（最近会话）';

    const previewText = String(conv.preview || conv.summary || '').replace(/\s+/g, ' ').trim();
    const updMs = conv.updateMs || parseTimestampMs(conv.updateTime);
    const clockStr = updMs ? formatClock(updMs) : '';
    const relStr = updMs ? formatRelativeTime(updMs) : '';
    const timeText = clockStr ? `${clockStr}${relStr ? ` (${relStr})` : ''}` : '暂无更新时间';
    const statParts = [];
    if (conv.stepCount > 0) statParts.push(`${conv.stepCount} 步`);
    if (conv.brainCount > 0) statParts.push(`${conv.brainCount} 个产物`);
    const tags = Array.isArray(conv.tags) ? conv.tags.filter(Boolean).slice(0, 5) : [];

    const card = document.createElement('div');
    card.id = 'ag-shelf-hover-card';
    card.innerHTML = `
      <div class="ag-shelf-hc-title">${escapeHtml(conv.title)}</div>
      ${previewText ? `<div class="ag-shelf-hc-preview">${escapeHtml(previewText.slice(0, 180))}</div>` : ''}
      <div class="ag-shelf-hc-meta">
        <span class="ag-shelf-ico">${ICONS.folder}</span>
        <span>${escapeHtml(folderLabel)}</span>
      </div>
      ${conv.workspace ? `<div class="ag-shelf-hc-meta"><span class="ag-shelf-ico">${ICONS.workspace}</span><span class="ag-shelf-hc-ws">${escapeHtml(conv.workspace)}</span></div>` : ''}
      ${statParts.length > 0 ? `<div class="ag-shelf-hc-meta"><span class="ag-shelf-ico">${ICONS.layers}</span><span>${escapeHtml(statParts.join(' · '))}</span></div>` : ''}
      <div class="ag-shelf-hc-meta">
        <span class="ag-shelf-ico">${ICONS.clock}</span>
        <span>${escapeHtml(timeText)}</span>
      </div>
      ${tags.length > 0 ? `<div class="ag-shelf-hc-tags">${tags.map((t) => `<span class="ag-shelf-hc-tag">${escapeHtml(t)}</span>`).join('')}</div>` : ''}`;

    document.body.appendChild(card);
    const cardRect = card.getBoundingClientRect();
    const leftPos = Math.min(window.innerWidth - cardRect.width - 12, rootRect.right + 10);
    const topPos = Math.max(10, Math.min(window.innerHeight - cardRect.height - 12, rowRect.top - 4));
    card.style.left = `${leftPos}px`;
    card.style.top = `${topPos}px`;
  }

  function locateConversationInShelf(convId) {
    if (!convId) return;
    if (state.nativeMode) {
      state.nativeMode = false;
      const nativeList = document.querySelector('[data-testid="conversation-list-sidebar"]');
      if (nativeList) nativeList.style.display = 'none';
    }
    const fid = state.bookmarks.assignments?.[convId];
    if (fid) {
      if (state.groupsCollapsed) {
        state.groupsCollapsed = false;
        localStorage.setItem(GROUPS_COLLAPSED_KEY, '0');
      }
      const folders = state.bookmarks.folders || [];
      const folder = folders.find((f) => f.id === fid);
      let changed = false;
      if (folder && folder.collapsed) {
        folder.collapsed = false;
        changed = true;
      }
      if (folder?.parentId) {
        const parent = folders.find((f) => f.id === folder.parentId);
        if (parent && parent.collapsed) {
          parent.collapsed = false;
          changed = true;
        }
      }
      if (changed) persistBookmarks();
    } else {
      if (state.recentCollapsed) {
        state.recentCollapsed = false;
        localStorage.setItem(RECENT_COLLAPSED_KEY, '0');
      }
      const all = getMergedConversations().filter((c) => !c.archived);
      const idx = all.findIndex((c) => c.id === convId);
      if (idx >= state.recentLimit) state.recentLimit = idx + 3;
    }
    renderHeaderControls();
    renderBody();
    const target = document.querySelector(`#ag-shelf-body .ag-shelf-task-row[data-cid="${CSS.escape(convId)}"]`);
    if (target) {
      target.scrollIntoView({ block: 'center', behavior: 'smooth' });
      target.classList.add('locate-flash');
      setTimeout(() => target.classList.remove('locate-flash'), 1200);
    }
  }

  function renderHeaderControls() {
    const ext = document.getElementById('ag-shelf-search-ext');
    const clearBtn = document.getElementById('ag-shelf-clear-btn');
    const nativeBtn = document.getElementById('ag-shelf-native-btn');
    const brainPill = document.getElementById('ag-shelf-brain-pill');
    const bridgeHint = document.getElementById('ag-shelf-bridge-hint');
    const bridgeDot = document.getElementById('ag-shelf-bridge-dot');
    const histRow = document.getElementById('ag-shelf-hist-row');
    if (!ext) return;

    if (bridgeDot) {
      // 在线时完全隐藏；仅在确认离线时亮起琥珀微点
      const showOfflineDot = state.bridgeCheckedOnce && !state.bridgeOnline;
      bridgeDot.classList.toggle('ag-shelf-hidden', !showOfflineDot);
    }

    const showExt =
      !state.nativeMode &&
      (state.searchFocused || Boolean(state.searchQuery.trim()) || state.searchFilter !== 'all');
    ext.classList.toggle('ag-shelf-hidden', !showExt);
    const kbdHint = document.getElementById('ag-shelf-kbd-hint');
    if (kbdHint) kbdHint.classList.toggle('ag-shelf-hidden', Boolean(state.searchQuery) || state.searchFocused);
    if (clearBtn) clearBtn.classList.toggle('ag-shelf-hidden', !state.searchQuery);
    if (nativeBtn) nativeBtn.classList.toggle('active', state.nativeMode);
    if (brainPill) brainPill.classList.toggle('active', state.searchContent);
    if (bridgeHint) {
      bridgeHint.classList.toggle('ag-shelf-hidden', !(showExt && state.searchContent && !state.bridgeOnline));
    }

    document.querySelectorAll('#ag-shelf-pills .ag-shelf-pill[data-f]').forEach((btn) => {
      btn.classList.toggle('active', state.searchFilter === btn.dataset.f);
    });

    if (histRow) {
      if (showExt && !state.searchQuery.trim() && state.searchHistory.length > 0) {
        histRow.classList.remove('ag-shelf-hidden');
        histRow.innerHTML = '<span>最近:</span>';
        for (const h of state.searchHistory) {
          const chip = document.createElement('span');
          chip.className = 'ag-shelf-hist-chip';

          const textBtn = document.createElement('button');
          textBtn.className = 'ag-shelf-hist-text';
          textBtn.textContent = h;
          textBtn.onclick = (e) => {
            e.stopPropagation();
            const inp = document.getElementById('ag-shelf-search-input');
            inp.value = h;
            state.searchQuery = h;
            triggerSearchQuery({ recordHistory: true });
          };

          const delBtn = document.createElement('button');
          delBtn.className = 'ag-shelf-hist-del';
          delBtn.title = '删除此记录';
          delBtn.textContent = '×';
          delBtn.onmousedown = (e) => e.preventDefault();
          delBtn.onclick = (e) => {
            e.stopPropagation();
            removeSearchHistoryItem(h);
          };

          chip.append(textBtn, delBtn);
          histRow.appendChild(chip);
        }
        const clearAllBtn = document.createElement('button');
        clearAllBtn.className = 'ag-shelf-hist-clear';
        clearAllBtn.textContent = '清空';
        clearAllBtn.onmousedown = (e) => e.preventDefault();
        clearAllBtn.onclick = (e) => {
          e.stopPropagation();
          clearSearchHistory();
        };
        histRow.appendChild(clearAllBtn);
      } else {
        histRow.classList.add('ag-shelf-hidden');
      }
    }
  }

  function buildTaskRow(conv, opts = {}) {
    const mode = opts.mode || 'folder';
    const terms = Array.isArray(opts.terms) ? opts.terms : [];
    const isRecent = mode === 'recent' || mode === 'search';

    const row = document.createElement('div');
    row.className = 'ag-shelf-row ag-shelf-task-row' + (conv.archived ? ' archived' : '');
    row.dataset.cid = conv.id;
    if (isRecent) row.style.paddingLeft = '12px';
    if (state.selectedId === conv.id) row.classList.add('selected');
    row.draggable = true;

    row.ondragstart = (e) => {
      e.stopPropagation();
      hideHoverCardNow();
      e.dataTransfer.setData('application/x-ag-shelf-task', conv.id);
      e.dataTransfer.setData('text/plain', conv.id);
    };
    row.onclick = () => {
      hideHoverCardNow();
      if (state.searchQuery.trim()) {
        recordSearchHistory(state.searchQuery);
        renderHeaderControls();
      }
      navigateToConversation(conv.id);
    };
    row.addEventListener('mouseenter', () => {
      clearTimeout(hoverCardHideTimer);
      clearTimeout(hoverCardTimer);
      hoverCardTimer = setTimeout(() => {
        showHoverCard(row, conv);
      }, 420);
    });
    row.addEventListener('mouseleave', () => {
      scheduleHideHoverCard();
    });

    const title = document.createElement('span');
    title.className = 'ag-shelf-title';
    title.innerHTML = highlightText(conv.title, terms);
    row.appendChild(title);

    if (conv.running) {
      const spin = document.createElement('span');
      spin.className = 'ag-shelf-running-grid';
      spin.title = '运行中';
      spin.innerHTML = '<i></i><i></i><i></i><i></i>';
      row.appendChild(spin);
    } else if (
      recentFinishedMap.has(conv.id) &&
      Date.now() - recentFinishedMap.get(conv.id) < DONE_DOT_TTL_MS
    ) {
      const done = document.createElement('span');
      done.className = 'ag-shelf-done-dot';
      done.title = '刚刚运行完成';
      row.appendChild(done);
    } else {
      const dt = document.createElement('span');
      dt.className = 'ag-shelf-date';
      dt.textContent = formatRelativeTime(conv.updateMs || parseTimestampMs(conv.updateTime));
      row.appendChild(dt);
    }

    const ops = document.createElement('div');
    ops.className = 'ag-shelf-row-ops';

    if (mode === 'search') {
      const locBtn = document.createElement('button');
      locBtn.className = 'ag-shelf-icon-btn';
      locBtn.title = '在分组树中定位';
      locBtn.innerHTML = `<span class="ag-shelf-ico">${ICONS.locate}</span>`;
      locBtn.onclick = (e) => {
        e.stopPropagation();
        const inp = document.getElementById('ag-shelf-search-input');
        if (inp) inp.value = '';
        state.searchQuery = '';
        state.searchFilter = 'all';
        state.contentHits = {};
        state.kbIndex = -1;
        locateConversationInShelf(conv.id);
      };
      ops.appendChild(locBtn);
    }

    // 所有模式（含分组内任务行）均补齐悬停归档图标
    const archBtn = document.createElement('button');
    archBtn.className = 'ag-shelf-icon-btn';
    archBtn.title = conv.archived ? '取消归档' : '归档对话';
    archBtn.innerHTML = `<span class="ag-shelf-ico">${ICONS.archive}</span>`;
    archBtn.onclick = (e) => {
      e.stopPropagation();
      toggleArchiveConversation(conv);
    };
    ops.appendChild(archBtn);

    if (isRecent) {
      const delBtn = document.createElement('button');
      delBtn.className = 'ag-shelf-icon-btn';
      delBtn.title = '删除对话';
      delBtn.innerHTML = `<span class="ag-shelf-ico">${ICONS.trash}</span>`;
      delBtn.onclick = (e) => {
        e.stopPropagation();
        confirmDeleteConversation(conv);
      };
      ops.appendChild(delBtn);
    }

    const moreBtn = document.createElement('button');
    moreBtn.className = 'ag-shelf-icon-btn';
    moreBtn.title = '快速归类与详情';
    moreBtn.innerHTML = `<span class="ag-shelf-ico">${ICONS.more}</span>`;
    moreBtn.onclick = (e) => {
      e.stopPropagation();
      const moveItems = getOrderedFolderOptions().map((f) => ({
        label: f.menuLabel,
        onClick: async () => {
          state.bookmarks.assignments[conv.id] = f.id;
          await persistBookmarks();
          renderBody();
          showToast(`已归入「${f.label.trim().replace(/^↳\s*/, '')}」`);
        },
      }));
      showPopover(moreBtn, [
        { title: '快速归类', items: moveItems },
        {
          items: [
            {
              label: '在分组树中定位',
              onClick: () => {
                const inp = document.getElementById('ag-shelf-search-input');
                if (inp) inp.value = '';
                state.searchQuery = '';
                state.searchFilter = 'all';
                state.contentHits = {};
                locateConversationInShelf(conv.id);
              },
            },
            { label: '查看详情与 brain/ 产物', onClick: () => openTaskDetailModal(conv) },
            {
              label: '复制任务 ID',
              onClick: async () => {
                await navigator.clipboard.writeText(conv.id);
                showToast('已复制任务 ID');
              },
            },
            {
              label: conv.archived ? '取消归档' : '归档对话',
              onClick: () => toggleArchiveConversation(conv),
            },
            {
              label: '永久删除对话',
              danger: true,
              onClick: () => confirmDeleteConversation(conv),
            },
          ],
        },
      ]);
    };
    ops.appendChild(moreBtn);
    row.appendChild(ops);

    return row;
  }

  function scheduleDoneDotTimer(convId) {
    if (doneDotTimers.has(convId)) {
      clearTimeout(doneDotTimers.get(convId));
    }
    const tid = setTimeout(() => {
      doneDotTimers.delete(convId);
      recentFinishedMap.delete(convId);
      if (!disposed) renderBody();
    }, DONE_DOT_TTL_MS + 200);
    doneDotTimers.set(convId, tid);
  }

  function renderFolderNode(folder, allFolders, filtered, assign, isSubfolder) {
    const wrap = document.createDocumentFragment();
    const folderTasks = filtered.filter((c) => assign[c.id] === folder.id);
    const childFolders = isSubfolder
      ? []
      : allFolders
          .filter((f) => f.parentId === folder.id)
          .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

    const fRow = document.createElement('div');
    fRow.className = 'ag-shelf-row' + (isSubfolder ? ' is-subfolder' : '');
    fRow.draggable = true;

    const getDropZone = (e) => {
      const rect = fRow.getBoundingClientRect();
      const relY = (e.clientY - rect.top) / Math.max(1, rect.height);
      if (relY < 0.25) return 'above';
      if (relY > 0.75) return 'below';
      return 'nest';
    };

    fRow.ondragstart = (e) => {
      e.stopPropagation();
      e.dataTransfer.setData('application/x-ag-shelf-folder', folder.id);
    };

    fRow.ondragover = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const isFolderDrag = e.dataTransfer.types.includes('application/x-ag-shelf-folder');
      fRow.classList.remove('drag-over', 'drag-above', 'drag-below', 'drag-nest');
      if (isFolderDrag) {
        const zone = getDropZone(e);
        if (zone === 'above') fRow.classList.add('drag-above');
        else if (zone === 'below') fRow.classList.add('drag-below');
        else fRow.classList.add('drag-nest');
      } else {
        fRow.classList.add('drag-over');
      }
    };

    fRow.ondragleave = () => {
      fRow.classList.remove('drag-over', 'drag-above', 'drag-below', 'drag-nest');
    };

    fRow.ondrop = async (e) => {
      e.preventDefault();
      e.stopPropagation();
      const zone = getDropZone(e);
      fRow.classList.remove('drag-over', 'drag-above', 'drag-below', 'drag-nest');

      const dragFolderId = e.dataTransfer.getData('application/x-ag-shelf-folder');
      if (dragFolderId) {
        await handleFolderDropOnFolder(dragFolderId, folder, zone);
        return;
      }
      const cid =
        e.dataTransfer.getData('application/x-ag-shelf-task') || e.dataTransfer.getData('text/plain');
      if (!cid) return;
      state.bookmarks.assignments[cid] = folder.id;
      await persistBookmarks();
      renderBody();
      showToast(`已归入「${folder.name}」`);
    };

    fRow.onclick = async () => {
      const target = (state.bookmarks.folders || []).find((f) => f.id === folder.id);
      if (target) target.collapsed = !target.collapsed;
      else folder.collapsed = !folder.collapsed;
      await persistBookmarks();
      renderBody();
    };

    const ico = document.createElement('span');
    ico.className = 'ag-shelf-folder-icon ag-shelf-ico';
    ico.innerHTML = ICONS.folder;

    const name = document.createElement('span');
    name.className = 'ag-shelf-title';
    name.textContent = folder.name;

    const ops = document.createElement('div');
    ops.className = 'ag-shelf-row-ops';

    const newChatBtn = document.createElement('button');
    newChatBtn.className = 'ag-shelf-icon-btn';
    newChatBtn.title = '在分组内新建对话';
    newChatBtn.innerHTML = `<span class="ag-shelf-ico">${ICONS.newChat}</span>`;
    newChatBtn.onclick = (e) => {
      e.stopPropagation();
      triggerNewChatInFolder(folder.id);
    };
    ops.appendChild(newChatBtn);

    if (!isSubfolder) {
      const subBtn = document.createElement('button');
      subBtn.className = 'ag-shelf-icon-btn';
      subBtn.title = '新建子分组';
      subBtn.innerHTML = `<span class="ag-shelf-ico">${ICONS.subFolder}</span>`;
      subBtn.onclick = (e) => {
        e.stopPropagation();
        createSubfolder(folder);
      };
      ops.appendChild(subBtn);
    }

    const moreBtn = document.createElement('button');
    moreBtn.className = 'ag-shelf-icon-btn';
    moreBtn.title = '分组操作';
    moreBtn.innerHTML = `<span class="ag-shelf-ico">${ICONS.more}</span>`;
    moreBtn.onclick = (e) => {
      e.stopPropagation();
      const menuItems = [];
      if (!isSubfolder) {
        menuItems.push({ label: '新建子分组', onClick: () => createSubfolder(folder) });
      } else {
        menuItems.push({ label: '移为顶层分组', onClick: () => promoteFolderToTop(folder) });
      }
      menuItems.push(
        { label: '上移分组', onClick: () => moveFolderByOffset(folder.id, -1) },
        { label: '下移分组', onClick: () => moveFolderByOffset(folder.id, 1) },
        {
          label: '重命名分组',
          onClick: () =>
            openPromptModal('重命名分组', folder.name, async (nextName) => {
              const target = (state.bookmarks.folders || []).find((f) => f.id === folder.id);
              if (target) target.name = nextName;
              else folder.name = nextName;
              await persistBookmarks();
              renderBody();
            }),
        },
        {
          label: '删除分组',
          danger: true,
          onClick: () => deleteFolderSafe(folder),
        }
      );
      showPopover(moreBtn, [{ items: menuItems }]);
    };

    ops.appendChild(moreBtn);
    fRow.append(ico, name, ops);

    wrap.appendChild(fRow);

    if (!folder.collapsed) {
      if (childFolders.length > 0) {
        const subWrap = document.createElement('div');
        subWrap.className = 'ag-shelf-subfolders';
        for (const sub of childFolders) {
          subWrap.appendChild(renderFolderNode(sub, allFolders, filtered, assign, true));
        }
        wrap.appendChild(subWrap);
      }
      if (folderTasks.length > 0) {
        const kidsWrap = document.createElement('div');
        kidsWrap.className = 'ag-shelf-folder-children';
        for (const c of folderTasks) {
          kidsWrap.appendChild(buildTaskRow(c, { mode: 'folder' }));
        }
        wrap.appendChild(kidsWrap);
      }
    }

    return wrap;
  }

  function renderBody() {
    if (disposed) return;
    const root = ensureShell();
    if (!root) return;
    const body = document.getElementById('ag-shelf-body');
    if (!body) return;

    if (state.nativeMode) {
      body.innerHTML = '';
      return;
    }

    const allConvs = getMergedConversations();
    const nowMs = Date.now();
    for (const c of allConvs) {
      if (c.running) {
        prevRunningIds.add(c.id);
        recentFinishedMap.delete(c.id);
        if (doneDotTimers.has(c.id)) {
          clearTimeout(doneDotTimers.get(c.id));
          doneDotTimers.delete(c.id);
        }
      } else if (prevRunningIds.has(c.id)) {
        prevRunningIds.delete(c.id);
        recentFinishedMap.set(c.id, nowMs);
        scheduleDoneDotTimer(c.id);
      } else if (recentFinishedMap.has(c.id) && nowMs - recentFinishedMap.get(c.id) >= DONE_DOT_TTL_MS) {
        recentFinishedMap.delete(c.id);
      }
    }
    autoAssignByTagsAndPending(allConvs);

    const parsed = parseQuerySyntax(state.searchQuery);
    const isSearchActive = Boolean(parsed.raw) || state.searchFilter !== 'all';
    state.bookmarks.folders = sanitizeFoldersLocal(state.bookmarks.folders);
    const folders = state.bookmarks.folders;
    const assign = state.bookmarks.assignments || {};

    body.innerHTML = '';

    // 搜索态：扁平去重结果流（无 5 条截断、无重复项、相关度排序 + 分组/工作区微胶囊 + 高亮 snippet）
    if (isSearchActive) {
      const scored = [];
      for (const c of allConvs) {
        if (state.searchFilter === 'brain' && !(c.brainCount > 0)) continue;
        if (state.searchFilter === 'archived' && !c.archived) continue;
        if (state.searchFilter === 'pinned' && !(c.pinned || c.starred)) continue;
        const folderMeta = getFolderDisplayPath(assign[c.id], folders);
        const hitsArr = state.searchContent ? state.contentHits[c.id] : null;
        const res = scoreConversationMatch(c, parsed, folderMeta, hitsArr);
        if (res.matched) scored.push({ conv: c, score: res.score, folderMeta, hitsArr });
      }
      scored.sort((a, b) => {
        if (parsed.terms.length > 0 && b.score !== a.score) return b.score - a.score;
        return (b.conv.updateMs || 0) - (a.conv.updateMs || 0);
      });

      const summary = document.createElement('div');
      summary.className = 'ag-shelf-search-summary';
      summary.innerHTML = `<span>找到 ${scored.length} 个会话</span><span><kbd>Alt+Enter</kbd> 定位分组</span>`;
      body.appendChild(summary);

      if (scored.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'ag-shelf-empty';
        empty.textContent = '未找到匹配的会话，可尝试切换筛选或使用 in: / ws: / tag: / is: 语法。';
        body.appendChild(empty);
        return;
      }

      for (const item of scored) {
        const { conv, folderMeta, hitsArr } = item;
        const card = document.createElement('div');
        card.className = 'ag-shelf-search-item';
        card.appendChild(buildTaskRow(conv, { mode: 'search', terms: parsed.terms }));

        if (folderMeta || conv.workspace) {
          const badges = document.createElement('div');
          badges.className = 'ag-shelf-search-badges';
          if (folderMeta) {
            const b = document.createElement('span');
            b.className = 'ag-shelf-badge';
            b.innerHTML = `<span class="ag-shelf-badge-dot" style="background:${escapeHtml(folderMeta.folder.color || '#64748b')}"></span><span>${escapeHtml(folderMeta.label)}</span>`;
            badges.appendChild(b);
          }
          if (conv.workspace) {
            const w = document.createElement('span');
            w.className = 'ag-shelf-badge is-ws';
            w.textContent = conv.workspace;
            badges.appendChild(w);
          }
          card.appendChild(badges);
        }

        if (parsed.terms.length > 0) {
          const firstHit = Array.isArray(hitsArr) && hitsArr.length > 0 ? hitsArr[0] : null;
          if (firstHit) {
            const hitEl = document.createElement('div');
            hitEl.className = 'ag-shelf-hit-sub';
            hitEl.innerHTML = `<strong>${escapeHtml(firstHit.file)}</strong>: ${highlightText(firstHit.snippet, parsed.terms)}`;
            card.appendChild(hitEl);
          } else {
            const localSnip = buildLocalSnippet(conv.preview || conv.summary, parsed.terms);
            if (localSnip) {
              const hitEl = document.createElement('div');
              hitEl.className = 'ag-shelf-hit-sub';
              hitEl.innerHTML = highlightText(localSnip, parsed.terms);
              card.appendChild(hitEl);
            }
          }
        }
        body.appendChild(card);
      }
      return;
    }

    // 常规态 1：「最近」分区（默认 5 条 + 查看更多 +10 / 收起）
    const activeConvs = allConvs.filter((c) => !c.archived);
    const recentHead = document.createElement('div');
    recentHead.className = 'ag-shelf-sec-head';
    recentHead.innerHTML = `
      <span class="ag-shelf-sec-left">
        <span class="ag-shelf-ico">${state.recentCollapsed ? ICONS.chevRight : ICONS.chevDown}</span>
        <span>最近</span>
      </span>`;
    recentHead.onclick = () => {
      state.recentCollapsed = !state.recentCollapsed;
      localStorage.setItem(RECENT_COLLAPSED_KEY, state.recentCollapsed ? '1' : '0');
      renderBody();
    };
    body.appendChild(recentHead);

    if (!state.recentCollapsed) {
      const visibleRecent = activeConvs.slice(0, state.recentLimit);
      for (const c of visibleRecent) {
        body.appendChild(buildTaskRow(c, { mode: 'recent' }));
      }
      if (activeConvs.length > visibleRecent.length || state.recentLimit > 5) {
        const moreRow = document.createElement('div');
        moreRow.className = 'ag-shelf-more-row';
        if (activeConvs.length > visibleRecent.length) {
          const remaining = activeConvs.length - visibleRecent.length;
          const moreBtn = document.createElement('button');
          moreBtn.className = 'ag-shelf-more-btn';
          moreBtn.textContent = `查看更多 (${remaining})`;
          moreBtn.onclick = () => {
            state.recentLimit += 10;
            renderBody();
          };
          moreRow.appendChild(moreBtn);
        }
        if (state.recentLimit > 5) {
          const foldBtn = document.createElement('button');
          foldBtn.className = 'ag-shelf-more-btn';
          foldBtn.textContent = '收起';
          foldBtn.onclick = () => {
            state.recentLimit = 5;
            renderBody();
          };
          moreRow.appendChild(foldBtn);
        }
        body.appendChild(moreRow);
      }
    }

    // 常规态 2：「分组」分区（二级文件夹树）
    const groupHead = document.createElement('div');
    groupHead.className = 'ag-shelf-sec-head';
    groupHead.innerHTML = `
      <span class="ag-shelf-sec-left">
        <span class="ag-shelf-ico">${state.groupsCollapsed ? ICONS.chevRight : ICONS.chevDown}</span>
        <span>分组</span>
      </span>`;
    groupHead.onclick = () => {
      state.groupsCollapsed = !state.groupsCollapsed;
      localStorage.setItem(GROUPS_COLLAPSED_KEY, state.groupsCollapsed ? '1' : '0');
      renderBody();
    };
    const addGrpBtn = document.createElement('button');
    addGrpBtn.className = 'ag-shelf-icon-btn';
    addGrpBtn.title = '新建分组';
    addGrpBtn.innerHTML = `<span class="ag-shelf-ico">${ICONS.plus}</span>`;
    addGrpBtn.onclick = (e) => {
      e.stopPropagation();
      openPromptModal('新建分组', '', async (name) => {
        if (state.groupsCollapsed) {
          state.groupsCollapsed = false;
          localStorage.setItem(GROUPS_COLLAPSED_KEY, '0');
        }
        const nextFolders = sanitizeFoldersLocal(state.bookmarks.folders);
        const topCount = nextFolders.filter((f) => !f.parentId).length;
        nextFolders.push({
          id: `fld_${Date.now()}`,
          name,
          color: '#3b82f6',
          parentId: null,
          collapsed: true,
          order: topCount,
        });
        state.bookmarks.folders = nextFolders;
        await persistBookmarks();
        renderBody();
      });
    };
    groupHead.appendChild(addGrpBtn);
    body.appendChild(groupHead);

    if (!state.groupsCollapsed) {
      const topFolders = folders.filter((f) => !f.parentId).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
      for (const folder of topFolders) {
        body.appendChild(renderFolderNode(folder, folders, allConvs, assign, false));
      }
    }
  }

  function onGlobalKeyDown(e) {
    if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      // 原生模式下按 Alt+K 自动切回 Shelf 并聚焦搜索框
      if (state.nativeMode) {
        state.nativeMode = false;
        const nativeList = document.querySelector('[data-testid="conversation-list-sidebar"]');
        if (nativeList) nativeList.style.display = 'none';
        renderHeaderControls();
        renderBody();
      }
      const inp = document.getElementById('ag-shelf-search-input');
      if (inp) {
        inp.focus();
        inp.select();
      }
      return;
    }
    const active = document.activeElement;
    const tag = active?.tagName;
    const isEditable =
      tag === 'INPUT' ||
      tag === 'TEXTAREA' ||
      Boolean(active?.isContentEditable) ||
      Boolean(active?.closest?.('[contenteditable="true"]'));
    if (!isEditable && e.key === 'Escape') {
      closePopover();
      closeModal();
    }
  }

  function onReduxUpdate() {
    if (disposed || !cachedStore) return;
    try {
      const st = cachedStore.getState() || {};
      const ts = st.trajectorySummaries;
      const summaries = ts?.summaries || null;
      const indexes = ts?.indexes || null;
      const selId = resolveSelectedId(st);
      if (
        summaries === lastReduxRefs.summaries &&
        indexes === lastReduxRefs.indexes &&
        selId === lastReduxRefs.selectedId
      ) {
        return;
      }
      lastReduxRefs = { summaries, indexes, selectedId: selId };
    } catch {}
    if (reduxThrottleTimer) return;
    reduxThrottleTimer = setTimeout(() => {
      reduxThrottleTimer = null;
      if (disposed) return;
      const { loaded, list } = readReduxLiveState();
      if (!loaded) return;
      const sig = computeReduxDataSig(list);
      if (sig === lastReduxDataSig) return;
      lastReduxDataSig = sig;
      renderBody();
    }, 150);
  }

  function cleanup() {
    disposed = true;
    if (storeUnsub) {
      try { storeUnsub(); } catch {}
      storeUnsub = null;
    }
    if (routerUnsub) {
      try { routerUnsub(); } catch {}
      routerUnsub = null;
    }
    if (domObserver) {
      try { domObserver.disconnect(); } catch {}
      domObserver = null;
    }
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    if (reduxThrottleTimer) { clearTimeout(reduxThrottleTimer); reduxThrottleTimer = null; }
    if (domObserverTimer) { clearTimeout(domObserverTimer); domObserverTimer = null; }
    if (searchTimer) { clearTimeout(searchTimer); searchTimer = null; }
    for (const tid of doneDotTimers.values()) clearTimeout(tid);
    doneDotTimers.clear();
    hideHoverCardNow();
    document.removeEventListener('keydown', onGlobalKeyDown);
    window.removeEventListener('popstate', onRouteChange);
    closePopover();
    closeModal();
    const nativeList = document.querySelector('[data-testid="conversation-list-sidebar"]');
    if (nativeList) nativeList.style.display = '';
    const root = document.getElementById('ag-shelf-root');
    if (root) root.remove();
  }

  function boot() {
    discoverFibers();
    if (cachedStore && typeof cachedStore.subscribe === 'function') {
      storeUnsub = cachedStore.subscribe(onReduxUpdate);
    }
    domObserver = new MutationObserver(() => {
      if (disposed || domObserverTimer) return;
      domObserverTimer = setTimeout(() => {
        domObserverTimer = null;
        if (!disposed && !document.getElementById('ag-shelf-root')) {
          ensureShell();
          renderHeaderControls();
          renderBody();
        }
      }, 120);
    });
    if (document.body) {
      domObserver.observe(document.body, { childList: true, subtree: true });
    }
    document.addEventListener('keydown', onGlobalKeyDown);
    window.addEventListener('popstate', onRouteChange);
    fetchBridgeState();
    pollTimer = setInterval(() => fetchBridgeState(), 15000);
    ensureShell();
    renderHeaderControls();
    renderBody();
  }

  window.__AG_SHELF_DISPOSE__ = cleanup;
  boot();
  if (typeof ctx !== 'undefined' && ctx && typeof ctx.onCleanup === 'function') {
    ctx.onCleanup(cleanup);
  }
})();
// === ANTIGRAVITY-SHELF:END ===
