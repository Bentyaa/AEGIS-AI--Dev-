import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.js";
export { AppModule, AppController } from "./app.js";
export { Store } from "./store.js";
export { store } from "./app.js";
import { store } from "./app.js";
import { existsSync, readFileSync } from "node:fs";
for (const path of [".env", "../../.env"]) {
  if (!existsSync(path)) continue;
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (m && m[2] && process.env[m[1]!] === undefined) process.env[m[1]!] = m[2];
  }
  break;
}
if (process.argv[1]?.endsWith("index.js")) {
  await store.init();
  const app = await NestFactory.create(AppModule);
  app.enableCors({ origin: [/^http:\/\/localhost:\d+$/], credentials: true });
  const hits = new Map<string, { n: number; reset: number }>();
  app.use((req: { ip?: string }, res: { status: (c: number) => { json: (b: unknown) => void } }, next: () => void) => {
    const now = Date.now(); const key = req.ip ?? "local"; const cur = hits.get(key);
    if (!cur || cur.reset < now) hits.set(key, { n: 1, reset: now + 60000 });
    else if (++cur.n > 600) { res.status(429).json({ error: "rate limited" }); return; }
    next();
  });
  const port = Number(process.env.PORT ?? 3001);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("PORT tidak valid");
  if (process.env.NODE_ENV === "production" && !process.env.AEGIS_SESSION_SECRET) throw new Error("AEGIS_SESSION_SECRET wajib di production");
  await app.listen(port);
  const shutdown = () => { void app.close().then(() => process.exit(0)); };
  process.once("SIGINT", shutdown); process.once("SIGTERM", shutdown);
  console.log(JSON.stringify({ level: "info", service: "api", msg: "listening", port }));
}
