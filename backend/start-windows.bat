@echo off
title TutorConnect
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Download it from https://nodejs.org , install, then double-click this file again.
  pause
  exit /b 1
)

if not exist node_modules (
  echo [1/3] Installing packages...
  call npm install
  if errorlevel 1 ( echo npm install failed. & pause & exit /b 1 )
)

if not exist .seeded (
  echo [2/3] Adding demo data to MongoDB ^(1012 tutors, admin, students, jobs^)...
  call npm run seed:all
  if errorlevel 1 (
    echo.
    echo Could not fill the database. Check: 1^) the password in .env  2^) Atlas - Network Access - allow your IP ^(or 0.0.0.0/0^)
    pause
    exit /b 1
  )
  echo done> .seeded
)

echo [3/3] Starting TutorConnect at http://localhost:5000
start "" cmd /c "timeout /t 6 >nul & start http://localhost:5000"
call npm start
pause
