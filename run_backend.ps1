# PowerShell script to start the FastAPI backend with correct PYTHONPATH
# Usage: Right click -> Run with PowerShell OR run: powershell -ExecutionPolicy Bypass -File .\run_backend.ps1

$env:PYTHONPATH = (Get-Location).Path

# Check if port 8000 is occupied and free it automatically
Write-Host "Checking port 8000..." -ForegroundColor Yellow
$net = netstat -ano | findstr :8000
if ($net) {
	$portPid = ($net -split '\s+')[-1]
	if ($portPid -match '^[0-9]+$') {
		Write-Host "Port 8000 in use by PID $portPid. Terminating..." -ForegroundColor Red
		taskkill /PID $portPid /F | Out-Null
	}
}

Write-Host "Starting FastAPI backend on http://localhost:8000 ..." -ForegroundColor Cyan
python -m uvicorn realtime_stock_app.main:app --host 0.0.0.0 --port 8000 --reload