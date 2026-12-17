@echo off
setlocal
cd /d "%~dp0"
title NORDEK HUB v0.10 - Review server
where py >nul 2>&1
if not errorlevel 1 (
    py -3 -c "import sys" >nul 2>&1
    if not errorlevel 1 (
        py -3 serve.py
        goto finished
    )
)
where python >nul 2>&1
if not errorlevel 1 (
    python serve.py
    goto finished
)
echo Python 3 is required. Install it from https://www.python.org/downloads/windows/
pause
exit /b 1
:finished
if errorlevel 1 (
    echo NORDEK HUB could not start. Check the message above.
    pause
    exit /b 1
)
endlocal
