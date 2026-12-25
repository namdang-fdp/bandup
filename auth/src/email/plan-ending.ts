// A plan that ends soon. Spring knows the plan and decides when; only this side knows the address.
import type { Pool } from "pg";
import { z } from "zod";
import type { Send } from "../auth";

const notice = z.object({
  id: z.uuid(),
  subject: z.string().min(1),
  name: z.string().min(1).max(128),
  locale: z.enum(["vi", "en"]),
  plan: z.string().min(1).max(64),
  endsAt: z.iso.datetime(),
  lastDay: z.boolean(),
});

/** As `remind`: false when this account gets no mail, and safe to ask again with the same id. */
export async function planEnding(pool: Pool, send: Send, input: unknown) {
  const { id, subject, name, locale, plan, endsAt, lastDay } =
    notice.parse(input);
  const { rows } = await pool.query(
    'select email from "user" where id=$1 and "emailVerified" and not locked',
    [subject],
  );
  if (!rows[0]) return false;
  // Apart, as runtimes join the two with words of their own.
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "vi-VN", {
      ...options,
      timeZone: "Asia/Ho_Chi_Minh",
    }).format(new Date(endsAt));
  const date = format({ dateStyle: "long" });
  const time = format({ timeStyle: "short" });
  const ends = locale === "en" ? `${date} at ${time}` : `${time} ngày ${date}`;
  await send({
    email: rows[0].email,
    event: lastDay ? "PLAN_LAST_DAY" : "PLAN_ENDING",
    locale,
    values: { name, plan, ends },
    key: "plan-ending/" + id,
  });
  return true;
}
