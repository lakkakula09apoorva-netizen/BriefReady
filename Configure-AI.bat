@echo off
setlocal
cd /d "%~dp0"
if not exist .venv\Scripts\python.exe (
 echo Run Start-BriefReady.bat first to install dependencies.
 pause
 exit /b 1
)
.venv\Scripts\python.exe configure_ai.py
pause
