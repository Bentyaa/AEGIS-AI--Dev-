import { z } from "zod";
export type GuildId = string & { readonly __brand: "GuildId" };
export type UserId = string & { readonly __brand: "UserId" };
export const guildId = (v: string): GuildId => v as GuildId;
export type Locale = "id" | "en";
export type Result<T, E = AegisError> = { ok: true; value: T } | { ok: false; error: E };
export class AegisError extends Error {
  constructor(public readonly code: string, message: string) { super(message); this.name = "AegisError"; }
}
export const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
  DISCORD_TOKEN: z.string().optional(),
  DISCORD_CLIENT_ID: z.string().optional(),
  DISCORD_CLIENT_SECRET: z.string().optional(),
  DISCORD_DEV_GUILD_ID: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),
  DATABASE_URL: z.string().optional(),
  REDIS_URL: z.string().optional(),
  SESSION_SECRET: z.string().min(16).optional(),
  AEGIS_KILL_SWITCH: z.enum(["true", "false"]).default("false").transform((v) => v === "true"),
});
export type Env = z.infer<typeof envSchema>;
export function parseEnv(input: Record<string, string | undefined>): Env {
  const r = envSchema.safeParse(input);
  if (!r.success) throw new AegisError("CONFIG_INVALID", r.error.issues.map((i) => i.path.join(".") + ": " + i.message).join("; "));
  return r.data;
}
export interface AuditEvent { guildId: GuildId; actorId: UserId; action: string; riskLevel: 0|1|2|3; outcome: "allowed"|"denied"|"approved"|"executed"|"failed"; at: string; detail?: string }
