@echo off
chcp 65001 >nul
title GAME 3D QUAN DAY THUN DUA HAU - TIKTOK LIVE
cd /d "%~dp0"

echo ==============================================================
echo   KHOI DONG APP GAME 3D QUAN DAY THUN DUA HAU (TIKTOK LIVE)
echo ==============================================================
echo.

if not exist "node_modules" (
  echo [1/2] Dang cai dat thu vien lan dau...
  call npm install
)

set "APP_BROWSER="
if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" set "APP_BROWSER=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not defined APP_BROWSER if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" set "APP_BROWSER=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if not defined APP_BROWSER if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" set "APP_BROWSER=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not defined APP_BROWSER if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" set "APP_BROWSER=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"

echo [2/2] Dang mo App Game 3D (9:16) va Bang Dieu Khien doc lap...

if defined APP_BROWSER (
  start "" /b powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 3; Start-Process -FilePath '%APP_BROWSER%' -ArgumentList '--app=http://localhost:3001','--window-size=470,836','--autoplay-policy=no-user-gesture-required'; Start-Process -FilePath '%APP_BROWSER%' -ArgumentList '--app=http://localhost:3001/control.html','--window-size=1180,820'"
) else (
  start "" /b powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 3; Start-Process 'http://localhost:3001/control.html'"
)

node server.js
pause
