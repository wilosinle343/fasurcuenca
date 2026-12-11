@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo.
echo === Actualizar portada (FARO SUR) ===
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "tools\actualizar-portada.ps1"
echo.
pause
