@echo off
setlocal
cd /d "%~dp0"
if exist .venv\Scripts\python.exe goto install
where py >nul 2>&1
if errorlevel 1 (python -m venv .venv) else (py -m venv .venv)
if not exist .venv\Scripts\python.exe goto failed
:install
.venv\Scripts\python.exe -m pip install --disable-pip-version-check -r requirements.txt
if errorlevel 1 goto failed
.venv\Scripts\python.exe check_setup.py
if errorlevel 1 goto failed
echo Open http://127.0.0.1:5050 in Chrome. Keep this terminal open.
.venv\Scripts\python.exe -m waitress --listen=127.0.0.1:5050 app:app
pause
exit /b
:failed
echo Check Python and internet access.
pause
exit /b 1
