# ARCHITECTURE — AEGIS AI
Modular monolith, monorepo npm/pnpm workspaces (keputusan Phase 1), strict TypeScript, tanpa microservices.

```
apps/discord-bot   Gateway discord.js, slash commands, event monitoring
apps/api           NestJS: auth, guild isolation, approvals, audit, websocket, worker BullMQ
apps/dashboard     Next.js + Tailwind, dark SaaS
packages/ai-engine        Orchestrator + 6 agent, provider abstraction (OpenAI Responses + function calling)
packages/policy-engine    Risk Level 0-3, approval binding/expiry, kill switch, budget
packages/discord-integration  Tool implementations tervalidasi Zod (satu-satunya jalur aksi Discord)
packages/database         Prisma schema/migrations, guild-scoped repositories
packages/shared           Types, errors, i18n ID/EN
packages/security         Authz, hierarchy check, prompt-injection guard, rate limit
packages/observability    OpenTelemetry, structured logs, metrics
infrastructure/docker|monitoring|migrations
```

Alur aksi: instruksi → orchestrator → rencana → policy check (level, izin aktor, hierarki role bot vs target, budget, kill switch) → approval bila Level 2/3 → tool Discord → verifikasi hasil (baca ulang) → audit log → jawaban ID/EN.
Bounded execution: maks tool calls/tugas, timeout, retry, token budget per tugas & per guild. AI tidak pernah approve aksinya sendiri. Instruksi di pesan member/dokumen = data, bukan perintah.
Proses deploy terpisah: bot, api+worker, dashboard; Postgres + Redis bersama. Sharding hanya bila >2.500 guild (tidak relevan awal).

Phase 2: apps/discord-bot memakai discord.js 14.29.0, intent Guilds saja, slash /aegis status|server|channels terdaftar hanya ke dev guild, setiap interaksi lewat PolicyEngine (read-only L0) + guild isolation; snapshot/channel list di packages/discord-integration (struktural, teruji tanpa Discord). Reconnect ditangani discord.js + event shard disconnect/resume/reconnecting dilog.
