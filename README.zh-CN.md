<div align="center">

# Antigravity Shelf

**几十个 AI 对话挤成一团、找个历史任务翻半天？3 秒把 Antigravity 侧栏变成清爽的文件夹树。**

原生融入 Google Antigravity 左侧栏的可折叠分组管理器 + Spotlight 级极速搜索（`Alt+K`），零修改客户端 `app.asar`，安装即热生效。

[English](./README.md) · [简体中文](./README.zh-CN.md)

![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)
![Platform: Windows](https://img.shields.io/badge/Platform-Windows-0078D6.svg)
![Zero app.asar Patch](https://img.shields.io/badge/app.asar-Untouched-16a34a.svg)

</div>

---

<p align="center">
  <img src="./assets/hero-shelf.png" alt="Antigravity Shelf 左侧栏可折叠分组树" width="92%" />
</p>

## 为什么需要 Antigravity Shelf？

高频使用 Antigravity 几天后，左侧任务栏就会被几十上百条扁平对话塞满。想找前两天修过的一个 Bug，或者把同一项目的对话归类，只能靠肉眼硬翻。

**Antigravity Shelf** 直接在原生侧栏接管并升级为一套克制、零噪音的单列可折叠树：

- **2 级可折叠文件夹树**：`最近` + `分组` 单列布局，支持最多 2 级嵌套分组与防环拍平，文件夹默认收起、展开时带极细左引导线；`最近` 自动按真实更新时间倒序并过滤空白草稿，默认展示 5 条，点击 `查看更多` 每次追加 10 条。
- **0ms 原生秒切**：直接调用 Antigravity 原生 SPA 路由切换主窗口对话，零模型 Token 消耗。
- **拖拽自由归类与排序**：把任务拖进分组即刻归类，拖拽分组上下排序（2px 插入线指示），悬停分组点「新建对话」发完自动收入该分组。
- **Spotlight 级实时搜索（`Alt+K`）**：支持空格多词 AND 匹配、关键词高亮、SQLite + FTS5/LIKE 双通道全文检索（含跨 chunk 聚合兜底）、筛选胶囊（全部 / 有产物 / 重点 / 已归档 / 搜 `brain/`）与 `↑` `↓` `Enter` 键盘直达。
- **运行态脉冲 & 防误删**：后台仍在跑的任务行尾显示蓝色脉冲点；行尾快捷删除强制弹出二次确认框。

## 30 秒快速安装（Windows / PowerShell）

**前置条件**：已安装并启用 [antigravity-codex-theme](https://github.com/nkjDSLcvanv/antigravity-codex-theme)（确保 `user/config.json` 中 `customJs` 与 `customCss` 为 `true`）。

```powershell
git clone https://github.com/yolaidea/antigravity-shelf.git
cd antigravity-shelf
powershell -NoProfile -ExecutionPolicy Bypass -File .\install.ps1
```

安装后约 **2.5 秒** 自动热生效，无需重启 Antigravity。点击右上角列表小图标可随时临时切回原生列表。

### 可选：启动本地伴随桥接（解锁 `brain/*.md` 全文检索与磁盘双向同步）

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File "$env:USERPROFILE\.gemini\config\plugins\antigravity-shelf\bridge\start-bridge.ps1"
```

## 一键回滚卸载

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\uninstall.ps1
```

## 隐私与安全承诺

- **删除保护**：所有删除对话操作均强制弹出二次确认框并校验 `confirmed: true`，防止误删。
- **零凭证落盘**：不落盘存储、不记录任何明文 CSRF Token 或 API Key（仅在运行时按需从环境变量读取）。
- **锚点块安全安装 & 自动备份**：`install.ps1` / `uninstall.ps1` 仅替换 `ANTIGRAVITY-SHELF:START/END` 锚点区间，不覆盖 `custom.js` 中的其他模块，并自动备份原文件为 `.before-shelf`。

## License

MIT
