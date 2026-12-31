// Better Auth configuration only. Behaviour lives in login/ and account/.
import { betterAuth, type BetterAuthOptions } from "better-auth";
import type { Pool } from "pg";
import { emailHooks } from "./account/hooks";
import { management } from "./account/manage";
import { gateway } from "./http/gateway";
import { passwordLogin } from "./login/password";
import { providerCallback, providerProof } from "./login/provider";
import { twoFactorVerify } from "./login/two-factor";
import { verifiedLogin } from "./login/verified";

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
  /** Which sign-in provider was added or removed. */
  provider?: string;
  /** User agent of the browser that caused it. */
  agent?: string;
  /** Fills the {gaps} of the text. */
  values?: Record<string, string | number>;
  /** The mail service delivers one mail per key within a day. */
  key?: string;
  /** Proof that turns this kind of mail off without signing in. */
  unsubscribe?: string;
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
    // Per client IP and path, on top of the library defaults (sign-in/social, mail routes).
    // shortcut: counters live in this process, use storage "database" before running replicas.
    rateLimit: {
      enabled: true,
      customRules: {
        "/password-login": { window: 60, max: 10 }, // public name: sign-in/email
        "/sign-up/email": { window: 60, max: 30 }, // a whole class behind one network
        "/two-factor/verify": { window: 60, max: 5 },
        "/manage/*": { window: 60, max: 20 },
        "/get-session": false, // Spring calls it on every request, without a client IP
      },
    },
    advanced: {
      ipAddress: { ipAddressHeaders: ["x-bandup-client-ip"] },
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
          bandupVerified: verifiedLogin(pool, send),
        },
      },
    ],
  });
  return gateway(c, pool, send, auth.handler);
}
