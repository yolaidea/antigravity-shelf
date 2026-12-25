<div align="center">

# Antigravity Shelf

**Drowning in 50+ unnamed AI chats? Tame your Antigravity sidebar in 3 seconds.**

A clean, collapsible folder tree with Spotlight-speed (`Alt+K`) search — natively docked inside Google Antigravity with zero `app.asar` patches.

[English](./README.md) · [简体中文](./README.zh-CN.md)

![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)
![Platform: Windows](https://img.shields.io/badge/Platform-Windows-0078D6.svg)
![Zero app.asar Patch](https://img.shields.io/badge/app.asar-Untouched-16a34a.svg)

</div>

---

<p align="center">
  <img src="./assets/hero-shelf.png" alt="Antigravity Shelf Clean Sidebar & Collapsible Folder Tree" width="92%" />
</p>

## Why Antigravity Shelf?

Once you use Antigravity every day, your left sidebar turns into an endless flat list of chats. Finding yesterday's bug fix or grouping long-running projects becomes a scrolling chore.

**Antigravity Shelf** replaces the flat list with a calm, Linear-inspired workspace organizer that hot-reloads directly into your native sidebar:

- **2-Level Collapsible Folder Tree + Clean Recent Feed**: Organize chats in nested folders (up to 2 levels with cycle protection) kept collapsed by default with crisp 1px guide lines; `Recent` auto-filters empty drafts and deleted chats, showing 5 items at a time with incremental `Show more (+10)`.
- **0ms Native Switching**: Clicking any task calls Antigravity's native SPA router directly — instant switching, zero token cost.
- **Drag & Drop Organization**: Drag chats into folders to categorize, drag folders to reorder, or click `+` on any folder to start a new chat that auto-files itself.
- **Spotlight-Speed Search (`Alt+K`)**: Multi-keyword AND matching, live highlighting, SQLite + FTS5/LIKE dual-channel full-text search with cross-chunk fallback, filter pills (`All / Artifacts / Starred / Archived / brain/`), and full keyboard navigation (`↑` `↓` `Enter` `Esc`).
- **Live Status & Safe Cleanup**: Blue pulse indicator for active background runs, hover timestamps, and quick delete with mandatory confirmation modal.

## Quick Start (Windows / PowerShell)

**Starting with v1.2.0, Antigravity Shelf supports Dual Mode** — `antigravity-codex-theme` is no longer strictly required:

- **`auto` (default)**: Detects an active `codex-theme` install and uses its anchored hot-reload (sleeping the standalone injector); otherwise falls back to standalone CDP injection.
- **`codex`**: Injects into [antigravity-codex-theme](https://github.com/nkjDSLcvanv/antigravity-codex-theme)'s `custom.js` / `custom.css` (~2.5s hot-reload, no restart needed).
- **`standalone`**: Zero `codex-theme` dependency. The local bridge connects to Antigravity's CDP port via Node.js 22+ built-in WebSocket and also bundles an **optional Chinese localization dictionary** (zero `app.asar` patch; disable with `--i18n=off`).

```powershell
git clone https://github.com/yolaidea/antigravity-shelf.git
cd antigravity-shelf
powershell -NoProfile -ExecutionPolicy Bypass -File .\install.ps1
```

Or pick a mode explicitly:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\install.ps1 -Mode standalone
```

### Start the Local Bridge (required for standalone mode; optional in codex mode for `brain/*.md` search & disk sync)

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File "$env:USERPROFILE\.gemini\config\plugins\antigravity-shelf\bridge\start-bridge.ps1" -Mode auto -I18n on
```

> **Note**: Standalone mode requires Antigravity launched with a CDP debug port (e.g. `--remote-debugging-port=9222`) and Node.js 22+. The installer does not modify system shortcuts or force-restart your client.

## Uninstall

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\uninstall.ps1
```

## Privacy & Safety

- **Delete Protection**: Every chat deletion enforces a confirmation dialog (`confirmed: true`) to prevent accidents.
- **Zero Credential Storage**: Never stores or logs plaintext CSRF tokens or API keys on disk (runtime tokens are read only from environment variables when needed).
- **CORS Allowlist**: The local bridge accepts only `127.0.0.1`, `localhost`, and `vscode-file://` origins, rejecting disallowed cross-origin preflight requests with `403`.
- **Anchored Block Install & Automatic Backup**: `install.ps1` / `uninstall.ps1` update only the `ANTIGRAVITY-SHELF:START/END` block without overwriting other custom modules, and back up original `custom.js` and `custom.css` as `.before-shelf`.

## Credits

- The bundled runtime Chinese localization dictionary (`assets/i18n/zh-CN.json`) is redistributed from [antigravity-codex-theme](https://github.com/nkjDSLcvanv/antigravity-codex-theme) under the MIT License. See [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).

## License

MIT
