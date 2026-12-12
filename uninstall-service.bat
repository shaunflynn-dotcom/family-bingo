@echo off
rem Double-click to uninstall the Family Bingo background service (asks for admin rights).
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0windows\uninstall-service.ps1"
