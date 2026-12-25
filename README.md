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

**Prerequisite**: [antigravity-codex-theme](https://github.com/nkjDSLcvanv/antigravity-codex-theme) installed with `customJs: true` and `customCss: true` in `user/config.json`.

```powershell
git clone https://github.com/yolaidea/antigravity-shelf.git
cd antigravity-shelf
powershell -NoProfile -ExecutionPolicy Bypass -File .\install.ps1
```

Hot-reloads into Antigravity in **~2.5 seconds** — no restart required. Click the top-right list icon anytime to toggle back to the native list.

### Optional: Local Bridge (Full-Text `brain/*.md` Search & Disk Sync)

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File "$env:USERPROFILE\.gemini\config\plugins\antigravity-shelf\bridge\start-bridge.ps1"
```

## Uninstall

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\uninstall.ps1
```

## Privacy & Safety

- **Delete Protection**: Every chat deletion enforces a confirmation dialog (`confirmed: true`) to prevent accidents.
- **Zero Credential Storage**: Never stores or logs plaintext CSRF tokens or API keys on disk (runtime tokens are read only from environment variables when needed).
- **Anchored Block Install & Automatic Backup**: `install.ps1` / `uninstall.ps1` update only the `ANTIGRAVITY-SHELF:START/END` block without overwriting other custom modules, and back up original `custom.js` and `custom.css` as `.before-shelf`.

## License

MIT
