# Backup & Restore (PGlite lokal)
Backup: matikan API, salin folder data/pglite ke lokasi backup bertanggal. Jangan menyalin saat API menulis.
Restore uji: salin backup ke folder terpisah, jalankan API dengan AEGIS_PG_DIR=<folder restore>, verifikasi /health, audit, approvals, analytics. Jangan menimpa data asli tanpa izin Bent.
Server Postgres nanti: pg_dump / pg_restore dengan DATABASE_URL.
