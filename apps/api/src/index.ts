import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.js";
export { AppModule, AppController } from "./app.js";
export { store, Store } from "./store.js";
if (process.argv[1]?.endsWith("index.js")) {
  const app = await NestFactory.create(AppModule);
  app.enableCors({ origin: [/^http:\/\/localhost:\d+$/] });
  const hits = new Map<string, { n: number; reset: number }>();
  app.use((req: { ip?: string }, res: { status: (c: number) => { json: (b: unknown) => void } }, next: () => void) => {
    const now = Date.now(); const key = req.ip ?? "local"; const cur = hits.get(key);
    if (!cur || cur.reset < now) hits.set(key, { n: 1, reset: now + 60000 });
    else if (++cur.n > 600) { res.status(429).json({ error: "rate limited" }); return; }
    next();
  });
  const port = Number(process.env.PORT ?? 3001);
  await app.listen(port);
  console.log(JSON.stringify({ level: "info", service: "api", msg: "listening", port }));
}
