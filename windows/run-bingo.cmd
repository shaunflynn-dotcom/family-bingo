@echo off
rem Used by the background service. Starts the game and writes a log to logs\bingo.log.
setlocal
cd /d "%~dp0.."
if not exist logs mkdir logs
if exist "windows\settings.cmd" call "windows\settings.cmd"
set "NODE=node"
if exist "windows\node-path.cmd" call "windows\node-path.cmd"
echo ==== %date% %time% starting Family Bingo ==== >> logs\bingo.log
"%NODE%" server.js >> logs\bingo.log 2>&1
