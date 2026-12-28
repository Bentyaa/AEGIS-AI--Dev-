import { test } from "node:test";
import assert from "node:assert/strict";
import { riskForAction, monitorConfigFromEnv, SpamMonitor } from "../packages/security/dist/index.js";
import { MockPlanProvider } from "../packages/ai-engine/dist/index.js";
import { PolicyEngine } from "../packages/policy-engine/dist/index.js";
import { executePlan, pendingApprovals } from "../apps/discord-bot/dist/bot.js";

test("phase13 risk levels: delete/unban L3, rename/announce L1, list L0", () => {
  assert.equal(riskForAction("channel.delete"), 3);
  assert.equal(riskForAction("role.delete"), 3);
  assert.equal(riskForAction("member.unban"), 3);
  assert.equal(riskForAction("channel.rename"), 1);
  assert.equal(riskForAction("announcement.send"), 1);
  assert.equal(riskForAction("role.list"), 0);
});
test("phase15 monitor config from env bounded", () => {
  const c = monitorConfigFromEnv({ AEGIS_FLOOD_COUNT: "3", AEGIS_MENTION_LIMIT: "999" });
  assert.equal(c.floodCount, 3); assert.equal(c.mentionLimit, 50);
  const m = new SpamMonitor(c);
  m.recordMessage("g","u",0,1000); m.recordMessage("g","u",0,2000);
  assert.equal(m.recordMessage("g","u",0,3000)?.kind, "message_flood");
});
test("phase13 mock parses announcement/role/delete", async () => {
  const p = new MockPlanProvider();
  assert.equal((await p.plan({instruction:"kirim pengumuman: maintenance malam ini",locale:"id",model:"x"})).plan.steps[0].action, "announcement.send");
  assert.equal((await p.plan({instruction:"buat role Moderator",locale:"id",model:"x"})).plan.steps[0].action, "role.create");
  const del = await p.plan({instruction:"hapus channel spam",locale:"id",model:"x"});
  assert.equal(del.plan.steps[0].action, "channel.delete");
});
test("phase13 delete held for approval, never executed directly", async () => {
  const policy = new PolicyEngine();
  const decision = policy.evaluate({ guildId:"g1", actorId:"u1", action:"channel.delete", params:{channel:"spam"} });
  assert.equal(decision.kind, "approval_required");
  let managed = false;
  const out = await executePlan({ plan:{locale:"id",summary:"x",steps:[{action:"channel.delete",params:{channel:"spam"},reason:"x"}]},
    decisions:[decision], tier:"strong", model:"x", inputTokens:1, outputTokens:1, costUsd:0, provider:"mock" },
    "g1","u1",{ snapshot:()=>"", channels:()=>"", createChannel:async()=>"", manage:async()=>{managed=true;return "deleted";} });
  assert.equal(managed, false);
  assert.match(out, /butuh approval/);
  assert.ok([...pendingApprovals.values()].some((p)=>p.action==="channel.delete"));
});
test("phase18 kill switch denies writes, allows reads", () => {
  const policy = new PolicyEngine(); policy.setKillSwitch(true);
  assert.equal(policy.evaluate({guildId:"g",actorId:"u",action:"channel.create",params:{}}).kind, "deny");
  assert.equal(policy.evaluate({guildId:"g",actorId:"u",action:"channel.list",params:{}}).kind, "allow");
});
