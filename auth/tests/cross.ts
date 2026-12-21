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
const origin = "http://localhost:3000";
const mail = "http://localhost:" + process.env.MAILPIT_PORT + "/api/v1/";
const email = randomUUID() + "@example.test";
const password = randomUUID();
const path = "/api/v1/auth/me";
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
async function signIn() {
  const login = await request("/api/auth/sign-in/email", { email, password });
  assert.equal(login.status, 200, "password login");
  const cookie = login.headers
    .getSetCookie()
    .find((v) => v.startsWith("bandup.session_token="));
  assert(
    cookie?.includes("HttpOnly") && cookie.includes("SameSite=Lax"),
    "expected protected cookie",
  );
  return cookie!.split(";")[0];
}
try {
  await waitFor(async () => (await request(path)).status === 401);
  for (const [role, table] of [
    ["bandup_app", "auth.session"],
    ["bandup_auth", "identity.app_user"],
  ]) {
    const privileges = await db.query(
      "select has_table_privilege($1,$2,'select,insert,update,delete') as allowed",
      [role, table],
    );
    assert.equal(privileges.rows[0].allowed, false);
  }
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
  const cookie = await signIn();
  const both = await Promise.all(
    [1, 2].map(() => request(path, undefined, cookie)),
  );
  for (const r of both) assert.equal(r.status, 200, "Spring session adapter");
  const data = (await both[0].json()) as { data: { id: string } };
  assert.deepEqual(await both[1].json(), data);
  const user = (
    await db.query("select auth_user_id from identity.app_user where id=$1", [
      data.data.id,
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
  const second = await signIn();
  await db.query(
    'update auth.session set "expiresAt"=now()-interval \'1 second\' where "userId"=$1',
    [user],
  );
  assert.equal((await request(path, undefined, second)).status, 401);
  console.log(
    "Passed: DB isolation, spoofed headers, signup, Mailpit verification, concurrent /me, renewal, suspension, outage/recovery, logout, expiry",
  );
  const jar = (res: Response) =>
    res.headers
      .getSetCookie()
      .map((v) => v.split(";")[0])
      .join("; ");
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
  const enrollment = await request("/api/auth/manage/enroll", {}, first);
  assert.equal(enrollment.status, 200, "OAuth-only enrollment");
  const uri = new URL(((await enrollment.json()) as { uri: string }).uri);
  const code = await createOTP(
    base32.decode(uri.searchParams.get("secret")!),
  ).totp();
  const enabled = await request("/api/auth/manage/enable", { code }, first);
  assert.equal(enabled.status, 200, "OAuth-only confirmation");
  const { backupCodes } = (await enabled.json()) as { backupCodes: string[] };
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
} finally {
  await db.end();
}
