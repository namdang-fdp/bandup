// Two-factor: enroll, confirm, backup codes, disable.
import { createOTP } from "@better-auth/utils/otp";
import type { PoolClient } from "pg";
import { digest } from "../db";
import { token, deny, consume } from "../security/challenge";
import { seal, open, type User } from "../security/factor";
import { rotate } from "./sessions";
export async function enroll(
  db: PoolClient,
  u: User,
  secret: string,
  session: string,
) {
  if (u.factor) deny();
  const key = token();
  await db.query(
    "delete from challenge where purpose='enroll' and subject=$1",
    [u.id],
  );
  await db.query(
    "insert into challenge values($1,'enroll',$2,$3,now()+interval '5 minutes')",
    [digest(session), u.id, { key: await seal(secret, key) }],
  );
  return { uri: createOTP(key).url("BandUp", u.email) };
}
export async function enable(
  db: PoolClient,
  u: User,
  secret: string,
  session: string,
  code?: string,
) {
  if (u.factor) deny();
  const pending = await consume(db, "enroll", session);
  const key = await open(secret, pending.payload.key);
  if (
    pending.subject !== u.id ||
    !code ||
    !(await createOTP(key).verify(code, { window: 0 }))
  )
    deny();
  await db.query(
    'update "user" set factor=$2,last_step=$3,reset_factor=false where id=$1',
    [u.id, pending.payload.key, Math.floor(Date.now() / 30000)],
  );
}
export async function issueBackupCodes(
  db: PoolClient,
  secret: string,
  id: string,
  session: string,
) {
  const backupCodes = Array.from({ length: 10 }, () => token().slice(0, 16));
  await db.query('update "user" set backups=$2 where id=$1', [
    id,
    await seal(secret, JSON.stringify(backupCodes)),
  ]);
  await rotate(db, id, session);
  return backupCodes;
}
export async function disable(db: PoolClient, u: User, session: string) {
  if (!u.factor) deny();
  await db.query(
    'update "user" set factor=null,backups=null,last_step=null where id=$1',
    [u.id],
  );
  await rotate(db, u.id, session);
}
