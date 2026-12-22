// Email and password sign-in (the public route sign-in/email is rewritten here).
import { createAuthEndpoint } from "better-auth/api";
import type { Pool } from "pg";
import { z } from "zod";
import type { Send } from "../auth";
import { deny } from "../security/challenge";
import { login } from "./session";
export const passwordLogin = (pool: Pool, send: Send) =>
  createAuthEndpoint(
    "/password-login",
    {
      method: "POST",
      body: z.object({ email: z.email(), password: z.string().max(128) }),
    },
    async (ctx) => {
      const { email, password } = ctx.body;
      const record = await ctx.context.internalAdapter.findUserByEmail(
        email.toLowerCase(),
        { includeAccounts: true },
      );
      const hash = record?.accounts.find(
        (a) => a.providerId === "credential",
      )?.password;
      if (!record || !hash) {
        await ctx.context.password.hash(password);
        deny();
      }
      if (!(await ctx.context.password.verify({ password, hash }))) deny();
      return login(ctx, pool, send, {
        email: record.user.email,
        name: record.user.name,
        accountId: record.user.id,
        provider: "credential",
        passwordHash: hash,
        verified: record.user.emailVerified,
      });
    },
  );
