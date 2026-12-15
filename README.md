# Antigravity Shelf

WorkBuddy 风格的 **Antigravity 原生左侧书签式任务管理器**——基于 `antigravity-codex-theme` 的热重载用户扩展钩子实现，零修改客户端 `app.asar`，完全融入原生左侧任务栏。

## 核心特性

- **一体化单列可折叠树**：`最近` + `分组` 单列布局，默认收起文件夹保持清爽；点击分组即刻展开/收缩内部单行任务，左侧带极细树状引导线。
- **「最近」增量分页与快捷清理**：按真实更新时间戳倒序排列，自动过滤已删除与空白草稿对话；默认展示 5 条，点击 `查看更多 (剩余 N)` 每次追加 10 条；悬停行尾支持直接删除对话（带二次确认弹窗）。
- **运行态脉冲指示**：正在执行的任务行尾显示蓝色呼吸脉冲点；悬停任务行显示开始时间与最近更新时间。
- **单击 0ms 秒切对话**：直接调用原生 SPA 路由切换主窗口对话，零模型 Token 消耗。
- **分组自由管理**：
  - 拖拽任务卡片到分组即刻归类；
  - 拖拽分组上下排序（2px 插入线指示），或在分组 `···` 菜单上移/下移/重命名/删除；
  - 悬停分组点击「新建对话」图标，发送内容后自动收入该分组。
- **Spotlight 级实时搜索**：
  - 按 `Alt+K` 聚焦搜索框，支持空格多词 AND 匹配、关键词高亮；
  - 支持筛选胶囊（全部 / 有产物 / 重点 / 已归档 / 搜 `brain/`）与最近 5 条搜索历史；
  - 支持 `↑` `↓` 选择结果 + `Enter` 直接跳转，`Esc` 清空。
- **Linear / macOS 磨砂质感**：全套 `1.5px` 极细内联 SVG 图标（零 Emoji），自适应浅色/深色主题。

## 快速安装（Windows / PowerShell）

前置条件：已安装并启用 [antigravity-codex-theme](https://github.com/antigravity-codex-theme)（确保 `user/config.json` 中 `customJs` 与 `customCss` 为 `true`）。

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
- **零凭证落盘**：不读取、不存储任何明文 CSRF Token 或 API Key。
- **自动备份**：`install.ps1` 写入前自动备份原 `custom.js` 与 `custom.css` 为 `.before-shelf`。

## License

MIT
