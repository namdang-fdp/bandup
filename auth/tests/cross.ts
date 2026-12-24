import { base32 } from "@better-auth/utils/base32";
import { createOTP } from "@better-auth/utils/otp";
import { randomUUID } from "node:crypto";
import { strict as assert } from "node:assert";
import { execFileSync } from "node:child_process";
import pg from "pg";
import { z } from "zod";
const project = z
  .string()
  .regex(/^band13[a-z0-9]+$/)
  .parse(process.env.CROSS_PROJECT);
const compose = (...args: string[]) =>
  execFileSync(
    "docker",
    [
      "compose",
      "--env-file",
      "/dev/null",
      "-p",
      project,
      "-f",
      "compose.yml",
      "-f",
      "auth/compose.test.yml",
      ...args,
    ],
    { cwd: "..", stdio: "ignore" },
  );
const db = new pg.Pool({
  host: "127.0.0.1",
  port: Number(process.env.POSTGRES_PORT),
  database: "bandup",
  user: "bootstrap",
  password: process.env.PG_PASS,
});
const origin = "http://localhost:" + process.env.PROXY_PORT;
const mail = "http://localhost:" + process.env.MAILPIT_PORT + "/api/v1/";
const password = randomUUID();
const adminEmail = z.email().parse(process.env.INITIAL_ADMIN_EMAIL);
const path = "/api/v1/auth/me";
let spoofed = 0;
function request(url: string, body?: object, cookie = "") {
  return fetch(origin + url, {
    redirect: "manual",
    method: body ? "POST" : "GET",
    body: body && JSON.stringify(body),
    headers: {
      cookie,
      origin,
      "Content-Type": "application/json",
      "X-User-Id": "fake",
      "X-Role": "ADMIN",
      "X-Auth-Service": "spoof",
      "X-Bandup-Client-Ip": "198.51.100." + ++spoofed,
    },
  });
}
async function waitFor(check: () => Promise<boolean>) {
  for (let i = 0; i < 60; i++) {
    if (await check().catch(() => false)) return;
    await Bun.sleep(1000);
  }
  throw Error("Service did not become ready");
}
const jar = (res: Response) =>
  res.headers
    .getSetCookie()
    .map((v) => v.split(";")[0])
    .join("; ");
async function signIn(email: string, backupCode?: string) {
  let login = await request("/api/auth/sign-in/email", { email, password });
  assert.equal(login.status, 200, "password login");
  if (backupCode)
    login = await request(
      "/api/auth/two-factor/verify",
      { code: backupCode },
      jar(login),
    );
  const cookie = login.headers
    .getSetCookie()
    .find((v) => v.startsWith("bandup.session_token="));
  assert(
    cookie?.includes("HttpOnly") && cookie.includes("SameSite=Lax"),
    "expected protected cookie",
  );
  return cookie!.split(";")[0];
}
async function signUp(email: string) {
  assert.equal(
    (
      await request("/api/auth/sign-up/email", {
        email,
        password,
        name: "Demo",
      })
    ).status,
    200,
    "signup",
  );
  const messages = (await (
    await fetch(mail + "search?query=" + encodeURIComponent("to:" + email))
  ).json()) as { messages: { ID: string }[] };
  const message = (await (
    await fetch(mail + "message/" + messages.messages[0].ID)
  ).json()) as { HTML: string };
  const url = message.HTML.match(
    /href="([^"]+verify-email[^"]+)"/,
  )?.[1].replaceAll("&amp;", "&");
  assert(url?.startsWith(origin + "/api/auth/verify-email"));
  const route = url!.slice(origin.length);
  assert.equal((await request(route)).status, 200, "verify");
  assert.equal((await request(route)).status, 400, "replay");
}
async function enrollMfa(cookie: string, proof: object) {
  const enrollment = await request("/api/auth/manage/enroll", proof, cookie);
  assert.equal(enrollment.status, 200, "MFA enrollment");
  const uri = new URL(((await enrollment.json()) as { uri: string }).uri);
  const code = await createOTP(
    base32.decode(uri.searchParams.get("secret")!),
  ).totp();
  const enabled = await request("/api/auth/manage/enable", { code }, cookie);
  assert.equal(enabled.status, 200, "MFA confirmation");
  return ((await enabled.json()) as { backupCodes: string[] }).backupCodes;
}
// Writes to Spring echo the CSRF cookie that a plain GET hands out.
async function write(
  method: string,
  url: string,
  body: object,
  cookie: string,
) {
  const token = jar(await request("/api/v1/profile", undefined, cookie)).match(
    /XSRF-TOKEN=([^;]+)/,
  )?.[1];
  assert(token, "CSRF cookie on GET");
  return fetch(origin + url, {
    method,
    body: JSON.stringify(body),
    headers: {
      cookie: cookie + "; XSRF-TOKEN=" + token,
      origin,
      "Content-Type": "application/json",
      "X-XSRF-TOKEN": token,
    },
  });
}
async function data<T>(url: string, cookie: string) {
  const res = await request(url, undefined, cookie);
  assert.equal(res.status, 200, url);
  return ((await res.json()) as { data: T }).data;
}
async function adminState(cookie: string) {
  const { adminAccess } = await data<{ adminAccess: string }>(path, cookie);
  const list = await request("/api/v1/admin/users", undefined, cookie);
  return adminAccess + " " + list.status;
}
try {
  await waitFor(async () => (await request(path)).status === 401);
  const email = randomUUID() + "@example.test";
  await signUp(email);
  const cookie = await signIn(email);
  const both = await Promise.all(
    [1, 2].map(() => request(path, undefined, cookie)),
  );
  for (const r of both) assert.equal(r.status, 200, "Spring session adapter");
  const me = (await both[0].json()) as { data: { id: string } };
  assert.deepEqual(await both[1].json(), me);
  const user = (
    await db.query("select auth_user_id from identity.app_user where id=$1", [
      me.data.id,
    ])
  ).rows[0].auth_user_id;
  await db.query(
    'update auth.session set "expiresAt"=now()+interval \'20 days\' where "userId"=$1',
    [user],
  );
  const renewal = await request(path, undefined, cookie);
  assert(
    renewal.headers
      .getSetCookie()
      .some((c) => c.startsWith("bandup.session_token=")),
    "renewal",
  );
  await db.query(
    "update identity.app_user set status='SUSPENDED' where auth_user_id=$1",
    [user],
  );
  assert.equal((await request(path, undefined, cookie)).status, 403);
  await db.query(
    "update identity.app_user set status='ACTIVE' where auth_user_id=$1",
    [user],
  );
  compose("stop", "auth");
  try {
    const offline = await request(path, undefined, cookie);
    assert.equal(offline.status, 503);
    assert(
      !offline.headers
        .getSetCookie()
        .some((c) => c.startsWith("bandup.session_token=")),
    );
  } finally {
    compose("start", "auth");
  }
  await waitFor(
    async () => (await request(path, undefined, cookie)).status === 200,
  );
  assert.equal((await request("/api/auth/sign-out", {}, cookie)).status, 200);
  assert.equal((await request(path, undefined, cookie)).status, 401);
  const second = await signIn(email);
  await db.query(
    'update auth.session set "expiresAt"=now()-interval \'1 second\' where "userId"=$1',
    [user],
  );
  assert.equal((await request(path, undefined, second)).status, 401);
  console.log(
    "Passed: spoofed headers, signup, Mailpit verification, concurrent /me, renewal, suspension, outage/recovery, logout, expiry",
  );
  async function github() {
    const start = await request("/api/auth/sign-in/social", {
      provider: "github",
    });
    assert.equal(start.status, 200, "OAuth start");
    const state = new URL(
      ((await start.json()) as { url: string }).url,
    ).searchParams.get("state");
    const callback = await request(
      "/api/auth/callback/github?code=fixture&state=" + state,
      undefined,
      jar(start),
    );
    assert.equal(callback.status, 200, "OAuth callback");
    return jar(callback);
  }
  const first = await github();
  const backupCodes = await enrollMfa(first, {});
  const pending = await github();
  assert(pending.includes("pending=") && !pending.includes("session_token="));
  assert.equal((await request(path, undefined, pending)).status, 401);
  const complete = () =>
    request("/api/auth/two-factor/verify", { code: backupCodes[0] }, pending);
  const session = await complete();
  assert.equal(session.status, 200, "complete challenge");
  assert.equal((await request(path, undefined, jar(session))).status, 200);
  assert.equal((await complete()).ok, false);
  console.log(
    "Passed: OAuth-only MFA through Caddy and Spring, one-time backup code",
  );
  const learner = randomUUID() + "@example.test";
  await signUp(learner);
  const laptop = await signIn(learner);
  const phone = await signIn(learner);
  type Profile = { uiLocale: string | null };
  assert.equal(
    (await data<Profile>("/api/v1/profile", phone)).uiLocale,
    null,
    "no locale chosen yet",
  );
  const saved = await write(
    "PUT",
    "/api/v1/profile/ui-locale",
    { uiLocale: "en" },
    laptop,
  );
  assert.equal(saved.status, 200, "locale change");
  assert.equal(
    (await data<Profile>("/api/v1/profile", phone)).uiLocale,
    "en",
    "locale follows the user to another device",
  );
  assert.equal(await adminState(phone), "NONE 403");
  console.log("Passed: UI locale across devices, learner kept out of admin");

  const claim = () => write("POST", "/api/v1/billing/free-ai", {}, phone);
  const noGoogle = await claim();
  assert.equal(noGoogle.status, 409, "free AI needs Google");
  assert.equal(
    ((await noGoogle.json()) as { error: { code: string } }).error.code,
    "GOOGLE_REQUIRED",
  );
  await db.query(
    `insert into auth.account (id, "accountId", "providerId", "userId", "createdAt", "updatedAt")
     select $1, $1, 'google', id, now(), now() from auth."user" where email=$2`,
    [randomUUID(), learner],
  );
  assert.equal((await claim()).status, 200, "free AI with Google");
  const payos = await fetch(origin + "/api/v1/billing/payos/webhook", {
    method: "POST",
    body: "{}",
    headers: { "Content-Type": "application/json" },
  });
  assert.equal(payos.status, 400, "webhook needs a signature, not a login");
  console.log("Passed: free AI needs a Google account, webhook needs no login");

  await signUp(adminEmail);
  const owner = await signIn(adminEmail);
  assert.equal(await adminState(owner), "MFA_REQUIRED 403");
  const codes = await enrollMfa(owner, { password });
  assert.equal(await adminState(owner), "GRANTED 200");
  await db.query(
    `update auth.session set "createdAt"=now()-interval '13 hours'
     where "userId"=(select id from auth."user" where email=$1)`,
    [adminEmail],
  );
  assert.equal(await adminState(owner), "REAUTH_REQUIRED 403");
  await data("/api/v1/profile", owner);
  const boss = await signIn(adminEmail, codes[0]);
  assert.equal(await adminState(boss), "GRANTED 200");
  console.log("Passed: admin bootstrap, MFA requirement and 12 hour limit");

  // One backup code per action, or the test would wait 30 seconds for each new TOTP.
  // Spring allows 5 actions a minute.
  const target = (await data<{ id: string }>(path, phone)).id;
  const administer = (action: string, code: string, more = {}) =>
    write(
      "POST",
      `/api/v1/admin/users/${target}/security-actions`,
      { action, reason: "Shared the account", code, ...more },
      boss,
    );
  const passwordLogin = () =>
    request("/api/auth/sign-in/email", { email: learner, password });
  assert.equal((await administer("LOCK", codes[0])).status, 403, "used code");
  assert.equal((await request(path, undefined, phone)).status, 200);
  assert.equal((await administer("LOCK", codes[1])).status, 200, "lock");
  for (const device of [laptop, phone])
    assert.equal((await request(path, undefined, device)).status, 401);
  assert.equal((await passwordLogin()).ok, false, "locked out");
  await waitFor(async () => {
    const found = (await (
      await fetch(mail + "search?query=" + encodeURIComponent("to:" + learner))
    ).json()) as { messages: { Subject: string }[] };
    return found.messages.some((m) => m.Subject.includes("locked"));
  });
  assert.equal((await administer("UNLOCK", codes[2])).status, 200, "unlock");
  assert.equal((await request(path, undefined, phone)).status, 401);
  const tablet = await signIn(learner);
  assert.equal(
    (await administer("REVOKE_SESSIONS", codes[4])).status,
    200,
    "revoke",
  );
  assert.equal((await request(path, undefined, tablet)).status, 401);
  await enrollMfa(await signIn(learner), { password });
  const recovery = await administer("RESET_TWO_FACTOR", codes[3], {
    reason: "Lost the phone",
    email: learner,
  });
  assert.equal(recovery.status, 200, "two-factor reset");
  const back = await passwordLogin();
  assert.equal(
    ((await back.json()) as { twoFactorSetupRequired?: boolean })
      .twoFactorSetupRequired,
    true,
  );
  assert.equal((await request(path, undefined, jar(back))).status, 401);
  await enrollMfa(jar(back), {});
  assert.equal((await request(path, undefined, jar(back))).status, 200);
  assert.equal((await request("/internal/admin", {}, boss)).status, 404);
  console.log(
    "Passed: lock, unlock, revoke and two-factor reset by an administrator",
  );

  const reset = async () =>
    (await request("/api/auth/request-password-reset", { email })).status;
  for (let i = 0; i < 3; i++) assert.equal(await reset(), 200, "reset");
  assert.equal(await reset(), 429, "a spoofed client IP must not reset limits");
  console.log("Passed: rate limit keyed on the address Caddy sees");

  assert.equal((await request(path, undefined, boss)).status, 200);
  assert.equal(
    (await request("/api/auth/get-session", undefined, boss)).status,
    403,
    "only Spring may ask for a session",
  );
  let refused: Response | undefined;
  for (let batch = 0; batch < 10 && !refused; batch++)
    refused = (
      await Promise.all(Array.from({ length: 25 }, () => request(path)))
    ).find((res) => res.status === 429);
  assert(refused, "a spoofed client IP must not reset the API limit");
  const { error } = (await refused.json()) as {
    error: { code: string; details: { retryAfterSeconds: number } };
  };
  assert.equal(error.code, "RATE_LIMITED");
  assert(error.details.retryAfterSeconds > 0);
  console.log("Passed: API rate limit keyed on the address Caddy sees");
} finally {
  await db.end();
}
