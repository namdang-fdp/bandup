// Change email: both the old and the new address must confirm.
import type { Pool, PoolClient } from "pg";
import type { Send } from "../auth";
import { actor, notice } from "../audit";
import { digest, transaction } from "../db";
import { deny, challenge, consume } from "../security/challenge";
import { lockedUser, type User } from "../security/factor";
import { rotate } from "./sessions";
export async function requestEmailChange(
  db: PoolClient,
  u: User,
  next: string,
  origin: string,
) {
  await db.query("delete from challenge where purpose='email' and subject=$1", [
    u.id,
  ]);
  const proof = await challenge(
    db,
    "email",
    u.id,
    { next, revision: u.revision, old: false, fresh: false },
    30,
  );
  const messages: Parameters<Send>[0][] = [];
  for (const [side, email] of [
    ["old", u.email],
    ["fresh", next],
  ]) {
    const verifier = await challenge(
      db,
      "confirm",
      u.id,
      { change: digest(proof), side },
      30,
    );
    messages.push({
      email,
      event: "confirm",
      url: origin + "/api/auth/confirm-email?proof=" + verifier,
    });
  }
  return messages;
}
export async function confirmEmail(pool: Pool, proof: string, send: Send) {
  const result = await transaction(pool, async (db) => {
    const { subject, payload } = await consume(db, "confirm", proof);
    const u = await lockedUser(db, subject);
    actor(subject);
    const row = (
      await db.query(
        "select payload from challenge where digest=$1 and purpose='email' and subject=$2 and expires_at>now() for update",
        [payload.change, subject],
      )
    ).rows[0];
    if (!row || row.payload.revision !== u.revision) deny();
    const change = row.payload;
    change[payload.side] = true;
    if (!change.old || !change.fresh) {
      await db.query("update challenge set payload=$2 where digest=$1", [
        payload.change,
        change,
      ]);
      return null;
    }
    const accounts = await db.query(
      'select "providerId" from account where "userId"=$1',
      [subject],
    );
    if (accounts.rowCount !== 1 || accounts.rows[0].providerId !== "credential")
      deny();
    await db.query('update "user" set email=$2,"updatedAt"=now() where id=$1', [
      subject,
      change.next,
    ]);
    await rotate(db, subject);
    return u.email;
  });
  if (result) await notice(send, { email: result, event: "email" });
  return Response.json({ completed: !!result });
}
