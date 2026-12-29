// Deletes an account for good. Spring decides when, a day after an administrator ordered it, and
// asks again until this answers. Only this side knows the address, so the last mail leaves here.
import type { Pool } from "pg";
import { z } from "zod";
import type { Send } from "../auth";
import { emailHash } from "../audit";
import { transaction } from "../db";

const order = z.object({
  /** The same for every attempt, so that nobody gets the last mail twice. */
  id: z.uuid(),
  subject: z.string().min(1).max(128),
  locale: z.enum(["vi", "en"]).default("vi"),
  /** After a restored backup: the mail went out the first time. */
  silent: z.boolean().default(false),
});

/** Safe to repeat. An account that is not there counts as deleted. */
export async function erase(
  pool: Pool,
  send: Send,
  secret: string,
  input: unknown,
) {
  const { id, subject, locale, silent } = order.parse(input);
  const { rows } = await pool.query('select email from "user" where id=$1', [
    subject,
  ]);
  const email: string | undefined = rows[0]?.email;
  if (email && !silent) await farewell(send, { id, email, locale });
  await transaction(pool, async (db) => {
    await db.query("delete from challenge where subject=$1", [subject]);
    await db.query("delete from verification where value=$1", [subject]);
    // Sessions and sign-in methods go with it.
    await db.query('delete from "user" where id=$1', [subject]);
    // What was refused or changed is still counted. The words of an administrator may name them.
    await db.query(
      `update audit_log set user_id=null,email_hash=null,ip_address=null,user_agent=null,
         reason=case when actor_id is null then reason end
       where user_id=$1 or email_hash=$2`,
      [subject, email ? emailHash(secret, email) : null],
    );
    await db.query("update audit_log set actor_id=null where actor_id=$1", [
      subject,
    ]);
  });
  return { erased: true };
}

/** Somebody who asked to be forgotten is not kept because of a mail server. */
async function farewell(
  send: Send,
  to: { id: string; email: string; locale: string },
) {
  for (let left = 3; left > 0; left--)
    try {
      await send({
        email: to.email,
        event: "erased",
        locale: to.locale,
        key: "account-erased/" + to.id,
      });
      return;
    } catch {
      console.error(
        "Last mail of a deleted account failed, tries left:",
        left - 1,
      );
    }
}
