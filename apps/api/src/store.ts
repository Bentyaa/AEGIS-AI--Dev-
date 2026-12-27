import { randomUUID } from "node:crypto";
export interface AuditRow { id: string; guildId: string; actorId: string; action: string; riskLevel: number; outcome: string; at: string }
export interface ApprovalRow { id: string; guildId: string; requesterId: string; action: string; status: "pending"|"approved"|"rejected"; expiresAt: string }
/** Phase 3 store: in-memory default; Prisma/Postgres takes over when DATABASE_URL + generated client are available (engine download blocked in Muse workspace, works on Windows/VPS). Every query is guild-scoped. */
export class Store {
  audit: AuditRow[] = []; approvals: ApprovalRow[] = []; killSwitch = false;
  addAudit(r: Omit<AuditRow,"id"|"at">): AuditRow { const row={...r,id:randomUUID(),at:new Date().toISOString()}; this.audit.push(row); return row; }
  listAudit(guildId: string): AuditRow[] { return this.audit.filter((a)=>a.guildId===guildId); }
  addApproval(r: Omit<ApprovalRow,"id"|"status">): ApprovalRow { const row={...r,id:randomUUID(),status:"pending" as const}; this.approvals.push(row); return row; }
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
export const store = new Store();
