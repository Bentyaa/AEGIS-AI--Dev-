import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
/** Dashboard auth: Discord OAuth2 (identify only) + allowlist + signed httpOnly session cookie.
 * Recommendation vs alternatives: Discord OAuth reuses the identity admins already have, no passwords to store;
 * email/password would add credential storage risk; generic OIDC adds a provider without benefit here. */
export interface SessionUser { discordId: string; username: string; role: "admin" | "viewer" }
export function allowlist(): Map<string, "admin" | "viewer"> {
  const map = new Map<string, "admin" | "viewer">();
  for (const id of (process.env.AEGIS_ADMIN_DISCORD_IDS ?? "").split(",").map((s) => s.trim()).filter(Boolean)) map.set(id, "admin");
  for (const id of (process.env.AEGIS_VIEWER_DISCORD_IDS ?? "").split(",").map((s) => s.trim()).filter(Boolean)) if (!map.has(id)) map.set(id, "viewer");
  return map;
}
export function roleFor(discordId: string): "admin" | "viewer" | undefined { return allowlist().get(discordId); }
function secret(): string { return process.env.AEGIS_SESSION_SECRET ?? "dev-only-change-me"; }
export function signSessionId(id: string): string {
  const sig = createHmac("sha256", secret()).update(id).digest("base64url");
  return id + "." + sig;
}
export function verifySessionCookie(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const [id, sig] = value.split("."); if (!id || !sig) return undefined;
  const expected = createHmac("sha256", secret()).update(id).digest("base64url");
  const a = Buffer.from(sig), b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b) ? id : undefined;
}
export function newSessionId(): string { return randomBytes(32).toString("base64url"); }
export function csrfToken(sessionId: string): string { return createHmac("sha256", secret()).update("csrf:" + sessionId).digest("base64url"); }
export function sessionCookie(value: string, maxAgeSec: number): string {
  return `aegis_session=${value}; HttpOnly; Path=/; Max-Age=${maxAgeSec}; SameSite=Lax${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;
}
export function discordAuthorizeUrl(state: string): string {
  const params = new URLSearchParams({ client_id: process.env.DISCORD_CLIENT_ID ?? "", redirect_uri: process.env.AEGIS_OAUTH_REDIRECT ?? "http://localhost:3001/auth/discord/callback", response_type: "code", scope: "identify", state });
  return "https://discord.com/oauth2/authorize?" + params.toString();
}
