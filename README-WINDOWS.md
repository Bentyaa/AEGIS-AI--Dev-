# AEGIS AI — Uji Bot di Windows
Syarat: Node.js 24 terinstal (cek `node -v`).
1. Reset Token dulu di Developer Portal (token lama pernah lewat chat, jangan dipakai): https://discord.com/developers/applications/1586862756324180211/bot
2. Ekstrak zip, buka PowerShell di folder hasil ekstrak.
3. Jalankan: `powershell -ExecutionPolicy Bypass -File .\run-bot.ps1`
4. Script install dependensi (sekali), build, lalu minta token baru secara tersembunyi (tidak disimpan).
5. Tunggu log "ready". Bot AEGIS AI (Dev) harus online di server AEGIS Dev.
6. Di Discord server AEGIS Dev, uji: /aegis status, /aegis server, /aegis channels. Screenshot hasilnya kirim ke Muse.
7. Stop bot: Ctrl+C di PowerShell.
Jangan masukkan bot ke EVOSTATE pada tahap ini.

## Uji Phase 5 (/aegis ask)
Bot butuh permission Manage Channels untuk buat channel. Di server AEGIS Dev: Server Settings -> Roles -> role AEGIS AI (Dev) -> nyalakan Manage Channels. Jangan beri Administrator.
Lalu jalankan bot seperti biasa dan uji di #general AEGIS Dev:
- /aegis ask instruction:tampilkan daftar channel
- /aegis ask instruction:buat channel pengumuman
- /aegis ask instruction:ban member itu  (harus dijawab butuh approval, tidak dieksekusi)
Screenshot tiga hasilnya kirim ke Muse.
