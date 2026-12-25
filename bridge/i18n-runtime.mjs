/**
 * Lightweight runtime DOM localization script builder for standalone mode.
 * Uses the bundled MIT-licensed dictionary (assets/i18n/zh-CN.json) without touching app.asar.
 */
export function buildI18nScript(dict, hash) {
  const dictJson = JSON.stringify(dict || {});
  const hashJson = JSON.stringify(String(hash || ''));
  return `(() => {
  try {
    if (window.__AG_SHELF_I18N_HASH__ === ${hashJson} && window.__ag_shelf_i18n_observer) {
      return 'i18n-unchanged';
    }
    if (window.__ag_shelf_i18n_observer) {
      try { window.__ag_shelf_i18n_observer.disconnect(); } catch {}
      window.__ag_shelf_i18n_observer = null;
    }
    const DICT = Object.assign(Object.create(null), ${dictJson});
    const LOWER_DICT = Object.create(null);
    for (const k in DICT) {
      const v = DICT[k];
      if (typeof v !== 'string' || !v || v === k) continue;
      if (!/\\s/.test(k)) continue;
      const low = k.toLowerCase();
      if (LOWER_DICT[low] === undefined) LOWER_DICT[low] = v;
    }
    const EXCLUDE_TEXT = [
      'code', 'pre', 'kbd', 'samp', 'style', 'script', 'noscript', 'textarea', 'input',
      '[contenteditable="true"]', '[data-markdown-root]', '[data-testid="user-message-content"]',
      '.agy-user-bubble', '.monaco-editor', '.monaco-diff-editor', '.cm-editor', '.cm-content',
      '.code-block', '.code-line', '.line-content', '[class*="language-"]', '.xterm',
      '#ag-shelf-root', '#ag-shelf-modal', '#ag-shelf-spotlight'
    ].join(',');
    const EXCLUDE_ATTR = [
      'code', 'pre', 'kbd', 'samp', 'style', 'script', 'noscript',
      '[data-markdown-root]', '.monaco-editor', '.monaco-diff-editor', '.cm-editor',
      '.xterm', '#ag-shelf-root', '#ag-shelf-modal', '#ag-shelf-spotlight'
    ].join(',');
    // Antigravity permission editor checks relatedTarget.getAttribute("aria-label") === "Cancel" on blur.
    const SKIP_ARIA_LABELS = new Set(['Cancel']);
    const RE_HAS_ALPHA = /[a-zA-Z]/;
    const textExclCache = new WeakMap();
    const attrExclCache = new WeakMap();

    function isExcluded(el, selector, cache) {
      if (!el || el.nodeType !== 1) return false;
      if (cache.has(el)) return cache.get(el);
      let excluded = false;
      try { excluded = Boolean(el.closest(selector)); } catch {}
      cache.set(el, excluded);
      return excluded;
    }

    function lookup(raw) {
      if (typeof raw !== 'string') return null;
      const trimmed = raw.trim();
      if (!trimmed || !RE_HAS_ALPHA.test(trimmed)) return null;
      const exact = DICT[trimmed];
      if (exact && exact !== trimmed) return raw.replace(trimmed, exact);
      if (/\\s/.test(trimmed)) {
        const lower = LOWER_DICT[trimmed.toLowerCase()];
        if (lower && lower !== trimmed) return raw.replace(trimmed, lower);
      }
      return null;
    }

    function translateTextNode(node) {
      if (!node || node.nodeType !== 3) return;
      const parent = node.parentElement;
      if (!parent || isExcluded(parent, EXCLUDE_TEXT, textExclCache)) return;
      const next = lookup(node.nodeValue);
      if (next !== null && next !== node.nodeValue) {
        node.nodeValue = next;
      }
    }

    function translateAttrs(el) {
      if (!el || el.nodeType !== 1) return;
      if (isExcluded(el, EXCLUDE_ATTR, attrExclCache)) return;
      const attrs = ['title', 'aria-label', 'placeholder'];
      for (let i = 0; i < attrs.length; i++) {
        const attr = attrs[i];
        const val = el.getAttribute(attr);
        if (!val) continue;
        if (attr === 'aria-label' && SKIP_ARIA_LABELS.has(val.trim())) continue;
        const next = lookup(val);
        if (next !== null && next !== val) {
          el.setAttribute(attr, next);
        }
      }
    }

    function scan(root) {
      if (!root) return;
      if (root.nodeType === 3) {
        translateTextNode(root);
        return;
      }
      if (root.nodeType !== 1) return;
      translateAttrs(root);
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
      let node = walker.nextNode();
      while (node) {
        if (node.nodeType === 3) translateTextNode(node);
        else if (node.nodeType === 1) translateAttrs(node);
        node = walker.nextNode();
      }
    }

    if (document.body) scan(document.body);
    const observer = new MutationObserver((mutations) => {
      for (let i = 0; i < mutations.length; i++) {
        const m = mutations[i];
        if (m.type === 'characterData') {
          translateTextNode(m.target);
        } else if (m.type === 'attributes') {
          translateAttrs(m.target);
        } else if (m.type === 'childList' && m.addedNodes) {
          for (let j = 0; j < m.addedNodes.length; j++) scan(m.addedNodes[j]);
        }
      }
    });
    if (document.documentElement) {
      observer.observe(document.documentElement, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ['title', 'aria-label', 'placeholder']
      });
    }
    window.__ag_shelf_i18n_observer = observer;
    window.__AG_SHELF_I18N_HASH__ = ${hashJson};
    return 'i18n-injected';
  } catch (err) {
    return 'i18n-error:' + (err && err.message ? err.message : String(err));
  }
})()`;
}
