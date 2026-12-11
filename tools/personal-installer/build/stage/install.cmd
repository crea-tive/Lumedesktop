@echo off
setlocal EnableExtensions
cd /d "%~dp0"

rem NOTE: This file must stay pure ASCII. cmd.exe parses .cmd in the OEM
rem codepage (GBK on zh-CN), so UTF-8 Chinese literals here break command
rem parsing. All user-facing Chinese text lives in install.ps1 instead.
rem chcp 65001 makes the PowerShell UTF-8 output render correctly.

chcp 65001 >nul 2>nul
title Lume Setup

set "PAYLOAD=%~dp0payload"

set "PS=powershell"
where pwsh >nul 2>nul && set "PS=pwsh"

if not exist "%PAYLOAD%\LumeShell.exe" (
  if not exist "%~dp0payload.zip" (
    echo [ERROR] payload.zip not found - the installer package is incomplete.
    if not defined LUME_NO_PAUSE pause
    exit /b 1
  )
  echo Extracting installation files...
  "%PS%" -NoLogo -NoProfile -ExecutionPolicy Bypass -Command "Expand-Archive -LiteralPath '%~dp0payload.zip' -DestinationPath '%PAYLOAD%' -Force"
  if errorlevel 1 (
    echo [ERROR] Extraction failed.
    if not defined LUME_NO_PAUSE pause
    exit /b 1
  )
)

"%PS%" -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0install.ps1" -SourceDir "%PAYLOAD%"
set "RC=%errorlevel%"

if not "%RC%"=="0" (
  echo.
  echo [ERROR] Installation failed with exit code %RC%.
  if not defined LUME_NO_PAUSE pause
  exit /b %RC%
)

echo.
if not defined LUME_NO_PAUSE pause >nul
exit /b 0
