# EntityEase - Root Startup Script
# Run from: E:\PROJECTS\EntityEase\

$PORT = 6789
$BACKEND_DIR = "$PSScriptRoot\Backend"

Write-Host "[Backend] Checking port $PORT..." -ForegroundColor Cyan

# Find and kill any process holding the port
$connections = Get-NetTCPConnection -LocalPort $PORT -ErrorAction SilentlyContinue
if ($connections) {
    foreach ($conn in $connections) {
        $pid_ = $conn.OwningProcess
        if ($pid_ -and $pid_ -ne 0) {
            Write-Host "[Backend] Port $PORT is held by PID $pid_. Killing..." -ForegroundColor Yellow
            taskkill /F /T /PID $pid_ 2>$null | Out-Null
        }
    }

    # Retry loop: wait up to 10 seconds for port to actually free
    $maxRetries = 10
    for ($i = 1; $i -le $maxRetries; $i++) {
        Start-Sleep -Seconds 1
        $stillUsed = Get-NetTCPConnection -LocalPort $PORT -ErrorAction SilentlyContinue
        if (-not $stillUsed) {
            Write-Host "[Backend] Port $PORT is now free (attempt $i/$maxRetries)." -ForegroundColor Green
            break
        }
        if ($i -eq $maxRetries) {
            Write-Host "[Backend] ERROR: Port $PORT still in use after $maxRetries seconds. Aborting." -ForegroundColor Red
            exit 1
        }
        Write-Host "[Backend] Waiting for port $PORT to be released... ($i/$maxRetries)" -ForegroundColor Yellow
    }
} else {
    Write-Host "[Backend] Port $PORT is free." -ForegroundColor Green
}

Write-Host "[Backend] Starting FastAPI server..." -ForegroundColor Green
Set-Location $BACKEND_DIR
python main.py
