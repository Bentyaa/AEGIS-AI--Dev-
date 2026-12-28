# AEGIS Phase 11 unblock validation (Windows). Tidak mengubah data, tidak mencetak secret.
$ErrorActionPreference = "Continue"
Write-Host "== Prisma validate =="
Push-Location packages\database
npx prisma validate
Write-Host "prisma validate exit: $LASTEXITCODE"
Write-Host "== Prisma generate =="
npx prisma generate
Write-Host "prisma generate exit: $LASTEXITCODE"
Pop-Location
Write-Host "== Env check (nama saja, tanpa nilai) =="
foreach ($name in @("DISCORD_CLIENT_SECRET","AEGIS_ADMIN_DISCORD_IDS","AEGIS_SESSION_SECRET","DISCORD_CLIENT_ID")) {
  $present = $false
  if (Test-Path .env) { $present = Select-String -Path .env -Pattern "^$name=.+" -Quiet }
  Write-Host "$name : $(if ($present) { 'ADA' } else { 'BELUM ADA' })"
}
Write-Host "Selesai. Tempel seluruh output ini ke chat."
