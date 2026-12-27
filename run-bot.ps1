# AEGIS AI (Dev) - jalankan bot di Windows. Token diminta tersembunyi, tidak disimpan ke file.
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
npm install
npm run build
if ($LASTEXITCODE -ne 0) { throw "Build gagal, bot tidak dijalankan." }
$env:DISCORD_CLIENT_ID = "1586862756324180211"
$env:DISCORD_DEV_GUILD_ID = "1586863932717400156"
$secure = Read-Host "Paste token bot BARU (setelah Reset Token)" -AsSecureString
$env:DISCORD_TOKEN = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure))
try { node apps/discord-bot/dist/index.js } finally { Remove-Item Env:DISCORD_TOKEN -ErrorAction SilentlyContinue }
