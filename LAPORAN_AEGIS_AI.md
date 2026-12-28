# Laporan AEGIS AI — Autonomous Discord Server Manager

Terakhir diperbarui: 28 Desember 2026 (WIB)
Repo: github.com/Bentyaa/AEGIS-AI--Dev- · Workspace Muse: ~/workspace/aegis-ai · Windows Bent: D:\New-Project\ai-bot
Server uji: AEGIS Dev (1586863932717400156) · Bot: AEGIS AI (Dev)#0244 (Client ID 1586862756324180211)

## Tujuan
Asisten AI untuk server Discord: mengelola server (channel, moderasi, monitoring), menjawab pertanyaan member/admin, dengan approval manusia untuk aksi berbahaya, audit log, kill switch, dan dashboard web. Target akhir EVOSTATE ROLEPLAY, tetapi EVOSTATE belum disentuh sama sekali; semua pengujian di server dev AEGIS Dev. Carl-bot dan Ticket Tool tidak diganggu.

## Yang sudah selesai dan terbukti

### Phase 0–5: Fondasi dan vertical slice
- Arsitektur modular monolith: npm workspaces, Node 24, TypeScript strict, discord.js, NestJS, Next.js, Prisma, provider AI dengan abstraksi.
- Policy engine: level risiko L0–L3, approval terikat hash sekali pakai kedaluwarsa 5 menit, anti self-approve, kill switch.
- Bot read-only `/aegis status|server|channels`, lalu `/aegis ask` bahasa alami.
- Terbukti di Discord asli: buat channel #pengumuman lewat instruksi bahasa Indonesia.

### Phase 6: Moderasi + approval
- warn (langsung tercatat), timeout/kick/ban wajib approval admin lain lewat tombol Approve/Reject.
- Terbukti: ban terhadap owner ditolak, self-approve ditolak, reject membatalkan. Belum ada yang benar-benar di-ban; eksekusi ke member non-owner menunggu akun uji aman.

### Phase 7: Monitoring spam/raid
- Deteksi flood pesan, flood mention, join raid berbasis aturan, tanpa AI per pesan, tanpa aksi destruktif otomatis.
- Terbukti: peringatan flood muncul di #pengumuman (5 pesan/15 detik) dengan cooldown anti duplikat.
- Join raid nyata menunggu keputusan intent GuildMembers.

### Phase 8: Dashboard
- Next.js, tema glass dengan palet warna EVO Roleplay Bent.
- Overview, Approval Center, Audit Log, Analytics, Knowledge Base, Security Alerts, status bot, kill switch.

### Phase 9: Knowledge + Analytics
- Knowledge base dengan pencarian berperingkat, terbukti menjawab di Discord asli.
- Analytics per guild: total audit, aksi, risiko, approval, dokumen.

### Phase 10: Bot ↔ API Integration
- Bot mengirim heartbeat, audit, approval, dan alert ke API; dashboard menampilkan data bot asli.
- Terbukti end-to-end: audit knowledge.search dan monitor.message_flood masuk API, kill switch dari backend menolak pembuatan channel di Discord.

### Phase 11: Persistence + Dashboard Authentication
- Data persisten di PostgreSQL tertanam (PGlite, file lokal): audit, approval, knowledge, kill switch, sesi. Terbukti selamat dari restart API dan backup/restore ke folder terpisah.
- Login dashboard Discord OAuth2 dengan allowlist admin/viewer, sesi cookie httpOnly, CSRF, logout/revocation, validasi state OAuth.
- Terbukti live di Windows Bent: login sebagai kyy_lock (admin).
- Prisma validate dan generate terbukti di Windows (Prisma Client v7.10.1) setelah format skema diperbaiki.
- Status resmi: implementation ACCEPTED, local validation ACCEPTED, production readiness BLOCKED (server PostgreSQL terpisah belum ada), overall NOT ACCEPTED YET.

### AI asli aktif (28 Desember 2026 malam)
- Provider: AkaRouter (gateway kompatibel OpenAI), base URL https://router.aka.ai.id/v1.
- Model: glm-5.3-flash untuk tier kecil dan besar, memakai Paket Coba 10M Token Bent (berlaku sampai 27 Januari 2027).
- Terbukti: `/aegis ask` dijawab AI asli (provider openai, ±560 token per pertanyaan), termasuk menjawab sapaan dan pertanyaan umum lewat aksi chat.answer.
- Jawaban bot publik, terlihat semua member channel; tombol approval tetap hanya bisa disetujui admin lain.
- Perbaikan selama aktivasi: dukungan OPENAI_BASE_URL, nama model dibaca setelah .env dimuat, format rencana JSON diperketat dan dinormalisasi, UI login dashboard dan pengambilan sesi /auth/me, API membaca .env.

## Keamanan yang berlaku
- EVOSTATE tidak diubah, bot belum diundang ke sana; deployment ke EVOSTATE butuh keputusan eksplisit terpisah.
- Token bot dan API key hanya di .env lokal, tidak disimpan Muse, tidak masuk Git.
- Bot tanpa Administrator; izin hanya View/Manage Channels, Ban, Kick, Moderate Members di AEGIS Dev.
- Aksi berbahaya (kick/ban/hapus) wajib approval manusia; AI tidak bisa menyetujui aksinya sendiri.
- Budget token per server dan routing model kecil/besar untuk mengendalikan biaya.

## Belum selesai / berikutnya
1. Server PostgreSQL terpisah untuk production readiness Phase 11.
2. Phase 12: paket deployment + final QA (VPS berbayar butuh persetujuan biaya terpisah).
3. Perluasan aksi asisten: kelola role, edit/hapus channel (approval), kirim pengumuman, jawab berbasis data server asli.
4. Eksekusi moderasi ke member non-owner dengan akun uji aman.
5. Keputusan intent GuildMembers untuk deteksi join raid nyata.
6. Deployment ke EVOSTATE setelah keputusan eksplisit, idealnya Zeecs diberi tahu.

## Cara menjalankan di Windows
```powershell
cd D:\New-Project\ai-bot
npm install
npm run build
npm run dev:api          # terminal 1, port 3001
npm run dev:dashboard    # terminal 2, port 3000
powershell -ExecutionPolicy Bypass -File .\run-bot.ps1   # terminal 3, bot
```
Dashboard: http://localhost:3000 · Uji bot: /aegis ask di AEGIS Dev.
