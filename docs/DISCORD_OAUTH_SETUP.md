# Discord OAuth2 Setup (Dashboard)
Scope: identify saja.
1. Discord Developer Portal -> aplikasi AEGIS AI (Dev) -> OAuth2.
2. Tambahkan Redirect URI persis: http://localhost:3001/auth/discord/callback
3. Salin Client Secret ke .env lokal (JANGAN lewat chat): DISCORD_CLIENT_SECRET=...
4. Isi .env: AEGIS_ADMIN_DISCORD_IDS=<discord id Bent>, AEGIS_SESSION_SECRET=<acak panjang>, DISCORD_CLIENT_ID=1586862756324180211
5. Restart API, buka dashboard, klik Login dengan Discord.
Keamanan: state OAuth divalidasi (anti login CSRF), allowlist di backend, session httpOnly 8 jam, logout mencabut session, CSRF untuk aksi browser.
