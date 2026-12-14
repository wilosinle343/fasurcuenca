@echo off
title Plantillas ECN - editor local (cierra esta ventana para detener)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0serve.ps1" -Editor
