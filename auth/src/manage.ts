import { createAuthEndpoint, getSessionFromCtx } from "better-auth/api";
import { createOTP } from "@better-auth/utils/otp";
import type { Pool, PoolClient } from "pg";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { digest, transaction } from "./db";
import {
  deny,
  lockedUser,
  checkFactor,
  seal,
  open,
  token,
  challenge,
  consume,
} from "./security";
import type { Config, Send } from "./auth";
import { notice, actor } from "./audit";
export const passwordSchema = z
  .string()
  .min(8)
  .max(128)
  .refine(
    (v) =>
      v.trim().length > 0 &&
      !/^(?:password|qwerty|12345678|letmein|iloveyou|admin|bandup|abc123|welcome|11111111)[\d!@#$]*$/i.test(
        v,
      ),
  );
const body = z.object({
  password: z.string().max(128).optional(),
  code: z.string().max(64).optional(),
  newPassword: passwordSchema.optional(),
  email: z.email().optional(),
  provider: z.enum(["github", "facebook", "google"]).optional(),
  id: z.string().optional(),
  proof: z.string().optional(),
});
export async function rotate(db: PoolClient, id: string, keep?: string) {
  await db.query('update "user" set revision=revision+1 where id=$1', [id]);
  await db.query(
    'delete from session where "userId"=$1 and id is distinct from $2',
    [id, keep ?? null],
  );
  await db.query("delete from challenge where subject=$1", [id]);
  await db.query("delete from verification where value=$1", [id]);
}
export function management(pool: Pool, c: Config, send: Send) {
  return createAuthEndpoint(
    "/manage/:action",
    { method: "POST", body },
    async (ctx) => {
      const input = ctx.body;
      const action = ctx.params.action;
      const current = await getSessionFromCtx(ctx);
      if (!current) deny();
      const id = current.user.id;
      actor(id);
      const session = current.session.id;
      const messages: Parameters<Send>[0][] = [];
      const result = await transaction(pool, async (db) => {
        const u = await lockedUser(db, id);
        const active = (
          await db.query(
            'select * from session where id=$1 and "userId"=$2 and "expiresAt">now()',
            [session, id],
          )
        ).rows[0];
        if (!active) deny();
        const accounts = (
          await db.query(
            'select "providerId",password from account where "userId"=$1',
            [id],
          )
        ).rows;
        const hash = accounts.find(
          (a) => a.providerId === "credential",
        )?.password;
        if (u.reset_factor && !["enroll", "enable"].includes(action)) deny();
        if (action === "list")
          return {
            providers: accounts.map((a) => a.providerId),
            twoFactor: !!u.factor,
            sessions: (
              await db.query(
                'select id,"userAgent","createdAt","expiresAt",id=$2 as current from session where "userId"=$1 and "expiresAt">now()',
                [id, session],
              )
            ).rows,
          };
        if (action === "revoke" && input.id) {
          if (
            !(
              await db.query(
                'delete from session where id=$1 and "userId"=$2',
                [input.id, id],
              )
            ).rowCount
          )
            deny();
          return { success: true };
        }
        if (action === "revoke-all") {
          await rotate(db, id);
          return { success: true };
        }
        if (action === "enable" || action === "regenerate") {
          if (action === "enable") {
            if (u.factor) deny();
            const pending = await consume(db, "enroll", session);
            const key = await open(c.secret, pending.payload.key);
            if (
              pending.subject !== id ||
              !input.code ||
              !(await createOTP(key).verify(input.code, { window: 0 }))
            )
              deny();
            await db.query(
              'update "user" set factor=$2,last_step=$3,reset_factor=false where id=$1',
              [id, pending.payload.key, Math.floor(Date.now() / 30000)],
            );
          } else await checkFactor(db, u, c.secret, input.code || "");
          const backupCodes = Array.from({ length: 10 }, () =>
            token().slice(0, 16),
          );
          await db.query('update "user" set backups=$2 where id=$1', [
            id,
            await seal(c.secret, JSON.stringify(backupCodes)),
          ]);
          await rotate(db, id, session);
          messages.push({ email: u.email, event: action });
          return { backupCodes };
        }
        if (hash) {
          if (
            !input.password ||
            !(await ctx.context.password.verify({
              password: input.password,
              hash,
            }))
          )
            deny();
        } else if (Date.now() - active.createdAt.getTime() > 300000) deny();
        if (u.factor) await checkFactor(db, u, c.secret, input.code || "");
        switch (action) {
          case "enroll": {
            if (u.factor) deny();
            const key = token();
            await db.query(
              "delete from challenge where purpose='enroll' and subject=$1",
              [id],
            );
            await db.query(
              "insert into challenge values($1,'enroll',$2,$3,now()+interval '5 minutes')",
              [digest(session), id, { key: await seal(c.secret, key) }],
            );
            return { uri: createOTP(key).url("BandUp", u.email) };
          }
          case "disable":
            if (!u.factor) deny();
            await db.query(
              'update "user" set factor=null,backups=null,last_step=null where id=$1',
              [id],
            );
            await rotate(db, id, session);
            break;
          case "password": {
            if (!input.newPassword) deny();
            const password = await ctx.context.password.hash(input.newPassword);
            await db.query(
              `insert into account(id,"providerId","accountId","userId",password,"updatedAt") values($1,'credential',$2,$2,$3,now()) on conflict ("userId","providerId") do update set password=excluded.password,"updatedAt"=now()`,
              [randomUUID(), id, password],
            );
            await rotate(db, id, session);
            break;
          }
          case "unlink":
            if (!input.provider || accounts.length <= 1) deny();
            if (
              !(
                await db.query(
                  'delete from account where "userId"=$1 and "providerId"=$2',
                  [id, input.provider],
                )
              ).rowCount
            )
              deny();
            await db.query(
              'update "user" set revision=revision+1 where id=$1',
              [id],
            );
            break;
          case "email": {
            const next = input.email?.toLowerCase();
            if (!hash || accounts.length !== 1 || !next || next === u.email)
              deny();
            await db.query(
              "delete from challenge where purpose='email' and subject=$1",
              [id],
            );
            const proof = await challenge(
              db,
              "email",
              id,
              { next, revision: u.revision, old: false, fresh: false },
              30,
            );
            for (const [side, email] of [
              ["old", u.email],
              ["fresh", next],
            ]) {
              const verifier = await challenge(
                db,
                "confirm",
                id,
                { change: digest(proof), side },
                30,
              );
              messages.push({
                email,
                event: "confirm",
                url: c.origin + "/api/auth/confirm-email?proof=" + verifier,
              });
            }
            return { pending: true };
          }
          default:
            deny();
        }
        messages.push({ email: u.email, event: action });
        return { success: true };
      });
      for (const msg of messages) await notice(send, msg);
      return ctx.json(result);
    },
  );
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
