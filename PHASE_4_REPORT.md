# PHASE_4_REPORT — AI Engine (2026-12-28)
Status: selesai lokal dengan mock provider; OpenAI nyata menunggu OPENAI_API_KEY Bent (jangan lewat chat, isi .env di Windows/VPS).
## Dibangun (packages/ai-engine)
- Provider abstraction: OpenAiPlanProvider (openai 7.82.1 ter-pin, JSON mode, output divalidasi Zod PlanSchema) dan MockPlanProvider deterministik ID/EN untuk offline/test.
- Plan terstruktur: langkah aksi dotted-name, maks 8 langkah, reason; aksi invalid ditolak schema.
- Model routing: instruksi berisiko/panjang -> tier strong, sisanya small; model dari env OPENAI_MODEL_SMALL/STRONG.
- Budget token per guild (BudgetTracker) + estimasi biaya USD per tier (harga konfigurasi, cek ulang tarif vendor sebelum kunci budget).
- Injection defense: instruksi yang mirip prompt-injection diblokir sebelum provider.
- Setiap langkah plan dievaluasi PolicyEngine: read/create allow, ban/kick approval_required. AI tidak bisa approve sendiri.
## Terverifikasi
Build strict ✅ lint+secret ✅ test 24/24 ✅ (plan ID, ban approval, create channel, injection, budget per guild, routing/cost, schema, no-key refusal).
## Belum
Panggilan OpenAI nyata (butuh API key + biaya, persetujuan Bent), eksekusi plan ke Discord (Phase 5 vertical slice: /aegis ask + satu write low-risk), specialized agents (setelah slice terbukti).
