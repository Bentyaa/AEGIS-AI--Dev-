# DEPENDENCY_DECISIONS (Phase 1, 2026-12-28)
Terinstal & ter-pin exact di lockfile: typescript 7.1.2, @types/node 24.19.5, zod 4.6.7. Hanya itu — framework belum diinstal agar foundation ringan dan terverifikasi dulu.
- Prisma: pasangan kompatibel terverifikasi ada di registry: prisma 7.10.1 + @prisma/client 7.10.1 (BUKAN latest 8.0.1 yang tidak sejajar). Diinstal Phase 3.
- Direncanakan, versi dicek ulang saat fasenya: discord.js 14.29.0 (Phase 2), @nestjs/core 12.7.6 (Phase 3), next 16.5.3 + tailwindcss 4.3.5 (Phase 8), bullmq 6.9.3 (Phase 7/worker), openai 7.82.1 (Phase 4).
- Test pakai node:test bawaan, lint = tsc strict + secret scan; ESLint/Vitest ditunda sampai kebutuhan nyata (hemat RAM/dependensi).
