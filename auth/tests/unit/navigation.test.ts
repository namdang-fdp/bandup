import { it, expect } from "vitest";
import { navigation } from "../../src/http/navigation";
it.each([
  ["verify-email", {}, "/auth/verify-email?result=verified"],
  ["verify-email", { success: true }, "/account/goal"],
  ["verify-email", { twoFactorRequired: true }, "/auth/2fa"],
  [
    "confirm-email",
    { completed: false },
    "/auth/verify-email?result=change-pending",
  ],
  [
    "callback/google",
    { emailVerificationRequired: true },
    "/auth/verify-email?result=provider-pending",
  ],
  ["verify-provider", { twoFactorRequired: true }, "/auth/2fa"],
  ["callback/facebook", { success: true }, "/account"],
  ...(["callback/google", "verify-provider", "verify-email"] as const).map(
    (path) =>
      [
        path,
        { success: true, twoFactorSetupRequired: true },
        "/auth/2fa/setup",
      ] as const,
  ),
] as const)(
  "redirects %s and preserves cookies",
  async (path, data, target) => {
    const res = Response.json(data);
    res.headers.append("Set-Cookie", "a=1");
    res.headers.append("Set-Cookie", "b=2");
    expect(await navigation(path, "application/json", res)).toBe(res);
    const redirect = await navigation(path, "text/html", res);
    expect(redirect.status).toBe(303);
    expect(redirect.headers.get("location")).toBe(target);
    expect(redirect.headers.getSetCookie()).toHaveLength(2);
  },
);

it.each([
  ["verify-email", 400, "/auth/verify-email?result=invalid"],
  ["verify-provider", 401, "/auth/login?error=oauth"],
  ["callback/facebook", 429, "/auth/login?error=limited"],
  ["callback/google", 503, "/auth/login?error=unavailable"],
] as const)(
  "does not propagate upstream details on %s failure",
  async (path, status, target) => {
    const error = Response.json(
      { message: "sensitive", success: true },
      { status },
    );
    const result = await navigation(path, "text/html", error);
    expect(result.headers.get("location")).toBe(target);
    expect(await result.text()).toBe("");
  },
);
