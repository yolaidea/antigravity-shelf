$ErrorActionPreference = "Stop"

$codexUserDir = Join-Path $env:USERPROFILE ".gemini\antigravity\codex-theme\user"
$dstJs = Join-Path $codexUserDir "custom.js"
$dstCss = Join-Path $codexUserDir "custom.css"
$bakJs = Join-Path $codexUserDir "custom.js.before-shelf"
$bakCss = Join-Path $codexUserDir "custom.css.before-shelf"

if (Test-Path $bakJs) {
    Copy-Item $bakJs $dstJs -Force
    Write-Output "Restored custom.js from backup."
}
if (Test-Path $bakCss) {
    Copy-Item $bakCss $dstCss -Force
    Write-Output "Restored custom.css from backup."
}

Write-Output "Antigravity Shelf uninstalled. Your bookmarks data is preserved."
