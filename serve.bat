@echo off
rem 本地预览：启动静态服务器并打开浏览器（data.json 需通过 http 访问）
cd /d "%~dp0"
set PORT=8000
start "" http://127.0.0.1:%PORT%/
where python >nul 2>nul && (python -m http.server %PORT% --bind 127.0.0.1) || (py -m http.server %PORT% --bind 127.0.0.1)
pause
