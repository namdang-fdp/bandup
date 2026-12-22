import { z } from "zod";
import type { Config } from "./auth";
export function config(env: Record<string, string | undefined>): Config {
  const origin = z
    .string()
    .regex(/^(http:\/\/localhost:\d{4,5}|https:\/\/bandup\.dorriss\.com)$/)
    .parse(env.APP_URL);
  const secret = z.string().min(32).parse(env.BETTER_AUTH_SECRET);
  const serviceKey = z.string().min(32).parse(env.AUTH_SERVICE_KEY);
  if (secret === serviceKey) throw Error("Separate secrets required");
  const providers: Record<string, { clientId: string; clientSecret: string }> =
    {};
  for (const id of ["google", "facebook", "github"]) {
    const clientId = env[id.toUpperCase() + "_CLIENT_ID"];
    const clientSecret = env[id.toUpperCase() + "_CLIENT_SECRET"];
    if (!!clientId !== !!clientSecret) throw Error("Incomplete provider " + id);
    if (clientId && clientSecret) providers[id] = { clientId, clientSecret };
  }
  return {
    origin,
    secret,
    serviceKey,
    providers,
    retention: z.coerce
      .number()
      .int()
      .positive()
      .parse(env.AUTH_AUDIT_RETENTION_DAYS ?? 90),
  };
}
