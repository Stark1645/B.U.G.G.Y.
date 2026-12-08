@echo off
echo ===================================================
echo     Launching B.U.G.G.Y. Holographic AI Companion
echo ===================================================

echo [*] Checking Ollama local AI server (port 11434)...
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -Uri 'http://127.0.0.1:11434/api/tags' -TimeoutSec 2 -UseBasicParsing; exit 0 } catch { exit 1 }"
if errorlevel 1 (
    echo [*] Starting Ollama with E:\OllamaModels...
    start "BUGGY Ollama" powershell -WindowStyle Minimized -NoExit -Command "$env:OLLAMA_MODELS='E:\OllamaModels'; E:\Ollama\ollama.exe serve"
    timeout /t 3 /nobreak >nul
) else (
    echo [+] Ollama already running.
)

echo [*] Starting Backend Agent Server (FastAPI + Uvicorn)...
start "BUGGY Backend" powershell -NoExit -Command "python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload"

timeout /t 3 /nobreak >nul

echo [*] Starting Webpack Dev Server (Port 3000)...
start "BUGGY Webpack" powershell -NoExit -Command "npm.cmd start"

timeout /t 4 /nobreak >nul

echo [*] Launching Native Windows Desktop Holographic Companion...
start "BUGGY Desktop Window" python desktop_app.py

echo.
echo BUGGY is now running, boss!
echo Native Desktop App: Active (supports Fullscreen and Floating modes)
echo Web Access:        http://localhost:3000
echo Backend API:       http://127.0.0.1:8000
echo.
pause
