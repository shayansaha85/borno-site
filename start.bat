@echo off
rem Serves the site (pages load designs/*.json, which browsers block on file://)
cd /d "%~dp0"
echo.
echo   On this PC:  http://localhost:8080
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4"') do for /f "tokens=*" %%b in ("%%a") do echo   On phone ^(same Wi-Fi^):  http://%%b:8080
echo.
echo   Keep this window open. Press Ctrl+C to stop.
echo.
start "" http://localhost:8080
python -m http.server 8080 --bind 0.0.0.0
