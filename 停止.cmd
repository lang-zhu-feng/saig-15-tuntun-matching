@echo off
setlocal
cd /d "%~dp0"
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -Command "$port=8615; if($env:TUNTUN_PORT){$port=[int]$env:TUNTUN_PORT}; $f=Join-Path $env:LOCALAPPDATA 'tt15-local.pid'; if($port -ne 8615){$f=Join-Path $env:LOCALAPPDATA ('tt15-'+$port+'.pid')}; if($env:TUNTUN_DATA){$f=Join-Path $env:TUNTUN_DATA ('tt15-'+$port+'.pid')}; if(Test-Path $f){$expected=[int](Get-Content $f); $owner=Get-NetTCPConnection -LocalAddress 127.0.0.1 -LocalPort $port -State Listen -ErrorAction SilentlyContinue; if($owner.OwningProcess -eq $expected -and (Get-Process -Id $expected).Name -eq 'node' -and (Invoke-RestMethod ('http://127.0.0.1:'+$port+'/health')) -eq 'tuntun15-ready'){Stop-Process -Id $expected; Remove-Item -LiteralPath $f}}"
