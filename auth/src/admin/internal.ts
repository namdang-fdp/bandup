// What an administrator does to somebody else's account. Spring decides who is an administrator
// and calls this over the private network. This side proves that person is present: a fresh second
// factor travels with the action, so it cannot be spent on another one.
import { APIError } from "better-auth/api";
import type { Pool } from "pg";
import { z } from "zod";
import { rotate } from "../account/sessions";
import { audit, notice } from "../audit";
import type { Send } from "../auth";
import { transaction } from "../db";
import { deny } from "../security/challenge";
import { checkFactor, type User } from "../security/factor";

/**
 * What an action does to the lock; the others leave it alone. `erase` announces that the account
 * will be deleted, `spare` takes that back, and so does `keep` for one that was locked before.
 */
const locks: Record<string, boolean> = {
  lock: true,
  unlock: false,
  erase: true,
  spare: false,
};
/** Names in the admin list are not unique, so these also need the address. */
const addressed = ["recovery", "erase"];

const command = z
  .object({
    action: z.enum([
      "lock",
      "unlock",
      "recovery",
      "revoke",
      "erase",
      "spare",
      "keep",
    ]),
    actor: z.string().min(1),
    subject: z.string().min(1),
    reason: z.string().trim().min(1).max(200),
    code: z.string().min(1).max(64),
    email: z.string().max(320).optional(),
    locale: z.enum(["vi", "en"]).default("vi"),
  })
  .refine((v) => !addressed.includes(v.action) || v.email);

/** Each refusal with the HTTP status that carries it. */
export const refusals = {
  INVALID_CODE: 403,
  NOT_FOUND: 404,
  EMAIL_MISMATCH: 409,
  NO_TWO_FACTOR: 409,
} as const;
class Refusal extends Error {
  constructor(readonly code: keyof typeof refusals) {
    super(code);
  }
}

/** Returns why it refused, or nothing once the action is committed. */
export async function administer(
  pool: Pool,
  send: Send,
  secret: string,
  input: unknown,
) {
  const { action, actor, subject, reason, code, email, locale } =
    command.parse(input);
  const log =
    "insert into audit_log(user_id,actor_id,event_type,reason,outcome)";
  let done: { email: string; changed: boolean };
  try {
    done = await transaction(pool, async (db) => {
      if (actor === subject) deny();
      // In id order, so two administrators acting at once cannot deadlock.
      const users: User[] = (
        await db.query(
          'select * from "user" where id=any($1) order by id for update',
          [[actor, subject]],
        )
      ).rows;
      const admin = users.find((u) => u.id === actor);
      const user = users.find((u) => u.id === subject);
      if (!admin || admin.locked) deny();
      // These come before the code, so a mistake here does not use it up.
      if (!user) throw new Refusal("NOT_FOUND");
      if (
        addressed.includes(action) &&
        user.email !== email!.trim().toLowerCase()
      )
        throw new Refusal("EMAIL_MISMATCH");
      if (action === "recovery" && !user.factor && !user.reset_factor)
        throw new Refusal("NO_TWO_FACTOR");
      await checkFactor(db, admin, secret, code);

      let changed = true;
      if (action === "recovery") {
        changed = !user.reset_factor;
        await db.query(
          'update "user" set factor=null,backups=null,last_step=null,reset_factor=true where id=$1',
          [subject],
        );
      }
      const locked = locks[action];
      if (locked !== undefined) {
        // A deletion is news also to somebody who was locked before.
        if (action === "lock" || action === "unlock")
          changed = user.locked !== locked;
        await db.query('update "user" set locked=$2 where id=$1', [
          subject,
          locked,
        ]);
      }
      await rotate(db, subject);
      await db.query(log + " values($1,$2,$3,$4,'success')", [
        subject,
        actor,
        action,
        reason,
      ]);
      return { email: user.email, changed };
    });
  } catch (e) {
    if (!(e instanceof Refusal || e instanceof APIError)) throw e;
    const refused = e instanceof Refusal ? e.code : "INVALID_CODE";
    await pool.query(log + " values($1,$2,$3,$4,'failure')", [
      subject,
      actor,
      action,
      refused,
    ]);
    return refused;
  }
  // Not awaited: a slow mail server would outlast Spring's timeout and make a finished action look
  // failed. Repeating an action that changed nothing stays silent.
  if (done.changed)
    audit.run(
      { locale },
      () => void notice(send, { email: done.email, event: action }),
    );
}
