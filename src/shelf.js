/**
 * Antigravity Shelf - WorkBuddy-style Left Native Sidebar Tree
 * Hot-reloaded by antigravity-codex-theme user/custom.js
 */
(function () {
  const BRIDGE_BASE = 'http://127.0.0.1:18766';
  const STORAGE_KEY = 'ag_shelf_bookmarks_v1';
  const RECENT_COLLAPSED_KEY = 'ag_shelf_recent_collapsed';
  const SEARCH_HISTORY_KEY = 'ag_shelf_search_history_v1';
  const PENDING_FOLDER_KEY = 'ag_shelf_pending_folder_id';

  const DEFAULT_FOLDERS = [
    { id: 'fld_default_1', name: '工作', color: '#3b82f6', parentId: null, collapsed: true, order: 0 },
    { id: 'fld_default_2', name: '项目', color: '#8b5cf6', parentId: null, collapsed: true, order: 1 },
    { id: 'fld_default_3', name: '学习', color: '#10b981', parentId: null, collapsed: true, order: 2 },
  ];

  const ICONS = {
    search: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5L13.8 13.8" stroke-linecap="round"/></svg>',
    plus: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M8 3.2v9.6M3.2 8h9.6"/></svg>',
    folder: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M2 4.5a1 1 0 0 1 1-1h3.2l1.3 1.5H13a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-7.5z"/></svg>',
    newChat: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4.2A1.7 1.7 0 0 1 4.7 2.5h6.6A1.7 1.7 0 0 1 13 4.2v5.1a1.7 1.7 0 0 1-1.7 1.7H6.8L4 13.3V11H4.7A1.7 1.7 0 0 1 3 9.3V4.2z"/><path d="M8 5.2v3.2M6.4 6.8h3.2"/></svg>',
    more: '<svg viewBox="0 0 16 16" fill="currentColor"><circle cx="3.5" cy="8" r="1.1"/><circle cx="8" cy="8" r="1.1"/><circle cx="12.5" cy="8" r="1.1"/></svg>',
    close: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M4 4l8 8M12 4l-8 8"/></svg>',
    native: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M2.5 4h11M2.5 8h11M2.5 12h7"/></svg>',
    chevDown: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M4.5 6.2L8 9.8l3.5-3.6"/></svg>',
    chevRight: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M6.2 4.5L9.8 8l-3.6 3.5"/></svg>',
    trash: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4.5h10M6.2 4.5V3h3.6v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5"/></svg>',
  };

  let disposed = false;
  let cachedStore = null;
  let cachedRouter = null;
  let storeUnsub = null;
  let domObserver = null;
  let pollTimer = null;
  let searchTimer = null;
  let hoverCardTimer = null;
  let hoverCardHideTimer = null;
  let hoverCardConvId = null;
  let isComposing = false;
  let knownIdsBeforeCreate = new Set();
  const locallyDeletedIds = new Set();
  const prevRunningIds = new Set();
  const recentFinishedMap = new Map();
  const DONE_DOT_TTL_MS = 3 * 60 * 1000;

  const state = {
    nativeMode: false,
    bridgeOnline: false,
    recentCollapsed: localStorage.getItem(RECENT_COLLAPSED_KEY) === '1',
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

  function loadLocalBookmarks() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    return { version: 1, folders: DEFAULT_FOLDERS.map((f) => ({ ...f })), assignments: {} };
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

  function renderSimpleMd(md) {
    const esc = escapeHtml(md);
    const parts = esc.split(/```([^\n]*)\n([\s\S]*?)```/g);
    let out = '';
    for (let i = 0; i < parts.length; i += 3) {
      let p = (parts[i] || '')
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
      if (Number.isFinite(num) && num > 0) {
        return num < 1e12 ? Math.round(num * 1000) : Math.round(num);
      }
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
        if (cachedStore && cachedRouter) return;
      }
    }
  }

  function resolveSelectedId(st) {
    const fromRedux =
      st?.conversation?.convoState?.cascadeId ||
      st?.conversation?.activeCascadeId ||
      st?.conversation?.cascadeId ||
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

          // 过滤掉只点新建但没写任何东西的空草稿对话
          if (!rawTitle && stepCount === 0 && !isRunning) continue;

          const createdMs = parseTimestampMs(s.createdTime);
          const updateMs = parseTimestampMs(s.lastModifiedTime) || createdMs;

          list.push({
            id,
            title: rawTitle || '未命名对话',
            customTitle: s.annotations?.title || '',
            summary: s.summary || '',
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

  function getMergedConversations() {
    const { loaded: reduxLoaded, list: reduxList } = readReduxLiveState();
    const remoteMap = new Map(state.remoteConvs.map((c) => [c.id, c]));

    if (reduxLoaded) {
      // 以 Redux 存活对话为真源，彻底剔除已删除对话
      const merged = reduxList.map((r) => {
        const rem = remoteMap.get(r.id);
        return {
          ...r,
          tags: r.tags.length > 0 ? r.tags : rem?.tags || [],
          brainCount: rem?.brainCount || 0,
        };
      });

      // 当搜索或筛选已归档时，补充桥接中存在但 Redux 未展示的归档会话（排除已确认删除的）
      if (state.searchQuery.trim() || state.searchFilter === 'archived') {
        const liveSet = new Set(merged.map((m) => m.id));
        for (const rem of state.remoteConvs) {
          if (rem.archived && !liveSet.has(rem.id)) {
            const uMs = parseTimestampMs(rem.updateTime) || parseTimestampMs(rem.createTime);
            const cMs = parseTimestampMs(rem.createTime) || uMs;
            merged.push({ ...rem, running: false, updateMs: uMs, createdMs: cMs });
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
        return { ...c, updateMs: uMs, createdMs: cMs };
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

  async function persistBookmarks() {
    saveLocalBookmarks(state.bookmarks);
    if (!state.bridgeOnline) return;
    try {
      await fetch(`${BRIDGE_BASE}/api/bookmarks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(state.bookmarks),
      });
    } catch {}
  }

  async function fetchBridgeState() {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 800);
      const resp = await fetch(`${BRIDGE_BASE}/api/state`, { signal: ctrl.signal });
      clearTimeout(t);
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      const data = await resp.json();
      state.bridgeOnline = true;
      state.remoteConvs = Array.isArray(data.conversations) ? data.conversations : [];
      if (data.bookmarks && Array.isArray(data.bookmarks.folders)) {
        state.bookmarks = data.bookmarks;
        saveLocalBookmarks(state.bookmarks);
      }
      renderBody();
    } catch {
      state.bridgeOnline = false;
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
    pop.style.top = `${Math.min(window.innerHeight - 260, rect.bottom + 4)}px`;
    pop.style.left = `${Math.min(window.innerWidth - 175, rect.left)}px`;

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

  async function openTaskDetailModal(conv) {
    closeModal();
    const bd = document.createElement('div');
    bd.id = 'ag-shelf-modal-backdrop';
    const curFolder = state.bookmarks.assignments[conv.id] || '';
    const folderOpts = state.bookmarks.folders
      .map(
        (f) =>
          `<option value="${escapeHtml(f.id)}" ${curFolder === f.id ? 'selected' : ''}>${escapeHtml(f.name)}</option>`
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
        <div style="font-size:11.5px;opacity:0.7;margin-bottom:6px;">ID: ${escapeHtml(conv.id)}</div>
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
      const r = await fetch(`${BRIDGE_BASE}/api/conversations/${encodeURIComponent(conv.id)}/update`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (r.ok) {
        await fetchBridgeState();
        showToast('已保存，下轮自动同步');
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

  function reorderFolders(dragId, targetId, insertBefore) {
    const folders = [...(state.bookmarks.folders || [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    const fromIdx = folders.findIndex((f) => f.id === dragId);
    const toIdx = folders.findIndex((f) => f.id === targetId);
    if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return;
    const [moved] = folders.splice(fromIdx, 1);
    let newIdx = folders.findIndex((f) => f.id === targetId);
    if (!insertBefore) newIdx += 1;
    folders.splice(newIdx, 0, moved);
    folders.forEach((f, i) => {
      f.order = i;
    });
    state.bookmarks.folders = folders;
    persistBookmarks();
    renderBody();
  }

  function moveFolderByOffset(folderId, delta) {
    const folders = [...(state.bookmarks.folders || [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    const idx = folders.findIndex((f) => f.id === folderId);
    const nextIdx = idx + delta;
    if (idx === -1 || nextIdx < 0 || nextIdx >= folders.length) return;
    const [moved] = folders.splice(idx, 1);
    folders.splice(nextIdx, 0, moved);
    folders.forEach((f, i) => {
      f.order = i;
    });
    state.bookmarks.folders = folders;
    persistBookmarks();
    renderBody();
  }

  async function triggerSearchQuery(options = {}) {
    const q = state.searchQuery.trim();
    state.kbIndex = -1;
    if (q && state.searchContent && state.bridgeOnline) {
      try {
        const r = await fetch(`${BRIDGE_BASE}/api/search-content?q=${encodeURIComponent(q)}`);
        state.contentHits = (await r.json()).hits || {};
      } catch {
        state.contentHits = {};
      }
    } else {
      state.contentHits = {};
    }
    if (q && options.recordHistory) recordSearchHistory(q);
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
          <input id="ag-shelf-search-input" class="ag-shelf-search-input" placeholder="搜索任务" autocomplete="off" />
          <kbd id="ag-shelf-kbd-hint" class="ag-shelf-kbd">Alt+K</kbd>
          <button id="ag-shelf-clear-btn" class="ag-shelf-icon-btn ag-shelf-hidden" title="清空">
            <span class="ag-shelf-ico">${ICONS.close}</span>
          </button>
        </div>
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
      if (state.searchQuery.trim()) {
        recordSearchHistory(state.searchQuery);
      }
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

    document.getElementById('ag-shelf-native-btn').onclick = () => {
      state.nativeMode = !state.nativeMode;
      nativeList.style.display = state.nativeMode ? '' : 'none';
      renderHeaderControls();
      renderBody();
    };

    document.querySelectorAll('#ag-shelf-pills .ag-shelf-pill[data-f]').forEach((btn) => {
      btn.onclick = () => {
        state.searchFilter = btn.dataset.f;
        renderHeaderControls();
        renderBody();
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
    const folder = fid ? (state.bookmarks.folders || []).find((f) => f.id === fid) : null;
    const folderLabel = folder ? folder.name : '未归类（最近会话）';

    const updMs = conv.updateMs || parseTimestampMs(conv.updateTime);
    const clockStr = updMs ? formatClock(updMs) : '';
    const relStr = updMs ? formatRelativeTime(updMs) : '';
    const timeText = clockStr ? `已更新 ${clockStr}${relStr ? ` (${relStr})` : ''}` : '暂无更新时间';

    const card = document.createElement('div');
    card.id = 'ag-shelf-hover-card';
    card.innerHTML = `
      <div class="ag-shelf-hc-title">${escapeHtml(conv.title)}</div>
      <div class="ag-shelf-hc-meta">
        <span class="ag-shelf-ico">${ICONS.folder}</span>
        <span>${escapeHtml(folderLabel)}</span>
      </div>
      <div class="ag-shelf-hc-meta">
        <span class="ag-shelf-ico"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="8" cy="8" r="5.5"/><path d="M8 4.8v3.4l2.2 1.3" stroke-linecap="round"/></svg></span>
        <span>${escapeHtml(timeText)}</span>
      </div>`;

    document.body.appendChild(card);
    const cardRect = card.getBoundingClientRect();
    const leftPos = Math.min(window.innerWidth - cardRect.width - 12, rootRect.right + 10);
    const topPos = Math.max(10, Math.min(window.innerHeight - cardRect.height - 12, rowRect.top - 4));
    card.style.left = `${leftPos}px`;
    card.style.top = `${topPos}px`;
  }

  function locateConversationInShelf(convId) {
    if (!convId) return;
    const fid = state.bookmarks.assignments?.[convId];
    if (fid) {
      const folder = (state.bookmarks.folders || []).find((f) => f.id === fid);
      if (folder && folder.collapsed) {
        folder.collapsed = false;
        persistBookmarks();
      }
    } else {
      if (state.recentCollapsed) {
        state.recentCollapsed = false;
        localStorage.setItem(RECENT_COLLAPSED_KEY, '0');
      }
      const all = getMergedConversations().filter((c) => !c.archived);
      const idx = all.findIndex((c) => c.id === convId);
      if (idx >= state.recentLimit) {
        state.recentLimit = idx + 3;
      }
    }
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
    const histRow = document.getElementById('ag-shelf-hist-row');
    if (!ext) return;

    const showExt =
      !state.nativeMode &&
      (state.searchFocused || Boolean(state.searchQuery.trim()) || state.searchFilter !== 'all');
    ext.classList.toggle('ag-shelf-hidden', !showExt);
    const kbdHint = document.getElementById('ag-shelf-kbd-hint');
    if (kbdHint) kbdHint.classList.toggle('ag-shelf-hidden', Boolean(state.searchQuery) || state.searchFocused);
    clearBtn.classList.toggle('ag-shelf-hidden', !state.searchQuery);
    nativeBtn.classList.toggle('active', state.nativeMode);
    brainPill.classList.toggle('active', state.searchContent);
    if (bridgeHint) {
      bridgeHint.classList.toggle('ag-shelf-hidden', !(showExt && state.searchContent && !state.bridgeOnline));
    }

    document.querySelectorAll('#ag-shelf-pills .ag-shelf-pill[data-f]').forEach((btn) => {
      btn.classList.toggle('active', state.searchFilter === btn.dataset.f);
    });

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

  function buildTaskRow(conv, isRecent, terms) {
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
      const moveItems = (state.bookmarks.folders || []).map((f) => ({
        label: `移动到 · ${f.name}`,
        onClick: async () => {
          state.bookmarks.assignments[conv.id] = f.id;
          await persistBookmarks();
          renderBody();
          showToast(`已归入「${f.name}」`);
        },
      }));
      showPopover(moreBtn, [
        { title: '快速归类', items: moveItems },
        {
          items: [
            { label: '查看详情与 brain/ 产物', onClick: () => openTaskDetailModal(conv) },
            {
              label: '复制任务 ID',
              onClick: async () => {
                await navigator.clipboard.writeText(conv.id);
                showToast('已复制任务 ID');
              },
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
      } else if (prevRunningIds.has(c.id)) {
        prevRunningIds.delete(c.id);
        recentFinishedMap.set(c.id, nowMs);
        setTimeout(() => {
          if (!disposed) renderBody();
        }, DONE_DOT_TTL_MS + 200);
      } else if (recentFinishedMap.has(c.id) && nowMs - recentFinishedMap.get(c.id) >= DONE_DOT_TTL_MS) {
        recentFinishedMap.delete(c.id);
      }
    }
    autoAssignByTagsAndPending(allConvs);

    const q = state.searchQuery.trim().toLowerCase();
    const terms = q ? q.split(/\s+/).filter(Boolean) : [];
    const hasFilter = Boolean(q) || state.searchFilter !== 'all';

    const filtered = allConvs.filter((c) => {
      if (state.searchFilter === 'brain' && !(c.brainCount > 0)) return false;
      if (state.searchFilter === 'archived' && !c.archived) return false;
      if (state.searchFilter === 'pinned' && !(c.pinned || c.starred)) return false;

      if (terms.length > 0) {
        const hay = `${c.title || ''} ${c.summary || ''} ${c.id} ${(c.tags || []).join(' ')}`.toLowerCase();
        const metaMatch = terms.every((t) => hay.includes(t));
        const contentMatch = state.searchContent && Boolean(state.contentHits[c.id]?.length);
        if (!metaMatch && !contentMatch) return false;
      }
      return true;
    });

    const assign = state.bookmarks.assignments || {};
    body.innerHTML = '';

    // 1. 「最近」分区（支持 查看更多(总数) 每次+10）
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
      const recentPool = hasFilter ? filtered : filtered.filter((c) => !c.archived);
      const visibleRecent = recentPool.slice(0, state.recentLimit);
      for (const c of visibleRecent) {
        body.appendChild(buildTaskRow(c, true, terms));
        if (q && state.searchContent && state.contentHits[c.id]?.length) {
          const hit = document.createElement('div');
          hit.className = 'ag-shelf-hit-sub';
          hit.innerHTML = `<strong>${escapeHtml(state.contentHits[c.id][0].file)}</strong>: ${highlightText(
            state.contentHits[c.id][0].snippet,
            terms
          )}`;
          body.appendChild(hit);
        }
      }

      if (recentPool.length > visibleRecent.length || state.recentLimit > 5) {
        const moreRow = document.createElement('div');
        moreRow.className = 'ag-shelf-more-row';
        if (recentPool.length > visibleRecent.length) {
          const remaining = recentPool.length - visibleRecent.length;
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

    // 2. 「分组」分区
    const groupHead = document.createElement('div');
    groupHead.className = 'ag-shelf-sec-head';
    groupHead.innerHTML = `<span class="ag-shelf-sec-left"><span>分组</span></span>`;
    const addGrpBtn = document.createElement('button');
    addGrpBtn.className = 'ag-shelf-icon-btn';
    addGrpBtn.title = '新建分组';
    addGrpBtn.innerHTML = `<span class="ag-shelf-ico">${ICONS.plus}</span>`;
    addGrpBtn.onclick = (e) => {
      e.stopPropagation();
      openPromptModal('新建分组', '', async (name) => {
        state.bookmarks.folders.push({
          id: `fld_${Date.now()}`,
          name,
          color: '#3b82f6',
          parentId: null,
          collapsed: true,
          order: state.bookmarks.folders.length,
        });
        await persistBookmarks();
        renderBody();
      });
    };
    groupHead.appendChild(addGrpBtn);
    body.appendChild(groupHead);

    // 3. 分组文件夹树（默认收起 + 支持拖拽排序与上下移动）
    const folders = [...(state.bookmarks.folders || [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    for (const folder of folders) {
      const folderTasks = filtered.filter((c) => assign[c.id] === folder.id);
      if (hasFilter && folderTasks.length === 0) continue;

      const fRow = document.createElement('div');
      fRow.className = 'ag-shelf-row';
      fRow.draggable = true;

      fRow.ondragstart = (e) => {
        e.dataTransfer.setData('application/x-ag-shelf-folder', folder.id);
      };

      fRow.ondragover = (e) => {
        e.preventDefault();
        const isFolderDrag = e.dataTransfer.types.includes('application/x-ag-shelf-folder');
        fRow.classList.remove('drag-over', 'drag-above', 'drag-below');
        if (isFolderDrag) {
          const rect = fRow.getBoundingClientRect();
          fRow.classList.add(e.clientY < rect.top + rect.height / 2 ? 'drag-above' : 'drag-below');
        } else {
          fRow.classList.add('drag-over');
        }
      };

      fRow.ondragleave = () => {
        fRow.classList.remove('drag-over', 'drag-above', 'drag-below');
      };

      fRow.ondrop = async (e) => {
        e.preventDefault();
        const rect = fRow.getBoundingClientRect();
        const insertBefore = e.clientY < rect.top + rect.height / 2;
        fRow.classList.remove('drag-over', 'drag-above', 'drag-below');

        const dragFolderId = e.dataTransfer.getData('application/x-ag-shelf-folder');
        if (dragFolderId) {
          reorderFolders(dragFolderId, folder.id, insertBefore);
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
        folder.collapsed = !folder.collapsed;
        await persistBookmarks();
        renderBody();
      };

      const ico = document.createElement('span');
      ico.className = 'ag-shelf-folder-icon ag-shelf-ico';
      ico.innerHTML = ICONS.folder;

      const dot = document.createElement('span');
      dot.className = 'ag-shelf-color-dot';
      dot.style.background = folder.color || '#64748b';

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

      const moreBtn = document.createElement('button');
      moreBtn.className = 'ag-shelf-icon-btn';
      moreBtn.title = '分组操作';
      moreBtn.innerHTML = `<span class="ag-shelf-ico">${ICONS.more}</span>`;
      moreBtn.onclick = (e) => {
        e.stopPropagation();
        showPopover(moreBtn, [
          {
            items: [
              { label: '上移分组', onClick: () => moveFolderByOffset(folder.id, -1) },
              { label: '下移分组', onClick: () => moveFolderByOffset(folder.id, 1) },
              {
                label: '重命名分组',
                onClick: () =>
                  openPromptModal('重命名分组', folder.name, async (nextName) => {
                    folder.name = nextName;
                    await persistBookmarks();
                    renderBody();
                  }),
              },
              {
                label: '删除分组',
                danger: true,
                onClick: async () => {
                  state.bookmarks.folders = state.bookmarks.folders.filter((f) => f.id !== folder.id);
                  for (const [cid, fid] of Object.entries(state.bookmarks.assignments)) {
                    if (fid === folder.id) delete state.bookmarks.assignments[cid];
                  }
                  await persistBookmarks();
                  renderBody();
                  showToast('已删除分组，任务已移回最近');
                },
              },
            ],
          },
        ]);
      };

      ops.append(newChatBtn, moreBtn);
      fRow.append(ico, dot, name, ops);

      if (!folder.collapsed && folderTasks.length > 0) {
        const dotActive = document.createElement('span');
        dotActive.className = 'ag-shelf-live-dot';
        fRow.appendChild(dotActive);
      }

      body.appendChild(fRow);

      if ((hasFilter || !folder.collapsed) && folderTasks.length > 0) {
        const kidsWrap = document.createElement('div');
        kidsWrap.className = 'ag-shelf-folder-children';
        for (const c of folderTasks) {
          kidsWrap.appendChild(buildTaskRow(c, false, terms));
          if (q && state.searchContent && state.contentHits[c.id]?.length) {
            const hit = document.createElement('div');
            hit.className = 'ag-shelf-hit-sub';
            hit.innerHTML = `<strong>${escapeHtml(state.contentHits[c.id][0].file)}</strong>: ${highlightText(
              state.contentHits[c.id][0].snippet,
              terms
            )}`;
            kidsWrap.appendChild(hit);
          }
        }
        body.appendChild(kidsWrap);
      }
    }
  }

  function onGlobalKeyDown(e) {
    if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'k') {
      const inp = document.getElementById('ag-shelf-search-input');
      if (inp) {
        e.preventDefault();
        inp.focus();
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

  function boot() {
    discoverFibers();
    if (cachedStore && typeof cachedStore.subscribe === 'function') {
      storeUnsub = cachedStore.subscribe(() => {
        if (!disposed) renderBody();
      });
    }
    domObserver = new MutationObserver(() => {
      if (!disposed && !document.getElementById('ag-shelf-root')) {
        ensureShell();
        renderHeaderControls();
        renderBody();
      }
    });
    if (document.body) {
      domObserver.observe(document.body, { childList: true, subtree: true });
    }
    document.addEventListener('keydown', onGlobalKeyDown);
    fetchBridgeState();
    pollTimer = setInterval(fetchBridgeState, 15000);
    ensureShell();
    renderHeaderControls();
    renderBody();
  }

  boot();

  ctx.onCleanup(() => {
    disposed = true;
    if (storeUnsub) try { storeUnsub(); } catch {}
    if (domObserver) try { domObserver.disconnect(); } catch {}
    if (pollTimer) clearInterval(pollTimer);
    clearTimeout(searchTimer);
    hideHoverCardNow();
    document.removeEventListener('keydown', onGlobalKeyDown);
    closePopover();
    closeModal();
    const nativeList = document.querySelector('[data-testid="conversation-list-sidebar"]');
    if (nativeList) nativeList.style.display = '';
    const root = document.getElementById('ag-shelf-root');
    if (root) root.remove();
  });
})();
