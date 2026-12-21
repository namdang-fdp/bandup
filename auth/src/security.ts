import type { Send } from "./auth";
import { actor, notice } from "./audit";
import { randomBytes, randomUUID } from "node:crypto";
import { createOTP } from "@better-auth/utils/otp";
import {
  symmetricEncrypt,
  symmetricDecrypt,
  constantTimeEqual,
} from "better-auth/crypto";
import { setSessionCookie } from "better-auth/cookies";
import type { GenericEndpointContext } from "@better-auth/core";
import { APIError } from "better-auth/api";
import type { Pool, PoolClient } from "pg";
import { transaction, digest } from "./db";
export const token = () => randomBytes(32).toString("base64url");
export function deny(): never {
  throw new APIError("UNAUTHORIZED", {
    code: "INVALID_PROOF",
    message: "Authentication required",
  });
}
export const seal = (key: string, data: string) =>
  symmetricEncrypt({ key, data });
export const open = (key: string, data: string) =>
  symmetricDecrypt({ key, data });
export interface User {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
  factor: string | null;
  backups: string | null;
  locked: boolean;
  revision: number;
  last_step: string | null;
  reset_factor: boolean;
}
export async function lockedUser(db: PoolClient, id: string) {
  const user: User = (
    await db.query('select * from "user" where id=$1 for update', [id])
  ).rows[0];
  if (!user || user.locked || !user.emailVerified) deny();
  return user;
}
export async function checkFactor(
  db: PoolClient,
  u: User,
  key: string,
  code: string,
) {
  if (!u.factor || !code) deny();
  const step = Math.floor(Date.now() / 30000);
  if (/^\d{6}$/.test(code)) {
    if (
      Number(u.last_step) >= step ||
      !(await createOTP(await open(key, u.factor)).verify(code, { window: 0 }))
    )
      deny();
    await db.query('update "user" set last_step=$2 where id=$1', [u.id, step]);
  } else {
    const codes: string[] = JSON.parse(await open(key, u.backups!));
    const index = codes.findIndex((v) => constantTimeEqual(v, code));
    if (index < 0) deny();
    codes.splice(index, 1);
    await db.query('update "user" set backups=$2 where id=$1', [
      u.id,
      await seal(key, JSON.stringify(codes)),
    ]);
  }
}
export async function challenge(
  db: PoolClient,
  purpose: string,
  subject: string,
  data: object,
  minutes = 5,
) {
  const raw = token();
  await db.query(
    "insert into challenge values($1,$2,$3,$4,now()+$5*interval '1 minute')",
    [digest(raw), purpose, subject, data, minutes],
  );
  return raw;
}
export async function consume(db: PoolClient, purpose: string, raw: string) {
  const row = (
    await db.query(
      "delete from challenge where digest=$1 and purpose=$2 and expires_at>clock_timestamp() returning *",
      [digest(raw), purpose],
    )
  ).rows[0];
  if (!row) deny();
  return row;
}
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
