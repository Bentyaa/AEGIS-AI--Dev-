# AEGIS AI — Autonomous Discord Server Manager

Modular monolith, npm workspaces, Node 24, TypeScript strict. Vertical slice first: orchestrator → policy → approval → audit.

```bash
npm install
npm run build
npm test
npm run lint
```

Phase 1 = foundation only. No Discord connection, no Docker/Postgres/Redis yet. EVOSTATE is production and must never be used for testing; use a dedicated dev guild. See PHASE_1_REPORT.md and docs/.
