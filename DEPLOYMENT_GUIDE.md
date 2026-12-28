# Deployment Guide
1. cp .env.example .env; fill secrets locally only.
2. npm run validate:env; npm run build:all
3. Terminals: npm run start:api | npm run start:dashboard | npm run start:bot (or deploy/start-linux.sh / start-windows.ps1)
4. Verify /health, /health/ready, dashboard login, /aegis status in AEGIS Dev.
Rollback: stop processes, git checkout previous commit, restore backup copy (never overwrite original without Bent permission), rebuild.
No paid VPS/cloud authorized; EVOSTATE deployment separate explicit instruction.
