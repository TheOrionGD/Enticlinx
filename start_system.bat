@echo off
TITLE EntityEase Control Center
color 0A

echo ======================================================================
echo               ENTITYEASE - CLINICAL AI PLATFORM STARTUP
echo ======================================================================
echo.
echo [%time%] Initializing startup sequence...
echo.

:: Get root directory
set ROOT_DIR=%~dp0

echo [%time%] Root directory detected:
echo %ROOT_DIR%
echo.

:: Validate Backend directory
if not exist "%ROOT_DIR%Backend" (
    echo [%time%] ERROR: Backend directory not found!
    pause
    exit /b
)

:: Validate Frontend directory
if not exist "%ROOT_DIR%Frontend" (
    echo [%time%] ERROR: Frontend directory not found!
    pause
    exit /b
)

echo [%time%] Backend and Frontend directories verified.
echo.

:: Validate Infrastructure (MongoDB & Redis)
echo ----------------------------------------------------------------------
echo [%time%] Validating Infrastructure Dependencies...
echo ----------------------------------------------------------------------

:: Check MongoDB (27017)
echo [%time%] Probing MongoDB (27017)...
netstat -an | find "27017" | find "LISTENING" >nul
if %errorlevel% neq 0 (
    echo [%time%] [!] WARNING: Local MongoDB not detected on port 27017.
    echo [%time%]     If using Atlas, ignore this warning.
) else (
    echo [%time%] [OK] MongoDB is active.
)

:: Check Redis (6379)
echo [%time%] Probing Redis (6379)...
netstat -an | find "6379" | find "LISTENING" >nul
if %errorlevel% neq 0 (
    echo [%time%] [!] WARNING: Redis not detected on port 6379.
    echo [%time%]     Background tasks and rate limiting will fail.
) else (
    echo [%time%] [OK] Redis is active.
)
echo.

:: Start Backend
echo ----------------------------------------------------------------------
echo [%time%] [1/3] Launching Backend API Server...
echo [%time%] Checking for existing processes on port 8888...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":8888" ^| findstr "LISTENING"') do (
    echo [%time%] Killing process %%a holding port 8888...
    taskkill /f /pid %%a >nul 2>&1
)
timeout /t 1 >nul
echo [%time%] Command: uvicorn main:app --reload --host 0.0.0.0 --port 8888
echo ----------------------------------------------------------------------
start "EntityEase Backend" cmd /k "cd /d "%ROOT_DIR%Backend" && call "%ROOT_DIR%EntityEase\Scripts\activate" && echo [Backend] Starting FastAPI server... && uvicorn main:app --reload --host 0.0.0.0 --port 8888"

timeout /t 2 >nul
echo [%time%] Backend startup command issued.
echo.

:: Start Frontend
echo ----------------------------------------------------------------------
echo [%time%] [2/3] Launching Frontend Development Server...
echo [%time%] Checking for existing processes on port 4567...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":4567" ^| findstr "LISTENING"') do (
    echo [%time%] Killing process %%a holding port 4567...
    taskkill /f /pid %%a >nul 2>&1
)
timeout /t 1 >nul
echo [%time%] Command: npm run dev
echo ----------------------------------------------------------------------
start "EntityEase Frontend" cmd /k "cd /d %ROOT_DIR%Frontend && echo [Frontend] Starting Vite development server... && npm run dev"

timeout /t 2 >nul
echo [%time%] Frontend startup command issued.
echo.

:: Start Celery Worker
echo ----------------------------------------------------------------------
echo [%time%] [3/3] Launching Celery Worker...
echo [%time%] Command: celery -A worker.tasks.celery_app worker --loglevel=info --pool=solo
echo ----------------------------------------------------------------------
start "EntityEase Celery Worker" cmd /k "cd /d "%ROOT_DIR%Backend" && call "%ROOT_DIR%EntityEase\Scripts\activate" && echo [Celery] Starting task worker... && celery -A worker.tasks.celery_app worker --loglevel=info --pool=solo"

timeout /t 2 >nul
echo [%time%] Celery worker startup command issued.
echo.

echo ======================================================================
echo [%time%] ALL SERVICES LAUNCHED SUCCESSFULLY
echo ======================================================================
echo.
echo Backend  : http://localhost:8888
echo Frontend : http://localhost:4567
echo Celery   : Running in separate terminal
echo.
echo Monitor each opened terminal for service-specific logs.
echo.
pause
