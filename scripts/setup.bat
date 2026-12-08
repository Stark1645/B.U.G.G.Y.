@echo off
echo ===================================================
echo     B.U.G.G.Y. Automated Setup - Boss Environment
echo ===================================================

echo [1/2] Installing Python backend dependencies...
python -m pip install -r requirements.txt

echo [2/2] Installing Frontend dependencies (Webpack + React)...
call npm.cmd install

echo ===================================================
echo     Setup Complete! Ready to launch BUGGY.
echo ===================================================
pause
