import { test } from "node:test";
import assert from "node:assert/strict";
import { parseEnv } from "../packages/shared/dist/index.js";
import { buildCommands, requireBotConfig, formatReply, INTENTS, createBot } from "../apps/discord-bot/dist/bot.js";
import { snapshotGuild, listChannels } from "../packages/discord-integration/dist/index.js";
import { GatewayIntentBits } from "discord.js";

const guild = { id: "111", name: "AEGIS Dev", memberCount: 3, roleCount: 4,
  channels: [{ id: "1", name: "general", type: 0 }, { id: "2", name: "dev", type: 0 }] };

test("least-privilege intents: Guilds+GuildMessages, no members/message-content", () => {
  assert.deepEqual([...INTENTS], [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages]);
});
test("slash command shape /aegis status|server|channels", () => {
  const [cmd] = buildCommands();
  assert.equal(cmd.name, "aegis");
  assert.deepEqual(cmd.options.map((o) => o.name), ["status", "server", "channels", "ask"]);
});
test("missing token/config rejected without leaking", () => {
  assert.throws(() => requireBotConfig(parseEnv({})), /DISCORD_TOKEN/);
  const cfg = requireBotConfig(parseEnv({ DISCORD_TOKEN: "x", DISCORD_CLIENT_ID: "1", DISCORD_DEV_GUILD_ID: "111" }));
  assert.equal(cfg.devGuildId, "111");
});
test("read-only replies + guild isolation", () => {
  assert.match(formatReply("server", guild, "111", "AEGIS#1", 42), /AEGIS Dev · 3 member/);
  assert.match(formatReply("channels", guild, "111", "AEGIS#1", 42), /#general/);
  assert.match(formatReply("status", guild, "111", "AEGIS#1", 42), /ping 42ms/);
  assert.throws(() => snapshotGuild(guild, "999"), /isolation/);
  assert.throws(() => listChannels(guild, "999"), /isolation/);
  assert.throws(() => formatReply("server", guild, "999", "b", 0), /isolation/);
});
test("bot startup/shutdown without login (invalid token path stays offline)", async () => {
  const logs = [];
  const bot = createBot({ token: "invalid", clientId: "1", devGuildId: "111" },
    { info: (m) => logs.push(m), warn: (m) => logs.push(m), error: (m) => logs.push(m) });
  assert.equal(bot.client.isReady(), false);
  await bot.stop();
  assert.ok(logs.includes("bot stopped"));
});

test("ask subcommand registered with instruction option", async () => {
  const { buildCommands, SUBCOMMANDS } = await import("../apps/discord-bot/dist/bot.js");
  assert.ok(SUBCOMMANDS.includes("ask"));
  const subs = buildCommands()[0].options;
  const ask = subs.find((s) => s.name === "ask");
  assert.equal(ask.options[0].name, "instruction");
  assert.equal(ask.options[0].required, true);
});
test("executePlan: create runs, ban waits approval, audit recorded", async () => {
  const { executePlan, auditLog } = await import("../apps/discord-bot/dist/bot.js");
  const { AiEngine, MockPlanProvider, BudgetTracker } = await import("../packages/ai-engine/dist/index.js");
  const { PolicyEngine } = await import("../packages/policy-engine/dist/index.js");
  const engine = new AiEngine(new MockPlanProvider(), new PolicyEngine(), new BudgetTracker(100000));
  let created = null;
  const exec = { snapshot: () => "snap", channels: () => "#general", createChannel: async (n) => { created = n; return "Channel #" + n + " dibuat."; } };
  const r1 = await engine.plan("g1", "u1", "buat channel pengumuman", "id");
  const out1 = await executePlan(r1, "g1", "u1", exec);
  assert.equal(created, "pengumuman");
  assert.match(out1, /dibuat/);
  const r2 = await engine.plan("g1", "u1", "ban member itu", "id");
  const out2 = await executePlan(r2, "g1", "u1", exec);
  assert.match(out2, /butuh approval/);
  assert.equal(auditLog.filter((a) => a.guildId === "g1").length >= 2, true);
});
test("approval pending stored; self-approve and reuse rejected by policy", async () => {
  const { executePlan, pendingApprovals } = await import("../apps/discord-bot/dist/bot.js");
  const { AiEngine, MockPlanProvider, BudgetTracker } = await import("../packages/ai-engine/dist/index.js");
  const { PolicyEngine } = await import("../packages/policy-engine/dist/index.js");
  const policy = new PolicyEngine();
  const engine = new AiEngine(new MockPlanProvider(), policy, new BudgetTracker(100000));
  const exec = { snapshot: () => "s", channels: () => "#g", createChannel: async () => "ok", moderate: async () => "warned" };
  const r = await engine.plan("g1", "requester", "ban <@123456789012345678> karena spam", "id");
  const out = await executePlan(r, "g1", "requester", exec);
  assert.match(out, /butuh approval/);
  const pending = [...pendingApprovals.values()].find((p) => p.action === "member.ban" && p.targetId);
  assert.ok(pending);
  const req = { guildId: "g1", actorId: "requester", action: pending.action, targetId: pending.targetId, params: pending.params };
  assert.throws(() => policy.consumeApproval(pending.approvalId, req, "requester"), /self-approved/);
  policy.consumeApproval(pending.approvalId, req, "admin2");
  assert.throws(() => policy.consumeApproval(pending.approvalId, req, "admin2"), /already used/);
});
