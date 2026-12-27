@echo off
setlocal
chcp 65001 >nul
where node.exe >nul 2>nul
if errorlevel 1 (
  echo Please install Node.js 22+ LTS from https://nodejs.org/ and try again.
  echo 请先安装 Node.js 22 或更高版本，再重新双击此文件。
  pause
  exit /b 1
)
node.exe "%~dp0setup.mjs" uninstall
set "result=%errorlevel%"
echo.
pause
exit /b %result%
