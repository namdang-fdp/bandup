import { gateway } from "./gateway";
import { transaction, digest } from "./db";
import { audit, notice, actor } from "./audit";
import { challenge, consume, token, deny, login } from "./security";
import { management } from "./manage";
import { betterAuth, type BetterAuthOptions } from "better-auth";
import {
  APIError,
  createAuthEndpoint,
  getSessionFromCtx,
} from "better-auth/api";
import { parseState } from "better-auth/oauth2";
import type { Pool } from "pg";
import { z } from "zod";

export type Config = {
  origin: string;
  secret: string;
  serviceKey: string;
  retention: number;
  providers: BetterAuthOptions["socialProviders"];
};
export type Send = (msg: {
  email: string;
  event: string;
  url?: string;
  locale?: string;
}) => Promise<void>;
export function createService(c: Config, pool: Pool, send: Send) {
  const auth = betterAuth({
    database: pool,
    baseURL: c.origin,
    secret: c.secret,
    trustedOrigins: [c.origin],
    socialProviders: c.providers,
    verification: { storeIdentifier: "hashed" },
    logger: { disabled: true },
    rateLimit: { enabled: false },
    advanced: {
      cookiePrefix: "bandup",
      useSecureCookies: c.origin.startsWith("https:"),
      defaultCookieAttributes: { sameSite: "lax", httpOnly: true, path: "/" },
    },
    session: {
      expiresIn: 2592000,
      updateAge: 86400,
      cookieCache: { enabled: false },
    },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      revokeSessionsOnPasswordReset: true,
      resetPasswordTokenExpiresIn: 1800,
      sendResetPassword: async ({ user, token }) => {
        if (
          (
            await pool.query(
              'select 1 from account where "userId"=$1 and "providerId"=\'credential\'',
              [user.id],
            )
          ).rowCount
        )
          await notice(send, {
            email: user.email,
            url: c.origin + "/reset-password#" + token,
            event: "reset",
          });
      },
      onPasswordReset: async ({ user }) => {
        actor(user.id);
        await transaction(pool, async (db) => {
          await db.query('update "user" set revision=revision+1 where id=$1', [
            user.id,
          ]);
          await db.query("delete from verification where value=$1", [user.id]);
          await db.query('delete from session where "userId"=$1', [user.id]);
        });
        await notice(send, { email: user.email, event: "password" });
      },
    },
    emailVerification: {
      expiresIn: 86400,
      sendOnSignUp: true,
      autoSignInAfterVerification: false,
      sendVerificationEmail: async ({ user, url, token }) => {
        await pool.query(
          `insert into challenge values($1,'verify',$2,'{}',now()+interval '24 hours') on conflict do nothing`,
          [digest(token), user.id],
        );
        await send({
          email: user.email,
          url,
          event: "verify",
          locale: audit.getStore()?.locale,
        });
      },
    },
    plugins: [
      {
        id: "bandup",
        endpoints: {
          manage: management(pool, c, send),
          bandupCallback: createAuthEndpoint(
            "/provider/:id",
            {
              method: "GET",
              query: z.object({
                state: z.string(),
                code: z.string(),
                iss: z.string().optional(),
              }),
            },
            async (ctx) => {
              const state = await parseState(ctx);
              const provider = ctx.context.socialProviders.find(
                (p) => p.id === ctx.params.id,
              );
              if (
                !provider ||
                state.bandupProvider !== provider.id ||
                (ctx.query.iss &&
                  provider.issuer &&
                  ctx.query.iss !== provider.issuer) ||
                (provider.requiresIdTokenNonce && !state.idTokenNonce)
              )
                deny();
              const tokens = await provider.validateAuthorizationCode({
                code: ctx.query.code,
                codeVerifier: state.codeVerifier,
                redirectURI: c.origin + "/api/auth/callback/" + provider.id,
              });
              if (!tokens) deny();
              const data = await provider.getUserInfo({
                ...tokens,
                expectedIdTokenNonce: state.idTokenNonce,
              });
              if (!data?.user.email)
                throw new APIError("BAD_REQUEST", {
                  code: "EMAIL_REQUIRED",
                  message: "Use a sign-in method that provides your email.",
                });
              const accountId = String(
                await provider.accountSubject({ tokens, profile: data.data }),
              );
              if (
                !accountId.trim() ||
                ["null", "undefined", "NaN"].includes(accountId)
              )
                deny();
              const current = state.link ? await getSessionFromCtx(ctx) : null;
              if (state.link && state.link.userId !== current?.user.id) deny();
              const info = {
                sessionId: current?.session.id,
                provider: provider.id,
                email: z.email().parse(data.user.email).toLowerCase(),
                accountId,
                name: data.user.name || "",
                verified: data.user.emailVerified === true,
                target: state.link?.userId,
              };
              if (!info.verified) {
                const binding = token();
                const cookie = ctx.context.createAuthCookie("provider_proof", {
                  maxAge: 600,
                });
                const proof = await transaction(pool, (db) =>
                  challenge(db, "provider", digest(binding), info, 10),
                );
                ctx.setCookie(cookie.name, binding, cookie.attributes);
                await send({
                  email: info.email,
                  event: "verify",
                  url: c.origin + "/api/auth/verify-provider?proof=" + proof,
                });
                return ctx.json({ emailVerificationRequired: true });
              }
              return login(ctx, pool, send, info);
            },
          ),
          bandupProviderProof: createAuthEndpoint(
            "/verify-provider",
            { method: "GET", query: z.object({ proof: z.string() }) },
            async (ctx) => {
              const cookie = ctx.context.createAuthCookie("provider_proof");
              const row = await transaction(pool, (db) =>
                consume(db, "provider", ctx.query.proof),
              );
              if (row.subject !== digest(ctx.getCookie(cookie.name) || ""))
                deny();
              ctx.setCookie(cookie.name, "", {
                ...cookie.attributes,
                maxAge: 0,
              });
              return login(ctx, pool, send, { ...row.payload, verified: true });
            },
          ),
          bandupVerify: createAuthEndpoint(
            "/two-factor/verify",
            { method: "POST", body: z.object({ code: z.string() }) },
            (ctx) => login(ctx, pool, send, undefined, ctx.body.code),
          ),
          bandupPassword: createAuthEndpoint(
            "/password-login",
            {
              method: "POST",
              body: z.object({
                email: z.email(),
                password: z.string().max(128),
              }),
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
              if (!(await ctx.context.password.verify({ password, hash })))
                deny();
              return login(ctx, pool, send, {
                email: record.user.email,
                name: record.user.name,
                accountId: record.user.id,
                provider: "credential",
                passwordHash: hash,
                verified: record.user.emailVerified,
              });
            },
          ),
        },
      },
    ],
  });
  return gateway(c, pool, send, auth.handler);
}
