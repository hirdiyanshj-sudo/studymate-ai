@echo off
title StudyMate AI Launcher
setlocal

set "APP_DIR=C:\Users\hirdi\OneDrive\Desktop\studymate-ai"
set "NODE_EXE=C:\Program Files\nodejs\node.exe"
set "URL=http://localhost:3000"

if not exist "%NODE_EXE%" (
  where node >nul 2>&1
  if errorlevel 1 (
    echo Node.js was not found. Please install Node.js first.
    pause
    exit /b 1
  )
  set "NODE_EXE=node"
)

cd /d "%APP_DIR%"

powershell -NoProfile -Command "try { $c = New-Object System.Net.Sockets.TcpClient('127.0.0.1', 3000); $c.Close(); exit 0 } catch { exit 1 }"
if %ERRORLEVEL% EQU 0 (
  echo StudyMate AI is already running at %URL%
  start "" "%URL%"
  exit /b 0
)

if not exist "%APP_DIR%\.next\BUILD_ID" (
  echo Building StudyMate AI for first launch...
  call "C:\Program Files\nodejs\npm.cmd" run build
)

echo Starting StudyMate AI server...
start "StudyMate AI Server" /min "%NODE_EXE%" "%APP_DIR%\node_modules\next\dist\bin\next" start -p 3000

echo Waiting for server on %URL%...
powershell -NoProfile -Command "for ($i=0; $i -lt 30; $i++) { try { $c = New-Object System.Net.Sockets.TcpClient('127.0.0.1', 3000); $c.Close(); exit 0 } catch { Start-Sleep -Milliseconds 500 } }; exit 1"

start "" "%URL%"
exit /b 0
