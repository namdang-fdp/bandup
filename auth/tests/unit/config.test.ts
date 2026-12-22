import { it, expect } from "vitest";
import { randomUUID } from "node:crypto";
import { config } from "../../src/env";
import { template } from "../../src/email/render";
import { passwordSchema } from "../../src/security/password-policy";
const env = {
  APP_URL: "http://localhost:3000",
  BETTER_AUTH_SECRET: randomUUID(),
  AUTH_SERVICE_KEY: randomUUID(),
};
it("rejects partial credentials and ambiguous origins", () => {
  expect(config(env).retention).toBe(90);
  expect(() => config({ ...env, FACEBOOK_CLIENT_ID: "incomplete" })).toThrow();
  const origins = ["http://localhost:31904", "https://bandup.dorriss.com"];
  for (const APP_URL of origins)
    expect(config({ ...env, APP_URL }).origin).toBe(APP_URL);
  for (const APP_URL of [
    "https://example.com",
    "https://bandup.dorriss.com.example.com",
    "https://bandup.dorriss.com:3000",
    "http://bandup.dorriss.com",
    "http://localhost",
    "http://localhost:3000/",
    "http://localhost:3000@example.com",
    "http://localhost.example.com:3000",
    "http://localhost:3000\nhttps://example.com",
  ])
    expect(() => config({ ...env, APP_URL })).toThrow();
});
it("renders both locales and escapes HTML", async () => {
  expect(
    (await template("verify", "https://example.org/<x>")).html,
  ).not.toContain("<x>");
  expect((await template("password", undefined, "en")).subject).toContain(
    "Password changed",
  );
});
it("checks password bounds and common examples", () => {
  for (const v of ["password", "12345678", "a".repeat(7), "a".repeat(129)])
    expect(passwordSchema.safeParse(v).success).toBe(false);
  for (const v of ["ắ b c d!", "z".repeat(128)])
    expect(passwordSchema.safeParse(v).success).toBe(true);
});
