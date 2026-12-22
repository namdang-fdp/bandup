// Second step: finishes a sign-in that is waiting for TOTP or a backup code.
import { createAuthEndpoint } from "better-auth/api";
import type { Pool } from "pg";
import { z } from "zod";
import type { Send } from "../auth";
import { login } from "./session";
export const twoFactorVerify = (pool: Pool, send: Send) =>
  createAuthEndpoint(
    "/two-factor/verify",
    { method: "POST", body: z.object({ code: z.string() }) },
    (ctx) => login(ctx, pool, send, undefined, ctx.body.code),
  );
