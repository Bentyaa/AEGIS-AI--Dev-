import "reflect-metadata";
import { Body, Controller, ForbiddenException, Get, Headers, Module, Param, Post, Query, Req, Res, UnauthorizedException } from "@nestjs/common";
import { z } from "zod";
import { PgStore } from "./pg-store.js";
import { csrfToken, discordAuthorizeUrl, newSessionId, roleFor, sessionCookie, signSessionId, verifySessionCookie } from "./auth.js";
export const store = new PgStore();
function requireKey(key: string | undefined): void {
  const expected = process.env.AEGIS_API_KEY;
  if (expected && key !== expected) throw new UnauthorizedException("invalid api key");
}
function cookie(req: { headers: Record<string, string | undefined> }, name: string): string | undefined {
  return req.headers.cookie?.split(";").map((c) => c.trim()).find((c) => c.startsWith(name + "="))?.slice(name.length + 1);
}
async function sessionUser(req: { headers: Record<string, string | undefined> }) {
  const id = verifySessionCookie(cookie(req, "aegis_session")); if (!id) return undefined;
  const s = await store.getSession(id);
  if (!s || s.revoked || new Date(s.expiresAt).getTime() < Date.now()) return undefined;
  return { id, ...s };
}
/** Reads: service key (bot) OR logged-in dashboard session. Writes from browser: admin session + CSRF. */
async function requireRead(key: string | undefined, req: { headers: Record<string, string | undefined> }): Promise<void> {
  const expected = process.env.AEGIS_API_KEY;
  if (!expected || key === expected) return;
  if (await sessionUser(req)) return;
  throw new UnauthorizedException("login required");
}
@Controller()
export class AppController {
  @Get("health") health() { return { status: "ok", killSwitch: store.killSwitch, db: process.env.DATABASE_URL ? "postgres-configured" : "postgres-pglite", uptimeSec: Math.round(process.uptime()) }; }
  @Get("health/live") live() { return { status: "alive" }; }
  @Get("health/ready") ready() { return { status: "ready", db: process.env.DATABASE_URL ? "postgres-configured" : "postgres-pglite" }; }
  @Get("config/status") configStatus() { const has=(k:string)=>!!process.env[k]; return { oauth: has("DISCORD_CLIENT_SECRET"), apiKey: has("AEGIS_API_KEY"), ai: has("OPENAI_API_KEY"), aiBaseUrl: process.env.OPENAI_BASE_URL ?? "openai-default", modelSmall: process.env.OPENAI_MODEL_SMALL ?? "default", modelStrong: process.env.OPENAI_MODEL_STRONG ?? "default", databaseUrl: has("DATABASE_URL") }; }
  @Get("guilds/:guildId/audit") audit(@Param("guildId") guildId: string, @Headers("x-aegis-key") key?: string) { requireKey(key); return store.listAudit(guildId); }
  @Post("guilds/:guildId/audit") addAudit(@Param("guildId") guildId: string, @Body() body: unknown, @Headers("x-aegis-key") key?: string) {
    requireKey(key);
    const input = z.object({ actorId: z.string().min(1), action: z.string().min(1), riskLevel: z.number().int().min(0).max(3), outcome: z.string().min(1), idempotencyKey: z.string().min(8).max(128).optional() }).parse(body);
    return store.addAudit({ guildId, actorId: input.actorId, action: input.action, riskLevel: input.riskLevel, outcome: input.outcome, ...(input.idempotencyKey ? { idempotencyKey: input.idempotencyKey } : {}) });
  }
  @Get("guilds/:guildId/approvals") approvals(@Param("guildId") guildId: string, @Headers("x-aegis-key") key?: string) { requireKey(key); return store.listApprovals(guildId); }
  @Post("guilds/:guildId/approvals") addApproval(@Param("guildId") guildId: string, @Body() body: unknown, @Headers("x-aegis-key") key?: string) {
    requireKey(key);
    const input = z.object({ requesterId: z.string().min(1), action: z.string().min(1), ttlMs: z.number().int().positive().max(3600000).default(300000), externalId: z.string().min(1).max(128).optional(), targetId: z.string().min(1).optional() }).parse(body);
    return store.addApproval({ guildId, requesterId: input.requesterId, action: input.action, expiresAt: new Date(Date.now()+input.ttlMs).toISOString(), ...(input.externalId?{externalId:input.externalId}:{}), ...(input.targetId?{targetId:input.targetId}:{}) });
  }
  @Post("guilds/:guildId/approvals/:id/decide") decide(@Param("guildId") guildId: string, @Param("id") id: string, @Body() body: unknown, @Headers("x-aegis-key") key?: string) {
    requireKey(key);
    const input = z.object({ approverId: z.string().min(1), approve: z.boolean() }).parse(body);
    return store.decideApproval(guildId, id, input.approverId, input.approve);
  }
  @Post("guilds/:guildId/knowledge") addKnowledge(@Param("guildId") guildId: string, @Body() body: unknown, @Headers("x-aegis-key") key?: string) {
    requireKey(key);
    const input = z.object({ title: z.string().min(1).max(200), body: z.string().min(1).max(20000), tags: z.array(z.string().max(40)).max(20).default([]) }).parse(body);
    return store.addKnowledge({ guildId, ...input });
  }
  @Get("guilds/:guildId/knowledge/search") searchKnowledge(@Param("guildId") guildId: string, @Query("q") q: string, @Headers("x-aegis-key") key?: string) {
    requireKey(key); return store.searchKnowledge(guildId, q ?? "");
  }
  @Get("guilds/:guildId/analytics") analytics(@Param("guildId") guildId: string, @Headers("x-aegis-key") key?: string) {
    requireKey(key); return store.analytics(guildId);
  }
  @Post("guilds/:guildId/approvals/external/:externalId/decide") decideExternal(@Param("guildId") guildId: string, @Param("externalId") externalId: string, @Body() body: unknown, @Headers("x-aegis-key") key?: string) {
    requireKey(key);
    const input = z.object({ approverId: z.string().min(1), approve: z.boolean() }).parse(body);
    return store.decideByExternalId(guildId, externalId, input.approverId, input.approve);
  }
  @Post("guilds/:guildId/bot/heartbeat") heartbeat(@Param("guildId") guildId: string, @Body() body: unknown, @Headers("x-aegis-key") key?: string) {
    requireKey(key);
    const input = z.object({ userTag: z.string().min(1), pingMs: z.number().min(0).max(60000),
      snapshot: z.object({ name: z.string().max(200), memberCount: z.number().int().min(0),
        channels: z.array(z.object({ id: z.string(), name: z.string().max(200), type: z.number() })).max(200),
        roles: z.array(z.object({ id: z.string(), name: z.string().max(200), position: z.number() })).max(200) }).optional() }).parse(body);
    return store.heartbeat({ guildId, userTag: input.userTag, pingMs: input.pingMs, ...(input.snapshot?{snapshot:input.snapshot}:{}) });
  }
  @Get("guilds/:guildId/bot/status") botStatus(@Param("guildId") guildId: string, @Headers("x-aegis-key") key?: string) { requireKey(key); return store.botStatus(guildId); }
  @Get("guilds/:guildId/alerts") alerts(@Param("guildId") guildId: string, @Headers("x-aegis-key") key?: string) { requireKey(key); return store.listAlerts(guildId); }
  @Get("auth/discord") authDiscord(@Res() res: { redirect: (url: string) => void; setHeader: (n: string, v: string) => void }) {
    if (!process.env.DISCORD_CLIENT_SECRET) { res.redirect("http://localhost:3000/?auth=not-configured"); return; }
    const state = newSessionId();
    res.setHeader("Set-Cookie", `aegis_oauth_state=${signSessionId(state)}; HttpOnly; Path=/auth; Max-Age=600; SameSite=Lax`);
    res.redirect(discordAuthorizeUrl(state));
  }
  @Get("auth/discord/callback") async authCallback(@Query("code") code: string, @Query("state") state: string, @Req() req: { headers: Record<string, string | undefined> }, @Res() res: { redirect: (url: string) => void; setHeader: (n: string, v: string) => void }) {
    if (!state || verifySessionCookie(cookie(req, "aegis_oauth_state")) !== state) { res.redirect("http://localhost:3000/?auth=state-mismatch"); return; }
    const tokenRes = await fetch("https://discord.com/api/oauth2/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: process.env.DISCORD_CLIENT_ID ?? "", client_secret: process.env.DISCORD_CLIENT_SECRET ?? "", grant_type: "authorization_code", code: code ?? "", redirect_uri: process.env.AEGIS_OAUTH_REDIRECT ?? "http://localhost:3001/auth/discord/callback" }) });
    if (!tokenRes.ok) { res.redirect("http://localhost:3000/?auth=failed"); return; }
    const token = (await tokenRes.json()) as { access_token: string };
    const me = (await (await fetch("https://discord.com/api/users/@me", { headers: { authorization: "Bearer " + token.access_token } })).json()) as { id: string; username: string };
    const role = roleFor(me.id);
    if (!role) { res.redirect("http://localhost:3000/?auth=forbidden"); return; }
    const id = newSessionId(); const maxAge = 8 * 3600;
    await store.saveSession({ id, discordId: me.id, username: me.username, role, expiresAt: new Date(Date.now() + maxAge * 1000).toISOString() });
    res.setHeader("Set-Cookie", sessionCookie(signSessionId(id), maxAge));
    res.redirect("http://localhost:3000/?auth=ok");
  }
  @Get("auth/me") async authMe(@Req() req: { headers: Record<string, string | undefined> }) {
    const user = await sessionUser(req);
    if (!user) throw new UnauthorizedException("not logged in");
    return { discordId: user.discordId, username: user.username, role: user.role, csrf: csrfToken(user.id) };
  }
  @Post("auth/logout") async authLogout(@Req() req: { headers: Record<string, string | undefined> }, @Res() res: { setHeader: (n: string, v: string) => void; json: (b: unknown) => void }) {
    const id = verifySessionCookie(cookie(req, "aegis_session"));
    if (id) await store.revokeSession(id);
    res.setHeader("Set-Cookie", sessionCookie("", 0));
    res.json({ ok: true });
  }
  @Post("kill-switch") async killSwitch(@Body() body: unknown, @Headers("x-aegis-key") key: string | undefined, @Headers("x-csrf-token") csrf: string | undefined, @Req() req: { headers: Record<string, string | undefined> }) {
    const expected = process.env.AEGIS_API_KEY;
    if (!expected || key !== expected) {
      const user = await sessionUser(req);
      if (!user) throw new UnauthorizedException("login required");
      if (user.role !== "admin") throw new ForbiddenException("admin only");
      if (csrf !== csrfToken(user.id)) throw new ForbiddenException("csrf");
    }
    store.setKillSwitch(z.object({ on: z.boolean() }).parse(body).on);
    return { killSwitch: store.killSwitch };
  }
}
@Module({ controllers: [AppController] })
export class AppModule {}
