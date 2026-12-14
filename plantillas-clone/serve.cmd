@echo off
title Plantillas ECN - servidor local (cierra esta ventana para detener)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0serve.ps1" %*
