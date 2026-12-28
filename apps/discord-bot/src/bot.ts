import { existsSync, readFileSync } from "node:fs";
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, Client, Events, GatewayIntentBits, REST, Routes, SlashCommandBuilder, type ChatInputCommandInteraction, type Guild } from "discord.js";
import { AiEngine, BudgetTracker, type PlanResult } from "@aegis/ai-engine";
import { AegisError, guildId, parseEnv, type Env } from "@aegis/shared";
import { createLogger, type Logger } from "@aegis/observability";
import { listChannels, snapshotGuild, type GuildLike } from "@aegis/discord-integration";
import { PolicyEngine } from "@aegis/policy-engine";
import { SpamMonitor, monitorConfigFromEnv, riskForAction } from "@aegis/security";
import { apiClient, reportAudit } from "./api-client.js";

/** Least privilege: Guilds + GuildMessages (Phase 7 flood detection; not privileged). No GuildMembers, no MessageContent: content is never read. */
export const INTENTS = [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages] as const;
export const monitor = new SpamMonitor(monitorConfigFromEnv());
export const SUBCOMMANDS = ["status", "server", "channels", "ask"] as const;
export type Subcommand = (typeof SUBCOMMANDS)[number];

export function buildCommands(): unknown[] {
  const cmd = new SlashCommandBuilder().setName("aegis").setDescription("AEGIS AI read-only tools");
  for (const sub of SUBCOMMANDS) {
    if (sub === "ask") cmd.addSubcommand((s) => s.setName(sub).setDescription("Minta AEGIS merencanakan + menjalankan aksi aman").addStringOption((o) => o.setName("instruction").setDescription("Instruksi Bahasa Indonesia/English").setRequired(true).setMaxLength(500)));
    else cmd.addSubcommand((s) => s.setName(sub).setDescription("AEGIS " + sub + " (read-only)"));
  }
  return [cmd.toJSON()];
}
export interface BotConfig { token: string; clientId: string; devGuildId: string }
export function requireBotConfig(env: Env): BotConfig {
  const missing = [!env.DISCORD_TOKEN && "DISCORD_TOKEN", !env.DISCORD_CLIENT_ID && "DISCORD_CLIENT_ID", !env.DISCORD_DEV_GUILD_ID && "DISCORD_DEV_GUILD_ID"].filter(Boolean);
  if (missing.length) throw new AegisError("CONFIG_MISSING", "missing env: " + missing.join(", "));
  return { token: env.DISCORD_TOKEN!, clientId: env.DISCORD_CLIENT_ID!, devGuildId: env.DISCORD_DEV_GUILD_ID! };
}
function toGuildLike(g: Guild): GuildLike {
  return { id: g.id, name: g.name, memberCount: g.memberCount, roleCount: g.roles.cache.size,
    channels: [...g.channels.cache.values()].map((c) => ({ id: c.id, name: c.name, type: c.type, parentId: c.parentId })) };
}
export function formatReply(sub: Subcommand, g: GuildLike, expectedGuildId: string, botTag: string, wsPing: number): string {
  if (sub === "status") return "AEGIS online sebagai " + botTag + " · gateway ping " + wsPing + "ms · guild " + expectedGuildId;
  if (sub === "server") { const s = snapshotGuild(g, expectedGuildId); return s.name + " · " + s.memberCount + " member · " + s.channelCount + " channel · " + s.roleCount + " role"; }
  if (sub === "ask") return "Gunakan /aegis ask instruction:...";
  const ch = listChannels(g, expectedGuildId);
  return ch.slice(0, 50).map((c) => "#" + c.name).join("\n") || "(tidak ada channel terlihat)";
}

export interface AuditEntry { at: string; guildId: string; actorId: string; action: string; outcome: string }
export const auditLog: AuditEntry[] = [];
export interface GuildExecutor { snapshot(): string; channels(): string; createChannel(name: string): Promise<string>; moderate?(action: string, targetId: string, params: Record<string, unknown>): Promise<string>; manage?(action: string, params: Record<string, unknown>, targetId?: string): Promise<string>; searchKnowledge?(query: string): string }
export const KNOWLEDGE_SEED = [
  { title: "Cara membuat channel", body: "Gunakan /aegis ask buat channel <nama>. Bot butuh permission Manage Channels.", tags: ["channel", "buat"] },
  { title: "Moderasi dan approval", body: "Warn langsung tercatat. Timeout, kick, dan ban butuh approval admin lain lewat tombol Approve, kedaluwarsa 5 menit, peminta tidak bisa approve sendiri.", tags: ["ban", "kick", "timeout", "approval", "moderasi"] },
  { title: "Monitor spam", body: "Flood 5 pesan dalam 15 detik dan mention flood memicu alert otomatis. Tidak ada aksi destruktif otomatis.", tags: ["spam", "flood", "monitor"] },
  { title: "Kill switch", body: "Kill switch menghentikan aksi otonom berisiko, monitoring dan logging tetap jalan. Diatur dari dashboard.", tags: ["kill", "switch", "darurat"] },
];
export function searchKnowledgeSeed(query: string): string {
  const terms = query.toLowerCase().split(/\W+/).filter(Boolean);
  const hits = KNOWLEDGE_SEED.map((k) => ({ k, score: terms.reduce((n, t) => n + (k.title.toLowerCase().includes(t) ? 3 : 0) + (k.tags.includes(t) ? 2 : 0) + (k.body.toLowerCase().includes(t) ? 1 : 0), 0) }))
    .filter((h) => h.score > 0).sort((a, b) => b.score - a.score);
  return hits.length ? hits.map((h) => "**" + h.k.title + "**\n" + h.k.body).join("\n\n") : "Tidak ditemukan di knowledge base.";
}
export interface PendingApproval { approvalId: string; guildId: string; requesterId: string; action: string; targetId?: string; params: Record<string, unknown> }
export const pendingApprovals = new Map<string, PendingApproval>();
export const moderationCases: Array<{ at: string; guildId: string; moderatorId: string; targetId: string; type: string; reason: string }> = [];
/** Execute an AI plan: only policy-allowed known actions run; approval/deny steps are reported, never executed. Every step is audited. */
export async function executePlan(result: PlanResult, guildIdStr: string, actorId: string, exec: GuildExecutor): Promise<string> {
  const lines: string[] = [];
  for (const [i, step] of result.plan.steps.entries()) {
    const decision = result.decisions[i]!;
    let outcome: string;
    if (decision.kind === "approval_required") {
      pendingApprovals.set(decision.approval.id, { approvalId: decision.approval.id, guildId: guildIdStr, requesterId: actorId, action: step.action, ...(step.targetId ? { targetId: step.targetId } : {}), params: step.params });
      apiClient.post("/guilds/" + guildIdStr + "/approvals", { requesterId: actorId, action: step.action, externalId: decision.approval.id, ...(step.targetId ? { targetId: step.targetId } : {}) }).catch(() => undefined);
      outcome = "⏳ " + step.action + (step.targetId ? " <@" + step.targetId + ">" : "") + " butuh approval manusia (5 menit, sekali pakai). Admin lain tekan tombol Approve di bawah.";
    }
    else if (decision.kind === "deny") outcome = "⛔ " + step.action + " ditolak policy (" + decision.reason + ").";
    else if (step.action === "server.read") outcome = "✅ " + exec.snapshot();
    else if (step.action === "channel.list") outcome = "✅ Channel:\n" + exec.channels();
    else if (step.action === "channel.create") outcome = "✅ " + await exec.createChannel(String(step.params.name ?? "baru"));
    else if (step.action === "member.warn" && step.targetId && exec.moderate) outcome = "✅ " + await exec.moderate(step.action, step.targetId, step.params);
    else if (exec.manage && /^(channel\.(rename|topic|delete)|role\.(list|create|assign|remove|delete)|announcement\.send|member\.unban)$/.test(step.action)) outcome = "✅ " + await exec.manage(step.action, step.params, step.targetId);
    else if (step.action === "chat.answer") outcome = "💬 " + String(step.params.text ?? step.reason);
    else if (step.action === "knowledge.search") outcome = "📚 " + (exec.searchKnowledge ? exec.searchKnowledge(String(step.params.query ?? "")) : searchKnowledgeSeed(String(step.params.query ?? "")));
    else outcome = "⚠️ " + step.action + " belum didukung executor.";
    auditLog.push({ at: new Date().toISOString(), guildId: guildIdStr, actorId, action: step.action, outcome: decision.kind });
    reportAudit(guildIdStr, actorId, step.action, riskForAction(step.action), decision.kind);
    lines.push(outcome);
  }
  lines.push("— provider " + result.provider + " · tier " + result.tier + " · " + (result.inputTokens + result.outputTokens) + " token · estimasi $" + result.costUsd.toFixed(4));
  return lines.join("\n").slice(0, 1900);
}

export async function moderateMember(guild: Guild, action: string, targetId: string, params: Record<string, unknown>, moderatorId: string): Promise<string> {
  const reason = String(params.reason ?? "AEGIS moderation");
  const member = await guild.members.fetch(targetId);
  if (member.id === guild.ownerId) throw new AegisError("TARGET_OWNER", "server owner cannot be moderated");
  const botMember = guild.members.me;
  if (botMember && member.roles.highest.position >= botMember.roles.highest.position) throw new AegisError("HIERARCHY", "target role is not below bot role");
  if (action === "member.ban") await member.ban({ reason });
  else if (action === "member.kick") await member.kick(reason);
  else if (action === "member.timeout") await member.timeout(Math.min(Number(params.minutes ?? 10), 40320) * 60_000, reason);
  else if (action === "member.warn") { /* warn = recorded case only in Phase 6 */ }
  else throw new AegisError("ACTION_UNSUPPORTED", action);
  moderationCases.push({ at: new Date().toISOString(), guildId: guild.id, moderatorId, targetId, type: action, reason });
  auditLog.push({ at: new Date().toISOString(), guildId: guild.id, actorId: moderatorId, action, outcome: "executed" });
  reportAudit(guild.id, moderatorId, action, riskForAction(action), "executed");
  return action + " <@" + targetId + "> dijalankan. Alasan: " + reason;
}

/** Phase 13 server management. Destructive actions reach here only after approval (policy L3). */
export async function manageGuild(guild: Guild, action: string, params: Record<string, unknown>, actorId: string, targetId?: string): Promise<string> {
  const findChannel = (name: string) => guild.channels.cache.find((c) => c.name.toLowerCase() === name.replace(/^#/, "").toLowerCase());
  const findRole = (name: string) => guild.roles.cache.find((r) => r.name.toLowerCase() === name.toLowerCase());
  let result: string;
  if (action === "role.list") result = "Role:\n" + [...guild.roles.cache.values()].sort((a,b)=>b.position-a.position).map((r)=>"• "+r.name).join("\n");
  else if (action === "channel.rename" || action === "channel.topic" || action === "channel.delete") {
    const ch = findChannel(String(params.channel ?? "")); if (!ch) throw new AegisError("CHANNEL_NOT_FOUND", "channel tidak ditemukan: " + String(params.channel ?? ""));
    if (action === "channel.delete") { await ch.delete("AEGIS approved by " + actorId); result = "Channel #" + ch.name + " dihapus."; }
    else if (action === "channel.rename") { const name = String(params.name ?? "").toLowerCase().replace(/[^a-z0-9-]/g,"-").slice(0,50); await ch.setName(name, "AEGIS ask"); result = "Channel diganti nama menjadi #" + name + "."; }
    else { if (!("setTopic" in ch)) throw new AegisError("CHANNEL_TYPE", "channel ini tidak mendukung topic"); await (ch as {setTopic(t:string,r?:string):Promise<unknown>}).setTopic(String(params.topic ?? "").slice(0,1024), "AEGIS ask"); result = "Topic #" + ch.name + " diperbarui."; }
  }
  else if (action === "role.create") {
    const name = String(params.name ?? "baru").slice(0,50);
    if (findRole(name)) result = "Role " + name + " sudah ada.";
    else { const color = typeof params.color === "string" && /^#[0-9a-f]{6}$/i.test(params.color) ? parseInt(params.color.slice(1),16) : undefined;
      const role = await guild.roles.create({ name, ...(color!==undefined?{color}:{}), reason: "AEGIS ask by " + actorId }); result = "Role " + role.name + " dibuat (tanpa permission khusus)."; }
  }
  else if (action === "role.delete") {
    const role = findRole(String(params.role ?? "")); if (!role) throw new AegisError("ROLE_NOT_FOUND", "role tidak ditemukan");
    if (role.managed || role.id === guild.id) throw new AegisError("ROLE_PROTECTED", "role ini tidak boleh dihapus");
    await role.delete("AEGIS approved by " + actorId); result = "Role " + role.name + " dihapus.";
  }
  else if (action === "role.assign" || action === "role.remove") {
    if (!targetId) throw new AegisError("TARGET_MISSING", "sebut member dengan mention");
    const role = findRole(String(params.role ?? "")); if (!role) throw new AegisError("ROLE_NOT_FOUND", "role tidak ditemukan");
    const member = await guild.members.fetch(targetId);
    if (action === "role.assign") await member.roles.add(role, "AEGIS ask"); else await member.roles.remove(role, "AEGIS ask");
    result = "Role " + role.name + (action === "role.assign" ? " diberikan ke <@" : " dicabut dari <@") + targetId + ">.";
  }
  else if (action === "announcement.send") {
    const ch = findChannel(String(params.channel ?? "pengumuman")); if (!ch || !ch.isTextBased() || !("send" in ch)) throw new AegisError("CHANNEL_NOT_FOUND", "channel pengumuman tidak ditemukan/bukan teks");
    await ch.send({ embeds: [{ title: String(params.title ?? "Pengumuman").slice(0,256), description: String(params.text ?? "").slice(0,4000), color: 0xd946ef }] });
    result = "Pengumuman terkirim ke #" + ch.name + ".";
  }
  else if (action === "member.unban") {
    if (!targetId) throw new AegisError("TARGET_MISSING", "sebut user id");
    await guild.members.unban(targetId, "AEGIS approved by " + actorId); result = "Ban <@" + targetId + "> dicabut.";
  }
  else throw new AegisError("ACTION_UNSUPPORTED", action);
  auditLog.push({ at: new Date().toISOString(), guildId: guild.id, actorId, action, outcome: "executed" });
  reportAudit(guild.id, actorId, action, riskForAction(action), "executed");
  return result;
}
/** Phase 14 grounded context: real guild data only, bounded. Online count unavailable without GuildMembers/Presence intent. */
export function guildContext(guild: Guild): string {
  const channels = [...guild.channels.cache.values()].map((c)=>"#"+c.name).slice(0,60).join(", ");
  const roles = [...guild.roles.cache.values()].sort((a,b)=>b.position-a.position).map((r)=>r.name).slice(0,40).join(", ");
  const admins = [...guild.members.cache.values()].filter((m)=>m.permissions.has("Administrator")).map((m)=>m.user.tag).slice(0,20).join(", ");
  return ["Server: "+guild.name, "Member count: "+guild.memberCount, "Online count: tidak tersedia (intent Presence/GuildMembers nonaktif)",
    "Channels: "+channels, "Roles: "+roles, "Admins terlihat di cache: "+(admins||"tidak tersedia"),
    "Pending approvals: "+pendingApprovals.size, "Monitor alerts tercatat: "+monitor.alerts.length].join("\n");
}
export function guildSnapshot(guild: Guild) {
  return { name: guild.name, memberCount: guild.memberCount,
    channels: [...guild.channels.cache.values()].slice(0,200).map((c)=>({id:c.id,name:c.name,type:c.type})),
    roles: [...guild.roles.cache.values()].slice(0,200).map((r)=>({id:r.id,name:r.name,position:r.position})) };
}
export interface BotHandle { client: Client; start(): Promise<void>; stop(): Promise<void> }
export function createBot(cfg: BotConfig, log: Logger = createLogger("discord-bot"), policy = new PolicyEngine()): BotHandle {
  const client = new Client({ intents: [...INTENTS] });
  client.once(Events.ClientReady, (c) => { log.info("ready", { user: c.user.tag, guilds: c.guilds.cache.size });
    const beat = () => { const g = client.guilds.cache.get(cfg.devGuildId); return apiClient.heartbeat(cfg.devGuildId, c.user.tag, Math.max(0, Math.round(client.ws.ping)), g ? guildSnapshot(g) : undefined).catch(() => undefined); };
    void beat(); setInterval(beat, 15000).unref(); });
  client.on(Events.ShardDisconnect, (e, id) => log.warn("gateway disconnect", { shard: id, code: e.code }));
  client.on(Events.ShardResume, (id) => log.info("gateway resumed", { shard: id }));
  client.on(Events.ShardReconnecting, (id) => log.warn("gateway reconnecting", { shard: id }));
  client.on(Events.Error, (e) => log.error("client error", { message: e.message }));
  client.on(Events.MessageCreate, async (message) => {
    if (message.author.bot || !message.guild || message.guild.id !== cfg.devGuildId) return;
    const alert = monitor.recordMessage(message.guild.id, message.author.id, message.mentions.users.size);
    if (alert) {
      log.warn("monitor alert", { kind: alert.kind, userId: alert.userId, detail: alert.detail });
      auditLog.push({ at: new Date().toISOString(), guildId: message.guild.id, actorId: message.author.id, action: "monitor." + alert.kind, outcome: alert.detail });
      reportAudit(message.guild.id, message.author.id, "monitor." + alert.kind, 1, alert.detail);
      if (message.channel.isTextBased() && "send" in message.channel)
        await message.channel.send("⚠️ AEGIS monitor: " + alert.kind + " terdeteksi dari <@" + message.author.id + "> (" + alert.detail + "). Dicatat untuk admin, tidak ada aksi otomatis.").catch(() => undefined);
    }
  });
  const structureChange = (ev: string, g: Guild | undefined, name: string) => { if (!g || g.id !== cfg.devGuildId) return;
    log.warn("server structure change", { event: ev, name });
    reportAudit(g.id, "system", "monitor.structure_change", 1, ev + " " + name); };
  client.on(Events.ChannelCreate, (c) => structureChange("channelCreate", c.guild ?? undefined, c.name ?? ""));
  client.on(Events.ChannelDelete, (c) => structureChange("channelDelete", "guild" in c ? c.guild : undefined, "name" in c ? String(c.name ?? "") : ""));
  client.on(Events.GuildRoleCreate, (r) => structureChange("roleCreate", r.guild, r.name));
  client.on(Events.GuildRoleDelete, (r) => structureChange("roleDelete", r.guild, r.name));
  client.on(Events.InteractionCreate, async (interaction) => {
    if (interaction.isButton() && interaction.customId.startsWith("aegis-")) {
      const [kind, approvalId] = interaction.customId.split(":");
      const pending = pendingApprovals.get(approvalId!);
      try {
        if (!pending || !interaction.guild || interaction.guild.id !== cfg.devGuildId || pending.guildId !== interaction.guild.id) { await interaction.reply({ content: "Approval tidak ditemukan atau kedaluwarsa.", ephemeral: true }); return; }
        if (kind === "aegis-reject") { pendingApprovals.delete(approvalId!); apiClient.post("/guilds/" + pending.guildId + "/approvals/external/" + approvalId + "/decide", { approverId: interaction.user.id, approve: false }).catch(() => undefined); reportAudit(pending.guildId, interaction.user.id, pending.action, riskForAction(pending.action), "rejected"); await interaction.update({ content: "❌ " + pending.action + " ditolak oleh <@" + interaction.user.id + ">.", components: [] }); return; }
        if (!pending.targetId && pending.action.startsWith("member.") && pending.action !== "member.unban") { await interaction.reply({ content: "Target tidak disebut. Ulangi dengan mention member, contoh: ban <@user> karena spam.", ephemeral: true }); return; }
        const req = { guildId: guildId(pending.guildId), actorId: pending.requesterId as never, action: pending.action, ...(pending.targetId?{targetId:pending.targetId}:{}), params: pending.params };
        if (await apiClient.killSwitchOn().catch(() => false)) { await interaction.reply({ content: "Kill switch aktif, eksekusi dihentikan.", ephemeral: true }); return; }
        policy.consumeApproval(approvalId!, req, interaction.user.id as never);
        apiClient.post("/guilds/" + pending.guildId + "/approvals/external/" + approvalId + "/decide", { approverId: interaction.user.id, approve: true }).catch(() => undefined);
        pendingApprovals.delete(approvalId!);
        const result = pending.action.startsWith("member.") && pending.action !== "member.unban" ? await moderateMember(interaction.guild, pending.action, pending.targetId!, pending.params, interaction.user.id) : await manageGuild(interaction.guild, pending.action, pending.params, interaction.user.id, pending.targetId);
        log.info("approval executed", { action: pending.action, approverId: interaction.user.id });
        await interaction.update({ content: "✅ Disetujui <@" + interaction.user.id + ">: " + result, components: [] });
      } catch (err) {
        log.error("approval failed", { message: err instanceof Error ? err.message : String(err) });
        const msg = err instanceof Error && /APPROVAL_SELF|self-approved/.test(err.message) ? "Peminta tidak boleh approve aksinya sendiri. Admin lain yang harus menekan Approve." : "Approval gagal: " + (err instanceof Error ? err.message : String(err));
        if (!interaction.replied && !interaction.deferred) await interaction.reply({ content: msg, ephemeral: true }).catch(() => undefined);
      }
      return;
    }
    if (!interaction.isChatInputCommand() || interaction.commandName !== "aegis") return;
    const ix = interaction as ChatInputCommandInteraction;
    try {
      // Guild isolation: Phase 2 serves ONLY the configured dev guild.
      if (!ix.guild || ix.guild.id !== cfg.devGuildId) { await ix.reply({ content: "AEGIS hanya aktif di development server pada tahap ini.", ephemeral: true }); return; }
      const sub = ix.options.getSubcommand() as Subcommand;
      if (!SUBCOMMANDS.includes(sub)) throw new AegisError("COMMAND_INVALID", "unknown subcommand");
      if (sub === "ask") {
        await ix.deferReply();
        const instruction = ix.options.getString("instruction", true);
        const engine = AiEngine.fromEnv(policy, new BudgetTracker(100_000));
        policy.setKillSwitch(await apiClient.killSwitchOn().catch(() => policy.killSwitch));
        const result = await engine.plan(guildId(ix.guild.id), ix.user.id as never, instruction, "id", guildContext(ix.guild));
        const guild = ix.guild;
        const reply = await executePlan(result, guild.id, ix.user.id, {
          snapshot: () => formatReply("server", toGuildLike(guild), cfg.devGuildId, client.user?.tag ?? "aegis", Math.round(client.ws.ping)),
          channels: () => formatReply("channels", toGuildLike(guild), cfg.devGuildId, client.user?.tag ?? "aegis", Math.round(client.ws.ping)),
          createChannel: async (name) => {
            const safe = name.toLowerCase().replace(/[^a-z0-9-]/g, "-").slice(0, 50) || "baru";
            const existing = guild.channels.cache.find((c) => c.name === safe);
            if (existing) return "Channel #" + safe + " sudah ada, tidak dibuat ulang.";
            const created = await guild.channels.create({ name: safe, type: ChannelType.GuildText, reason: "AEGIS ask by " + ix.user.tag });
            return "Channel #" + created.name + " dibuat.";
          },
          moderate: (action, targetId, params) => moderateMember(guild, action, targetId, params, ix.user.id),
          manage: (action, params, targetId) => manageGuild(guild, action, params, ix.user.id, targetId),
        });
        log.info("ask executed", { guildId: guild.id, actorId: ix.user.id, steps: result.plan.steps.map((x) => x.action) });
        const pending = result.decisions.find((d) => d.kind === "approval_required");
        if (pending && pending.kind === "approval_required") {
          const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder().setCustomId("aegis-approve:" + pending.approval.id).setLabel("Approve").setStyle(ButtonStyle.Danger),
            new ButtonBuilder().setCustomId("aegis-reject:" + pending.approval.id).setLabel("Reject").setStyle(ButtonStyle.Secondary));
          await ix.editReply({ content: reply, components: [row] });
        } else await ix.editReply(reply);
        return;
      }
      const decision = policy.evaluate({ guildId: guildId(ix.guild.id), actorId: ix.user.id as never, action: sub === "channels" ? "channel.list" : "server.read", params: {} });
      if (decision.kind !== "allow") { await ix.reply({ content: "Ditolak policy: " + decision.kind, ephemeral: true }); return; }
      await ix.reply({ content: formatReply(sub, toGuildLike(ix.guild), cfg.devGuildId, client.user?.tag ?? "aegis", Math.round(client.ws.ping)), ephemeral: true });
    } catch (err) {
      log.error("interaction failed", { message: err instanceof Error ? err.message : String(err) });
      const msg = err instanceof Error && /Missing Permissions|50013/.test(err.message) ? "Bot belum punya permission untuk aksi itu. Beri Manage Channels ke role AEGIS AI (Dev) di AEGIS Dev, lalu coba lagi." : "Terjadi error, sudah dicatat di log: " + (err instanceof Error ? err.message : String(err));
      if (ix.deferred) await ix.editReply(msg).catch(() => undefined);
      else if (!ix.replied) await ix.reply({ content: msg, ephemeral: true }).catch(() => undefined);
    }
  });
  return {
    client,
    async start() {
      const rest = new REST().setToken(cfg.token);
      await rest.put(Routes.applicationGuildCommands(cfg.clientId, cfg.devGuildId), { body: buildCommands() });
      log.info("slash commands registered (dev guild only)", { guildId: cfg.devGuildId });
      await client.login(cfg.token);
    },
    async stop() { client.destroy(); log.info("bot stopped"); },
  };
}
/** Minimal .env loader (no dependency): existing process env wins. */
export function loadDotEnv(path = ".env"): void {
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (m && m[2] && process.env[m[1]!] === undefined) process.env[m[1]!] = m[2];
  }
}
export async function main(argv: string[] = process.argv.slice(2)): Promise<number> {
  loadDotEnv();
  const log = createLogger("discord-bot");
  const env = parseEnv(process.env);
  if (argv.includes("--check")) {
    try { requireBotConfig(env); log.info("config ok (no login attempted)"); return 0; }
    catch (e) { log.warn("config incomplete; Discord connection BLOCKED", { message: e instanceof Error ? e.message : String(e) }); return 2; }
  }
  process.on("unhandledRejection", (err) => log.error("unhandled rejection", { message: err instanceof Error ? err.message : String(err) }));
  const bot = createBot(requireBotConfig(env), log);
  const shutdown = () => { void bot.stop().then(() => process.exit(0)); };
  process.once("SIGINT", shutdown); process.once("SIGTERM", shutdown);
  await bot.start();
  return 0;
}
