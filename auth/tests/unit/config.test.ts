import { it, expect } from "vitest";
import { randomUUID } from "node:crypto";
import { config } from "../../src/env";
import { template, templates } from "../../src/email/render";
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
const origin = "https://bandup.dorriss.com";
it.each(Object.keys(templates))(
  "says what %s means in both languages",
  async (event) => {
    const url = origin + "/open?proof=1&x=<x>";
    const agent =
      "Mozilla/5.0 (X11; Linux x86_64; rv:162.0) Gecko/20100101 Firefox/162.0";
    const [vi, en] = await Promise.all(
      ["vi", "en"].map((locale) =>
        template({ event, url, locale, provider: "google", agent }, origin),
      ),
    );
    expect(vi.subject).not.toBe(en.subject);
    for (const { subject, html, text } of [vi, en]) {
      expect(html).toContain(subject);
      expect(html).not.toMatch(/<x>|undefined|\{provider\}/);
      expect(text).not.toMatch(/undefined|\{provider\}/);
      // Every link and picture stays on our own site.
      for (const [, to] of html.matchAll(/(?:href|src)="([^"]*)"/g))
        expect(to.startsWith(origin + "/")).toBe(true);
    }
    expect(vi.html.includes("Firefox · Linux")).toBe(
      !!templates[event].details,
    );
  },
);
it("names the provider and leaves out a device it does not know", async () => {
  const mail = await template({ event: "link", provider: "github" }, origin);
  expect(mail.text).toContain("GitHub");
  expect(mail.text).not.toContain("Thiết bị");
});
it("checks password bounds and common examples", () => {
  for (const v of ["password", "12345678", "a".repeat(7), "a".repeat(129)])
    expect(passwordSchema.safeParse(v).success).toBe(false);
  for (const v of ["ắ b c d!", "z".repeat(128)])
    expect(passwordSchema.safeParse(v).success).toBe(true);
});
