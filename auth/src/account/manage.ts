// POST /manage/:action. This file is the security gate; the order matters.
import { createAuthEndpoint, getSessionFromCtx } from "better-auth/api";
import type { Pool } from "pg";
import { z } from "zod";
import type { Config, Send } from "../auth";
import { notice, actor } from "../audit";
import { transaction } from "../db";
import { deny } from "../security/challenge";
import { lockedUser, checkFactor } from "../security/factor";
import { passwordSchema } from "../security/password-policy";
import { requestEmailChange } from "./email-change";
import { setPassword, unlink } from "./methods";
import { disable, enable, enroll, issueBackupCodes } from "./mfa";
import { overview, revoke, rotate } from "./sessions";
const body = z.object({
  password: z.string().max(128).optional(),
  code: z.string().max(64).optional(),
  newPassword: passwordSchema.optional(),
  email: z.email().optional(),
  provider: z.enum(["github", "facebook", "google"]).optional(),
  id: z.string().optional(),
  proof: z.string().optional(),
});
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

        // 1. Actions that need only the session.
        if (action === "list") return overview(db, u, session, accounts);
        if (action === "revoke" && input.id) return revoke(db, id, input.id);
        if (action === "revoke-all") {
          await rotate(db, id);
          return { success: true };
        }
        // 2. Actions that prove themselves with a TOTP code.
        if (action === "enable" || action === "regenerate") {
          if (action === "enable")
            await enable(db, u, c.secret, session, input.code);
          else await checkFactor(db, u, c.secret, input.code || "");
          const backupCodes = await issueBackupCodes(db, c.secret, id, session);
          messages.push({ email: u.email, event: action });
          return { backupCodes };
        }
        // 3. Everything else: password (or a session under 5 minutes) plus MFA.
        const fresh = Date.now() - active.createdAt.getTime() <= 300000;
        // After a reset only enroll gets this far, right after the user typed the password.
        if (hash && !(u.reset_factor && fresh)) {
          if (
            !input.password ||
            !(await ctx.context.password.verify({
              password: input.password,
              hash,
            }))
          )
            deny();
        } else if (!fresh) deny();
        if (u.factor) await checkFactor(db, u, c.secret, input.code || "");
        switch (action) {
          case "enroll":
            return enroll(db, u, c.secret, session);
          case "disable":
            await disable(db, u, session);
            break;
          case "password": {
            if (!input.newPassword) deny();
            const next = await ctx.context.password.hash(input.newPassword);
            await setPassword(db, id, session, next);
            break;
          }
          case "unlink":
            if (!input.provider || accounts.length <= 1) deny();
            await unlink(db, id, input.provider);
            break;
          case "email": {
            const next = input.email?.toLowerCase();
            if (!hash || accounts.length !== 1 || !next || next === u.email)
              deny();
            messages.push(...(await requestEmailChange(db, u, next, c.origin)));
            return { pending: true };
          }
          default:
            deny();
        }
        messages.push({
          email: u.email,
          event: action,
          provider: input.provider,
        });
        return { success: true };
      });
      for (const msg of messages) await notice(send, msg);
      return ctx.json(result);
    },
  );
}
