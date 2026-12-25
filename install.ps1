param(
    [ValidateSet("auto", "codex", "standalone")]
    [string]$Mode = "auto"
)

$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$codexUserDir = Join-Path $env:USERPROFILE ".gemini\antigravity\codex-theme\user"
$codexCfgPath = Join-Path $codexUserDir "config.json"
$pluginDir = Join-Path $env:USERPROFILE ".gemini\config\plugins\antigravity-shelf"
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)

function Write-Utf8NoBom {
    param(
        [string]$Path,
        [string]$Content
    )
    [System.IO.File]::WriteAllText($Path, $Content, $utf8NoBom)
}

function Read-Utf8Text {
    param([string]$Path)
    return [System.IO.File]::ReadAllText($Path, [System.Text.Encoding]::UTF8)
}

function Test-CodexThemeActive {
    if (-not (Test-Path -LiteralPath $codexUserDir)) { return $false }
    if (-not (Test-Path -LiteralPath $codexCfgPath)) { return $false }
    try {
        $cfg = Read-Utf8Text -Path $codexCfgPath | ConvertFrom-Json
        if ($cfg.enabled -eq $false) { return $false }
        $mods = $cfg.modules
        if ($null -eq $mods) { return $true }
        return ($mods.customJs -ne $false) -and ($mods.customCss -ne $false)
    } catch {
        return $false
    }
}

function Replace-AnchoredBlock {
    param(
        [string]$TargetPath,
        [string]$BlockText,
        [string]$StartAnchor,
        [string]$EndAnchor,
        [string]$OtherAnchorPattern,
        [bool]$IsJs
    )
    $cleanBlock = $BlockText.TrimEnd("`r", "`n")
    if (-not (Test-Path -LiteralPath $TargetPath)) {
        Write-Utf8NoBom -Path $TargetPath -Content ($cleanBlock + "`n")
        return "created"
    }

    $raw = Read-Utf8Text -Path $TargetPath
    $sIdx = $raw.IndexOf($StartAnchor, [System.StringComparison]::Ordinal)
    $eIdx = if ($sIdx -ge 0) { $raw.IndexOf($EndAnchor, $sIdx, [System.StringComparison]::Ordinal) } else { -1 }

    if ($sIdx -ge 0 -and $eIdx -ge 0) {
        $afterEnd = $eIdx + $EndAnchor.Length
        $next = $raw.Substring(0, $sIdx) + $cleanBlock + $raw.Substring($afterEnd)
        if ($next -cne $raw) {
            Write-Utf8NoBom -Path $TargetPath -Content $next
            return "replaced-anchor"
        }
        return "unchanged-anchor"
    }

    $looksLegacyShelf = $false
    if ($IsJs) {
        $headLen = [Math]::Min($raw.Length, 4000)
        $head = $raw.Substring(0, $headLen)
        if ($head.Contains("Antigravity Shelf") -and $head.Contains("127.0.0.1:18766")) {
            $looksLegacyShelf = $true
        }
    } else {
        $headLen = [Math]::Min($raw.Length, 2000)
        $head = $raw.Substring(0, $headLen)
        if ($head.Contains("Antigravity Shelf") -or $head.Contains("#ag-shelf-root")) {
            $looksLegacyShelf = $true
        }
    }

    if ($looksLegacyShelf) {
        $m = [regex]::Match($raw, $OtherAnchorPattern)
        if ($m.Success) {
            $tail = $raw.Substring($m.Index)
            Write-Utf8NoBom -Path $TargetPath -Content ($cleanBlock + "`n`n" + $tail)
            return "upgraded-legacy-kept-tail"
        }
        Write-Utf8NoBom -Path $TargetPath -Content ($cleanBlock + "`n")
        return "upgraded-legacy-full"
    }

    if ([string]::IsNullOrWhiteSpace($raw)) {
        Write-Utf8NoBom -Path $TargetPath -Content ($cleanBlock + "`n")
        return "wrote-empty"
    }

    Write-Utf8NoBom -Path $TargetPath -Content ($cleanBlock + "`n`n" + $raw)
    return "prepended"
}

$effectiveMode = $Mode
if ($effectiveMode -eq "auto") {
    $effectiveMode = if (Test-CodexThemeActive) { "codex" } else { "standalone" }
}

if ($effectiveMode -eq "codex" -and (-not (Test-Path -LiteralPath $codexUserDir))) {
    Write-Error "Cannot find antigravity-codex-theme user directory: $codexUserDir. Re-run with -Mode standalone."
    exit 1
}

New-Item -ItemType Directory -Force -Path `
    (Join-Path $pluginDir "scripts"), `
    (Join-Path $pluginDir "bridge"), `
    (Join-Path $pluginDir "src"), `
    (Join-Path $pluginDir "assets"), `
    (Join-Path $pluginDir "assets\i18n") | Out-Null

Copy-Item -LiteralPath (Join-Path $repoRoot "plugin\plugin.json") -Destination (Join-Path $pluginDir "plugin.json") -Force
Copy-Item -LiteralPath (Join-Path $repoRoot "plugin\hooks.json") -Destination (Join-Path $pluginDir "hooks.json") -Force
Copy-Item -LiteralPath (Join-Path $repoRoot "plugin\scripts\sync.mjs") -Destination (Join-Path $pluginDir "scripts\sync.mjs") -Force
Copy-Item -LiteralPath (Join-Path $repoRoot "bridge\server.mjs") -Destination (Join-Path $pluginDir "bridge\server.mjs") -Force
Copy-Item -LiteralPath (Join-Path $repoRoot "bridge\injector.mjs") -Destination (Join-Path $pluginDir "bridge\injector.mjs") -Force
Copy-Item -LiteralPath (Join-Path $repoRoot "bridge\i18n-runtime.mjs") -Destination (Join-Path $pluginDir "bridge\i18n-runtime.mjs") -Force
Copy-Item -LiteralPath (Join-Path $repoRoot "bridge\start-bridge.ps1") -Destination (Join-Path $pluginDir "bridge\start-bridge.ps1") -Force
Copy-Item -LiteralPath (Join-Path $repoRoot "src\shelf.js") -Destination (Join-Path $pluginDir "src\shelf.js") -Force
Copy-Item -LiteralPath (Join-Path $repoRoot "src\shelf.css") -Destination (Join-Path $pluginDir "src\shelf.css") -Force
Copy-Item -LiteralPath (Join-Path $repoRoot "assets\logo.svg") -Destination (Join-Path $pluginDir "assets\logo.svg") -Force
Copy-Item -LiteralPath (Join-Path $repoRoot "assets\i18n\zh-CN.json") -Destination (Join-Path $pluginDir "assets\i18n\zh-CN.json") -Force
Copy-Item -LiteralPath (Join-Path $repoRoot "THIRD_PARTY_NOTICES.md") -Destination (Join-Path $pluginDir "THIRD_PARTY_NOTICES.md") -Force
Write-Utf8NoBom -Path (Join-Path $pluginDir "mcp_config.json") -Content "{`"mcpServers`":{}}`n"

if ($effectiveMode -eq "codex") {
    $dstJs = Join-Path $codexUserDir "custom.js"
    $dstCss = Join-Path $codexUserDir "custom.css"
    $bakJs = Join-Path $codexUserDir "custom.js.before-shelf"
    $bakCss = Join-Path $codexUserDir "custom.css.before-shelf"

    if ((Test-Path -LiteralPath $dstJs) -and (-not (Test-Path -LiteralPath $bakJs))) {
        Copy-Item -LiteralPath $dstJs -Destination $bakJs -Force
    }
    if ((Test-Path -LiteralPath $dstCss) -and (-not (Test-Path -LiteralPath $bakCss))) {
        Copy-Item -LiteralPath $dstCss -Destination $bakCss -Force
    }

    $shelfJs = Read-Utf8Text -Path (Join-Path $repoRoot "src\shelf.js")
    $shelfCss = Read-Utf8Text -Path (Join-Path $repoRoot "src\shelf.css")

    $jsMode = Replace-AnchoredBlock `
        -TargetPath $dstJs `
        -BlockText $shelfJs `
        -StartAnchor "// === ANTIGRAVITY-SHELF:START ===" `
        -EndAnchor "// === ANTIGRAVITY-SHELF:END ===" `
        -OtherAnchorPattern "// === ANTIGRAVITY-(?!SHELF:)[A-Z0-9_-]+:START ===" `
        -IsJs $true

    $cssMode = Replace-AnchoredBlock `
        -TargetPath $dstCss `
        -BlockText $shelfCss `
        -StartAnchor "/* === ANTIGRAVITY-SHELF:START === */" `
        -EndAnchor "/* === ANTIGRAVITY-SHELF:END === */" `
        -OtherAnchorPattern "/\* === ANTIGRAVITY-(?!SHELF:)[A-Z0-9_-]+:START === \*/" `
        -IsJs $false

    Write-Output "Antigravity Shelf installed (mode=codex, js=$jsMode, css=$cssMode). Hot-reload takes ~2.5s."
    Write-Output "Optional bridge: powershell -NoProfile -ExecutionPolicy Bypass -File `"$pluginDir\bridge\start-bridge.ps1`" -Mode codex"
} else {
    Write-Output "Antigravity Shelf installed (mode=standalone). No codex-theme required."
    Write-Output "Start bridge + CDP injector: powershell -NoProfile -ExecutionPolicy Bypass -File `"$pluginDir\bridge\start-bridge.ps1`" -Mode standalone"
    Write-Output "Note: Standalone mode requires Antigravity launched with CDP enabled (e.g. --remote-debugging-port=9222) and Node.js 22+."
}
