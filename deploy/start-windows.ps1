$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..")
npm install
npm run build
npm run build:dashboard
Write-Host "Jalankan di 3 terminal: npm run dev:api | npm run dev:dashboard | powershell -ExecutionPolicy Bypass -File .\run-bot.ps1"
