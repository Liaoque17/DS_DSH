@echo off
rem Double-click launcher for the DeepSeek Harness desktop window.
rem Starts the Electron app (which runs `pnpm dsh web` itself) without leaving
rem a console window behind. Requires electron to be installed once:
rem   cd /d "%~dp0" && npm install
cd /d "%~dp0"
if not exist "%~dp0node_modules\electron\dist\electron.exe" (
  echo electron not installed yet - run:  cd /d "%~dp0" ^&^& npm install
  pause
  exit /b 1
)
rem Clear flags that would make electron.exe run as plain Node instead of a GUI app.
set "ELECTRON_RUN_AS_NODE="
set "DSH_DESKTOP_SMOKE="
rem Pass the app dir via %CD% (no trailing backslash); "%~dp0" ends in "\" which
rem `start` mis-parses and produces "Unable to find Electron app".
start "DeepSeek Harness" "%~dp0node_modules\electron\dist\electron.exe" "%CD%"
