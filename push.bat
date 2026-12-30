@echo off
setlocal
title Git push at 12 AM - keep this window open
cd /d "%~dp0"

git rev-parse --is-inside-work-tree >nul 2>&1
if errorlevel 1 (
    echo ERROR: Git is not installed, or this folder is not a git repo.
    pause
    exit /b 1
)

echo Checking that push will work...
git push --dry-run origin HEAD
if errorlevel 1 (
    echo.
    echo ERROR: Test push failed. Fix the problem above, then run this again.
    pause
    exit /b 1
)

echo.
echo Changes found right now:
git status --short
echo.
echo Waiting for 12:00 AM. Keep this window open and the PC awake.

powershell -NoProfile -Command "$t=(Get-Date).Date.AddDays(1); while(($ms=($t-(Get-Date)).TotalMilliseconds) -gt 0){ Start-Sleep -Milliseconds ([int][Math]::Ceiling([Math]::Min($ms,10000))) }"
if errorlevel 1 (
    echo ERROR: The timer failed. Nothing was committed or pushed.
    pause
    exit /b 1
)

echo.
echo [%date% %time%] Committing and pushing...

rem Add everything except this bat file
git add -A -- . ":(exclude)%~nx0"
if errorlevel 1 goto failed

git diff --cached --quiet
if errorlevel 1 (
    git commit -m "Sales Section"
    if errorlevel 1 goto failed
) else (
    echo No new changes to commit.
)

git push -u origin HEAD
if errorlevel 1 goto failed

echo.
echo [%date% %time%] DONE. Push completed.
pause
exit /b 0

:failed
echo.
echo [%date% %time%] FAILED. See the error above.
pause
exit /b 1