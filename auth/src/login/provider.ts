// Google, GitHub and Facebook: the OAuth callback, and the extra email proof
// for providers that do not vouch for the address.
import {
  APIError,
  createAuthEndpoint,
  getSessionFromCtx,
} from "better-auth/api";
import { parseState } from "better-auth/oauth2";
import type { Pool } from "pg";
import { z } from "zod";
import type { Config, Send } from "../auth";
import { audit } from "../audit";
import { transaction, digest } from "../db";
import { token, deny, challenge, consume } from "../security/challenge";
import { login } from "./session";
export const providerCallback = (pool: Pool, c: Config, send: Send) =>
  createAuthEndpoint(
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
      if (!accountId.trim() || ["null", "undefined", "NaN"].includes(accountId))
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
          locale: audit.getStore()?.locale,
          url: c.origin + "/api/auth/verify-provider?proof=" + proof,
        });
        return ctx.json({ emailVerificationRequired: true });
      }
      return login(ctx, pool, send, info);
    },
  );
export const providerProof = (pool: Pool, send: Send) =>
  createAuthEndpoint(
    "/verify-provider",
    { method: "GET", query: z.object({ proof: z.string() }) },
    async (ctx) => {
      const cookie = ctx.context.createAuthCookie("provider_proof");
      const row = await transaction(pool, (db) =>
        consume(db, "provider", ctx.query.proof),
      );
      if (row.subject !== digest(ctx.getCookie(cookie.name) || "")) deny();
      ctx.setCookie(cookie.name, "", { ...cookie.attributes, maxAge: 0 });
      return login(ctx, pool, send, { ...row.payload, verified: true });
    },
  );
