const SECRET_KEY = /(token|secret|password|api[_-]?key|authorization)/i;
export function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, SECRET_KEY.test(k) ? "[REDACTED]" : redact(v)]));
  return value;
}
export interface Logger { info(msg: string, meta?: Record<string, unknown>): void; warn(msg: string, meta?: Record<string, unknown>): void; error(msg: string, meta?: Record<string, unknown>): void }
export function createLogger(service: string, sink: (line: string) => void = (l) => console.log(l)): Logger {
  const emit = (level: string) => (msg: string, meta: Record<string, unknown> = {}) =>
    sink(JSON.stringify({ ts: new Date().toISOString(), level, service, msg, ...(redact(meta) as Record<string, unknown>) }));
  return { info: emit("info"), warn: emit("warn"), error: emit("error") };
}
