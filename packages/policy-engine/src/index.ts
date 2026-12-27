import { createHash, randomUUID } from "node:crypto";
import { AegisError, type GuildId, type UserId } from "@aegis/shared";
import { riskForAction, type RiskLevel } from "@aegis/security";
export interface ActionRequest { guildId: GuildId; actorId: UserId; action: string; targetId?: string; params: Record<string, unknown> }
export type Decision = { kind: "allow"; risk: RiskLevel } | { kind: "approval_required"; risk: RiskLevel; approval: Approval } | { kind: "deny"; risk: RiskLevel; reason: string };
export interface Approval { id: string; hash: string; expiresAt: number; used: boolean }
export function actionHash(req: ActionRequest): string {
  return createHash("sha256").update(JSON.stringify([req.guildId, req.actorId, req.action, req.targetId ?? null, req.params])).digest("hex");
}
export class PolicyEngine {
  #killSwitch = false;
  #approvals = new Map<string, Approval>();
  constructor(private readonly opts: { approvalTtlMs?: number; now?: () => number } = {}) {}
  setKillSwitch(on: boolean): void { this.#killSwitch = on; }
  get killSwitch(): boolean { return this.#killSwitch; }
  evaluate(req: ActionRequest): Decision {
    const risk = riskForAction(req.action);
    if (this.#killSwitch && risk > 0) return { kind: "deny", risk, reason: "kill_switch_active" };
    if (risk >= 2) {
      const approval: Approval = { id: randomUUID(), hash: actionHash(req), expiresAt: (this.opts.now?.() ?? Date.now()) + (this.opts.approvalTtlMs ?? 5 * 60_000), used: false };
      this.#approvals.set(approval.id, approval);
      return { kind: "approval_required", risk, approval };
    }
    return { kind: "allow", risk };
  }
  /** Approval is bound to exact guild/actor/target/action/params, expires, single-use. AI cannot self-approve: approver must differ from requester. */
  consumeApproval(id: string, req: ActionRequest, approverId: UserId): void {
    const a = this.#approvals.get(id);
    if (!a) throw new AegisError("APPROVAL_NOT_FOUND", "approval not found");
    if (a.used) throw new AegisError("APPROVAL_USED", "approval already used");
    if ((this.opts.now?.() ?? Date.now()) > a.expiresAt) throw new AegisError("APPROVAL_EXPIRED", "approval expired");
    if (a.hash !== actionHash(req)) throw new AegisError("APPROVAL_MISMATCH", "approval does not match action");
    if (approverId === req.actorId && riskForAction(req.action) === 3) throw new AegisError("APPROVAL_SELF", "high-risk action cannot be self-approved");
    a.used = true;
  }
}
