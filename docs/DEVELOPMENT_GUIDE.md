# DEVELOPMENT_GUIDE
- Node >=24 <25, npm >=10. `npm install` sekali di root (workspaces).
- Build: `npm run build` (tsc -b, incremental). Test: `npm test` (node:test, tanpa framework tambahan). Lint: `npm run lint` (typecheck + secret scan).
- Jangan jalankan semua app bersamaan (RAM 7.8GiB). `npm run dev:bot` / `dev:api` satu-satu; keduanya belum connect ke Discord/DB di Phase 1.
- .env dari .env.example, placeholder saja di repo. Token/key tidak pernah lewat chat/log.
- Tambah package: folder + package.json @aegis/* + tsconfig references, daftarkan di tsconfig.json root.
