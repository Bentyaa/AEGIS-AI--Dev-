# DISCORD_SETUP — Developer Portal (manual, oleh Bent)
1. Buat server Discord BARU khusus dev, mis. "AEGIS Dev". JANGAN pakai EVOSTATE.
2. discord.com/developers/applications → New Application "AEGIS AI (Dev)".
3. Bot → Add Bot → Reset Token, simpan token lewat secure entry / file .env lokal. JANGAN kirim di chat.
4. Privileged Gateway Intents: SEMUA OFF. Phase 2 hanya intent Guilds (bukan privileged); Guild Members & Message Content tidak dibutuhkan.
5. OAuth2 → URL Generator: scopes `bot` + `applications.commands`, bot permissions hanya `View Channel` (1024). Jangan Administrator. Buka URL, invite ke server dev saja.
6. Salin Application ID (=DISCORD_CLIENT_ID) dan ID server dev (klik kanan server → Copy Server ID, aktifkan Developer Mode) (=DISCORD_DEV_GUILD_ID).
7. Isi .env lokal dari .env.example: DISCORD_TOKEN, DISCORD_CLIENT_ID, DISCORD_DEV_GUILD_ID.
8. Jalankan `npm run check:bot` lalu `npm run dev:bot`, uji /aegis status|server|channels di server dev, kirim screenshot/output ke Muse.
Catatan: slash command didaftarkan hanya ke dev guild (guild commands), bot menolak guild lain di Phase 2.

## Verifikasi setelah setup
- `npm run check:bot` harus exit 0 ("config ok"). Exit 2 = ada env kosong.
- `npm run dev:bot`: log "slash commands registered (dev guild only)" lalu "ready" dengan tag bot. Token tidak boleh muncul di log; bila muncul, Reset Token segera.
- Di server dev: /aegis status, /aegis server, /aegis channels harus membalas ephemeral dengan data server dev itu.
- Uji penolakan guild lain TANPA mengundang ke EVOSTATE: cukup unit test guild isolation + guard kode; jangan invite bot ke server produksi untuk membuktikan.
## Troubleshooting
- "Used disallowed intents": privileged intents masih on di portal atau kode berubah — Phase 2 harus semua off.
- Command tidak muncul: pastikan bot di-invite dengan scope applications.commands ke server dev, tunggu beberapa menit, restart Discord client.
- Missing Access/Permissions: bot butuh View Channel di channel uji; jangan naikkan ke Administrator.
