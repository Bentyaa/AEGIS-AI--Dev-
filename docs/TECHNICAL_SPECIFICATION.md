# TECHNICAL_SPECIFICATION — AEGIS AI
Stack terverifikasi 2026-12-28 (npm): Node 24.22.1 ada; discord.js 14.29.0; openai 7.82.1 (Responses API + function calling, strict schema); @nestjs/core 12.7.6; next 16.5.3; bullmq 6.9.3; zod 4.6.7; tailwindcss 4.3.5. Prisma: uji pasangan prisma/@prisma/client yang sejajar (latest tidak sejajar: 8.0.1 vs 7.10.1). TypeScript: 7.1.2 terbaru, fallback 6.x bila toolchain Nest/Next belum mendukung — dibuktikan build Phase 1, bukan asumsi.

Fitur per domain sesuai master prompt §5 (server/role/member/moderation/security/knowledge), semua lewat tool tervalidasi; tidak ada jalur AI langsung ke Discord API.
DB (Postgres+Prisma): users, servers, server_settings, agent_configs/sessions/tasks/tool_calls, discord_members/channels/roles, moderation_cases/evidence, approvals, security_events, automation_rules, knowledge_documents, audit_logs, usage_metrics. Semua tabel guild-scoped, index guild_id+created_at, FK, transaksi untuk approval+eksekusi.
Monitoring: Gateway events; spam/raid rule deterministik + Redis rate tracking dulu, AI hanya untuk analisis kontekstual. Jangan kirim semua pesan ke model.
Token: routing model kecil (klasifikasi/FAQ) vs kuat (perencanaan), ringkasan konteks, cache knowledge, dedup request, catat input/output token, budget harian/bulanan per guild.
Dashboard 16 halaman dibangun bertahap; data mock hanya berlabel demo. Auth: Discord OAuth2, session aman, server selection hanya guild yang user berwenang.
.env.example placeholder saja: DISCORD_TOKEN, DISCORD_CLIENT_ID/SECRET, OPENAI_API_KEY, DATABASE_URL, REDIS_URL, SESSION_SECRET.
Acceptance tiap fase: build+test hijau, bukti nyata (output/screenshot server dev), bukan klaim.
