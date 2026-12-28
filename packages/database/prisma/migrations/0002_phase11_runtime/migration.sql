-- Phase 11 runtime tables (guild-scoped, idempotent events, sessions)
CREATE TABLE IF NOT EXISTS audit_logs (id text PRIMARY KEY, guild_id text NOT NULL, actor_id text NOT NULL, action text NOT NULL, risk_level int NOT NULL, outcome text NOT NULL, idempotency_key text, created_at timestamptz NOT NULL DEFAULT now());
CREATE UNIQUE INDEX IF NOT EXISTS audit_idem ON audit_logs(guild_id, idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS audit_guild_time ON audit_logs(guild_id, created_at);
CREATE TABLE IF NOT EXISTS approvals (id text PRIMARY KEY, guild_id text NOT NULL, requester_id text NOT NULL, action text NOT NULL, status text NOT NULL DEFAULT 'pending', expires_at timestamptz NOT NULL, external_id text, target_id text);
CREATE UNIQUE INDEX IF NOT EXISTS approvals_external ON approvals(guild_id, external_id) WHERE external_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS approvals_guild_status ON approvals(guild_id, status, expires_at);
CREATE TABLE IF NOT EXISTS knowledge_documents (id text PRIMARY KEY, guild_id text NOT NULL, title text NOT NULL, body text NOT NULL, tags text[] NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS server_settings (guild_id text PRIMARY KEY, kill_switch boolean NOT NULL DEFAULT false, locale text NOT NULL DEFAULT 'id');
CREATE TABLE IF NOT EXISTS sessions (id text PRIMARY KEY, discord_id text NOT NULL, username text NOT NULL, role text NOT NULL, expires_at timestamptz NOT NULL, revoked boolean NOT NULL DEFAULT false);
