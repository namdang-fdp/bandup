import { afterEach, expect, it, vi } from "vitest";
import { mailer } from "../../src/email/mailer";
import { template } from "../../src/email/render";
const origin = "https://bandup.dorriss.com";
const token = "t".repeat(43);
const mail = {
  event: "STREAK_RISK",
  values: { name: "{streak} $& <b>", streak: 7, next: 8, time: "20:00" },
  unsubscribe: token,
};
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});
it("fills in the reader's own words and links", async () => {
  const vietnamese = await template(mail, origin);
  expect(vietnamese.subject).toBe("Chuỗi 7 ngày đang đợi bạn");
  expect(vietnamese.text).toContain("{streak} $& <b> ơi");
  expect(vietnamese.text).toContain("lúc 20:00");
  expect(vietnamese.html).not.toContain("<b>");
  expect(vietnamese.html).toContain(`href="${origin}/reminders/off#${token}"`);
  const english = await template({ ...mail, locale: "en" }, origin);
  expect(english.subject).toBe("Your 7-day streak is waiting");
});
it("lets the mail service recognise a mail it already delivered", async () => {
  vi.stubEnv("RESEND_API_KEY", "fixture");
  vi.stubEnv("EMAIL_FROM", "learn@example.test");
  const send = mailer(origin);
  const answer = (status: number, name = "") =>
    vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(Response.json({ name }, { status }));
  const once = () => send({ ...mail, email: "a@example.test", key: "id" });

  const call = answer(200);
  await once();
  const { headers, body } = call.mock.lastCall![1]!;
  expect(headers).toMatchObject({ "Idempotency-Key": "id" });
  expect(JSON.parse(String(body)).headers).toEqual({
    "List-Unsubscribe": `<${origin}/api/v1/reminders/unsubscribe?token=${token}>`,
    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
  });
  answer(409, "invalid_idempotent_request");
  await once();
  for (const [status, name] of [
    [409, "concurrent_idempotent_requests"],
    [429, "daily_quota_exceeded"],
    [500, ""],
  ] as const) {
    answer(status, name);
    await expect(once()).rejects.toThrow("Email delivery failed");
  }
  const plain = answer(200);
  await send({ event: "lock", email: "a@example.test" });
  expect(plain.mock.lastCall![1]!.headers).not.toHaveProperty(
    "Idempotency-Key",
  );
  expect(JSON.parse(String(plain.mock.lastCall![1]!.body))).not.toHaveProperty(
    "headers",
  );
});
