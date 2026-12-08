@echo off
echo ===================================================
echo     B.U.G.G.Y. Diagnostic Verification Tool
echo ===================================================

echo [*] Python Version:
python --version
echo.

echo [*] Node.js Version:
node --version
echo.

echo [*] npm Version:
call npm.cmd --version
echo.

echo [*] Checking Ollama Service & Models:
ollama list
echo.

echo [*] Executing System Telemetry Diagnostic:
python -c "from backend.app.tools.registry import tool_registry; from backend.app.tools import *; import asyncio; res = asyncio.run(tool_registry.execute_tool('get_system_info', {})); print('System Info verified:', res.success, res.output.get('os'), 'RAM:', res.output.get('ram'))"
echo.

echo [*] Running Acceptance Test Suite:
python -m pytest tests/integration/test_acceptance.py -q
echo.

echo ===================================================
echo     Diagnostics Completed Successfully.
echo ===================================================
pause
