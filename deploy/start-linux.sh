#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
node scripts/validate-env.mjs || true
npm ci --omit=dev 2>/dev/null || npm install
npm run build
npm run build:dashboard
echo "Jalankan terpisah: node apps/api/dist/index.js | npm run start --workspace @aegis/dashboard | node apps/discord-bot/dist/index.js"
