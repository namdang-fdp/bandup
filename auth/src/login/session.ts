// The only place that creates a session: every sign-in path ends here.
import { randomUUID } from "node:crypto";
import { setSessionCookie } from "better-auth/cookies";
import type { GenericEndpointContext } from "@better-auth/core";
import type { Pool } from "pg";
import type { Send } from "../auth";
import { actor, notice } from "../audit";
import { transaction } from "../db";
import { token, deny, challenge, consume } from "../security/challenge";
import { lockedUser, checkFactor } from "../security/factor";
export interface Login {
  email: string;
  name: string;
  provider: string;
  accountId: string;
  target?: string;
  sessionId?: string;
  passwordHash?: string;
  verified: boolean;
}
export async function login(
  ctx: GenericEndpointContext,
  pool: Pool,
  send: Send,
  login?: Login,
  code?: string,
) {
  const cookie = ctx.context.createAuthCookie("pending", { maxAge: 300 });
  const raw = ctx.getCookie(cookie.name);
  const result = await transaction(pool, async (db) => {
    const pending = login ? null : await consume(db, "login", raw || "");
    const info: Login = login ?? pending.payload.info;
    const { provider, accountId, email } = info;
    if (!info.verified) deny();
    // Lock the user for the entire check, account insert and session insert.
    // The account uniqueness constraints arbitrate concurrent first links.
    const owner = (
      await db.query(
        'select "userId" from account where "providerId"=$1 and "accountId"=$2',
        [provider, accountId],
      )
    ).rows[0]?.userId;
    if (!owner && !info.target && !pending && provider !== "credential") {
      await db.query(
        'insert into "user"(id,email,name,"emailVerified") values($1,$2,$3,true) on conflict(email) do nothing',
        [randomUUID(), email, info.name || "BandUp"],
      );
    }
    const id =
      owner ??
      (await db.query('select id from "user" where email=$1', [email])).rows[0]
        ?.id;
    const u = await lockedUser(db, id);
    actor(id);
    if (
      u.email !== email ||
      (info.target && u.id !== info.target) ||
      (pending &&
        (u.id !== pending.subject || u.revision !== pending.payload.revision))
    )
      deny();
    if (
      info.target &&
      (!info.sessionId ||
        !(
          await db.query(
            'select 1 from session where id=$1 and "userId"=$2 and "expiresAt">now()',
            [info.sessionId, id],
          )
        ).rowCount)
    )
      deny();
    if (provider === "credential" && !pending) {
      const stored = (
        await db.query(
          'select password from account where "userId"=$1 and "providerId"=$2',
          [id, provider],
        )
      ).rows[0];
      if (!stored || stored.password !== info.passwordHash) deny();
    }
    if (u.factor && !pending) {
      return {
        pending: await challenge(db, "login", id, {
          revision: u.revision,
          info: { ...info, passwordHash: undefined },
        }),
      };
    }
    if (pending) await checkFactor(db, u, ctx.context.secret, code || "");
    if (!owner) {
      if (provider === "credential") deny();
      await db.query(
        'insert into account(id,"providerId","accountId","userId","updatedAt") values($1,$2,$3,$4,now())',
        [randomUUID(), provider, accountId, id],
      );
    }
    const seen = await db.query(
      'select 1 from session where "userId"=$1 and "userAgent"=$2',
      [id, ctx.headers?.get("user-agent")?.slice(0, 256)],
    );
    // Better Auth signs the cookie only after this transaction commits.
    const session = (
      await db.query(
        `insert into session(id,token,"userId","expiresAt","updatedAt","userAgent") values($1,$2,$3,now()+interval '30 days',now(),$4) returning *`,
        [
          randomUUID(),
          token(),
          id,
          ctx.headers?.get("user-agent")?.slice(0, 256),
        ],
      )
    ).rows[0];
    return { session, user: u, linked: !owner, device: !seen.rowCount };
  });
  if ("pending" in result) {
    ctx.setCookie(cookie.name, result.pending!, cookie.attributes);
    return ctx.json({ twoFactorRequired: true });
  }
  if (raw) ctx.setCookie(cookie.name, "", { ...cookie.attributes, maxAge: 0 });
  await setSessionCookie(ctx, result, false);
  if (result.linked)
    await notice(send, { email: result.user.email, event: "link" });
  if (result.device)
    await notice(send, { email: result.user.email, event: "device" });
  return ctx.json({ success: true });
}
