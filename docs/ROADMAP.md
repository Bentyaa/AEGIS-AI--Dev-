# ROADMAP — AEGIS AI
Phase 0 ✅ · Phase 1 Foundation ✅ (2026-12-28). Strategi vertical slice disetujui Bent; agent spesialis setelah slice terbukti. Berikutnya hanya setelah persetujuan Bent per fase.
1 Foundation ✅: monorepo, strict TS, lint/test, .env.example, Docker compose Postgres+Redis (bila dipilih), CI lokal. AC: build kosong hijau.
2 Bot core: login gateway server dev, slash /ping /server-info read-only. AC: bukti di server dev.
3 Backend+DB: Nest, Prisma schema inti, auth Discord OAuth, guild isolation. AC: test isolasi.
4 AI engine: orchestrator, provider abstraction, tool read-only, budget+kill switch. AC: tanya-jawab ID/EN berbasis data nyata server dev.
5 Management tools: channel/role CRUD dengan policy+approval. AC: buat kategori+channel via AI di server dev.
6 Moderation+security: warn/timeout/kick/ban berapproval, history. AC: approval expiry/reuse ditolak.
7 Monitoring otonom: spam/raid rules Redis, alert. AC: simulasi spam terdeteksi tanpa AI per pesan.
8 Dashboard: overview, AI assistant, approval center, audit, kill switch dulu; 16 halaman menyusul. AC: login+approval nyata dari web.
9 Knowledge+analytics. 10 Integrasi. 11 Security/perf test (injection, escalation, isolation, load). 12 Deploy VPS+QA final.
Estimasi kasar kerja efektif: slice Phase1-5 ±2-3 minggu, produk penuh master prompt ±2-4 bulan. Bukan janji tanggal.
