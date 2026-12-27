import type { GuildId } from "@aegis/shared";
/** Phase 3 adds Prisma (pinned pair prisma/@prisma/client 7.10.1, verified Phase 1). Until then: guild-scoping contract every repository must follow. */
export interface GuildScoped { guildId: GuildId }
export function assertGuildScope<T extends GuildScoped>(row: T, guildId: GuildId): T {
  if (row.guildId !== guildId) throw new Error("guild isolation violation");
  return row;
}
export const PRISMA_PINNED_PAIR = { prisma: "7.10.1", client: "7.10.1" } as const;
