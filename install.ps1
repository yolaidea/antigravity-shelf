$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$codexUserDir = Join-Path $env:USERPROFILE ".gemini\antigravity\codex-theme\user"
$pluginDir = Join-Path $env:USERPROFILE ".gemini\config\plugins\antigravity-shelf"

if (-not (Test-Path $codexUserDir)) {
    Write-Error "Cannot find antigravity-codex-theme user directory: $codexUserDir"
    exit 1
}

$dstJs = Join-Path $codexUserDir "custom.js"
$dstCss = Join-Path $codexUserDir "custom.css"
$bakJs = Join-Path $codexUserDir "custom.js.before-shelf"
$bakCss = Join-Path $codexUserDir "custom.css.before-shelf"

if ((Test-Path $dstJs) -and (-not (Test-Path $bakJs))) {
    Copy-Item $dstJs $bakJs -Force
}
if ((Test-Path $dstCss) -and (-not (Test-Path $bakCss))) {
    Copy-Item $dstCss $bakCss -Force
}

Copy-Item (Join-Path $repoRoot "src\shelf.js") $dstJs -Force
Copy-Item (Join-Path $repoRoot "src\shelf.css") $dstCss -Force

New-Item -ItemType Directory -Force -Path (Join-Path $pluginDir "scripts"), (Join-Path $pluginDir "bridge"), (Join-Path $pluginDir "assets") | Out-Null
Copy-Item (Join-Path $repoRoot "plugin\plugin.json") (Join-Path $pluginDir "plugin.json") -Force
Copy-Item (Join-Path $repoRoot "plugin\hooks.json") (Join-Path $pluginDir "hooks.json") -Force
Copy-Item (Join-Path $repoRoot "plugin\scripts\sync.mjs") (Join-Path $pluginDir "scripts\sync.mjs") -Force
Copy-Item (Join-Path $repoRoot "bridge\server.mjs") (Join-Path $pluginDir "bridge\server.mjs") -Force
Copy-Item (Join-Path $repoRoot "bridge\start-bridge.ps1") (Join-Path $pluginDir "bridge\start-bridge.ps1") -Force
Copy-Item (Join-Path $repoRoot "assets\logo.svg") (Join-Path $pluginDir "assets\logo.svg") -Force
'{"mcpServers":{}}' | Set-Content (Join-Path $pluginDir "mcp_config.json") -Encoding UTF8

Write-Output "Antigravity Shelf installed. Hot-reload takes ~2.5s."
Write-Output "Optional bridge: powershell -NoProfile -ExecutionPolicy Bypass -File `"$pluginDir\bridge\start-bridge.ps1`""
