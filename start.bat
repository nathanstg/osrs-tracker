@echo off
title OSRS Tracker
echo Starting OSRS Tracker...

:: Add Node.js to PATH in case it's not recognised yet
set PATH=%PATH%;C:\Program Files\nodejs

:: Go to the app folder
cd /d "%~dp0"

:: Check Node is available
node --version >nul 2>&1
if errorlevel 1 (
    echo.
    echo ERROR: Node.js not found. Please restart your computer and try again.
    echo If the problem persists, reinstall Node.js from https://nodejs.org
    pause
    exit
)

:: Open the browser after a short delay
start "" timeout /t 2 >nul
start "" "http://localhost:3000"

:: Start the server (keep this window open)
echo Server running at http://localhost:3000
echo Close this window to stop the server.
echo.
node server.js
pause
