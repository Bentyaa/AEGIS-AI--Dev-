# PHASE_2_REPORT — Discord Bot Core (2026-12-28)
Status: implementasi lokal SELESAI, pengujian Discord nyata BLOCKED menunggu kredensial dev. Bukan klaim acceptance penuh.
EVOSTATE tidak disentuh; tidak ada aksi destruktif/tulis.

## Dibangun
- discord.js 14.29.0 (ter-pin, engines node>=18, kompatibel Node 24) di apps/discord-bot.
- Login gateway dari env, ready/disconnect/resume/reconnecting/error dilog terstruktur, shutdown SIGINT/SIGTERM.
- Slash /aegis status|server|channels, didaftarkan sebagai guild commands HANYA ke DISCORD_DEV_GUILD_ID; interaksi guild lain ditolak.
- Read-only lewat PolicyEngine L0 + snapshotGuild/listChannels (discord-integration, Zod) + guild isolation.
- Least privilege: intent Guilds saja; Guild Members & Message Content OFF; invite View Channel saja, tanpa Administrator.
- `npm run check:bot` memvalidasi config tanpa login; `npm run dev:bot` menjalankan bot.

## Verifikasi
Build strict ✅, lint+secret scan ✅, test 11/11 ✅. Lihat TEST_REPORT.md.
BLOCKED: login nyata, registrasi slash nyata, baca server/channel nyata — butuh langkah manual docs/DISCORD_SETUP.md oleh Bent (server dev + bot app + token via secure entry/.env, bukan chat).

## Risiko
Token bocor = bot diambil alih (mitigasi: env saja, redaksi, secret scan, reset token bila ragu). Salah invite ke EVOSTATE (mitigasi: bot menolak guild selain dev guild).

## Acceptance review 2026-12-28 — status: BLOCKED
Audit lokal 7 poin, semua lulus:
1. docs/DISCORD_SETUP.md lengkap + verifikasi/troubleshooting ditambahkan.
2. Token hanya dari env (parseEnv/requireBotConfig); tidak ada hardcode; logger meredaksi secret.
3. .env tidak ada di workspace, tidak dilacak Git, .gitignore memuat .env dan .env.* (kecuali .env.example).
4. Guard guild: interaksi ditolak bila guild != DISCORD_DEV_GUILD_ID; snapshotGuild/listChannels melempar isolation error; unit test membuktikan.
5. Tanpa Administrator: intent Guilds saja, invite View Channel (1024) saja, privileged intents off.
6. Registrasi hanya Routes.applicationGuildCommands(clientId, devGuildId); tidak ada registrasi global.
7. Tidak ada fungsi tulis/moderasi: grep kick/ban/timeout/delete/create/edit/roles.add di bot+integration = kosong.
Hasil terpisah: unit test 11/11 ✅ · integration lokal (check:bot exit 2 jujur) ✅ · real Discord test ⛔ BLOCKED.
Alasan BLOCKED: DISCORD_TOKEN, DISCORD_CLIENT_ID, DISCORD_DEV_GUILD_ID belum tersedia (check:bot membuktikan), server dev + bot application belum dibuat Bent. EVOSTATE tidak disentuh, tidak ada login dicoba.
Langkah Bent: ikuti docs/DISCORD_SETUP.md, isi .env lokal/secure entry, lalu Muse menjalankan uji terbatas di server dev.

## Update 2026-12-28: aplikasi bot dibuat
Atas permintaan Bent, aplikasi "AEGIS AI (Dev)" dibuat di Discord Developer Portal: Application/Client ID 1586862756324180211, bot user AEGIS AI (Dev)#0244, Presence/Server Members/Message Content intent OFF, Public Bot OFF, permissions integer 0, Install Link None. Token tidak disalin/dilihat/reset, bot belum di-invite ke server mana pun, EVOSTATE tidak dibuka/diubah.
Target server dari Bent: invite discord.gg/YT4N3jBd — belum dibuka, nama/ID server belum terkonfirmasi bukan EVOSTATE, jadi bot belum dimasukkan.
Sisa BLOCKED: konfirmasi server target + DISCORD_DEV_GUILD_ID, token via secure entry/.env, lalu login + uji /aegis.
OAuth invite (owner only, View Channel): https://discord.com/oauth2/authorize?client_id=1586862756324180211&permissions=1024&scope=bot%20applications.commands

## Update 2026-12-28: server dev dibuat
Bent mengonfirmasi target invite adalah EVOSTATE dan memilih server dev dulu. Akunnya sempat di batas 100 server; setelah ia keluar dari satu server, server "AEGIS Dev" dibuat (Guild ID 1586863932717400156), bot AEGIS AI (Dev) ditambahkan hanya ke sana dengan View Channels saja (1024), terlihat offline di member list. EVOSTATE tidak dibuka/diubah, token tidak disentuh. .env lokal dibuat berisi Client ID + Guild ID publik, token kosong, ter-gitignore.
Sisa BLOCKED: token bot untuk login gateway + uji /aegis nyata.

## Uji Discord nyata 2026-12-28 (token diberikan Bent di chat, dipakai transient, tidak disimpan)
- REST nyata ✅: token valid, bot AEGIS AI (Dev)#0244, guild AEGIS Dev (1586863932717400156), channels Text channels/Voice channels/general/General terbaca dari Discord.
- Slash command terdaftar nyata ✅: /aegis dengan subcommand status, server, channels di dev guild (terverifikasi via API list commands).
- Gateway login dari workspace Muse ⛔: koneksi wss gagal SSL EPROTO lewat egress proxy VM (REST https lolos, websocket tidak). Bot crash saat reconnect; handler unhandledRejection ditambahkan. Ini batasan jaringan workspace, bukan token/intents.
- Uji tiga command oleh user belum bisa karena bot offline; butuh bot jalan di jaringan normal (Windows Bent/VPS) atau jalur gateway yang lolos.
- KEAMANAN: token sudah lewat chat, Bent wajib Reset Token di Developer Portal setelah uji ini dan token baru jangan lewat chat.
Status Phase 2: PARTIAL — REST+registrasi nyata lulus, gateway+command execution masih BLOCKED oleh jaringan workspace.

## ACCEPTED 2026-12-28 — bukti Windows Bent
Bot dijalankan Bent di Windows (paket aegis-ai-windows.zip, run-bot.ps1). Screenshot 04:58 WIB membuktikan tiga command nyata di AEGIS Dev:
- /aegis channels → #Text channels, #Voice channels, #general, #General
- /aegis server → AEGIS Dev · 2 member · 4 channel · 2 role
- /aegis status → online sebagai AEGIS AI (Dev)#0244, gateway ping 263ms, guild 1586863932717400156
Semua balasan ephemeral. EVOSTATE tidak disentuh. Phase 2 ACCEPTED. Phase 3 menunggu persetujuan Bent.
Catatan: token lama yang pernah lewat chat wajib sudah di-reset; token aktif hanya di tangan Bent.
