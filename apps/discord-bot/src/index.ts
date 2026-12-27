import { createRequire } from "node:module";
/**
 * Some networks (e.g. Muse workspace) require an HTTPS proxy for egress.
 * discord.js/@discordjs/ws does not read proxy env, so when https_proxy is
 * set we patch the `ws` constructor to route through HttpsProxyAgent BEFORE
 * discord.js is loaded. On normal networks (Windows/VPS) nothing changes.
 */
const proxy = process.env.https_proxy ?? process.env.HTTPS_PROXY;
if (proxy) {
  const require = createRequire(import.meta.url);
  const wsModule = require("ws") as { WebSocket: new (...args: unknown[]) => unknown };
  const { HttpsProxyAgent } = require("https-proxy-agent") as { HttpsProxyAgent: new (url: string) => unknown };
  const Original = wsModule.WebSocket as new (url: string, protocols?: unknown, opts?: Record<string, unknown>) => unknown;
  const agent = new HttpsProxyAgent(proxy);
  class ProxiedWebSocket extends (Original as new (url: string, protocols?: unknown, opts?: Record<string, unknown>) => object) {
    constructor(url: string, protocols?: unknown, opts?: Record<string, unknown>) {
      super(url, protocols, { ...opts, agent });
    }
  }
  wsModule.WebSocket = ProxiedWebSocket as never;
  (wsModule as Record<string, unknown>).default = ProxiedWebSocket;
}
const { main } = await import("./bot.js");
main().then((code) => { if (code !== 0) process.exitCode = code; }).catch((err: unknown) => {
  console.error(JSON.stringify({ level: "error", service: "discord-bot", msg: err instanceof Error ? err.message : String(err) }));
  process.exitCode = 1;
});
