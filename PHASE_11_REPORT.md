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
