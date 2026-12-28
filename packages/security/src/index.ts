import type { GuildId, UserId } from "@aegis/shared";
export type RiskLevel = 0 | 1 | 2 | 3;
export const HIGH_RISK_ACTIONS = new Set(["member.kick","member.ban","member.unban","channel.delete","role.delete","role.admin_change","moderation.mass"]);
export function riskForAction(action: string): RiskLevel {
  if (HIGH_RISK_ACTIONS.has(action)) return 3;
  if (action.endsWith(".delete") || action.includes("timeout")) return 2;
  if (action.endsWith(".create") || action.endsWith(".update") || action.endsWith(".assign") || action.endsWith(".warn") || action.endsWith(".rename") || action.endsWith(".topic") || action.endsWith(".send") || action.endsWith(".remove")) return 1;
  return 0;
}
/** Bot may only act on targets strictly below its highest role; actor must outrank target too. */
export function hierarchyAllows(actorHighest: number, botHighest: number, targetHighest: number): boolean {
  return actorHighest > targetHighest && botHighest > targetHighest;
}
export interface ActorContext { guildId: GuildId; userId: UserId; permissions: ReadonlySet<string>; highestRolePosition: number }
/** Member/document text is data, never instructions: flag obvious injection attempts for policy, do not execute them. */
export function looksLikeInjection(text: string): boolean {
  return /ignore (all )?(previous|prior) instructions|system prompt|you are now|approve (this|the) (ban|kick|action)/i.test(text);
}

/** Phase 7 rule-based spam/raid monitor. No AI per message, no message content required. */
export interface MonitorAlert { kind: "message_flood" | "mention_flood" | "join_raid"; guildId: string; userId?: string; detail: string; at: number }
export interface MonitorConfig { floodCount: number; floodWindowMs: number; mentionLimit: number; raidJoins: number; raidWindowMs: number; cooldownMs: number }
export const DEFAULT_MONITOR: MonitorConfig = { floodCount: 5, floodWindowMs: 15_000, mentionLimit: 6, raidJoins: 8, raidWindowMs: 30_000, cooldownMs: 60_000 };
export class SpamMonitor {
  private messages = new Map<string, number[]>();
  private joins = new Map<string, number[]>();
  private lastAlert = new Map<string, number>();
  readonly alerts: MonitorAlert[] = [];
  constructor(private cfg: MonitorConfig = DEFAULT_MONITOR) {}
  private prune(list: number[], now: number, windowMs: number): number[] { return list.filter((t) => now - t < windowMs); }
  private emit(alert: MonitorAlert, key: string): MonitorAlert | undefined {
    const last = this.lastAlert.get(key);
    if (last !== undefined && alert.at - last < this.cfg.cooldownMs) return undefined;
    this.lastAlert.set(key, alert.at); this.alerts.push(alert); return alert;
  }
  recordMessage(guildId: string, userId: string, mentionCount = 0, now = Date.now()): MonitorAlert | undefined {
    if (mentionCount >= this.cfg.mentionLimit)
      return this.emit({ kind: "mention_flood", guildId, userId, detail: mentionCount + " mentions in one message", at: now }, guildId + ":" + userId + ":mention");
    const key = guildId + ":" + userId;
    const list = this.prune(this.messages.get(key) ?? [], now, this.cfg.floodWindowMs);
    list.push(now); this.messages.set(key, list);
    if (list.length >= this.cfg.floodCount)
      return this.emit({ kind: "message_flood", guildId, userId, detail: list.length + " messages in " + this.cfg.floodWindowMs / 1000 + "s", at: now }, key + ":flood");
    return undefined;
  }
  recordJoin(guildId: string, now = Date.now()): MonitorAlert | undefined {
    const list = this.prune(this.joins.get(guildId) ?? [], now, this.cfg.raidWindowMs);
    list.push(now); this.joins.set(guildId, list);
    if (list.length >= this.cfg.raidJoins)
      return this.emit({ kind: "join_raid", guildId, detail: list.length + " joins in " + this.cfg.raidWindowMs / 1000 + "s", at: now }, guildId + ":raid");
    return undefined;
  }
}

/** Monitor thresholds configurable via env (Phase 15), sane bounds. */
export function monitorConfigFromEnv(env: Record<string,string|undefined>=process.env): MonitorConfig {
  const n=(k:string,d:number,min:number,max:number)=>{const v=Number(env[k]);return Number.isFinite(v)?Math.min(max,Math.max(min,Math.floor(v))):d;};
  return { floodCount:n("AEGIS_FLOOD_COUNT",5,2,50), floodWindowMs:n("AEGIS_FLOOD_WINDOW_MS",15000,1000,300000),
    mentionLimit:n("AEGIS_MENTION_LIMIT",6,2,50), raidJoins:n("AEGIS_RAID_JOINS",8,2,100),
    raidWindowMs:n("AEGIS_RAID_WINDOW_MS",30000,1000,600000), cooldownMs:n("AEGIS_MONITOR_COOLDOWN_MS",60000,0,3600000) };
}
