@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo.
echo === Reemplazar fotos de la portada (FARO SUR) ===
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "tools\reemplazar-portada.ps1"
echo.
pause
