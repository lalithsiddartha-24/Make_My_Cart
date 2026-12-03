# Starts Docker Desktop on this Windows machine after cleaning up stale Unix
# socket files that Docker Desktop leaves behind when it exits uncleanly.
# Windows can't delete those sockets ("The file cannot be accessed by the system"),
# and Docker then fails to start with "initializing ... remove ...: The file cannot
# be accessed by the system". WSL's `rm` can delete them.
#
# Usage:  powershell -ExecutionPolicy Bypass -File scripts/start-docker.ps1
# Then:   docker compose up -d --wait

# Windows PowerShell 5.1 turns a native command's stderr into errors, so the
# engine check goes through cmd.exe and only its exit code is used.
function Test-DockerEngine {
  cmd /c "docker info >nul 2>nul"
  return ($LASTEXITCODE -eq 0)
}

if (Test-DockerEngine) {
  Write-Host "Docker engine is already running."
  exit 0
}

Write-Host "Stopping any half-started Docker Desktop processes..."
Get-Process | Where-Object { $_.ProcessName -match "^Docker Desktop$|com\.docker|docker-secrets" } |
  Stop-Process -Force -Confirm:$false -ErrorAction SilentlyContinue
Start-Sleep -Seconds 3

$dirs = @("$env:LOCALAPPDATA\Docker", "$env:LOCALAPPDATA\docker-secrets-engine") | Where-Object { Test-Path $_ }
foreach ($d in $dirs) {
  # Only socket files (-type s) are removed; nothing else is touched.
  $found = wsl -d Ubuntu --cd "$d" -e sh -c "find . -maxdepth 4 -type s -print -delete"
  if ($found) { Write-Host "Removed stale sockets in ${d}:"; $found | ForEach-Object { Write-Host "  $_" } }
}

Write-Host "Starting Docker Desktop..."
Start-Process "C:\Program Files\Docker\Docker\Docker Desktop.exe"

for ($i = 1; $i -le 40; $i++) {
  Start-Sleep -Seconds 5
  if (Test-DockerEngine) {
    Write-Host "Docker engine is up after $($i * 5)s."
    exit 0
  }
}

Write-Error "Docker engine did not start within 200s. Check the Docker Desktop window for errors."
exit 1
