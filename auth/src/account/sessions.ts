// List and revoke sessions.
import type { PoolClient } from "pg";
import { deny } from "../security/challenge";
import type { User } from "../security/factor";
export async function rotate(db: PoolClient, id: string, keep?: string) {
  await db.query('update "user" set revision=revision+1 where id=$1', [id]);
  await db.query(
    'delete from session where "userId"=$1 and id is distinct from $2',
    [id, keep ?? null],
  );
  await db.query("delete from challenge where subject=$1", [id]);
  await db.query("delete from verification where value=$1", [id]);
}
export async function overview(
  db: PoolClient,
  u: User,
  session: string,
  accounts: { providerId: string }[],
) {
  return {
    providers: accounts.map((a) => a.providerId),
    twoFactor: !!u.factor,
    sessions: (
      await db.query(
        'select id,"userAgent","createdAt","expiresAt",id=$2 as current from session where "userId"=$1 and "expiresAt">now()',
        [u.id, session],
      )
    ).rows,
  };
}
export async function revoke(db: PoolClient, id: string, target: string) {
  if (
    !(
      await db.query('delete from session where id=$1 and "userId"=$2', [
        target,
        id,
      ])
    ).rowCount
  )
    deny();
  return { success: true };
}
