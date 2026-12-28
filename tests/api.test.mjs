import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
process.env.AEGIS_API_KEY = "test-key";
const { NestFactory } = await import("@nestjs/core");
const { AppModule } = await import("../apps/api/dist/app.js");
let app, base;
before(async () => { app = await NestFactory.create(AppModule, { logger: false }); await app.listen(0); base = await app.getUrl(); });
after(async () => { await app.close(); });
const h = { "content-type": "application/json", "x-aegis-key": "test-key" };
test("health + auth", async () => {
  assert.equal((await (await fetch(base + "/health")).json()).status, "ok");
  assert.equal((await fetch(base + "/guilds/g1/audit")).status, 401);
});
test("audit guild isolation", async () => {
  await fetch(base + "/guilds/g1/audit", { method: "POST", headers: h, body: JSON.stringify({ actorId: "u1", action: "server.read", riskLevel: 0, outcome: "executed" }) });
  assert.equal((await (await fetch(base + "/guilds/g1/audit", { headers: h })).json()).length, 1);
  assert.equal((await (await fetch(base + "/guilds/g2/audit", { headers: h })).json()).length, 0);
});
test("approval flow: no self-approve, guild scoped", async () => {
  const a = await (await fetch(base + "/guilds/g1/approvals", { method: "POST", headers: h, body: JSON.stringify({ requesterId: "u1", action: "member.ban" }) })).json();
  const self = await fetch(`${base}/guilds/g1/approvals/${a.id}/decide`, { method: "POST", headers: h, body: JSON.stringify({ approverId: "u1", approve: true }) });
  assert.ok(self.status >= 400);
  const wrongGuild = await fetch(`${base}/guilds/g2/approvals/${a.id}/decide`, { method: "POST", headers: h, body: JSON.stringify({ approverId: "admin", approve: true }) });
  assert.ok(wrongGuild.status >= 400);
  const ok = await (await fetch(`${base}/guilds/g1/approvals/${a.id}/decide`, { method: "POST", headers: h, body: JSON.stringify({ approverId: "admin", approve: true }) })).json();
  assert.equal(ok.status, "approved");
});
test("kill switch toggle", async () => {
  const r = await (await fetch(base + "/kill-switch", { method: "POST", headers: h, body: JSON.stringify({ on: true }) })).json();
  assert.equal(r.killSwitch, true);
  await fetch(base + "/kill-switch", { method: "POST", headers: h, body: JSON.stringify({ on: false }) });
});
test("prisma migration SQL applies on real Postgres engine (PGlite)", async () => {
  const { PGlite } = await import("@electric-sql/pglite");
  const db = new PGlite();
  await db.exec(readFileSync("packages/database/prisma/migrations/0001_init/migration.sql", "utf8"));
  await db.query("INSERT INTO servers (id,\"guildId\",name) VALUES ('s1','g1','AEGIS Dev')");
  await db.query("INSERT INTO audit_logs (id,\"serverId\",action,\"riskLevel\",outcome) VALUES ('a1','s1','server.read',0,'executed')");
  const rows = (await db.query("SELECT action FROM audit_logs WHERE \"serverId\"='s1'")).rows;
  assert.equal(rows[0].action, "server.read");
  await assert.rejects(db.query("INSERT INTO audit_logs (id,\"serverId\",action,\"riskLevel\",outcome) VALUES ('a2','nope','x',0,'y')"));
  await db.close();
});
test("knowledge search ranking + analytics guild isolation", async () => {
  const { Store } = await import("../apps/api/dist/store.js");
  const s = new Store();
  s.addKnowledge({ guildId: "g1", title: "Aturan ban", body: "Ban butuh approval admin", tags: ["ban"] });
  s.addKnowledge({ guildId: "g2", title: "Aturan ban lain", body: "rahasia guild lain", tags: ["ban"] });
  s.addAudit({ guildId: "g1", actorId: "u1", action: "member.ban", riskLevel: 3, outcome: "approved" });
  const hits = s.searchKnowledge("g1", "ban approval");
  assert.equal(hits.length, 1); assert.ok(hits[0].score >= 5);
  const a = s.analytics("g1");
  assert.equal(a.auditTotal, 1); assert.equal(a.byAction["member.ban"], 1); assert.equal(a.knowledgeDocs, 1);
  assert.equal(s.analytics("g2").auditTotal, 0);
});
test("phase10 idempotency, approval sync, heartbeat, alerts", async () => {
  const { Store } = await import("../apps/api/dist/store.js");
  const s = new Store();
  const a1 = s.addAudit({ guildId: "g1", actorId: "u1", action: "monitor.message_flood", riskLevel: 1, outcome: "5 in 15s", idempotencyKey: "evt-12345678" });
  const a2 = s.addAudit({ guildId: "g1", actorId: "u1", action: "monitor.message_flood", riskLevel: 1, outcome: "5 in 15s", idempotencyKey: "evt-12345678" });
  assert.equal(a1.id, a2.id); assert.equal(s.listAudit("g1").length, 1);
  assert.equal(s.listAlerts("g1").length, 1); assert.equal(s.listAlerts("g2").length, 0);
  const ap = s.addApproval({ guildId: "g1", requesterId: "u1", action: "member.ban", externalId: "ext-1", targetId: "u9", expiresAt: new Date(Date.now()+300000).toISOString() });
  const apDup = s.addApproval({ guildId: "g1", requesterId: "u1", action: "member.ban", externalId: "ext-1", expiresAt: new Date(Date.now()+300000).toISOString() });
  assert.equal(ap.id, apDup.id);
  assert.throws(() => s.decideByExternalId("g1", "ext-1", "u1", true), /own action/);
  assert.equal(s.decideByExternalId("g1", "ext-1", "admin", false).status, "rejected");
  assert.throws(() => s.decideByExternalId("g1", "ext-1", "admin", true), /already decided/);
  s.heartbeat({ guildId: "g1", userTag: "AEGIS AI (Dev)#0244", pingMs: 42 });
  assert.equal(s.botStatus("g1").online, true); assert.equal(s.botStatus("g2").online, false);
});
