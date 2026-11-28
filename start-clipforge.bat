@echo off
title ClipForge AI Launcher
cd /d "d:\coding\Projects\youtube-to-shorts-tool"

echo Starting ClipForge AI on dedicated ports (3100, 5100, 27018)...

:: 1. Start MongoDB on port 27018 if not already listening
powershell -NoProfile -Command "if (-not (Get-NetTCPConnection -LocalPort 27018 -State Listen -ErrorAction SilentlyContinue)) { Start-Process -FilePath 'C:\Program Files\MongoDB\Server\7.0\bin\mongod.exe' -ArgumentList '--dbpath','d:\coding\Projects\youtube-to-shorts-tool\data\db','--bind_ip','127.0.0.1','--port','27018' -WindowStyle Minimized }"

timeout /t 2 /nobreak >nul

:: 2. Start API Server on port 5100 if not already listening
powershell -NoProfile -Command "if (-not (Get-NetTCPConnection -LocalPort 5100 -State Listen -ErrorAction SilentlyContinue)) { Start-Process -FilePath 'cmd.exe' -ArgumentList '/c','cd /d d:\coding\Projects\youtube-to-shorts-tool && pnpm --filter @clipforge/api dev' -WindowStyle Minimized }"

:: 3. Start Web Frontend on port 3100 if not already listening
powershell -NoProfile -Command "if (-not (Get-NetTCPConnection -LocalPort 3100 -State Listen -ErrorAction SilentlyContinue)) { Start-Process -FilePath 'cmd.exe' -ArgumentList '/c','cd /d d:\coding\Projects\youtube-to-shorts-tool && pnpm --filter @clipforge/web dev' -WindowStyle Minimized }"

:: 4. Start Cloudflare Tunnels & auto-sync PUBLIC_API_URL for Instagram Reels
powershell -NoProfile -ExecutionPolicy Bypass -File "d:\coding\Projects\youtube-to-shorts-tool\scripts\sync-tunnel.ps1"

echo ClipForge AI is running on http://localhost:3100! Check LIVE_URLS.txt for your mobile HTTPS link.
