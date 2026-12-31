import pg, { type PoolClient, type Pool } from "pg";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
export const digest = (s: string) =>
  createHash("sha256").update(s).digest("hex");
export function database(url: string) {
  if (!url) throw Error("Missing database URL");
  return new pg.Pool({
    connectionString: url,
    options: "-c search_path=auth",
    connectionTimeoutMillis: 5000,
    statement_timeout: 5000,
    max: 10,
  });
}
export async function transaction<T>(
  pool: Pool,
  fn: (db: PoolClient) => Promise<T>,
) {
  const db = await pool.connect();
  try {
    await db.query("begin");
    const result = await fn(db);
    await db.query("commit");
    return result;
  } catch (e) {
    await db.query("rollback");
    throw e;
  } finally {
    db.release();
  }
}
const dir = new URL("../migrations/", import.meta.url);
const files = readdirSync(dir)
  .filter((f) => /^\d+_.*\.sql$/.test(f))
  .sort()
  .map((name) => {
    const sql = readFileSync(new URL(name, dir), "utf8");
    return { name, sql, checksum: digest(sql) };
  });
async function applied(db: Pool | PoolClient) {
  const { rows } = await db.query(
    "select name,checksum from migration_history order by name",
  );
  if (
    !files.length ||
    // A newer release may have added files after ours: they only add to the schema.
    files.some(
      (f, i) =>
        rows[i] && (rows[i].name !== f.name || rows[i].checksum !== f.checksum),
    )
  )
    throw Error("Migration history mismatch");
  return rows.length;
}
export const ready = async (db: Pool) => (await applied(db)) >= files.length;
export function migrate(pool: Pool) {
  return transaction(pool, async (db) => {
    await db.query("select pg_advisory_xact_lock(130013)");
    await db.query(
      "create table if not exists auth.migration_history(name text primary key, checksum text not null, applied_at timestamptz default now())",
    );
    // The previous version still serves. Better to fail than to make it wait behind us.
    await db.query("set local lock_timeout = '5s'");
    for (const f of files.slice(await applied(db))) {
      await db.query(f.sql);
      await db.query(
        "insert into migration_history(name,checksum) values($1,$2)",
        [f.name, f.checksum],
      );
    }
  });
}
