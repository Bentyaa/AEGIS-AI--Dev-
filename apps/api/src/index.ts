import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.js";
export { AppModule, AppController } from "./app.js";
export { store, Store } from "./store.js";
if (process.argv[1]?.endsWith("index.js")) {
  const app = await NestFactory.create(AppModule);
  app.enableCors({ origin: [/^http:\/\/localhost:\d+$/] });
  const port = Number(process.env.PORT ?? 3001);
  await app.listen(port);
  console.log(JSON.stringify({ level: "info", service: "api", msg: "listening", port }));
}
