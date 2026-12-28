# PHASE_11_REPORT — Persistence & Dashboard Authentication (2026-12-28)
Status: SELESAI lokal + bukti restart nyata. EVOSTATE tidak disentuh, tidak ada layanan berbayar/VPS.
## Audit
Prisma 7.10.1 pair + skema 9 tabel sudah ada; engine download Prisma terblokir proxy workspace. In-memory store dipakai audit/approval/knowledge/kill switch. Endpoint sensitif sebelumnya hanya API key service.
## PostgreSQL persistence
- Engine PostgreSQL nyata PGlite (file-persisted lokal, SQL sama untuk server Postgres), write-through store: audit, approvals, knowledge, server settings (kill switch), sessions. Index guild+time, unique idempotency, unique external approval. Migration 0002_phase11_runtime ditambahkan.
- Bukti nyata: POST audit phase11.persist -> API dimatikan -> API dinyalakan lagi -> audit yang sama terbaca kembali. Health db: postgres-pglite.
- Jujur: ini Postgres embedded lokal, bukan server Postgres terpisah. Untuk VPS nanti DATABASE_URL + Prisma client (perlu prisma generate di mesin tanpa blokir proxy). Backup dasar = salin folder data/pglite saat API mati.
## Dashboard authentication
- Rekomendasi: Discord OAuth2 scope identify saja (identitas admin yang sudah ada, tanpa menyimpan password) vs email/password (risiko simpan kredensial) vs OIDC generik (provider tambahan tanpa manfaat).
- Allowlist AEGIS_ADMIN_DISCORD_IDS / AEGIS_VIEWER_DISCORD_IDS; anggota Discord umum tidak otomatis dapat akses. Session cookie httpOnly bertanda tangan HMAC, 8 jam, SameSite Lax, Secure di production, logout = revoke session di database, CSRF token wajib untuk aksi browser (kill switch admin-only). API service key tidak pernah ke browser.
- Belum aktif penuh: butuh DISCORD_CLIENT_SECRET + redirect URI terdaftar di Developer Portal (keputusan/akses Bent). Tanpa itu /auth/discord mengarah ke dashboard ?auth=not-configured dan /auth/me menolak 401 (terbukti).
## Testing
Test 34/34: persistensi restart, guild isolation, kill switch persisten, session save/revoke, allowlist admin vs ditolak, cookie signature, CSRF token. Lint + secret scan bersih, dashboard build sukses.
## Belum
OAuth live (client secret), Prisma client generate, server Postgres terpisah, backup/restore terjadwal.

## Final Validation (2026-12-28)
- OAuth state validation ditambahkan (cookie httpOnly + state cocok, anti login CSRF). Dokumentasi portal: docs/DISCORD_OAUTH_SETUP.md.
- OAuth live: **BLOCKED** — DISCORD_CLIENT_SECRET belum dimasukkan Bent via secure environment/.env. Tidak diminta lewat chat, tidak dikarang.
- Prisma validate/generate: **BLOCKED di workspace Muse** — download engine Prisma gagal lewat proxy (retry habis). Solusi aman: jalankan di Windows Bent `cd packages\database; npx prisma validate; npx prisma generate`, atau VPS. Versi tidak diganti.
- PostgreSQL server terpisah: **BLOCKED** — tidak ada Docker/Postgres server lokal dan layanan berbayar tidak diizinkan. PGlite dipertahankan untuk development, data tidak dihapus.
- Backup/restore: **TERBUKTI** — folder database disalin saat API mati ke lokasi terpisah, API dijalankan dari salinan itu, audit phase11.persist terbaca utuh, health ok. Prosedur: docs/BACKUP_RESTORE.md.
- Security lokal teruji: session revocation, allowlist backend, CSRF, API key tidak ke browser, secret tidak di log (secret scan bersih).
- Kesimpulan: Phase 11 **belum ACCEPTED keseluruhan** sampai OAuth live, Prisma generate, dan Postgres server terverifikasi. Implementasi lokal diterima.

## Unblock results (2026-12-28, Windows Bent)
- Prisma schema formatting fixed (multiline models; one-line models were invalid).
- Windows: `prisma validate` valid, `prisma generate` Prisma Client v7.10.1, exit 0.
- OAuth env present in Bent's local .env; live Discord OAuth login proven on Windows dashboard: "Login sebagai kyy_lock (admin)" with Logout. Fixes needed: dashboard login UI insertion, API .env loader, dashboard /auth/me fetch.
- Remaining production blocker: separate PostgreSQL server (PGlite embedded retained locally).
