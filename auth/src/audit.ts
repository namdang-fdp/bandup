import { AsyncLocalStorage } from "node:async_hooks";
import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import type { Pool } from "pg";
import type { Send } from "./auth";
import { transaction } from "./db";
type Entry = {
  user?: string;
  provider?: string;
  emailHash?: string;
  locale: string;
  /** Proof held by the browser that asked for a verification email. */
  browser?: string;
  ip?: string;
  agent?: string;
};
export const audit = new AsyncLocalStorage<Entry>();
export function actor(id: string) {
  const entry = audit.getStore();
  if (entry) entry.user = id;
}
export const emailHash = (secret: string, email: string) =>
  createHmac("sha256", secret)
    .update("email:" + email.toLowerCase())
    .digest("hex");
export function identify(secret: string, email: string) {
  const entry = audit.getStore();
  if (entry) entry.emailHash = emailHash(secret, email);
}
export async function record(
  pool: Pool,
  req: Request,
  event: string,
  status: number,
) {
  const data = audit.getStore();
  const ok = status < 400;
  await pool.query(
    "insert into audit_log(user_id,event_type,outcome,reason,ip_address,user_agent,provider,email_hash) values($1,$2,$3,$4,$5,$6,$7,$8)",
    [
      data?.user,
      event,
      ok ? "success" : "failure",
      ok ? null : "HTTP_" + status,
      data?.ip && isIP(data.ip) ? data.ip : null,
      req.headers.get("user-agent")?.slice(0, 256),
      data?.provider,
      data?.user ? null : data?.emailHash,
    ],
  );
}
export async function notice(send: Send, msg: Parameters<Send>[0]) {
  try {
    const entry = audit.getStore();
    await send({ ...msg, locale: entry?.locale, agent: entry?.agent });
  } catch {
    console.error("Account notice delivery failed");
  }
}
export async function cleanup(pool: Pool, days: number) {
  return transaction(pool, async (db) => {
    if (
      !(await db.query("select pg_try_advisory_xact_lock(130014) as acquired"))
        .rows[0].acquired
    )
      return;
    for (;;) {
      const r = await db.query(
        "delete from audit_log where id in(select id from audit_log where created_at<now()-$1*interval '1 day' limit 1000)",
        [days],
      );
      if ((r.rowCount ?? 0) < 1000) break;
    }
    await db.query("delete from challenge where expires_at<now()");
    await db.query('delete from verification where "expiresAt"<now()');
  });
}
