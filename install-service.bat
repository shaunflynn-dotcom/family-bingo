@echo off
rem Double-click to install the Family Bingo background service (asks for admin rights).
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0windows\install-service.ps1"
