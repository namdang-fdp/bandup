// The only place that creates a session: every sign-in path ends here.
import { randomUUID } from "node:crypto";
import { setSessionCookie } from "better-auth/cookies";
import type { GenericEndpointContext } from "@better-auth/core";
import type { Pool } from "pg";
import type { Send } from "../auth";
import { actor, notice } from "../audit";
import { signUpsOpen } from "../account/sign-up";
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
  /** The browser that just signed up, so there is nothing to warn about. */
  firstDevice?: boolean;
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
    let created = false;
    if (!owner && !info.target && !pending && provider !== "credential") {
      const known = await db.query('select 1 from "user" where email=$1', [
        email,
      ]);
      if (!known.rowCount && !(await signUpsOpen())) return { closed: true };
      const inserted = await db.query(
        'insert into "user"(id,email,name,"emailVerified") values($1,$2,$3,true) on conflict(email) do nothing',
        [randomUUID(), email, info.name || "BandUp"],
      );
      created = !!inserted.rowCount;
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
    return {
      session,
      user: u,
      provider,
      linked: !owner && !created,
      firstDevice: created || !!info.firstDevice,
    };
  });
  if ("closed" in result) return ctx.json({ signUpClosed: true });
  if ("pending" in result) {
    ctx.setCookie(cookie.name, result.pending!, cookie.attributes);
    return ctx.json({ twoFactorRequired: true });
  }
  if (raw) ctx.setCookie(cookie.name, "", { ...cookie.attributes, maxAge: 0 });
  await setSessionCookie(ctx, result, false);
  // Outlives the session, so signing out and in again is not a new device.
  const device = ctx.context.createAuthCookie("device", { maxAge: 31536000 });
  const known = await ctx.getSignedCookie(device.name, ctx.context.secret);
  await ctx.setSignedCookie(
    device.name,
    result.user.id,
    ctx.context.secret,
    device.attributes,
  );
  if (result.linked)
    await notice(send, {
      email: result.user.email,
      event: "link",
      provider: result.provider,
    });
  if (!result.firstDevice && known !== result.user.id)
    await notice(send, { email: result.user.email, event: "device" });
  // After an administrator reset, this session can do nothing but set up a new factor.
  return ctx.json({
    success: true,
    ...(result.user.reset_factor && { twoFactorSetupRequired: true }),
  });
}
