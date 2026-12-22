// Better Auth configuration only. Behaviour lives in login/ and account/.
import { betterAuth, type BetterAuthOptions } from "better-auth";
import type { Pool } from "pg";
import { emailHooks } from "./account/hooks";
import { management } from "./account/manage";
import { gateway } from "./http/gateway";
import { passwordLogin } from "./login/password";
import { providerCallback, providerProof } from "./login/provider";
import { twoFactorVerify } from "./login/two-factor";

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
  const hooks = emailHooks(pool, c, send);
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
      sendResetPassword: hooks.sendResetPassword,
      onPasswordReset: hooks.onPasswordReset,
    },
    emailVerification: {
      expiresIn: 86400,
      sendOnSignUp: true,
      autoSignInAfterVerification: false,
      sendVerificationEmail: hooks.sendVerificationEmail,
    },
    plugins: [
      {
        id: "bandup",
        endpoints: {
          manage: management(pool, c, send),
          bandupCallback: providerCallback(pool, c, send),
          bandupProviderProof: providerProof(pool, send),
          bandupVerify: twoFactorVerify(pool, send),
          bandupPassword: passwordLogin(pool, send),
        },
      },
    ],
  });
  return gateway(c, pool, send, auth.handler);
}
