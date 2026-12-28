# Operations Runbook
Health: GET /health, /health/ready, /config/status. Kill switch via dashboard (admin+CSRF) or API key.
Backup: stop API, npm run backup, verify copy starts on separate port/dir. Restore: point AEGIS_PG_DIR at copy, verify audit/analytics.
Incident: enable kill switch, check audit/alerts, revoke sessions via logout/DB, rotate secrets only with Bent approval.
