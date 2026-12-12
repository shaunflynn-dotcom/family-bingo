# Family Bingo: run the game in the background on Windows (10, 11 or Server).
# It starts when the computer boots, even before anyone signs in, and restarts
# if it stops. Run install-service.bat (it asks for administrator rights).

$ErrorActionPreference = 'Stop'
$TaskName = 'Family Bingo'
$Root = Split-Path -Parent $PSScriptRoot

# Re-launch as administrator if needed.
$admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole(
  [Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $admin) {
  Start-Process powershell.exe -Verb RunAs -ArgumentList @(
    '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$PSCommandPath`"")
  exit
}

function Stop-BingoServer {
  # Stop the node.exe started by run-bingo.cmd (the background task), and nothing else.
  Get-CimInstance Win32_Process -Filter "Name = 'cmd.exe'" |
    Where-Object { $_.CommandLine -like '*run-bingo.cmd*' } |
    ForEach-Object {
      $cmdId = $_.ProcessId
      Get-CimInstance Win32_Process -Filter "ParentProcessId = $cmdId" |
        ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
      Stop-Process -Id $cmdId -Force -ErrorAction SilentlyContinue
    }
}

try {
  Write-Host "`nInstalling Family Bingo from $Root`n"

  # 1. Node.js
  $node = Get-Command node.exe -ErrorAction SilentlyContinue
  if (-not $node) {
    throw "Node.js is not installed. Install the LTS version from https://nodejs.org (or run: winget install OpenJS.NodeJS.LTS), then run this again."
  }
  $nodeExe = $node.Source
  Write-Host "Node.js: $nodeExe ($(& $nodeExe -v))"
  # The service runs as SYSTEM, which may have a different PATH, so remember where node.exe is.
  Set-Content -Path (Join-Path $PSScriptRoot 'node-path.cmd') -Encoding ASCII -Value "@set `"NODE=$nodeExe`""

  # 2. Packages
  if (-not (Test-Path (Join-Path $Root 'node_modules\ws'))) {
    Write-Host 'Installing packages...'
    Push-Location $Root
    try { & npm.cmd install --omit=dev --no-audit --no-fund; if ($LASTEXITCODE) { throw 'npm install failed.' } }
    finally { Pop-Location }
  }

  # 3. Port from settings.cmd (default 3000)
  $port = 3000
  $settings = Join-Path $PSScriptRoot 'settings.cmd'
  if (Test-Path $settings) {
    $m = Select-String -Path $settings -Pattern '^\s*set\s+PORT\s*=\s*(\d+)' | Select-Object -First 1
    if ($m) { $port = [int]$m.Matches[0].Groups[1].Value }
  }

  # 4. Firewall: let phones on the local network reach the game
  Get-NetFirewallRule -DisplayName $TaskName -ErrorAction SilentlyContinue | Remove-NetFirewallRule
  New-NetFirewallRule -DisplayName $TaskName -Direction Inbound -Protocol TCP -LocalPort $port `
    -Action Allow -Profile Domain,Private | Out-Null
  Write-Host "Firewall: allowed TCP port $port on private and domain networks"

  # 5. Background task: start at boot, run as SYSTEM, restart on failure, no time limit
  Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue | ForEach-Object {
    Stop-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
    Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false
  }
  Stop-BingoServer
  $runner = Join-Path $PSScriptRoot 'run-bingo.cmd'
  $action = New-ScheduledTaskAction -Execute 'cmd.exe' -Argument "/c `"$runner`"" -WorkingDirectory $Root
  $trigger = New-ScheduledTaskTrigger -AtStartup
  $principal = New-ScheduledTaskPrincipal -UserId 'SYSTEM' -LogonType ServiceAccount -RunLevel Highest
  $taskSettings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
    -StartWhenAvailable -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) `
    -ExecutionTimeLimit ([TimeSpan]::Zero)
  Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Principal $principal `
    -Settings $taskSettings -Description 'Family Bingo game server' | Out-Null
  Start-ScheduledTask -TaskName $TaskName
  Write-Host "Background task '$TaskName' installed and started"

  # 6. Show the addresses
  Start-Sleep -Seconds 3
  $ip = (Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
    Where-Object { $_.IPAddress -match '^(192\.168|10\.|172\.(1[6-9]|2\d|3[01]))' -and $_.PrefixOrigin -ne 'WellKnown' } |
    Select-Object -First 1).IPAddress
  if (-not $ip) { $ip = 'this-computers-ip' }
  Write-Host "`nFamily Bingo is running in the background." -ForegroundColor Green
  Write-Host "  Players:      http://${ip}:$port/"
  Write-Host "  QR sign:      http://${ip}:$port/qr"
  Write-Host "  Caller / TV:  http://${ip}:$port/host"
  Write-Host "  Log file:     $Root\logs\bingo.log"
  Write-Host "`nIt will start by itself every time this computer boots."
  Write-Host "To remove it, run uninstall-service.bat."
}
catch {
  Write-Host "`nInstall failed: $($_.Exception.Message)" -ForegroundColor Red
}
Read-Host "`nPress Enter to close"
