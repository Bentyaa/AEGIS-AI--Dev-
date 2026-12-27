import type { GuildId, UserId } from "@aegis/shared";
export type RiskLevel = 0 | 1 | 2 | 3;
export const HIGH_RISK_ACTIONS = new Set(["member.kick","member.ban","member.unban","channel.delete","role.delete","role.admin_change","moderation.mass"]);
export function riskForAction(action: string): RiskLevel {
  if (HIGH_RISK_ACTIONS.has(action)) return 3;
  if (action.endsWith(".delete") || action.includes("timeout")) return 2;
  if (action.endsWith(".create") || action.endsWith(".update") || action.endsWith(".assign") || action.endsWith(".warn")) return 1;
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
