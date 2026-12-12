@echo off
rem Family Bingo settings for Windows. Remove "rem " from a line to turn it on,
rem then restart the game (or the background service).

rem Port the game listens on (default 3000):
rem set PORT=3000

rem Address shown in the join link and QR code, if the automatic one is wrong:
rem set BINGO_PUBLIC_HOST=192.168.1.50

rem Players needed before a game starts by itself (default 1):
rem set MIN_PLAYERS=2

rem Start with Christmas or New Year's settings: numbers, christmas, newyear
rem set BINGO_MODE=christmas
rem set BINGO_THEME=christmas

rem Seconds between calls (default 6) and countdown seconds (default 5):
rem set BINGO_SPEED=6
rem set BINGO_COUNTDOWN=5

rem PIN required to open the /host caller screen:
rem set HOST_PIN=1234
