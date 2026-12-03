# Enticlinx Backend Startup Script
# Automatically clears port 6789 before launching, preventing WinError 10013

$PORT = 6789

Write-Host "[Backend] Checking port $PORT..." -ForegroundColor Cyan

# Find and kill any process holding the port
$connections = Get-NetTCPConnection -LocalPort $PORT -ErrorAction SilentlyContinue
if ($connections) {
    foreach ($conn in $connections) {
        $pid = $conn.OwningProcess
        if ($pid -and $pid -ne 0) {
            Write-Host "[Backend] Port $PORT is held by PID $pid. Killing..." -ForegroundColor Yellow
            taskkill /F /T /PID $pid 2>$null
        }
    }
    Start-Sleep -Seconds 2
}

# Confirm port is free
$stillUsed = Get-NetTCPConnection -LocalPort $PORT -ErrorAction SilentlyContinue
if ($stillUsed) {
    Write-Host "[Backend] ERROR: Port $PORT still in use. Aborting." -ForegroundColor Red
    exit 1
}

Write-Host "[Backend] Port $PORT is free. Starting FastAPI server..." -ForegroundColor Green
python main.py
