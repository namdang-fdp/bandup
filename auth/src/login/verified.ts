// First sign-in right after a new address is verified, only in the browser that asked for the
// email. The gateway checks that browser and issues the proof. The route is not in the allowlist.
import { createAuthEndpoint } from "better-auth/api";
import type { Pool } from "pg";
import { z } from "zod";
import type { Send } from "../auth";
import { transaction } from "../db";
import { consume, deny } from "../security/challenge";
import { login } from "./session";
export const verifiedLogin = (pool: Pool, send: Send) =>
  createAuthEndpoint(
    "/verified-login",
    { method: "GET", query: z.object({ proof: z.string() }) },
    async (ctx) => {
      const { subject } = await transaction(pool, (db) =>
        consume(db, "verified", ctx.query.proof),
      );
      const { internalAdapter } = ctx.context;
      const user = await internalAdapter.findUserById(subject);
      const hash = (await internalAdapter.findAccounts(subject)).find(
        (a) => a.providerId === "credential",
      )?.password;
      if (!user || !hash) deny();
      return login(ctx, pool, send, {
        email: user.email,
        name: user.name,
        accountId: user.id,
        provider: "credential",
        passwordHash: hash,
        verified: user.emailVerified,
        firstDevice: true,
      });
    },
  );
