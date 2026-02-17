@echo off
title Airport Maintenance System - Startup
color 0A
echo.
echo ================================================
echo    Airport Maintenance System
echo    نظام صيانة المطار
echo ================================================
echo.
echo [1/3] Checking Node.js installation...
node --version >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js is not installed!
    echo Please install Node.js from: https://nodejs.org/
    pause
    exit /b 1
)
echo [OK] Node.js is installed

echo.
echo [2/3] Checking dependencies...
if not exist "node_modules\" (
    echo [INFO] Installing dependencies...
    call npm install
    if errorlevel 1 (
        echo [ERROR] Failed to install dependencies!
        pause
        exit /b 1
    )
)
echo [OK] Dependencies ready

echo.
echo [3/3] Starting application...
echo.
echo ================================================
echo    Application is starting...
echo    The window will open automatically
echo ================================================
echo.

call npm start

if errorlevel 1 (
    echo.
    echo [ERROR] Application failed to start!
    echo Check the error messages above
    pause
    exit /b 1
)
