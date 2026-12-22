@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 水果切切樂啟動中…
start "" http://localhost:3250/
node server.js
pause
