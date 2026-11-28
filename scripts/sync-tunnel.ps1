$root = "d:\coding\Projects\youtube-to-shorts-tool"
$logDir = "$root\apps\api\storage"
if (-not (Test-Path $logDir)) { New-Item -ItemType Directory -Path $logDir -Force | Out-Null }

Get-Process cloudflared -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Seconds 1

$log3100 = "$logDir\tunnel_3100.log"
$log5100 = "$logDir\tunnel_5100.log"
Remove-Item $log3100, $log5100, "$log3100.out", "$log5100.out" -ErrorAction SilentlyContinue

Start-Process -FilePath "cmd.exe" -ArgumentList "/c", "cloudflared tunnel --url http://localhost:3100 > `"$log3100`" 2>&1" -WindowStyle Hidden
Start-Sleep -Seconds 2
Start-Process -FilePath "cmd.exe" -ArgumentList "/c", "cloudflared tunnel --url http://localhost:5100 > `"$log5100`" 2>&1" -WindowStyle Hidden

$webUrl = $null
$apiUrl = $null

for ($i = 0; $i -lt 30; $i++) {
  Start-Sleep -Seconds 1
  if (-not $webUrl -and (Test-Path $log3100)) {
    $c = Get-Content $log3100 -Raw -ErrorAction SilentlyContinue
    if ($c -match "https://[a-z0-9-]+\.trycloudflare\.com") { $webUrl = $Matches[0] }
  }
  if (-not $apiUrl -and (Test-Path $log5100)) {
    $c = Get-Content $log5100 -Raw -ErrorAction SilentlyContinue
    if ($c -match "https://[a-z0-9-]+\.trycloudflare\.com") { $apiUrl = $Matches[0] }
  }
  if ($webUrl -and $apiUrl) { break }
}

if ($apiUrl) {
  $envPath = "$root\apps\api\.env"
  if (Test-Path $envPath) {
    $envContent = Get-Content $envPath -Raw
    if ($envContent -match "PUBLIC_API_URL=.*") {
      $envContent = $envContent -replace "PUBLIC_API_URL=.*", "PUBLIC_API_URL=$apiUrl"
    } else {
      $envContent += "`r`nPUBLIC_API_URL=$apiUrl`r`n"
    }
    Set-Content -Path $envPath -Value $envContent -NoNewline
  }

  $igCfgPath = "$logDir\instagram_config.json"
  if (Test-Path $igCfgPath) {
    try {
      $cfg = Get-Content $igCfgPath -Raw | ConvertFrom-Json
      $cfg.publicUrl = $apiUrl
      $cfg | ConvertTo-Json -Depth 5 | Set-Content -Path $igCfgPath
    } catch {}
  }
}

$summary = @"
ClipForge AI Live URLs (Updated $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss'))
Local Web:   http://localhost:3100
Local API:   http://localhost:5100
MongoDB:     127.0.0.1:27018
Mobile Web:  $webUrl
Public API:  $apiUrl
"@
Set-Content -Path "$root\LIVE_URLS.txt" -Value $summary
