// Study reminders. Spring owns the habit and asks for one mail at a time.
import type { Pool } from "pg";
import { z } from "zod";
import type { Send } from "../auth";

const reminder = z.object({
  id: z.uuid(),
  subject: z.string().min(1),
  name: z.string().min(1).max(128),
  locale: z.enum(["vi", "en"]),
  kind: z.enum(["STREAK_RISK", "GOAL_UNMET", "START", "LAST"]),
  streak: z.number().int().min(0),
  minutes: z.number().int().min(0),
  target: z.number().int().positive(),
  time: z.string().regex(/^\d\d:\d\d$/),
  token: z.string().regex(/^[\w-]{43}$/),
});

/**
 * False when this account gets no mail. Throws when the mail may not have left; the same id can
 * then be sent again without reaching the reader twice.
 */
export async function remind(pool: Pool, send: Send, input: unknown) {
  const { id, subject, name, locale, kind, streak, minutes, target, ...mail } =
    reminder.parse(input);
  const { rows } = await pool.query(
    'select email from "user" where id=$1 and "emailVerified" and not locked',
    [subject],
  );
  if (!rows[0]) return false;
  await send({
    email: rows[0].email,
    event: kind,
    locale,
    values: {
      name,
      streak,
      next: streak + 1,
      minutes,
      target,
      left: Math.max(target - minutes, 0),
      time: mail.time,
    },
    key: "reminder/" + id,
    unsubscribe: mail.token,
  });
  return true;
}

/** Lets a mail program offer its own button (RFC 8058). */
export const unsubscribeHeaders = (origin: string, token: string) => ({
  "List-Unsubscribe": `<${origin}/api/v1/reminders/unsubscribe?token=${token}>`,
  "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
});
