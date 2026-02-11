@echo off
chcp 65001 >nul
echo ========================================
echo   DroidManager 开发模式启动中...
echo ========================================
echo.
cd /d "%~dp0"
call npx tauri dev
pause
