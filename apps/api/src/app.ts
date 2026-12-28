import "reflect-metadata";
import { Body, Controller, Get, Headers, Module, Param, Post, Query, UnauthorizedException } from "@nestjs/common";
import { z } from "zod";
import { store } from "./store.js";
function requireKey(key: string | undefined): void {
  const expected = process.env.AEGIS_API_KEY;
  if (expected && key !== expected) throw new UnauthorizedException("invalid api key");
}
@Controller()
export class AppController {
  @Get("health") health() { return { status: "ok", killSwitch: store.killSwitch, db: process.env.DATABASE_URL ? "postgres-configured" : "in-memory" }; }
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
    const input = z.object({ userTag: z.string().min(1), pingMs: z.number().min(0).max(60000) }).parse(body);
    return store.heartbeat({ guildId, ...input });
  }
  @Get("guilds/:guildId/bot/status") botStatus(@Param("guildId") guildId: string, @Headers("x-aegis-key") key?: string) { requireKey(key); return store.botStatus(guildId); }
  @Get("guilds/:guildId/alerts") alerts(@Param("guildId") guildId: string, @Headers("x-aegis-key") key?: string) { requireKey(key); return store.listAlerts(guildId); }
  @Post("kill-switch") killSwitch(@Body() body: unknown, @Headers("x-aegis-key") key?: string) {
    requireKey(key);
    store.killSwitch = z.object({ on: z.boolean() }).parse(body).on;
    return { killSwitch: store.killSwitch };
  }
}
@Module({ controllers: [AppController] })
export class AppModule {}
