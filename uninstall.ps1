$ErrorActionPreference = "Stop"

$codexUserDir = Join-Path $env:USERPROFILE ".gemini\antigravity\codex-theme\user"
$dstJs = Join-Path $codexUserDir "custom.js"
$dstCss = Join-Path $codexUserDir "custom.css"
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)

function Remove-AnchoredBlock {
    param(
        [string]$TargetPath,
        [string]$StartAnchor,
        [string]$EndAnchor
    )
    if (-not (Test-Path -LiteralPath $TargetPath)) {
        return "missing"
    }
    $raw = [System.IO.File]::ReadAllText($TargetPath, [System.Text.Encoding]::UTF8)
    $sIdx = $raw.IndexOf($StartAnchor, [System.StringComparison]::Ordinal)
    if ($sIdx -lt 0) {
        return "not-found"
    }
    $eIdx = $raw.IndexOf($EndAnchor, $sIdx, [System.StringComparison]::Ordinal)
    if ($eIdx -lt 0) {
        return "missing-end-anchor"
    }
    $afterEnd = $eIdx + $EndAnchor.Length
    while ($afterEnd -lt $raw.Length -and ($raw[$afterEnd] -eq "`r" -or $raw[$afterEnd] -eq "`n")) {
        $afterEnd++
    }
    $prefix = $raw.Substring(0, $sIdx).TrimEnd("`r", "`n")
    $suffix = $raw.Substring($afterEnd)
    $next = if ($prefix.Length -gt 0 -and $suffix.Length -gt 0) {
        $prefix + "`n`n" + $suffix
    } elseif ($prefix.Length -gt 0) {
        $prefix + "`n"
    } else {
        $suffix
    }
    [System.IO.File]::WriteAllText($TargetPath, $next, $utf8NoBom)
    return "removed"
}

if (Test-Path -LiteralPath $codexUserDir) {
    $jsMode = Remove-AnchoredBlock `
        -TargetPath $dstJs `
        -StartAnchor "// === ANTIGRAVITY-SHELF:START ===" `
        -EndAnchor "// === ANTIGRAVITY-SHELF:END ==="

    $cssMode = Remove-AnchoredBlock `
        -TargetPath $dstCss `
        -StartAnchor "/* === ANTIGRAVITY-SHELF:START === */" `
        -EndAnchor "/* === ANTIGRAVITY-SHELF:END === */"

    Write-Output "Antigravity Shelf uninstalled (codex js=$jsMode, css=$cssMode). Other modules and bookmarks data are preserved."
} else {
    Write-Output "No codex-theme directory found; skipped anchored block removal. Stop the bridge process if running in standalone mode. Bookmarks data is preserved."
}
