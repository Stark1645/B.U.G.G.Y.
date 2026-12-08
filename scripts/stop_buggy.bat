@echo off
echo ===================================================
echo     Stopping B.U.G.G.Y. Agent Command Centre
echo ===================================================

echo [*] Terminating Desktop Window...
taskkill /F /FI "WINDOWTITLE eq BUGGY Desktop Window*" 2>nul

echo [*] Terminating Uvicorn backend server...
taskkill /F /IM uvicorn.exe 2>nul
taskkill /F /FI "WINDOWTITLE eq BUGGY Backend*" 2>nul

echo [*] Terminating Webpack dev server...
taskkill /F /FI "WINDOWTITLE eq BUGGY Webpack*" 2>nul
taskkill /F /FI "WINDOWTITLE eq BUGGY Frontend*" 2>nul

echo.
echo All BUGGY services halted safely. Good rest, boss!
echo.
pause
