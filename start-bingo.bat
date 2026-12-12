@echo off
rem Family Bingo for Windows: double-click to start the game in this window.
rem Close the window (or press Ctrl+C) to stop it.
setlocal
cd /d "%~dp0"
title Family Bingo

where node >nul 2>nul
if errorlevel 1 goto nonode

if exist "windows\settings.cmd" call "windows\settings.cmd"

if exist "node_modules\ws" goto run
echo Installing packages, one time only...
call npm install --omit=dev --no-audit --no-fund
if errorlevel 1 goto failed

:run
node server.js
echo.
echo The game has stopped.
pause
exit /b 0

:nonode
echo Node.js is not installed on this computer.
echo Install the LTS version from https://nodejs.org
echo or run this in PowerShell:  winget install OpenJS.NodeJS.LTS
echo Then double-click start-bingo.bat again.
pause
exit /b 1

:failed
echo Package install failed. Check the internet connection and try again.
pause
exit /b 1
