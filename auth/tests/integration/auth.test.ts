import { it, expect, beforeAll, afterAll, vi } from "vitest";
import { createHash, createHmac, randomUUID } from "node:crypto";
import { createOTP } from "@better-auth/utils/otp";
import { symmetricEncrypt } from "better-auth/crypto";
import { database, migrate } from "../../src/db";
import { createService, type Send } from "../../src/auth";
const origin = "http://localhost:3000";
const secret = randomUUID() + randomUUID();
const db = database(process.env.TEST_DATABASE_URL!);
const mail: Parameters<Send>[0][] = [];
const config = {
  origin,
  secret,
  serviceKey: randomUUID(),
  retention: 90,
  providers: {
    google: { clientId: "fixture", clientSecret: randomUUID() },
    facebook: { clientId: "fixture", clientSecret: randomUUID() },
    github: { clientId: "fixture", clientSecret: randomUUID() },
  },
};
let app: ReturnType<typeof createService>;
beforeAll(async () => {
  await db.query("create schema if not exists auth");
  await migrate(db);
  app = createService(config, db, async (msg) => {
    mail.push(msg);
  });
});
afterAll(async () => {
  await db.end();
});
const newIp = () =>
  "2001:db8:" +
  randomUUID().slice(0, 4) +
  ":" +
  randomUUID().slice(0, 4) +
  "::1";
// Each request comes from a new client unless the test is about rate limits.
function request(path: string, body?: object, cookie = "", ip = newIp()) {
  return app(
    new Request(origin + "/api/auth/" + path, {
      method: body ? "POST" : "GET",
      headers: {
        origin,
        cookie,
        "Content-Type": "application/json",
        "x-bandup-client-ip": ip,
        // Only Spring asks for a session.
        ...(path === "get-session" && { "x-auth-service": config.serviceKey }),
      },
      body: body ? JSON.stringify(body) : undefined,
    }),
  );
}
const cookies = (r: Response) =>
  r.headers
    .getSetCookie()
    .map((v) => v.split(";")[0])
    .join("; ");
it.each(["github", "facebook", "google"])(
  "defers a new %s link and session until one successful MFA completion",
  async (provider) => {
    const id = randomUUID(),
      email = id + "@example.test",
      key = randomUUID();
    await db.query(
      'insert into "user"(id,email,name,"emailVerified",factor) values($1,$2,$1,true,$3)',
      [id, email, await symmetricEncrypt({ key: secret, data: key })],
    );
    const { vi } = await import("vitest");

    const mock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input) => {
        const url = String(input instanceof Request ? input.url : input);
        if (url.includes("googleapis.com/token")) {
          const payload = Buffer.from(
            JSON.stringify({ sub: id, email, email_verified: true }),
          ).toString("base64url");
          return Response.json({
            access_token: "fake",
            id_token: "e30." + payload + ".fixture",
            token_type: "bearer",
          });
        }
        if (url.includes("debug_token"))
          return Response.json({
            data: { app_id: "fixture", user_id: id, is_valid: true },
          });
        if (url.includes("graph.facebook.com/me"))
          return Response.json({
            id,
            email,
            name: "Tester",
            picture: { data: { url: "" } },
          });
        if (url.includes("access_token"))
          return Response.json({
            access_token: "fake",
            token_type: "bearer",
            scope: "user:email",
          });
        if (url.includes("emails"))
          return Response.json([{ email, verified: true, primary: true }]);
        if (url.includes("api.github.com"))
          return Response.json({ id, email, login: "demo" });
        throw Error("Unexpected fetch");
      });
    try {
      const start = await request("sign-in/social", { provider });
      expect(start.status).toBe(200);
      const state = new URL(
        ((await start.json()) as { url: string }).url,
      ).searchParams.get("state");
      const route =
        "callback/" + provider + "?state=" + state + "&code=fixture";
      let callback = await request(route, undefined, cookies(start));
      if (provider === "facebook") {
        expect(cookies(callback)).toContain("provider_proof");
        const proof = mail
          .findLast((m) => m.event === "verify")!
          .url!.split("/api/auth/")[1];
        callback = await request(proof, undefined, cookies(callback));
      }
      expect((await request(route, undefined, cookies(start))).ok).toBe(false);
      expect(callback.status).toBe(200);
      expect(cookies(callback)).not.toContain("session_token");
      expect(cookies(callback)).toContain("pending");
      const count = async () =>
        (
          await db.query(
            'select (select count(*) from account where "userId"=$1)::int links,(select count(*) from session where "userId"=$1)::int sessions',
            [id],
          )
        ).rows[0];
      expect(await count()).toEqual({ links: 0, sessions: 0 });
      const code = await createOTP(key).totp();
      expect((await request("two-factor/verify", { code })).ok).toBe(false);
      expect(
        (
          await request(
            "two-factor/verify",
            { code: "invalid" },
            cookies(callback),
          )
        ).ok,
      ).toBe(false);
      const results = await Promise.all(
        [1, 2].map(() =>
          request("two-factor/verify", { code }, cookies(callback)),
        ),
      );
      expect(results.filter((r) => r.ok)).toHaveLength(1);
      expect(await count()).toEqual({ links: 1, sessions: 1 });
      const session = await request(
        "get-session",
        undefined,
        cookies(results.find((r) => r.ok)!),
      );
      expect(((await session.json()) as { user: { id: string } }).user.id).toBe(
        id,
      );
      const again = await request("sign-in/social", { provider });
      const secondState = new URL(
        ((await again.json()) as { url: string }).url,
      ).searchParams.get("state");
      let second = await request(
        "callback/" + provider + "?state=" + secondState + "&code=again",
        undefined,
        cookies(again),
      );
      if (provider === "facebook") {
        const proof = mail
          .findLast((m) => m.event === "verify")!
          .url!.split("/api/auth/")[1];
        second = await request(proof, undefined, cookies(second));
      }
      expect(cookies(second)).toContain("pending");
      expect(await count()).toEqual({ links: 1, sessions: 1 });
      await db.query(
        "update challenge set expires_at=now()-interval '1 minute' where subject=$1",
        [id],
      );
      expect(
        (await request("two-factor/verify", { code }, cookies(second))).ok,
      ).toBe(false);
    } finally {
      mock.mockRestore();
    }
  },
);
it("requires verified email, supports MFA enrollment and revokes other devices", async () => {
  const email = randomUUID() + "@example.test",
    password = randomUUID(),
    data = { email, password };
  expect((await request("sign-up/email", { ...data, name: "Demo" })).ok).toBe(
    true,
  );
  expect((await request("sign-in/email", data)).ok).toBe(false);
  const verify = mail
    .findLast((m) => m.event === "verify")!
    .url!.split("/api/auth/")[1];
  expect([200, 302]).toContain((await request(verify)).status);
  const one = cookies(await request("sign-in/email", data));
  const two = cookies(await request("sign-in/email", data));
  expect(one).toContain("session_token");
  const enrollment = await request("manage/enroll", { password }, one);
  expect(enrollment.status).toBe(200);
  const { uri } = (await enrollment.json()) as { uri: string };
  const { base32 } = await import("@better-auth/utils/base32");
  const code = await createOTP(
    base32.decode(new URL(uri).searchParams.get("secret")!),
  ).totp();
  const confirmed = await request("manage/enable", { code }, one);
  expect(confirmed.status).toBe(200);
  const { backupCodes } = (await confirmed.json()) as { backupCodes: string[] };
  expect(backupCodes).toHaveLength(10);
  expect(
    await (await request("get-session", undefined, two)).json(),
  ).toBeNull();
  const pending = cookies(await request("sign-in/email", data));
  expect(pending).toContain("pending");
  const done = await request(
    "two-factor/verify",
    { code: backupCodes[0] },
    pending,
  );
  expect(cookies(done)).toContain("session_token");
  expect(
    (await request("two-factor/verify", { code: backupCodes[0] }, pending)).ok,
  ).toBe(false);
  expect((await request("sign-out", {}, one)).ok).toBe(true);
  expect(
    await (await request("get-session", undefined, one)).json(),
  ).toBeNull();
});
it("signs in after verification only in the browser that asked for the email", async () => {
  const verifyRoute = () =>
    mail.findLast((m) => m.event === "verify")!.url!.split("/api/auth/")[1];
  const register = () =>
    request("sign-up/email", {
      email: randomUUID() + "@example.test",
      password: randomUUID(),
      name: "Demo",
    });
  const browser = cookies(await register());
  expect(browser).toContain("bandup.signup");
  const own = await request(verifyRoute(), undefined, browser);
  expect(own.status).toBe(200);
  const session = cookies(own);
  expect(session).toContain("session_token");
  expect(mail.at(-1)!.event).toBe("verify"); // no new-device notice
  expect(
    await (await request("get-session", undefined, session)).json(),
  ).not.toBeNull();

  await register();
  const elsewhere = await request(verifyRoute(), undefined, browser);
  expect(elsewhere.ok).toBe(true);
  expect(cookies(elsewhere)).not.toContain("session_token");

  expect(
    (await request("verified-login?proof=x", undefined, browser)).status,
  ).toBe(404);
});
it("keeps the first link working in the same browser after a resend", async () => {
  const email = randomUUID() + "@example.test";
  const browser = cookies(
    await request("sign-up/email", {
      email,
      password: randomUUID(),
      name: "Demo",
    }),
  );
  const first = mail
    .findLast((m) => m.event === "verify")!
    .url!.split("/api/auth/")[1];
  const again = await request("send-verification-email", { email }, browser);
  expect(cookies(again)).toBe(browser);
  expect(cookies(await request(first, undefined, browser))).toContain(
    "session_token",
  );
});
/** Signs in with a Google account that has this address, in the browser that holds `browser`. */
async function google(email: string, browser = "") {
  const { vi } = await import("vitest");
  const claims = { sub: email, email, email_verified: true };
  const payload = Buffer.from(JSON.stringify(claims)).toString("base64url");
  const mock = vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
    Response.json({
      access_token: "fake",
      id_token: "e30." + payload + ".fixture",
      token_type: "bearer",
    }),
  );
  try {
    const start = await request("sign-in/social", { provider: "google" });
    const { url } = (await start.json()) as { url: string };
    const state = new URL(url).searchParams.get("state");
    const done = await request(
      "callback/google?code=fixture&state=" + state,
      undefined,
      cookies(start) + "; " + browser,
    );
    expect(done.status).toBe(200);
    return cookies(done);
  } finally {
    mock.mockRestore();
  }
}
const sentTo = (email: string) =>
  mail.filter((m) => m.email === email).map((m) => m.event);
it("warns about a new device, but not on the first sign-in or after signing out", async () => {
  const email = randomUUID() + "@example.test";
  const browser = await google(email);
  expect(sentTo(email)).toEqual([]);

  const out = await request("sign-out", {}, browser);
  expect(out.status).toBe(200);
  expect(cookies(out)).not.toContain("bandup.device");
  const device = browser.split("; ").find((v) => v.includes("device"))!;
  await google(email, device);
  expect(sentTo(email)).toEqual([]);

  await google(email);
  expect(sentTo(email)).toEqual(["device"]);
  // Neither a forged cookie nor one that belongs to another account counts.
  await google(email, "bandup.device=forged");
  const other = await google(randomUUID() + "@example.test");
  await google(
    email,
    other.split("; ").find((v) => v.includes("device")),
  );
  expect(sentTo(email)).toEqual(["device", "device", "device"]);
});
it("tells an existing account that a sign-in method was added", async () => {
  const email = randomUUID() + "@example.test";
  await request("sign-up/email", {
    email,
    password: randomUUID(),
    name: "Demo",
  });
  const link = mail.findLast((m) => m.event === "verify")!.url!;
  await request(link.split("/api/auth/")[1]);
  await google(email);
  expect(sentTo(email)).toEqual(["verify", "link", "device"]);
  expect(mail.findLast((m) => m.event === "link")!.provider).toBe("google");
});
it("writes in the language chosen on the site", async () => {
  const register = async (cookie: string) => {
    await request(
      "sign-up/email",
      {
        email: randomUUID() + "@example.test",
        password: randomUUID(),
        name: "Demo",
      },
      cookie,
    );
    return mail.at(-1)!.locale;
  };
  expect(await register("")).toBe("vi");
  expect(await register("a=b; NEXT_LOCALE=en")).toBe("en");
});
it("lists only the configured providers", async () => {
  const response = await request("providers");
  expect(await response.json()).toEqual({
    providers: ["google", "facebook", "github"],
  });
});
async function signup() {
  const email = randomUUID() + "@example.test",
    password = randomUUID();
  await request("sign-up/email", { email, password, name: "Tester" });
  const verify = mail
    .findLast((m) => m.event === "verify")!
    .url!.split("/api/auth/")[1];
  expect((await request(verify)).ok).toBe(true);
  const cookie = cookies(await request("sign-in/email", { email, password }));
  return { email, password, cookie };
}
it("reports MFA to the service caller and never leaks the secret", async () => {
  const { email, password, cookie } = await signup();
  const asService = async (cookie: string) => {
    const res = await app(
      new Request(origin + "/api/auth/get-session?disableCookieCache=true", {
        headers: { cookie, "x-auth-service": config.serviceKey },
      }),
    );
    const text = await res.text();
    expect(text).not.toMatch(/factor|backups|"token"/);
    return JSON.parse(text) as {
      mfa: boolean;
      user: { email: string };
      session: { createdAt: string; expiresAt: string };
    };
  };
  const before = await asService(cookie);
  expect(before).toMatchObject({ mfa: false, user: { email } });
  const enrollment = await request("manage/enroll", { password }, cookie);
  const { uri } = (await enrollment.json()) as { uri: string };
  const { base32 } = await import("@better-auth/utils/base32");
  const code = await createOTP(
    base32.decode(new URL(uri).searchParams.get("secret")!),
  ).totp();
  expect((await request("manage/enable", { code }, cookie)).ok).toBe(true);
  expect((await asService(cookie)).mfa).toBe(true);

  // Renewal extends the session but must not make the sign-in look recent.
  await db.query(
    `update session set "createdAt"="createdAt"-interval '13 hours',"expiresAt"=now()+interval '20 days'
     where "userId"=(select id from "user" where email=$1)`,
    [email],
  );
  await asService(cookie);
  const renewed = await asService(cookie);
  expect(Date.parse(renewed.session.expiresAt)).toBeGreaterThan(
    Date.now() + 29 * 86400000,
  );
  expect(Date.parse(renewed.session.createdAt)).toBe(
    Date.parse(before.session.createdAt) - 13 * 3600000,
  );
});
it("does not vouch for a session revoked while it is being read", async () => {
  const { email, cookie } = await signup();
  const { vi } = await import("vitest");
  const query = db.query.bind(db) as (...args: unknown[]) => Promise<unknown>;
  // Another device enables MFA between session validation and the account check.
  const spy = vi.spyOn(db, "query").mockImplementation((async (
    ...args: unknown[]
  ) => {
    if (String(args[0]).includes("reset_factor")) {
      const own = 'select id from "user" where email=$1';
      await query(`delete from session where "userId"=(${own})`, [email]);
      await query(`update "user" set factor='x' where id=(${own})`, [email]);
    }
    return query(...args);
  }) as never);
  try {
    const res = await app(
      new Request(origin + "/api/auth/get-session?disableCookieCache=true", {
        headers: { cookie, "x-auth-service": config.serviceKey },
      }),
    );
    expect(await res.json()).toBeNull();
  } finally {
    spy.mockRestore();
  }
});
it("keeps the user id on double confirmation and revokes all sessions", async () => {
  const { email, password, cookie } = await signup();
  const next = randomUUID() + "@example.test";
  const id = async (v: string) =>
    (await db.query('select id from "user" where email=$1', [v])).rows[0]?.id;
  const original = await id(email);
  expect(
    (await request("manage/email", { email: next, password }, cookie)).ok,
  ).toBe(true);
  const [first, second] = mail
    .filter((m) => m.event === "confirm")
    .slice(-2)
    .map((m) => m.url!.split("/api/auth/")[1]);
  expect((await request(first)).ok).toBe(true);
  expect(await id(next)).toBeUndefined();
  expect((await request(second)).ok).toBe(true);
  expect(await id(next)).toBe(original);
  expect(await id(email)).toBeUndefined();
  expect(
    await (await request("get-session", undefined, cookie)).json(),
  ).toBeNull();
});
it("hides reset account existence, consumes once, revokes sessions and blocks stale tokens", async () => {
  const { email, password, cookie } = await signup();
  const other = cookies(await request("sign-in/email", { email, password }));
  const changed = randomUUID();
  expect(
    (
      await request(
        "manage/password",
        { password, newPassword: changed },
        cookie,
      )
    ).ok,
  ).toBe(true);
  expect(
    await (await request("get-session", undefined, other)).json(),
  ).toBeNull();
  expect(
    await (await request("get-session", undefined, cookie)).json(),
  ).not.toBeNull();
  const forgot = (email: string) =>
    request("request-password-reset", { email }).then((r) => r.json());
  expect(await forgot(email)).toEqual(await forgot("absent@example.test"));
  const token = mail.findLast((m) => m.event === "reset")!.url!.split("#")[1];
  const reset = () =>
    request("reset-password", { token, newPassword: randomUUID() });
  expect((await reset()).ok).toBe(true);
  expect((await reset()).ok).toBe(false);
  expect(
    await (await request("get-session", undefined, cookie)).json(),
  ).toBeNull();
});
it("protects the public boundary and omits tokens from session listings", async () => {
  const { cookie } = await signup();
  const list = await request("manage/list", {}, cookie);
  expect(list.status).toBe(200);
  expect(await list.text()).not.toContain("token");
  expect((await request("admin/ban-user", {}, cookie)).status).toBe(404);
  expect((await request("delete-user", {}, cookie)).status).toBe(404);
  expect((await request("provider/github", {}, cookie)).status).toBe(404);
  const wrong = new Request(origin + "/api/auth/sign-out", {
    method: "POST",
    headers: { origin: "https://other.test", cookie },
  });
  expect((await app(wrong)).status).toBe(403);
  expect(
    (await request("manage/unlink", { provider: "github" }, cookie)).ok,
  ).toBe(false);
});
it.each([
  ["sign-in/email", 10, { email: "absent@example.test", password: "wrong" }],
  ["sign-up/email", 30, { email: "bad", password: randomUUID(), name: "Demo" }],
  ["two-factor/verify", 5, { code: "000000" }],
  ["manage/enroll", 20, { password: "wrong" }],
  ["request-password-reset", 3, { email: "absent@example.test" }],
  ["send-verification-email", 3, { email: "absent@example.test" }],
])("limits %s to %i attempts per client", async (path, max, body) => {
  const ip = newIp();
  for (let i = 0; i < max; i++)
    expect((await request(path, body, "", ip)).status).not.toBe(429);
  const blocked = await request(path, body, "", ip);
  expect(blocked.status).toBe(429);
  expect(Number(blocked.headers.get("x-retry-after"))).toBeGreaterThan(0);
  expect((await request(path, body)).status).not.toBe(429);
});
it("never limits the session check that Spring makes for every request", async () => {
  const check = () =>
    app(
      new Request(origin + "/api/auth/get-session?disableCookieCache=true", {
        headers: { "x-auth-service": config.serviceKey },
      }),
    );
  for (let i = 0; i < 150; i++) expect((await check()).status).toBe(200);
});
it("replays migrations safely, rejects checksum drift and expires only old audit events", async () => {
  const { ready } = await import("../../src/db");
  const { cleanup } = await import("../../src/audit");
  await Promise.all([migrate(db), migrate(db)]);
  expect(await ready(db)).toBe(true);
  const { rows } = await db.query(
    "select name,checksum from migration_history order by name limit 1",
  );
  await db.query(
    "update migration_history set checksum='incorrect' where name=$1",
    [rows[0].name],
  );
  try {
    await expect(migrate(db)).rejects.toThrow("history mismatch");
  } finally {
    await db.query("update migration_history set checksum=$1 where name=$2", [
      rows[0].checksum,
      rows[0].name,
    ]);
  }
  // A newer release has been here, and this version is what it was rolled back to.
  await db.query(
    "insert into migration_history(name,checksum) values('999_later.sql','later')",
  );
  try {
    await migrate(db);
    expect(await ready(db)).toBe(true);
  } finally {
    await db.query("delete from migration_history where name='999_later.sql'");
  }
  const event = randomUUID();
  await db.query(
    "insert into audit_log(event_type,outcome,created_at) values($1,'success',now()-interval '91 days'),($1,'success',now()-interval '89 days')",
    [event],
  );
  await Promise.all([cleanup(db, 90), cleanup(db, 90)]);
  expect(
    (await db.query("select * from audit_log where event_type=$1", [event]))
      .rowCount,
  ).toBe(1);
});
async function person(email: string) {
  return (await db.query('select * from "user" where email=$1', [email]))
    .rows[0];
}
/** A verified account with a known TOTP key and backup codes. */
async function withFactor() {
  const account = await signup();
  const key = randomUUID();
  const codes = Array.from({ length: 10 }, () => randomUUID().slice(0, 16));
  await db.query('update "user" set factor=$2,backups=$3 where email=$1', [
    account.email,
    await symmetricEncrypt({ key: secret, data: key }),
    await symmetricEncrypt({ key: secret, data: JSON.stringify(codes) }),
  ]);
  const { id } = await person(account.email);
  return { ...account, id: id as string, key, codes };
}
function command(body: object, key: string | null = config.serviceKey) {
  return app(
    new Request("http://auth:3001/internal/admin", {
      method: "POST",
      headers: key ? { "x-auth-service": key } : {},
      body: JSON.stringify(body),
    }),
  );
}
const linkedGoogle = (cookie: string, key: string | null = config.serviceKey) =>
  app(
    new Request("http://auth:3001/internal/google-account", {
      headers: { cookie, ...(key && { "x-auth-service": key }) },
    }),
  );
it("tells the backend a hash of the linked Google account and nothing more", async () => {
  const { email, cookie } = await signup();
  const { id } = await person(email);
  expect((await linkedGoogle(cookie, null)).status).toBe(403);
  expect((await linkedGoogle(cookie, "wrong")).status).toBe(403);
  expect((await linkedGoogle("")).status).toBe(401);
  expect(await (await linkedGoogle(cookie)).json()).toEqual({ account: null });

  const link = (provider: string, account: string) =>
    db.query(
      'insert into account(id,"providerId","accountId","userId","updatedAt") values($1,$2,$3,$4,now())',
      [randomUUID(), provider, account, id],
    );
  await link("github", randomUUID());
  expect(await (await linkedGoogle(cookie)).json()).toEqual({ account: null });
  const googleId = randomUUID();
  await link("google", googleId);
  const answer = await linkedGoogle(cookie);
  expect(answer.status).toBe(200);
  expect(await answer.json()).toEqual({
    account: createHash("sha256")
      .update("google:" + googleId)
      .digest("hex"),
  });

  await db.query('update "user" set locked=true where id=$1', [id]);
  expect((await linkedGoogle(cookie)).status).toBe(401);
});
it("tells the backend whether a session is still open", async () => {
  const { email, cookie } = await signup();
  const { id: subject } = await person(email);
  const { rows } = await db.query('select id from session where "userId"=$1', [
    subject,
  ]);
  const id = rows[0].id as string;
  const ask = (body: object, key: string | null = config.serviceKey) =>
    app(
      new Request("http://auth:3001/internal/session", {
        method: "POST",
        headers: key ? { "x-auth-service": key } : { cookie },
        body: JSON.stringify(body),
      }),
    );
  const active = async (body: object) =>
    ((await (await ask(body)).json()) as { active: boolean }).active;

  expect((await ask({ id, subject }, null)).status).toBe(403);
  expect((await ask({ id, subject }, "wrong")).status).toBe(403);
  expect((await ask({ id })).status).toBe(400);
  expect(await active({ id, subject })).toBe(true);
  expect(await active({ id: randomUUID(), subject })).toBe(false);
  const other = await person((await signup()).email);
  expect(await active({ id, subject: other.id })).toBe(false);

  await db.query('update "user" set locked=true where id=$1', [subject]);
  expect(await active({ id, subject })).toBe(false);
  await db.query('update "user" set locked=false where id=$1', [subject]);
  await db.query(
    `update session set "expiresAt"=now()-interval '1 second' where id=$1`,
    [id],
  );
  expect(await active({ id, subject })).toBe(false);
});
it("answers the administrators' questions only to Spring", async () => {
  const { email } = await signup();
  const { id: subject } = await person(email);
  const ask = (path: string, body: object, key: string = config.serviceKey) =>
    app(
      new Request("http://auth:3001/internal/" + path, {
        method: "POST",
        headers: { "x-auth-service": key },
        body: JSON.stringify(body),
      }),
    );
  for (const [path, body] of [
    ["people", { email }],
    ["devices", { subject }],
    ["refused-sign-ins", { minutes: 10 }],
  ] as const) {
    expect((await ask(path, body, "wrong")).status).toBe(403);
    expect((await ask(path, {})).status).toBe(400);
    expect((await ask(path, body)).status).toBe(200);
  }
  const found = { people: [{ subject, email, verified: true }] };
  expect(
    await (
      await ask("people", { email: email.slice(0, 20).toUpperCase() })
    ).json(),
  ).toEqual(found);
  expect(await (await ask("people", { subjects: [subject] })).json()).toEqual(
    found,
  );
  // A wildcard is only a character.
  expect(await (await ask("people", { email: "%%" })).json()).toEqual({
    people: [],
  });
  const { devices } = (await (await ask("devices", { subject })).json()) as {
    devices: object[];
  };
  expect(devices.length).toBeGreaterThan(0);
  expect(JSON.stringify(devices)).not.toContain("token");

  const count = async () =>
    (
      (await (await ask("refused-sign-ins", { minutes: 10 })).json()) as {
        count: number;
      }
    ).count;
  const before = await count();
  await request("sign-in/email", { email, password: "wrong-" + randomUUID() });
  expect(await count()).toBe(before + 1);
});
it("lets nobody new in while sign-ups are paused", async () => {
  const { vi } = await import("vitest");
  const known = await signup();
  const answer = (open: boolean) =>
    vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => Response.json({ data: { open } }));
  process.env.BACKEND_URL = "http://backend.test";
  const sent = mail.length;
  const join = () =>
    request("sign-up/email", {
      name: "New",
      email: randomUUID() + "@example.test",
      password: "Fixture-" + randomUUID(),
    });
  let backend = answer(false);
  try {
    const refused = await join();
    expect(refused.status).toBe(403);
    expect(await refused.json()).toEqual({ error: "SIGN_UP_CLOSED" });
    expect(mail.length).toBe(sent);
    backend.mockRestore();
    backend = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValue(new TypeError("down"));
    expect((await join()).status).toBe(503);
    backend.mockRestore();
    backend = answer(true);
    expect((await join()).status).toBe(200);
  } finally {
    backend.mockRestore();
    delete process.env.BACKEND_URL;
  }
  expect((await request("get-session", undefined, known.cookie)).status).toBe(
    200,
  );
});
it("sends a reminder only to an open, verified account that Spring names", async () => {
  const { email } = await signup();
  const { id: subject } = await person(email);
  const id = randomUUID();
  const token = "t".repeat(43);
  const body = {
    id,
    subject,
    name: "An",
    locale: "en",
    kind: "GOAL_UNMET",
    streak: 3,
    minutes: 12,
    target: 20,
    time: "20:00",
    token,
  };
  const remind = (
    change: object = {},
    key: string | null = config.serviceKey,
    service = app,
  ) =>
    service(
      new Request("http://auth:3001/internal/reminder", {
        method: "POST",
        headers: key ? { "x-auth-service": key } : {},
        body: JSON.stringify({ ...body, ...change }),
      }),
    );
  mail.length = 0;
  expect((await remind({}, null)).status).toBe(403);
  expect((await remind({}, "wrong")).status).toBe(403);
  for (const bad of [
    { kind: "lock" },
    { token: "short" },
    { id: "1" },
    { locale: "xx" },
    { minutes: -1 },
  ])
    expect((await remind(bad)).status).toBe(400);
  expect((await request("internal/reminder", body)).status).toBe(404);
  expect(mail).toEqual([]);

  expect((await remind()).status).toBe(200);
  expect(mail).toEqual([
    {
      email,
      event: "GOAL_UNMET",
      locale: "en",
      values: {
        name: "An",
        streak: 3,
        next: 4,
        minutes: 12,
        target: 20,
        left: 8,
        time: "20:00",
      },
      key: "reminder/" + id,
      unsubscribe: token,
    },
  ]);
  const down = createService(config, db, () => Promise.reject(Error("down")));
  expect((await remind({}, config.serviceKey, down)).status).toBe(503);

  const nobody = async (change?: object) => {
    const res = await remind(change);
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "NO_RECIPIENT" });
  };
  await nobody({ subject: "nobody" });
  await db.query('update "user" set locked=true where id=$1', [subject]);
  await nobody();
  await db.query(
    'update "user" set locked=false,"emailVerified"=false where id=$1',
    [subject],
  );
  await nobody();
  expect(mail).toHaveLength(1);
});
it("sends a plan notice only to an open, verified account that Spring names", async () => {
  const { email } = await signup();
  const { id: subject } = await person(email);
  const id = randomUUID();
  const body = {
    id,
    subject,
    name: "An",
    locale: "en",
    plan: "Pro",
    endsAt: "2026-03-04T17:30:00Z",
    lastDay: false,
  };
  const notify = (
    change: object = {},
    key: string | null = config.serviceKey,
    service = app,
  ) =>
    service(
      new Request("http://auth:3001/internal/plan-ending", {
        method: "POST",
        headers: key ? { "x-auth-service": key } : {},
        body: JSON.stringify({ ...body, ...change }),
      }),
    );
  mail.length = 0;
  expect((await notify({}, null)).status).toBe(403);
  expect((await notify({}, "wrong")).status).toBe(403);
  for (const bad of [
    { id: "1" },
    { locale: "xx" },
    { plan: "" },
    { endsAt: "tomorrow" },
    { lastDay: "no" },
  ])
    expect((await notify(bad)).status).toBe(400);
  expect((await request("internal/plan-ending", body)).status).toBe(404);
  expect(mail).toEqual([]);

  expect((await notify()).status).toBe(200);
  expect(mail).toEqual([
    {
      email,
      event: "PLAN_ENDING",
      locale: "en",
      values: { name: "An", plan: "Pro", ends: "5 March 2026 at 00:30" },
      key: "plan-ending/" + id,
    },
  ]);
  const down = createService(config, db, () => Promise.reject(Error("down")));
  expect((await notify({}, config.serviceKey, down)).status).toBe(503);

  const nobody = async (change?: object) => {
    const res = await notify(change);
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "NO_RECIPIENT" });
  };
  await nobody({ subject: "nobody" });
  await db.query('update "user" set locked=true where id=$1', [subject]);
  await nobody();
  await db.query(
    'update "user" set locked=false,"emailVerified"=false where id=$1',
    [subject],
  );
  await nobody();
  expect(mail).toHaveLength(1);
});
const live = async (cookie: string) =>
  (await (await request("get-session", undefined, cookie)).json()) !== null;
it("keeps the admin route to the service key, POST and valid input", async () => {
  const admin = await withFactor();
  const { email } = await signup();
  const lock = {
    action: "lock",
    actor: admin.id,
    subject: (await person(email)).id,
    reason: "policy",
    code: admin.codes[0],
  };
  expect((await command(lock, null)).status).toBe(403);
  expect((await command(lock, "wrong")).status).toBe(403);
  for (const bad of [
    { reason: " " },
    { reason: "x".repeat(201) },
    { action: "delete" },
    { code: "" },
    { code: "x".repeat(65) },
    { action: "recovery" },
  ])
    expect((await command({ ...lock, ...bad })).status).toBe(400);
  expect(
    (await app(new Request("http://auth:3001/internal/admin"))).status,
  ).toBe(404);
  expect((await request("internal/admin", lock)).status).toBe(404);
  expect((await person(email)).locked).toBe(false);
  expect((await command(lock)).status).toBe(200);
});
it("locks, unlocks and signs out with one admin code each", async () => {
  const admin = await withFactor();
  const { email, password, cookie } = await signup();
  const { id: subject } = await person(email);
  const run = (action: string, code: number, locale?: string) =>
    command({
      action,
      actor: admin.id,
      subject,
      reason: "policy",
      code: admin.codes[code],
      locale,
    });
  const signIn = () => request("sign-in/email", { email, password });
  const other = cookies(await signIn());
  mail.length = 0;

  expect(await (await run("lock", 0, "en")).json()).toEqual({ success: true });
  expect([await live(cookie), await live(other)]).toEqual([false, false]);
  expect((await signIn()).ok).toBe(false);
  expect((await run("lock", 1)).status).toBe(200);
  expect(mail).toMatchObject([{ email, event: "lock", locale: "en" }]);

  expect((await run("unlock", 2)).status).toBe(200);
  expect(await live(cookie)).toBe(false);
  const again = cookies(await signIn());
  expect(await live(again)).toBe(true);
  expect((await run("revoke", 3)).status).toBe(200);
  expect(await live(again)).toBe(false);
  expect(sentTo(email).filter((event) => event !== "device")).toEqual([
    "lock",
    "unlock",
    "revoke",
  ]);
  expect(mail.findLast((m) => m.event === "revoke")!.locale).toBe("vi");

  const { rows } = await db.query(
    "select event_type,outcome,reason from audit_log where actor_id=$1 and user_id=$2 order by created_at",
    [admin.id, subject],
  );
  expect(rows).toEqual(
    ["lock", "lock", "unlock", "revoke"].map((event_type) => ({
      event_type,
      outcome: "success",
      reason: "policy",
    })),
  );
});
it("refuses wrong, old, reused and borrowed admin codes", async () => {
  const [admin, colleague] = [await withFactor(), await withFactor()];
  const { email, cookie } = await signup();
  const { id: subject } = await person(email);
  const lock = (code: string, change = {}) =>
    command({
      action: "revoke",
      actor: admin.id,
      subject,
      reason: "security",
      code,
      ...change,
    });
  const refused = async (res: Response) => {
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: "INVALID_CODE" });
  };
  const at = (step: number) => createOTP(admin.key).hotp(step);
  const step = Math.floor(Date.now() / 30000);
  await refused(await lock(await at(step - 2)));
  await refused(await lock(colleague.codes[0]));
  await refused(await lock("not-a-code"));
  await refused(await lock(admin.codes[0], { subject: admin.id }));
  await db.query('update "user" set locked=true where id=$1', [admin.id]);
  await refused(await lock(admin.codes[0]));
  await db.query('update "user" set locked=false where id=$1', [admin.id]);
  expect(await live(cookie)).toBe(true);
  expect(
    (
      await db.query(
        "select 1 from audit_log where actor_id=$1 and outcome='failure' and reason='INVALID_CODE'",
        [admin.id],
      )
    ).rowCount,
  ).toBe(5);

  // One code, two requests at the same moment.
  const both = await Promise.all([lock(admin.codes[1]), lock(admin.codes[1])]);
  expect(both.map((r) => r.status).sort()).toEqual([200, 403]);
  expect(await live(cookie)).toBe(false);
  await refused(await lock(admin.codes[1]));
  const code = await createOTP(admin.key).totp();
  expect((await lock(code)).status).toBe(200);
  await refused(await lock(code));
  expect((await lock(admin.codes[2], { subject: "nobody" })).status).toBe(404);
});
it("lets two administrators act on each other without a deadlock", async () => {
  const [a, b] = [await withFactor(), await withFactor()];
  const lock = (actor: typeof a, subject: typeof a) =>
    command({
      action: "lock",
      actor: actor.id,
      subject: subject.id,
      reason: "security",
      code: actor.codes[0],
    });
  const both = await Promise.all([lock(a, b), lock(b, a)]);
  expect(both.map((r) => r.status).sort()).toEqual([200, 403]);
});
it("answers before the notice is delivered", async () => {
  const admin = await withFactor();
  const { email } = await signup();
  const stuck = createService(config, db, () => new Promise(() => {}));
  const res = await stuck(
    new Request("http://auth:3001/internal/admin", {
      method: "POST",
      headers: { "x-auth-service": config.serviceKey },
      body: JSON.stringify({
        action: "lock",
        actor: admin.id,
        subject: (await person(email)).id,
        reason: "security",
        code: admin.codes[0],
      }),
    }),
  );
  expect(res.status).toBe(200);
});
it("resets a second factor and only lets that user set it up again", async () => {
  const admin = await withFactor();
  const user = await withFactor();
  const reset = (code: number, email = user.email, subject = user.id) =>
    command({
      action: "recovery",
      actor: admin.id,
      subject,
      reason: "Lost the phone",
      code: admin.codes[code],
      email,
    });
  const plain = await signup();
  const { id } = await person(plain.email);
  mail.length = 0;
  for (const [res, error] of [
    [await reset(0, "other@example.test"), "EMAIL_MISMATCH"],
    [await reset(0, plain.email, id), "NO_TWO_FACTOR"],
  ] as const) {
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error });
  }
  // Neither mistake used up the code. Addresses compare without case.
  expect((await reset(0, " " + user.email.toUpperCase())).status).toBe(200);
  expect((await reset(1)).status).toBe(200);
  expect(sentTo(user.email)).toEqual(["recovery"]);
  expect(await person(user.email)).toMatchObject({
    factor: null,
    backups: null,
    reset_factor: true,
  });
  expect(await live(user.cookie)).toBe(false);

  const { email, password } = user;
  const signIn = await request("sign-in/email", { email, password });
  expect(await signIn.json()).toEqual({
    success: true,
    twoFactorSetupRequired: true,
  });
  const cookie = cookies(signIn);
  expect(await live(cookie)).toBe(false);
  for (const [path, body] of [
    ["list", {}],
    ["password", { password, newPassword: randomUUID() }],
    ["email", { password, email: "new@example.test" }],
  ] as const)
    expect((await request("manage/" + path, body, cookie)).ok).toBe(false);

  const age = (interval: string) =>
    db.query(
      `update session set "createdAt"="createdAt"-$2::interval where "userId"=$1`,
      [user.id, interval],
    );
  await age("6 minutes");
  expect((await request("manage/enroll", {}, cookie)).ok).toBe(false);
  await age("-6 minutes");
  const enrollment = await request("manage/enroll", {}, cookie);
  expect(enrollment.status).toBe(200);
  const { uri } = (await enrollment.json()) as { uri: string };
  const { base32 } = await import("@better-auth/utils/base32");
  const code = await createOTP(
    base32.decode(new URL(uri).searchParams.get("secret")!),
  ).totp();
  expect((await request("manage/enable", { code }, cookie)).ok).toBe(true);
  expect(await live(cookie)).toBe(true);
  expect(
    await (await request("sign-in/email", { email, password })).json(),
  ).toEqual({ twoFactorRequired: true });

  // Everyone else still confirms the password, however recent the session.
  expect((await request("manage/enroll", {}, plain.cookie)).ok).toBe(false);
});
it("sends a provider sign-in to the setup after a reset", async () => {
  const email = randomUUID() + "@example.test";
  await google(email);
  await db.query('update "user" set reset_factor=true where email=$1', [email]);
  const cookie = await google(email);
  expect(await live(cookie)).toBe(false);
  expect((await request("manage/enroll", {}, cookie)).status).toBe(200);
});
it("requires service credentials for the Spring session endpoint", async () => {
  const { cookie } = await signup();
  for (const query of ["", "?disableCookieCache=true"])
    for (const key of [undefined, "", "wrong"]) {
      const res = await app(
        new Request(origin + "/api/auth/get-session" + query, {
          headers: {
            cookie,
            ...(key !== undefined && { "x-auth-service": key }),
          },
        }),
      );
      expect(res.status).toBe(403);
      expect(res.headers.getSetCookie()).toEqual([]);
    }
});
it("does not return the pending cookie on a missing provider email", async () => {
  const { vi } = await import("vitest");
  const mock = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async (input) => {
      const url = String(input instanceof Request ? input.url : input);
      if (url.includes("access_token"))
        return Response.json({ access_token: "fixture" });
      if (url.includes("emails")) return Response.json([]);
      return Response.json({ id: randomUUID(), login: "fixture" });
    });
  try {
    const start = await request("sign-in/social", { provider: "github" });
    const state = new URL(
      ((await start.json()) as { url: string }).url,
    ).searchParams.get("state");
    const callback = await request(
      "callback/github?state=" + state + "&code=fixture",
      undefined,
      cookies(start),
    );
    expect(callback.ok).toBe(false);
    expect(cookies(callback)).not.toContain("pending=");
    expect(cookies(callback)).not.toContain("session_token=");
  } finally {
    mock.mockRestore();
  }
});

const erase = (body: object, key: string | null = config.serviceKey) =>
  app(
    new Request("http://auth:3001/internal/erase", {
      method: "POST",
      headers: key ? { "x-auth-service": key } : {},
      body: JSON.stringify(body),
    }),
  );
it("locks an account that will be deleted and can take that back", async () => {
  const admin = await withFactor();
  const { email, password, cookie } = await signup();
  const { id: subject } = await person(email);
  const run = (action: string, code: number, more = {}) =>
    command({
      action,
      actor: admin.id,
      subject,
      reason: "Asked by mail",
      code: admin.codes[code],
      ...more,
    });
  mail.length = 0;
  expect((await run("erase", 0)).status).toBe(400);
  const wrong = await run("erase", 0, { email: "other@example.test" });
  expect(await wrong.json()).toEqual({ error: "EMAIL_MISMATCH" });
  expect((await person(email)).locked).toBe(false);
  expect(await live(cookie)).toBe(true);

  // The mistakes did not use up the code.
  expect((await run("erase", 0, { email })).status).toBe(200);
  expect((await person(email)).locked).toBe(true);
  expect(await live(cookie)).toBe(false);
  expect((await request("sign-in/email", { email, password })).ok).toBe(false);

  expect((await run("keep", 1)).status).toBe(200);
  expect((await person(email)).locked).toBe(true);
  expect((await run("spare", 2)).status).toBe(200);
  expect((await person(email)).locked).toBe(false);
  expect((await request("sign-in/email", { email, password })).ok).toBe(true);
  expect(sentTo(email).filter((event) => event !== "device")).toEqual([
    "erase",
    "keep",
    "spare",
  ]);
});
it("deletes every trace of one account and nothing of another", async () => {
  const admin = await withFactor();
  const { email, password } = await signup();
  const other = await signup();
  const { id: subject } = await person(email);
  const { id: neighbour } = await person(other.email);
  await request("sign-in/email", { email, password: "wrong-" + password });
  await request("forget-password", { email });
  for (const id of [subject, neighbour]) {
    await db.query(
      "insert into challenge values($1,'email',$2,'{}',now()+interval '1 hour')",
      [randomUUID(), id],
    );
    await db.query(
      "insert into verification(id,identifier,value,\"expiresAt\") values($1,$1,$2,now()+interval '1 hour')",
      [randomUUID(), id],
    );
    await command({
      action: "revoke",
      actor: admin.id,
      subject: id,
      reason: "Their name",
      code: admin.codes[id === subject ? 0 : 1],
    });
  }
  // Somebody the deleted person once acted on, as an administrator.
  await db.query(
    "insert into audit_log(user_id,actor_id,event_type,outcome,reason) values($1,$2,'lock','success','kept words')",
    [neighbour, subject],
  );
  const tables = async () => {
    const rows: Record<string, string[]> = {};
    for (const table of [
      '"user"',
      "session",
      "account",
      "verification",
      "challenge",
      "audit_log",
    ])
      rows[table] = (
        await db.query(
          `select to_jsonb(t)::text as row from ${table} t order by 1`,
        )
      ).rows.map((r) => r.row);
    return rows;
  };
  const before = await tables();
  const hash = createHmac("sha256", secret)
    .update("email:" + email)
    .digest("hex");
  const traces = (rows: Record<string, string[]>) =>
    Object.values(rows)
      .flat()
      .filter((row) => [subject, email, hash].some((v) => row.includes(v)));
  expect(traces(before).length).toBeGreaterThan(5);
  mail.length = 0;

  const order = { id: randomUUID(), subject, locale: "en", silent: false };
  expect((await erase(order, null)).status).toBe(403);
  expect((await erase({ subject })).status).toBe(400);
  expect((await request("internal/erase", order)).status).toBe(404);
  expect(await (await erase(order)).json()).toEqual({ erased: true });
  expect(mail).toMatchObject([
    { email, event: "erased", locale: "en", key: "account-erased/" + order.id },
  ]);
  const after = await tables();
  expect(traces(after)).toEqual([]);
  for (const [table, rows] of Object.entries(before))
    for (const row of rows)
      if (![subject, email, hash].some((v) => row.includes(v)))
        expect(after[table]).toContain(row);
  // What happened is still counted, without anybody in it.
  expect(after.audit_log).toHaveLength(before.audit_log!.length);
  expect(after.audit_log!.join()).toContain("kept words");

  // Again, and for somebody nobody knows.
  expect(await (await erase(order)).json()).toEqual({ erased: true });
  expect(mail).toHaveLength(1);
  expect(await tables()).toEqual(after);

  // The address is free for a new, empty account.
  await db.query(
    'insert into "user"(id,email,name,"emailVerified") values($1,$2,$1,true)',
    [randomUUID(), email],
  );
  expect((await person(email)).id).not.toBe(subject);
});
it("deletes in silence after a restore, and also when mail is down", async () => {
  const quiet = await signup();
  const { id } = await person(quiet.email);
  mail.length = 0;
  const silent = { id: randomUUID(), subject: id, locale: "vi", silent: true };
  expect((await erase(silent)).status).toBe(200);
  expect(mail).toHaveLength(0);
  expect(await person(quiet.email)).toBeUndefined();

  const { email } = await signup();
  const { id: subject } = await person(email);
  let tries = 0;
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const down = createService(config, db, async () => {
    tries++;
    throw Error(email);
  });
  const res = await down(
    new Request("http://auth:3001/internal/erase", {
      method: "POST",
      headers: { "x-auth-service": config.serviceKey },
      body: JSON.stringify({ id: randomUUID(), subject, locale: "vi" }),
    }),
  );
  expect(res.status).toBe(200);
  expect(tries).toBe(3);
  expect(await person(email)).toBeUndefined();
  expect(JSON.stringify(log.mock.calls)).not.toContain(email);
  log.mockRestore();
});
