"use client";
import { useCallback, useEffect, useState } from "react";
const API = process.env.NEXT_PUBLIC_AEGIS_API ?? "http://localhost:3001";
const GUILD = process.env.NEXT_PUBLIC_AEGIS_GUILD_ID ?? "1586863932717400156";
interface Health { status: string; killSwitch: boolean; db: string }
interface Audit { id: string; action: string; actorId: string; outcome: string; at: string }
interface Approval { id: string; action: string; requesterId: string; status: string; expiresAt: string }
interface Analytics { auditTotal: number; byAction: Record<string, number>; approvals: { pending: number; approved: number; rejected: number }; knowledgeDocs: number }
interface KnowledgeHit { id: string; title: string; body: string; score: number }
interface BotStatus { online: boolean; userTag?: string; pingMs?: number; at?: string; snapshot?: { name: string; memberCount: number; channels: Array<{id:string;name:string;type:number}>; roles: Array<{id:string;name:string;position:number}> } }
interface ConfigStatus { oauth: boolean; ai: boolean; aiBaseUrl: string; modelSmall: string; modelStrong: string; databaseUrl: boolean }
export default function Page() {
  const [health, setHealth] = useState<Health | null>(null);
  const [audit, setAudit] = useState<Audit[]>([]);
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [error, setError] = useState("");
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<KnowledgeHit[]>([]);
  const [bot, setBot] = useState<BotStatus | null>(null);
  const [alerts, setAlerts] = useState<Audit[]>([]);
  const [config, setConfig] = useState<ConfigStatus | null>(null);
  const [me, setMe] = useState<{ username: string; role: string; csrf: string } | null>(null);
  const load = useCallback(async () => {
    try {
      const [h, a, ap, an, bs, al, meRes, cfg] = await Promise.all([
        fetch(API + "/health").then((r) => r.json()),
        fetch(API + "/guilds/" + GUILD + "/audit").then((r) => r.json()),
        fetch(API + "/guilds/" + GUILD + "/approvals").then((r) => r.json()),
        fetch(API + "/guilds/" + GUILD + "/analytics").then((r) => r.json()).catch(() => null),
        fetch(API + "/guilds/" + GUILD + "/bot/status").then((r) => r.json()).catch(() => null),
        fetch(API + "/guilds/" + GUILD + "/alerts").then((r) => r.json()).catch(() => []),
        fetch(API + "/auth/me", { credentials: "include" }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch(API + "/config/status").then((r) => r.json()).catch(() => null),
      ]);
      setConfig(cfg); setMe(meRes); setHealth(h); setAnalytics(an); setBot(bs); setAlerts(Array.isArray(al) ? al : []); setAudit(Array.isArray(a) ? a : []); setApprovals(Array.isArray(ap) ? ap : []); setError("");
    } catch { setError("API tidak terjangkau di " + API + ". Jalankan API dulu: npm run dev:api"); }
  }, []);
  useEffect(() => { void load(); const t = setInterval(load, 10000); return () => clearInterval(t); }, [load]);
  const toggleKill = async () => {
    await fetch(API + "/kill-switch", { method: "POST", credentials: "include", headers: { "content-type": "application/json", ...(me ? { "x-csrf-token": me.csrf } : {}) }, body: JSON.stringify({ on: !(health?.killSwitch ?? false) }) });
    await load();
  };
  const decide = async (id: string, decision: string) => {
    await fetch(API + "/guilds/" + GUILD + "/approvals/" + id + "/decide", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ approverId: "dashboard-admin", approve: decision === "approve" }) });
    await load();
  };
  const card = { background: "rgba(19,20,38,0.55)", border: "1px solid rgba(248,250,252,0.14)", borderRadius: 20, padding: 20, boxShadow: "0 8px 32px rgba(0,0,0,0.45), inset 0 1px 0 rgba(248,250,252,0.12)", backdropFilter: "blur(18px) saturate(160%)", WebkitBackdropFilter: "blur(18px) saturate(160%)" } as const;
  return (
    <main style={{ maxWidth: 960, margin: "0 auto", padding: 24, display: "grid", gap: 16 }}>
      <header><h1 style={{ margin: 0, letterSpacing: 2 }}>AEGIS <span style={{ color: "#FF6E6B" }}>AI</span></h1><div style={{ height: 6, borderRadius: 999, margin: "12px 0", background: "linear-gradient(90deg,#FF9E7D,#FF6E6B,#D946EF,#7C3AED)", boxShadow: "0 0 18px #D946EF88" }} /><p style={{ color: "#94A3B8" }}>Dashboard server AEGIS Dev · guild {GUILD}</p>
        {me ? <p>Login sebagai <b>{me.username}</b> ({me.role}) <button onClick={async () => { await fetch(API + "/auth/logout", { method: "POST", credentials: "include" }); setMe(null); }} style={{ marginLeft: 8, padding: "6px 12px", borderRadius: 8, border: "1px solid rgba(248,250,252,0.25)", background: "transparent", color: "#F8FAFC", cursor: "pointer" }}>Logout</button></p>
          : <p><a href={API + "/auth/discord"} style={{ color: "#22D3EE" }}>Login dengan Discord</a> <span style={{ color: "#94A3B8" }}>(hanya admin/viewer terdaftar)</span></p>}
        <p><span style={{ color: bot?.online ? "#22D3EE" : "#FF6E6B" }}>●</span> Bot {bot?.online ? "online" : "offline"}{bot?.userTag ? " · " + bot.userTag : ""}{bot?.pingMs !== undefined ? " · ping " + bot.pingMs + "ms" : ""}</p>
      </header>
      {error && <div style={{ ...card, borderColor: "#FF6E6B" }}>{error}</div>}
      <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 16 }}>
        <div style={card}><h3>Status API</h3><p>{health ? health.status + " · db " + health.db : "memuat…"}</p></div>
        <div style={card}><h3>Kill Switch</h3><p>{health?.killSwitch ? "AKTIF — aksi otonom berhenti" : "Nonaktif"}</p>
          <button onClick={toggleKill} style={{ padding: "8px 14px", borderRadius: 8, border: 0, cursor: "pointer", background: health?.killSwitch ? "#22D3EE" : "linear-gradient(90deg,#FF6E6B,#D946EF)", color: "#fff" }}>{health?.killSwitch ? "Matikan kill switch" : "Aktifkan kill switch"}</button></div>
        <div style={card}><h3>Approval menunggu</h3><p>{approvals.filter((a) => a.status === "pending").length}</p></div>
        <div style={card}><h3>Audit tercatat</h3><p>{audit.length}</p></div>
      </section>
      <section style={card}><h2>Server (data bot terakhir)</h2>
        {bot?.snapshot ? <div><p><b>{bot.snapshot.name}</b> · {bot.snapshot.memberCount} member · {bot.snapshot.channels.length} channel · {bot.snapshot.roles.length} role</p>
        <p style={{ color: "#94A3B8" }}>Channel: {bot.snapshot.channels.map((c) => "#" + c.name).join(", ") || "—"}</p>
        <p style={{ color: "#94A3B8" }}>Role: {[...bot.snapshot.roles].sort((x,y)=>y.position-x.position).map((r) => r.name).join(", ") || "—"}</p></div>
        : <p>Belum ada snapshot. Jalankan bot agar heartbeat mengirim data server.</p>}</section>
      <section style={card}><h2>AI &amp; Database</h2>
        {config ? <p>AI {config.ai ? "aktif" : "belum dikonfigurasi"} · model {config.modelSmall} / {config.modelStrong} · provider {config.aiBaseUrl}<br/>Database {config.databaseUrl ? "PostgreSQL server terkonfigurasi" : "PGlite lokal (development)"} · OAuth {config.oauth ? "aktif" : "belum"}</p>
        : <p>Memuat status konfigurasi…</p>}</section>
      <section style={card}><h2>Approval Center</h2>
        {approvals.length === 0 ? <p style={{ color: "#94A3B8" }}>Belum ada approval.</p> : approvals.map((a) => (
          <div key={a.id} style={{ display: "flex", gap: 12, alignItems: "center", borderTop: "1px solid #7C3AED55", padding: "10px 0" }}>
            <span style={{ flex: 1 }}>{a.action} · peminta {a.requesterId} · <b>{a.status}</b></span>
            {a.status === "pending" && <><button onClick={() => decide(a.id, "approve")}>Approve</button><button onClick={() => decide(a.id, "reject")}>Reject</button></>}
          </div>))}
      </section>
      <section style={card}><h2>Analytics</h2>
        {analytics ? <p>Total audit {analytics.auditTotal} · approval pending {analytics.approvals.pending} / approved {analytics.approvals.approved} / rejected {analytics.approvals.rejected} · dokumen knowledge {analytics.knowledgeDocs}<br />
        {Object.entries(analytics.byAction).map(([k, v]) => k + ": " + v).join(" · ") || "Belum ada aksi tercatat."}</p> : <p style={{ color: "#94A3B8" }}>Analytics belum tersedia.</p>}
      </section>
      <section style={card}><h2>Knowledge Base</h2>
        <div style={{ display: "flex", gap: 8 }}>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari FAQ, aturan, panduan…" style={{ flex: 1, padding: "10px 12px", borderRadius: 10, border: "1px solid rgba(248,250,252,0.2)", background: "rgba(9,9,20,0.6)", color: "#F8FAFC" }} />
          <button onClick={async () => { const r = await fetch(API + "/guilds/" + GUILD + "/knowledge/search?q=" + encodeURIComponent(query)).then((x) => x.json()).catch(() => []); setHits(Array.isArray(r) ? r : []); }} style={{ padding: "10px 16px", borderRadius: 10, border: 0, cursor: "pointer", background: "linear-gradient(90deg,#FF6E6B,#D946EF)", color: "#fff" }}>Cari</button>
        </div>
        {hits.map((h) => <div key={h.id} style={{ borderTop: "1px solid rgba(124,58,237,0.3)", padding: "10px 0" }}><b>{h.title}</b> <span style={{ color: "#22D3EE" }}>skor {h.score}</span><br />{h.body}</div>)}
      </section>
      <section style={card}><h2>Security Alerts</h2>
        {alerts.length === 0 ? <p style={{ color: "#94A3B8" }}>Belum ada alert dari bot.</p> :
          [...alerts].reverse().slice(0, 20).map((a) => <div key={a.id} style={{ borderTop: "1px solid rgba(124,58,237,0.3)", padding: "8px 0" }}><b>{a.action}</b> · {a.outcome}<br /><span style={{ color: "#94A3B8" }}>{a.actorId} · {new Date(a.at).toLocaleString("id-ID")}</span></div>)}
      </section>
      <section style={card}><h2>Audit Log</h2>
        {audit.length === 0 ? <p style={{ color: "#94A3B8" }}>Belum ada audit.</p> : audit.slice().reverse().map((a) => (
          <div key={a.id} style={{ borderTop: "1px solid #7C3AED55", padding: "8px 0" }}>{a.at} · {a.action} · {a.actorId} · {a.outcome}</div>))}
      </section>
    </main>
  );
}
