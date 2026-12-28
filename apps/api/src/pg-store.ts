import { PGlite } from "@electric-sql/pglite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { Store } from "./store.js";
/** PostgreSQL persistence via PGlite (real Postgres engine, file-persisted locally; same SQL runs on a Postgres server via DATABASE_URL later).
 * Write-through: rows load into the guild-scoped Store at startup, every mutation is persisted. Data survives API restart. */
export class PgStore extends Store {
  private db: PGlite; private queue: Promise<unknown> = Promise.resolve();
  constructor(dir = process.env.AEGIS_PG_DIR ?? "./data/pglite") { super(); mkdirSync(dirname(dir), { recursive: true }); this.db = new PGlite(dir); }
  private persist(sql: string, params: unknown[]): void {
    this.queue = this.queue.then(() => this.db.query(sql, params as never[])).catch((e) => console.error(JSON.stringify({ level: "error", service: "api", msg: "pg persist failed", error: String(e) })));
  }
  async flush(): Promise<void> { await this.queue; }
  async init(): Promise<void> {
    await this.db.exec(`
      CREATE TABLE IF NOT EXISTS audit_logs (id text PRIMARY KEY, guild_id text NOT NULL, actor_id text NOT NULL, action text NOT NULL, risk_level int NOT NULL, outcome text NOT NULL, idempotency_key text, created_at timestamptz NOT NULL DEFAULT now());
      CREATE UNIQUE INDEX IF NOT EXISTS audit_idem ON audit_logs(guild_id, idempotency_key) WHERE idempotency_key IS NOT NULL;
      CREATE INDEX IF NOT EXISTS audit_guild_time ON audit_logs(guild_id, created_at);
      CREATE TABLE IF NOT EXISTS approvals (id text PRIMARY KEY, guild_id text NOT NULL, requester_id text NOT NULL, action text NOT NULL, status text NOT NULL DEFAULT 'pending', expires_at timestamptz NOT NULL, external_id text, target_id text);
      CREATE UNIQUE INDEX IF NOT EXISTS approvals_external ON approvals(guild_id, external_id) WHERE external_id IS NOT NULL;
      CREATE INDEX IF NOT EXISTS approvals_guild_status ON approvals(guild_id, status, expires_at);
      CREATE TABLE IF NOT EXISTS knowledge_documents (id text PRIMARY KEY, guild_id text NOT NULL, title text NOT NULL, body text NOT NULL, tags text[] NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now());
      CREATE INDEX IF NOT EXISTS knowledge_guild ON knowledge_documents(guild_id);
      CREATE TABLE IF NOT EXISTS server_settings (guild_id text PRIMARY KEY, kill_switch boolean NOT NULL DEFAULT false, locale text NOT NULL DEFAULT 'id');
      CREATE TABLE IF NOT EXISTS sessions (id text PRIMARY KEY, discord_id text NOT NULL, username text NOT NULL, role text NOT NULL, expires_at timestamptz NOT NULL, revoked boolean NOT NULL DEFAULT false);
    `);
    const audit = await this.db.query<{ id: string; guild_id: string; actor_id: string; action: string; risk_level: number; outcome: string; idempotency_key: string | null; created_at: string }>("SELECT * FROM audit_logs ORDER BY created_at");
    this.audit = audit.rows.map((r) => ({ id: r.id, guildId: r.guild_id, actorId: r.actor_id, action: r.action, riskLevel: r.risk_level, outcome: r.outcome, at: new Date(r.created_at).toISOString(), ...(r.idempotency_key ? { idempotencyKey: r.idempotency_key } : {}) }));
    const approvals = await this.db.query<{ id: string; guild_id: string; requester_id: string; action: string; status: "pending"|"approved"|"rejected"; expires_at: string; external_id: string | null; target_id: string | null }>("SELECT * FROM approvals");
    this.approvals = approvals.rows.map((r) => ({ id: r.id, guildId: r.guild_id, requesterId: r.requester_id, action: r.action, status: r.status, expiresAt: new Date(r.expires_at).toISOString(), ...(r.external_id ? { externalId: r.external_id } : {}), ...(r.target_id ? { targetId: r.target_id } : {}) }));
    const knowledge = await this.db.query<{ id: string; guild_id: string; title: string; body: string; tags: string[]; created_at: string }>("SELECT * FROM knowledge_documents");
    this.knowledge = knowledge.rows.map((r) => ({ id: r.id, guildId: r.guild_id, title: r.title, body: r.body, tags: r.tags ?? [], at: new Date(r.created_at).toISOString() }));
    const settings = await this.db.query<{ kill_switch: boolean }>("SELECT kill_switch FROM server_settings WHERE guild_id='global'");
    this.killSwitch = settings.rows[0]?.kill_switch ?? false;
  }
  override addAudit(r: Parameters<Store["addAudit"]>[0]) {
    const before = this.audit.length; const row = super.addAudit(r);
    if (this.audit.length > before) this.persist("INSERT INTO audit_logs(id,guild_id,actor_id,action,risk_level,outcome,idempotency_key,created_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT DO NOTHING",
      [row.id, row.guildId, row.actorId, row.action, row.riskLevel, row.outcome, row.idempotencyKey ?? null, row.at]);
    return row;
  }
  override addApproval(r: Parameters<Store["addApproval"]>[0]) {
    const before = this.approvals.length; const row = super.addApproval(r);
    if (this.approvals.length > before) this.persist("INSERT INTO approvals(id,guild_id,requester_id,action,status,expires_at,external_id,target_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT DO NOTHING",
      [row.id, row.guildId, row.requesterId, row.action, row.status, row.expiresAt, row.externalId ?? null, row.targetId ?? null]);
    return row;
  }
  override decideApproval(guildId: string, id: string, approverId: string, approve: boolean) {
    const row = super.decideApproval(guildId, id, approverId, approve);
    this.persist("UPDATE approvals SET status=$1 WHERE id=$2 AND guild_id=$3", [row.status, row.id, guildId]);
    return row;
  }
  override addKnowledge(r: Parameters<Store["addKnowledge"]>[0]) {
    const row = super.addKnowledge(r);
    this.persist("INSERT INTO knowledge_documents(id,guild_id,title,body,tags,created_at) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING",
      [row.id, row.guildId, row.title, row.body, row.tags, row.at]);
    return row;
  }
  setKillSwitch(on: boolean): void {
    this.killSwitch = on;
    this.persist("INSERT INTO server_settings(guild_id,kill_switch) VALUES('global',$1) ON CONFLICT(guild_id) DO UPDATE SET kill_switch=$1", [on]);
  }
  async saveSession(s: { id: string; discordId: string; username: string; role: string; expiresAt: string }): Promise<void> {
    await this.db.query("INSERT INTO sessions(id,discord_id,username,role,expires_at) VALUES($1,$2,$3,$4,$5)", [s.id, s.discordId, s.username, s.role, s.expiresAt]);
  }
  async getSession(id: string): Promise<{ discordId: string; username: string; role: string; expiresAt: string; revoked: boolean } | undefined> {
    const r = await this.db.query<{ discord_id: string; username: string; role: string; expires_at: string; revoked: boolean }>("SELECT * FROM sessions WHERE id=$1", [id]);
    const row = r.rows[0]; if (!row) return undefined;
    return { discordId: row.discord_id, username: row.username, role: row.role, expiresAt: new Date(row.expires_at).toISOString(), revoked: row.revoked };
  }
  async revokeSession(id: string): Promise<void> { await this.db.query("UPDATE sessions SET revoked=true WHERE id=$1", [id]); }
  async close(): Promise<void> { await this.flush(); await this.db.close(); }
}
