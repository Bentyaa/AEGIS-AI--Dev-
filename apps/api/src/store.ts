import { randomUUID } from "node:crypto";
export interface AuditRow { id: string; guildId: string; actorId: string; action: string; riskLevel: number; outcome: string; at: string; idempotencyKey?: string }
export interface ApprovalRow { id: string; guildId: string; requesterId: string; action: string; status: "pending"|"approved"|"rejected"; expiresAt: string; externalId?: string; targetId?: string }
export interface GuildSnapshot { name: string; memberCount: number; channels: Array<{id:string;name:string;type:number}>; roles: Array<{id:string;name:string;position:number}> }
export interface BotHeartbeat { guildId: string; userTag: string; pingMs: number; at: string; snapshot?: GuildSnapshot }
/** Phase 3 store: in-memory default; Prisma/Postgres takes over when DATABASE_URL + generated client are available (engine download blocked in Muse workspace, works on Windows/VPS). Every query is guild-scoped. */
export interface KnowledgeRow { id: string; guildId: string; title: string; body: string; tags: string[]; at: string }
export class Store {
  audit: AuditRow[] = []; approvals: ApprovalRow[] = []; knowledge: KnowledgeRow[] = []; killSwitch = false; heartbeats = new Map<string, BotHeartbeat>();
  addKnowledge(r: Omit<KnowledgeRow,"id"|"at">): KnowledgeRow { const row={...r,id:randomUUID(),at:new Date().toISOString()}; this.knowledge.push(row); return row; }
  searchKnowledge(guildId: string, query: string): Array<KnowledgeRow & { score: number }> {
    const terms = query.toLowerCase().split(/\W+/).filter(Boolean);
    return this.knowledge.filter((k)=>k.guildId===guildId)
      .map((k)=>({ ...k, score: terms.reduce((n,t)=>n + (k.title.toLowerCase().includes(t)?3:0) + (k.tags.some((tag)=>tag.toLowerCase()===t)?2:0) + (k.body.toLowerCase().includes(t)?1:0), 0) }))
      .filter((k)=>k.score>0).sort((a,b)=>b.score-a.score).slice(0,10);
  }
  analytics(guildId: string) {
    const audit = this.listAudit(guildId); const approvals = this.listApprovals(guildId);
    const byAction: Record<string, number> = {}; const byRisk: Record<string, number> = {};
    for (const a of audit) { byAction[a.action]=(byAction[a.action]??0)+1; byRisk[String(a.riskLevel)]=(byRisk[String(a.riskLevel)]??0)+1; }
    return { guildId, auditTotal: audit.length, byAction, byRisk,
      approvals: { pending: approvals.filter((a)=>a.status==="pending").length, approved: approvals.filter((a)=>a.status==="approved").length, rejected: approvals.filter((a)=>a.status==="rejected").length },
      knowledgeDocs: this.knowledge.filter((k)=>k.guildId===guildId).length, killSwitch: this.killSwitch };
  }
  addAudit(r: Omit<AuditRow,"id"|"at">): AuditRow {
    if (r.idempotencyKey) { const dup=this.audit.find((a)=>a.guildId===r.guildId && a.idempotencyKey===r.idempotencyKey); if (dup) return dup; }
    const row={...r,id:randomUUID(),at:new Date().toISOString()}; this.audit.push(row); return row;
  }
  heartbeat(h: Omit<BotHeartbeat,"at">): BotHeartbeat { const row={...h,at:new Date().toISOString()}; this.heartbeats.set(h.guildId,row); return row; }
  botStatus(guildId: string) { const h=this.heartbeats.get(guildId); const online=!!h && Date.now()-new Date(h.at).getTime()<30000; return { guildId, online, ...(h??{}), killSwitch: this.killSwitch }; }
  listAlerts(guildId: string): AuditRow[] { return this.listAudit(guildId).filter((a)=>a.action.startsWith("monitor.")); }
  listAudit(guildId: string): AuditRow[] { return this.audit.filter((a)=>a.guildId===guildId); }
  addApproval(r: Omit<ApprovalRow,"id"|"status">): ApprovalRow {
    if (r.externalId) { const dup=this.approvals.find((a)=>a.guildId===r.guildId && a.externalId===r.externalId); if (dup) return dup; }
    const row={...r,id:randomUUID(),status:"pending" as const}; this.approvals.push(row); return row;
  }
  decideByExternalId(guildId: string, externalId: string, approverId: string, approve: boolean): ApprovalRow {
    const a=this.approvals.find((x)=>x.guildId===guildId && x.externalId===externalId);
    if(!a) throw new Error("approval not found in guild");
    return this.decideApproval(guildId, a.id, approverId, approve);
  }
  listApprovals(guildId: string): ApprovalRow[] { return this.approvals.filter((a)=>a.guildId===guildId); }
  decideApproval(guildId: string, id: string, approverId: string, approve: boolean): ApprovalRow {
    const a=this.approvals.find((x)=>x.id===id && x.guildId===guildId);
    if(!a) throw new Error("approval not found in guild");
    if(a.status!=="pending") throw new Error("approval already decided");
    if(new Date(a.expiresAt).getTime()<Date.now()) throw new Error("approval expired");
    if(approve && approverId===a.requesterId) throw new Error("requester cannot approve own action");
    a.status=approve?"approved":"rejected"; return a;
  }
}

