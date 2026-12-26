import { expect, it } from "vitest";
import type { Pool } from "pg";
import { planEnding } from "../../src/email/plan-ending";
import { template } from "../../src/email/render";

const origin = "https://bandup.dorriss.com";

async function mailFor(locale: string, lastDay: boolean) {
  const pool = {
    query: () => Promise.resolve({ rows: [{ email: "a@example.test" }] }),
  } as unknown as Pool;
  let sent: Parameters<typeof template>[0] | undefined;
  await planEnding(
    pool,
    (message) => {
      sent = message;
      return Promise.resolve();
    },
    {
      id: "00000000-0000-7000-8000-000000000001",
      subject: "s",
      name: "Ngân",
      locale,
      plan: "Pro Max",
      // Past midnight in Vietnam.
      endsAt: "2026-03-04T17:30:00.123456Z",
      lastDay,
    },
  );
  return template(sent!, origin);
}

it("says when the plan ends, in the reader's language and Vietnam time", async () => {
  const vi = await mailFor("vi", false);
  expect(vi.subject).toBe("Gói Pro Max sắp hết hạn");
  // The whole phrase: runtimes join a date and a time with words of their own.
  expect(vi.text).toContain("hết hạn lúc 00:30 ngày 5 tháng 3, 2026 (giờ");
  const en = await mailFor("en", false);
  expect(en.subject).toBe("Your Pro Max plan ends soon");
  expect(en.text).toContain("5 March 2026 at 00:30");
});

it("has its own words for the last day", async () => {
  expect((await mailFor("vi", true)).subject).toBe(
    "Gói Pro Max còn chưa đầy một ngày",
  );
  expect((await mailFor("en", true)).subject).toBe(
    "Your Pro Max plan ends within a day",
  );
});

it("links only to the plan page", async () => {
  const { html } = await mailFor("vi", true);
  expect([...html.matchAll(/href="([^"]*)"/g)].map((m) => m[1])).toEqual([
    origin + "/account/plan",
  ]);
});
