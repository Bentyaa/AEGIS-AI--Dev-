import { randomUUID } from "node:crypto";
/** Bot -> API client. Service-to-service key from env only, never exposed to browser. Retries with idempotency so events are not duplicated. */
export class ApiClient {
  constructor(private base = process.env.AEGIS_API_URL ?? "http://localhost:3001", private key = process.env.AEGIS_API_KEY) {}
  async post(path: string, body: unknown, retries = 3): Promise<unknown> {
    let last: unknown;
    for (let i = 0; i < retries; i++) {
      try {
        const res = await fetch(this.base + path, { method: "POST", headers: { "content-type": "application/json", ...(this.key ? { "x-aegis-key": this.key } : {}) }, body: JSON.stringify(body), signal: AbortSignal.timeout(5000) });
        if (!res.ok) throw new Error("api " + res.status);
        return await res.json();
      } catch (e) { last = e; await new Promise((r) => setTimeout(r, 300 * (i + 1))); }
    }
    throw last;
  }
  async audit(guildId: string, actorId: string, action: string, riskLevel: number, outcome: string, idempotencyKey = randomUUID()): Promise<void> {
    await this.post(`/guilds/${guildId}/audit`, { actorId, action, riskLevel, outcome, idempotencyKey });
  }
  async heartbeat(guildId: string, userTag: string, pingMs: number, snapshot?: unknown): Promise<void> {
    await this.post(`/guilds/${guildId}/bot/heartbeat`, { userTag, pingMs, ...(snapshot ? { snapshot } : {}) }, 1);
  }
  async get(path: string): Promise<unknown> {
    const res = await fetch(this.base + path, { headers: { ...(this.key ? { "x-aegis-key": this.key } : {}) }, signal: AbortSignal.timeout(3000) });
    if (!res.ok) throw new Error("api " + res.status);
    return res.json();
  }
  async killSwitchOn(): Promise<boolean> {
    const res = await fetch(this.base + "/health", { signal: AbortSignal.timeout(3000) });
    if (!res.ok) return false;
    const data = (await res.json()) as { killSwitch?: boolean };
    return data.killSwitch === true;
  }
}
export const apiClient = new ApiClient();
export function reportAudit(guildId: string, actorId: string, action: string, riskLevel: number, outcome: string): void {
  apiClient.audit(guildId, actorId, action, riskLevel, outcome).catch(() => undefined);
}
