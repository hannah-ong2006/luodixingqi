@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo.
echo   珞地星启 · 服务器
echo   浏览器会自动打开 http://127.0.0.1:3000
echo   这个黑窗口关掉，网站就停了
echo.
node server.mjs --port 3000 --open
echo.
echo   服务器已停止。按任意键关掉窗口。
pause >nul
