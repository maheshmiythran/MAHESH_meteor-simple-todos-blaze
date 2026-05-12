@echo off
cd /d "%~dp0"
echo Installing npm dependencies...
call npm install
if errorlevel 1 (
  echo npm install failed. Ensure Node.js and npm are installed.
  pause
  exit /b 1
)
echo Done. Run "meteor" in this folder to start the app.
pause
