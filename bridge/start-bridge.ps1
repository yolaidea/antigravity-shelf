param(
    [int]$Port = 18766
)

$ErrorActionPreference = "Stop"

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$serverFile = Join-Path $scriptDir "server.mjs"

if (-not (Test-Path $serverFile)) {
    Write-Error "Cannot find server.mjs at $serverFile"
    exit 1
}

try {
    $res = Invoke-WebRequest -Uri "http://127.0.0.1:$Port/api/health" -UseBasicParsing -TimeoutSec 1
    if ($res.StatusCode -eq 200) {
        Write-Output "Bridge already running on http://127.0.0.1:$Port"
        exit 0
    }
} catch {
    # Not running, start it
}

Write-Output "Starting Antigravity Shelf Bridge on http://127.0.0.1:$Port"
node $serverFile "--port=$Port"
