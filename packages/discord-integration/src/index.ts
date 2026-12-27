import { z } from "zod";
import { guildId, type GuildId } from "@aegis/shared";
import { riskForAction, type RiskLevel } from "@aegis/security";
export interface DiscordTool<I> { name: string; risk: RiskLevel; input: z.ZodType<I>; }
export function defineTool<I>(name: string, input: z.ZodType<I>): DiscordTool<I> {
  return { name, risk: riskForAction(name), input };
}
/** Read-only tools for the first vertical slice. Implementations land Phase 2/5 behind policy checks. */
export const readOnlyTools = [
  defineTool("server.read", z.object({ guildId: z.string().min(1) })),
  defineTool("channel.list", z.object({ guildId: z.string().min(1) })),
  defineTool("role.list", z.object({ guildId: z.string().min(1) })),
  defineTool("member.search", z.object({ guildId: z.string().min(1), query: z.string().min(1).max(100) })),
] as const;
export interface GuildSnapshot { guildId: GuildId; name: string; memberCount: number; channelCount: number; roleCount: number }

export interface ChannelLike { id: string; name: string; type: number; parentId?: string | null }
export interface GuildLike { id: string; name: string; memberCount: number; channels: ChannelLike[]; roleCount: number }
export const channelListSchema = z.array(z.object({ id: z.string(), name: z.string(), type: z.number() })).max(500);
export function snapshotGuild(g: GuildLike, expectedGuildId: string): GuildSnapshot {
  if (g.id !== expectedGuildId) throw new Error("guild isolation violation: snapshot for " + g.id + " requested as " + expectedGuildId);
  return { guildId: guildId(g.id), name: g.name, memberCount: g.memberCount, channelCount: g.channels.length, roleCount: g.roleCount };
}
export function listChannels(g: GuildLike, expectedGuildId: string): { id: string; name: string; type: number }[] {
  if (g.id !== expectedGuildId) throw new Error("guild isolation violation");
  return channelListSchema.parse(g.channels.map((c) => ({ id: c.id, name: c.name, type: c.type })));
}
