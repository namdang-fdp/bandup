// What only this side knows about accounts, for the administrators' pages. Spring decides who may
// ask and keeps none of it.
import type { Pool } from "pg";
import { z } from "zod";
import { deviceName } from "../email/device";

const MOST = 100;
const wanted = z.union([
  z.strictObject({ email: z.string().trim().min(2).max(320) }),
  z.strictObject({
    subjects: z.array(z.string().min(1).max(128)).min(1).max(MOST),
  }),
]);

/** Accounts whose address contains the text, or the addresses of these accounts. */
export async function people(pool: Pool, input: unknown) {
  const query = wanted.parse(input);
  const columns = 'select id as subject,email,"emailVerified" as verified';
  const { rows } =
    "email" in query
      ? await pool.query(
          columns +
            ' from "user" where position($1 in email)>0 order by email limit $2',
          [query.email.toLowerCase(), MOST],
        )
      : await pool.query(columns + ' from "user" where id=any($1)', [
          query.subjects,
        ]);
  return { people: rows };
}

/** Where somebody is signed in. No address and no id of a session. */
export async function devices(pool: Pool, input: unknown) {
  const { subject } = z
    .strictObject({ subject: z.string().min(1).max(128) })
    .parse(input);
  const { rows } = await pool.query(
    `select "userAgent","createdAt","updatedAt" from session
     where "userId"=$1 and "expiresAt">now() order by "updatedAt" desc limit 20`,
    [subject],
  );
  return {
    devices: rows.map((row) => ({
      name: deviceName(row.userAgent ?? ""),
      signedInAt: row.createdAt,
      renewedAt: row.updatedAt,
    })),
  };
}

/** Refused sign-ins of the last minutes, all accounts together. */
export async function refusedSignIns(pool: Pool, input: unknown) {
  const { minutes } = z
    .strictObject({ minutes: z.number().int().min(1).max(1440) })
    .parse(input);
  const { rows } = await pool.query(
    `select count(*)::int as count from audit_log
     where event_type in('sign-in/email','two-factor/verify') and outcome='failure'
       and created_at>now()-$1*interval '1 minute'`,
    [minutes],
  );
  return { count: rows[0].count as number };
}
