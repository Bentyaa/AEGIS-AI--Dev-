# SECURITY — AEGIS AI
Risk: L0 read-only otomatis · L1 risiko rendah otomatis dalam policy admin · L2 policy check + approval bila dikonfigurasi · L3 selalu approval manusia berwenang (kick/ban/unban, hapus channel/role, ubah Administrator, mass moderation, destruktif).
Approval terikat persis guild+aktor+target+aksi+parameter (hash), kedaluwarsa, sekali pakai, tidak bisa di-approve AI sendiri.
Kill switch: hentikan eksekusi otonom seketika, monitoring+logging tetap jalan; status tersimpan DB+Redis, dicek sebelum tiap tool call.
Least privilege: invite bot tanpa Administrator default; cek permission Discord aktor DAN bot, hierarki role (bot tidak bisa aksi target setara/lebih tinggi), guild isolation di setiap query/tool.
Prompt injection: pesan member, dokumen knowledge, nama channel/role = data tak tepercaya; tool allowlist per agent; argumen divalidasi Zod; output divalidasi sebelum ditampilkan/dieksekusi.
Rahasia: token/key hanya env/secret manager, tidak di chat/log/repo; rotasi bila bocor. Rate limit API+AI, audit log immutable-ish (append-only), backup Postgres terjadwal + uji restore.
Larangan: self-bot, test destruktif di production/EVOSTATE, bypass approval, expose key ke dashboard/browser.

Phase 2: token hanya env, tidak dilog (redaksi logger + secret scan), .env di .gitignore, invite tanpa Administrator (View Channel saja), privileged intents semua off, bot menolak guild selain DISCORD_DEV_GUILD_ID, tidak ada aksi tulis/moderasi.
