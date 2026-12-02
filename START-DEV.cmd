@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>&1
if errorlevel 1 (
 echo Install Node.js 24 LTS for Windows, then reopen this file.
 pause
 exit /b 1
)
if not exist "node_modules\tsx\package.json" (
 echo Run npm.cmd ci in this project folder first.
 pause
 exit /b 1
)
node --env-file-if-exists=.env --import tsx scripts\dev.ts
if errorlevel 1 pause
