@echo off
title Plantillas ECN - editor local
start "Servidor local (cierra esta ventana para detener)" powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0serve.ps1" -NoOpen
timeout /t 2 /nobreak >nul
start "" "http://localhost:8099/editor.html"
