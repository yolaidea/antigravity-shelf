import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { buildI18nScript } from './i18n-runtime.mjs';

const ALLOWED_TARGET_PREFIXES = [
  'http://127.0.0.1',
  'https://127.0.0.1',
  'http://localhost',
  'https://localhost',
  'vscode-file://',
];

const DEFAULT_FALLBACK_PORTS = [9222, 9333];
const POLL_INTERVAL_MS = 2500;
const WS_TIMEOUT_MS = 4000;

function readJsonSafe(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

export function detectCodexThemeActive() {
  const codexUserDir = path.join(os.homedir(), '.gemini', 'antigravity', 'codex-theme', 'user');
  const cfgPath = path.join(codexUserDir, 'config.json');
  if (!fs.existsSync(codexUserDir) || !fs.existsSync(cfgPath)) return false;
  const cfg = readJsonSafe(cfgPath, null);
  if (!cfg || cfg.enabled === false) return false;
  const mods = cfg.modules || {};
  return mods.customJs !== false && mods.customCss !== false;
}

export function resolveInjectMode(requestedMode = 'auto') {
  const mode = String(requestedMode || 'auto').toLowerCase();
  if (mode === 'codex' || mode === 'standalone') return mode;
  return detectCodexThemeActive() ? 'codex' : 'standalone';
}

function readPortFromFile(portFile) {
  try {
    if (!fs.existsSync(portFile)) return null;
    const raw = fs.readFileSync(portFile, 'utf8').trim();
    const port = parseInt(raw.split(/\r?\n/)[0], 10);
    return Number.isFinite(port) && port > 0 && port < 65536 ? port : null;
  } catch {
    return null;
  }
}

function getCandidateCdpPorts() {
  const ports = new Set();
  const envPort = parseInt(process.env.ANTIGRAVITY_CDP_PORT || '', 10);
  if (Number.isFinite(envPort) && envPort > 0 && envPort < 65536) {
    ports.add(envPort);
  }
  const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
  const candidates = [
    path.join(appData, 'Antigravity', 'DevToolsActivePort'),
    path.join(os.homedir(), '.gemini', 'antigravity', 'DevToolsActivePort'),
  ];
  for (const file of candidates) {
    const p = readPortFromFile(file);
    if (p) ports.add(p);
  }
  for (const p of DEFAULT_FALLBACK_PORTS) ports.add(p);
  return Array.from(ports);
}

function fetchTargetsFromPort(port, timeoutMs = 450) {
  return new Promise((resolve) => {
    const req = http.get({ host: '127.0.0.1', port, path: '/json/list', timeout: timeoutMs }, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          resolve(Array.isArray(parsed) ? parsed : []);
        } catch {
          resolve([]);
        }
      });
    });
    req.on('error', () => resolve([]));
    req.on('timeout', () => {
      req.destroy();
      resolve([]);
    });
  });
}

function isHostPageTarget(target) {
  if (!target || target.type !== 'page') return false;
  if (!target.webSocketDebuggerUrl) return false;
  const url = String(target.url || '');
  if (!url || url.startsWith('devtools://') || url.startsWith('chrome-extension://')) return false;
  return ALLOWED_TARGET_PREFIXES.some((prefix) => url.startsWith(prefix));
}

function cdpEvaluate(wsUrl, expression) {
  if (typeof globalThis.WebSocket !== 'function') {
    return Promise.reject(new Error('Node.js WebSocket client unavailable (requires Node 22+)'));
  }
  return new Promise((resolve, reject) => {
    let settled = false;
    const ws = new globalThis.WebSocket(wsUrl);
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      try {
        ws.close();
      } catch {}
      reject(new Error('CDP evaluate timeout'));
    }, WS_TIMEOUT_MS);

    const finish = (err, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        ws.close();
      } catch {}
      if (err) reject(err);
      else resolve(value);
    };

    ws.addEventListener('open', () => {
      ws.send(
        JSON.stringify({
          id: 1,
          method: 'Runtime.evaluate',
          params: {
            expression,
            returnByValue: true,
            awaitPromise: false,
          },
        })
      );
    });

    ws.addEventListener('message', (event) => {
      try {
        const msg = JSON.parse(String(event.data || ''));
        if (msg.id !== 1) return;
        if (msg.error) {
          finish(new Error(msg.error.message || 'CDP error'));
          return;
        }
        finish(null, msg.result?.result?.value);
      } catch (err) {
        finish(err);
      }
    });

    ws.addEventListener('error', () => {
      finish(new Error('CDP WebSocket error'));
    });
  });
}

function buildInjectExpression(cssText, jsText, hash) {
  const cssJson = JSON.stringify(cssText);
  const hashJson = JSON.stringify(hash);
  return `(() => {
  try {
    if (window.__AG_SHELF_INJECT_HASH__ === ${hashJson} && document.getElementById('ag-shelf-standalone-style')) {
      return 'unchanged';
    }
    let styleEl = document.getElementById('ag-shelf-standalone-style');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'ag-shelf-standalone-style';
      (document.head || document.documentElement).appendChild(styleEl);
    }
    styleEl.textContent = ${cssJson};
    window.__AG_SHELF_INJECT_HASH__ = ${hashJson};
    ${jsText}
    return 'injected';
  } catch (err) {
    return 'error:' + (err && err.message ? err.message : String(err));
  }
})()`;
}

export function createShelfInjector({ srcDir, requestedMode = 'auto', i18nMode = 'on', i18nPath = '' } = {}) {
  const jsPath = path.join(srcDir, 'shelf.js');
  const cssPath = path.join(srcDir, 'shelf.css');
  const resolvedI18nPath =
    i18nPath || path.resolve(srcDir, '..', 'assets', 'i18n', 'zh-CN.json');
  const normalizedI18nMode = String(i18nMode || 'on').toLowerCase() === 'off' ? 'off' : 'on';
  let timer = null;
  let running = false;
  let lastLoggedState = '';
  let cachedI18n = { mtimeMs: -1, hash: '', entries: 0, dict: null };

  const status = {
    requestedMode,
    effectiveMode: resolveInjectMode(requestedMode),
    active: false,
    reason: 'initializing',
    port: null,
    targetsInjected: 0,
    lastSyncAt: 0,
    bundleHash: '',
    i18n: {
      requested: normalizedI18nMode,
      active: false,
      dictEntries: 0,
    },
    error: '',
  };

  function logOnce(key, message) {
    if (lastLoggedState === key) return;
    lastLoggedState = key;
    console.log(`[shelf-injector] ${message}`);
  }

  function loadI18nBundle() {
    if (normalizedI18nMode !== 'on' || !fs.existsSync(resolvedI18nPath)) {
      return null;
    }
    try {
      const stat = fs.statSync(resolvedI18nPath);
      if (cachedI18n.dict && cachedI18n.mtimeMs === stat.mtimeMs) {
        return cachedI18n;
      }
      const raw = fs.readFileSync(resolvedI18nPath, 'utf8');
      const dict = JSON.parse(raw);
      const entries = dict && typeof dict === 'object' ? Object.keys(dict).length : 0;
      const hash = crypto.createHash('sha1').update(raw).digest('hex').slice(0, 12);
      cachedI18n = { mtimeMs: stat.mtimeMs, hash, entries, dict };
      return cachedI18n;
    } catch {
      return null;
    }
  }

  function loadBundle() {
    if (!fs.existsSync(jsPath) || !fs.existsSync(cssPath)) return null;
    const jsText = fs.readFileSync(jsPath, 'utf8');
    const cssText = fs.readFileSync(cssPath, 'utf8');
    const hash = crypto.createHash('sha1').update(cssText).update('\n').update(jsText).digest('hex').slice(0, 12);
    return { jsText, cssText, hash };
  }

  async function tick() {
    if (!running) return;
    const effective = resolveInjectMode(requestedMode);
    status.effectiveMode = effective;

    if (effective === 'codex') {
      status.active = false;
      status.reason = 'codex-theme-active';
      status.port = null;
      status.targetsInjected = 0;
      status.i18n.active = false;
      status.error = '';
      logOnce('codex-active', 'codex-theme detected; standalone CDP injector (and bundled i18n) sleeping to avoid duplication.');
      return;
    }

    if (typeof globalThis.WebSocket !== 'function') {
      status.active = false;
      status.reason = 'node-websocket-unavailable';
      status.i18n.active = false;
      status.error = 'Requires Node.js 22+ built-in WebSocket client';
      logOnce('no-ws', status.error);
      return;
    }

    const bundle = loadBundle();
    if (!bundle) {
      status.active = false;
      status.reason = 'bundle-missing';
      status.i18n.active = false;
      status.error = `Cannot find shelf.js/shelf.css in ${srcDir}`;
      logOnce('bundle-missing', status.error);
      return;
    }
    status.bundleHash = bundle.hash;
    const i18nBundle = loadI18nBundle();
    status.i18n.dictEntries = i18nBundle ? i18nBundle.entries : 0;

    const ports = getCandidateCdpPorts();
    let matchedPort = null;
    let pageTargets = [];
    for (const port of ports) {
      const list = await fetchTargetsFromPort(port);
      const filtered = list.filter(isHostPageTarget);
      if (filtered.length > 0) {
        matchedPort = port;
        pageTargets = filtered;
        break;
      }
    }

    if (!matchedPort) {
      status.active = false;
      status.reason = 'cdp-port-not-found';
      status.port = null;
      status.targetsInjected = 0;
      status.i18n.active = false;
      status.error = 'No Antigravity CDP debug port detected. Launch Antigravity with --remote-debugging-port=9222.';
      logOnce('no-cdp', status.error);
      return;
    }

    const expr = buildInjectExpression(bundle.cssText, bundle.jsText, bundle.hash);
    const i18nExpr = i18nBundle ? buildI18nScript(i18nBundle.dict, i18nBundle.hash) : '';
    let injectedCount = 0;
    let i18nInjectedCount = 0;
    let lastErr = '';
    for (const target of pageTargets) {
      try {
        const res = await cdpEvaluate(target.webSocketDebuggerUrl, expr);
        if (typeof res === 'string' && res.startsWith('error:')) {
          lastErr = res;
        } else {
          injectedCount += 1;
        }
        if (i18nExpr) {
          const i18nRes = await cdpEvaluate(target.webSocketDebuggerUrl, i18nExpr);
          if (typeof i18nRes === 'string' && !i18nRes.startsWith('i18n-error:')) {
            i18nInjectedCount += 1;
          }
        }
      } catch (err) {
        lastErr = err && err.message ? err.message : String(err);
      }
    }

    status.active = injectedCount > 0;
    status.reason = injectedCount > 0 ? 'standalone-injected' : 'inject-failed';
    status.port = matchedPort;
    status.targetsInjected = injectedCount;
    status.lastSyncAt = Date.now();
    status.i18n.active = i18nInjectedCount > 0;
    status.error = lastErr;
    if (injectedCount > 0) {
      logOnce(
        `ok-${matchedPort}-${bundle.hash}-${i18nBundle ? i18nBundle.hash : 'noi18n'}`,
        `Standalone CDP active on port ${matchedPort} (${injectedCount} target(s), hash=${bundle.hash}, i18n=${status.i18n.active ? `${status.i18n.dictEntries} entries` : 'off'}).`
      );
    } else if (lastErr) {
      logOnce(`err-${lastErr}`, `Standalone CDP inject failed: ${lastErr}`);
    }
  }

  function start() {
    if (running) return;
    running = true;
    tick().catch(() => {});
    timer = setInterval(() => {
      tick().catch(() => {});
    }, POLL_INTERVAL_MS);
    if (typeof timer.unref === 'function') timer.unref();
  }

  function stop() {
    running = false;
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  function getStatus() {
    return { ...status };
  }

  return { start, stop, getStatus, tick };
}
