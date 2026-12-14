@echo off
title Optimizar fotos de productos
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\optimizar-fotos.ps1" %*
echo.
pause
