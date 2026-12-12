# Family Bingo: remove the background task and firewall rule. Your files are kept.
$TaskName = 'Family Bingo'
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

if (Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue) {
  Stop-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
  Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false
  Write-Host "Removed the '$TaskName' background task."
} else { Write-Host "No '$TaskName' background task was installed." }
Stop-BingoServer
Write-Host 'Stopped the game if it was running.'
Get-NetFirewallRule -DisplayName $TaskName -ErrorAction SilentlyContinue | Remove-NetFirewallRule
Write-Host 'Removed the firewall rule.'
Read-Host "`nPress Enter to close"
