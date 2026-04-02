@echo off
title PralayShield — Backend Server
color 0A

echo.
echo  ╔═══════════════════════════════════════════════════╗
echo  ║   🛡️  PralayShield — Geo-Alert Backend Server     ║
echo  ║   Users stored in:  data\users.xlsx               ║
echo  ║   API running on:   http://localhost:3001          ║
echo  ╚═══════════════════════════════════════════════════╝
echo.

:: Check if Node.js is installed
where node >nul 2>&1
if %errorlevel% neq 0 (
  echo  ❌ Node.js not found! Please install from https://nodejs.org
  pause
  exit /b 1
)

:: Install dependencies if node_modules is missing
if not exist "node_modules" (
  echo  📦 First run — installing dependencies...
  npm install
  if %errorlevel% neq 0 (
    echo  ❌ npm install failed. Check your internet connection.
    pause
    exit /b 1
  )
  echo  ✅ Dependencies installed!
  echo.
)

:: Start the server
echo  🚀 Starting server on http://localhost:3001
echo  📗 Excel database: data\users.xlsx
echo  🌐 Open login page: http://localhost:3001/login.html
echo  📊 Open dashboard:  http://localhost:3001/index.html
echo.
echo  Press Ctrl+C to stop the server.
echo  ─────────────────────────────────────────────────────
echo.

node server.js

pause
