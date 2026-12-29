import { navigation } from "./navigation";
import { z } from "zod";
import { APIError } from "better-auth/api";
import { constantTimeEqual } from "better-auth/crypto";
import type { Pool } from "pg";
import type { Config, Send } from "../auth";
import { administer, refusals } from "../admin/internal";
import { erase } from "../admin/erase";
import { devices, people, refusedSignIns } from "../admin/people";
import { audit, identify, record } from "../audit";
import { planEnding } from "../email/plan-ending";
import { remind } from "../email/reminder";
import { confirmEmail } from "../account/email-change";
import { signUpsOpen } from "../account/sign-up";
import { passwordSchema } from "../security/password-policy";
import { challenge, token } from "../security/challenge";
import { digest, transaction } from "../db";
import { get, post } from "./routes";
const session = z.strictObject({
  id: z.string().min(1).max(128),
  subject: z.string().min(1).max(128),
});
const failure = (status: number) =>
  Response.json(
    { error: status === 503 ? "AUTH_UNAVAILABLE" : "REQUEST_REJECTED" },
    { status },
  );
export function gateway(
  c: Config,
  pool: Pool,
  send: Send,
  handler: (req: Request) => Promise<Response>,
) {
  const secure = c.origin.startsWith("https:");
  const browserCookie = (secure ? "__Secure-" : "") + "bandup.signup";
  const setBrowser = (res: Response, value: string, maxAge: number) =>
    res.headers.append(
      "Set-Cookie",
      `${browserCookie}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`,
    );
  const readBrowser = (req: Request) =>
    (req.headers.get("cookie") ?? "")
      .split("; ")
      .find((v) => v.startsWith(browserCookie + "="))
      ?.slice(browserCookie.length + 1)
      .match(/^[\w-]{43}$/)?.[0];
  async function handle(req: Request, path: string) {
    if (path === "providers")
      return Response.json({ providers: Object.keys(c.providers ?? {}) });
    const url = new URL(req.url);
    const headers = new Headers(req.headers);
    headers.delete("content-length");
    headers.delete("x-forwarded-for");
    headers.delete("x-forwarded-host");
    headers.delete("x-real-ip");
    if (path === "get-session") {
      // Only Spring asks, and it limits the visitors. Authenticate before allowing any renewal.
      const key = headers.get("x-auth-service");
      if (!key || !constantTimeEqual(key, c.serviceKey)) return failure(403);
    }
    let body;
    let verified: string | undefined;
    const sendsProof =
      path === "sign-up/email" || path === "send-verification-email";
    if (sendsProof) audit.getStore()!.browser = readBrowser(req) ?? token();
    if (req.method === "POST") {
      if (
        headers.get("origin") !== c.origin ||
        headers.get("content-type")?.split(";")[0] !== "application/json"
      )
        return failure(403);
      body = z.record(z.string(), z.unknown()).parse(await req.json());
      if (typeof body.email === "string") identify(c.secret, body.email);
      if (path === "sign-in/social" || path === "link-social") {
        const provider = z
          .enum(["google", "github", "facebook"])
          .parse(body.provider);
        audit.getStore()!.provider = provider;
        body = {
          provider,
          callbackURL: c.origin,
          additionalData: { bandupProvider: provider },
        };
      }
      if (path === "sign-up/email") {
        passwordSchema.parse(body.password);
        // Before the mail. The answer is the same for known addresses, so it reveals none.
        if (!(await signUpsOpen()))
          return Response.json({ error: "SIGN_UP_CLOSED" }, { status: 403 });
        body = {
          email: body.email,
          password: body.password,
          name: z.string().trim().min(1).max(128).parse(body.name),
        };
      }
      if (path === "reset-password") {
        passwordSchema.parse(body.newPassword);
        if (!body.token) return failure(400);
        url.search = "";
      }
      if (path === "sign-in/email") url.pathname = "/api/auth/password-login";
    } else if (path.startsWith("callback/")) {
      audit.getStore()!.provider = path.split("/")[1];
      url.pathname = url.pathname.replace("/callback/", "/provider/");
    } else if (path === "confirm-email") {
      return confirmEmail(pool, url.searchParams.get("proof") || "", send);
    } else if (path === "verify-email") {
      const proof = url.searchParams.get("token") || "";
      const row = (
        await pool.query(
          "delete from challenge where purpose='verify' and digest=$1 and expires_at>now() returning subject,payload",
          [digest(proof)],
        )
      ).rows[0];
      if (!row) return failure(400);
      // A forwarded or intercepted link only verifies the address. It never signs anyone in.
      const browser = readBrowser(req);
      if (browser && row.payload.browser === digest(browser))
        verified = row.subject;
      url.searchParams.delete("callbackURL");
    }
    const res = await handler(
      new Request(url.href, {
        method: req.method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
      }),
    );
    if (sendsProof && res.ok)
      setBrowser(res, audit.getStore()!.browser!, 86400);
    if (verified && res.ok) {
      const subject = verified;
      const proof = await transaction(pool, (db) =>
        challenge(db, "verified", subject, {}, 1),
      );
      const signedIn = await handler(
        new Request(c.origin + "/api/auth/verified-login?proof=" + proof, {
          headers,
        }),
      );
      // The address is verified either way, so a refusal here only means signing in by hand.
      if (signedIn.ok) {
        setBrowser(signedIn, "", 0);
        return signedIn;
      }
    }
    if (path === "get-session") {
      if (!res.ok && res.status !== 401) return failure(503);
      const out = new Headers({ "Cache-Control": "no-store" });
      for (const cookie of res.headers.getSetCookie())
        out.append("Set-Cookie", cookie);
      const session = res.ok
        ? ((await res.json()) as {
            session: { id: string; token?: string; userId: string };
            user: { id: string };
          } | null)
        : null;
      if (session) {
        delete session.session.token;
        const status = (
          await pool.query(
            'select locked,reset_factor,factor is not null as mfa from "user" u where id=$1 and exists(select 1 from session s where s.id=$2 and s."userId"=u.id)',
            [session.user.id, session.session.id],
          )
        ).rows[0];
        if (!status || status.locked || status.reset_factor)
          return Response.json(null, { headers: out });
        // An account with a factor only holds sessions that passed it, so this speaks for the
        // session. The query above rereads the session: enabling MFA may just have revoked it.
        return Response.json({ ...session, mfa: status.mfa }, { headers: out });
      }
      return Response.json(null, { headers: out });
    }
    if (res.status >= 500) return failure(503);
    if (path.startsWith("callback/") && res.status >= 300) return failure(400);
    return res;
  }
  // Only Spring calls /internal. Proxies never forward it, and the key stops anyone else.
  const fromSpring = (req: Request) => {
    const key = req.headers.get("x-auth-service");
    return !!key && constantTimeEqual(key, c.serviceKey);
  };
  async function internalAdmin(req: Request) {
    if (!fromSpring(req)) return failure(403);
    try {
      const refused = await administer(pool, send, c.secret, await req.json());
      return refused
        ? Response.json({ error: refused }, { status: refusals[refused] })
        : Response.json({ success: true });
    } catch (e) {
      return failure(
        e instanceof z.ZodError || e instanceof SyntaxError ? 400 : 503,
      );
    }
  }
  // Spring decides whom to write to and when; only this side knows the address.
  async function internalMail(req: Request, deliver: typeof remind) {
    if (!fromSpring(req)) return failure(403);
    try {
      return (await deliver(pool, send, await req.json()))
        ? Response.json({ success: true })
        : Response.json({ error: "NO_RECIPIENT" }, { status: 404 });
    } catch (e) {
      return failure(
        e instanceof z.ZodError || e instanceof SyntaxError ? 400 : 503,
      );
    }
  }
  /** Answers with what it found or did. */
  async function internalAnswer(
    req: Request,
    answer: (pool: Pool, input: unknown) => Promise<object>,
  ) {
    if (!fromSpring(req)) return failure(403);
    try {
      return Response.json(await answer(pool, await req.json()));
    } catch (e) {
      return failure(
        e instanceof z.ZodError || e instanceof SyntaxError ? 400 : 503,
      );
    }
  }
  // Billing gives one free AI allowance per Google account, so it only needs to recognise one.
  async function internalGoogle(req: Request) {
    if (!fromSpring(req)) return failure(403);
    const res = await route(
      new Request(c.origin + "/api/auth/get-session?disableCookieCache=true", {
        headers: req.headers,
      }),
    );
    if (!res.ok) return failure(503);
    const session = (await res.json()) as { user: { id: string } } | null;
    if (!session) return failure(401);
    try {
      const { rows } = await pool.query(
        'select "accountId" from account where "userId"=$1 and "providerId"=\'google\'',
        [session.user.id],
      );
      return Response.json({
        account: rows[0] ? digest("google:" + rows[0].accountId) : null,
      });
    } catch {
      return failure(503);
    }
  }
  // Somebody can stay in the speaking room for longer than a request takes. Spring asks with the id
  // of their session, so that no cookie has to be kept for it.
  async function internalSession(req: Request) {
    if (!fromSpring(req)) return failure(403);
    try {
      const { id, subject } = session.parse(await req.json());
      const { rowCount } = await pool.query(
        `select 1 from session s join "user" u on u.id=s."userId"
         where s.id=$1 and u.id=$2 and s."expiresAt">now() and not u.locked`,
        [id, subject],
      );
      return Response.json({ active: rowCount === 1 });
    } catch (e) {
      return failure(
        e instanceof z.ZodError || e instanceof SyntaxError ? 400 : 503,
      );
    }
  }
  const route = async (req: Request): Promise<Response> => {
    const url = new URL(req.url);
    if (url.pathname === "/internal/google-account" && req.method === "GET")
      return internalGoogle(req);
    if (url.pathname === "/internal/session" && req.method === "POST")
      return internalSession(req);
    if (url.pathname === "/internal/admin" && req.method === "POST")
      return internalAdmin(req);
    if (url.pathname === "/internal/erase" && req.method === "POST")
      return internalAnswer(req, (pool, input) =>
        erase(pool, send, c.secret, input),
      );
    if (url.pathname === "/internal/reminder" && req.method === "POST")
      return internalMail(req, remind);
    if (url.pathname === "/internal/plan-ending" && req.method === "POST")
      return internalMail(req, planEnding);
    if (url.pathname === "/internal/people" && req.method === "POST")
      return internalAnswer(req, people);
    if (url.pathname === "/internal/devices" && req.method === "POST")
      return internalAnswer(req, devices);
    if (url.pathname === "/internal/refused-sign-ins" && req.method === "POST")
      return internalAnswer(req, refusedSignIns);
    const path = url.pathname.slice("/api/auth/".length);
    if (
      !url.pathname.startsWith("/api/auth/") ||
      !(
        req.method === "POST" ? post : req.method === "GET" ? get : []
      ).includes(path)
    )
      return failure(404);
    return audit.run(
      {
        // The language chosen on the site, not the browser's: the site itself defaults to Vietnamese.
        locale: /(?:^|; )NEXT_LOCALE=en(?:;|$)/.test(
          req.headers.get("cookie") ?? "",
        )
          ? "en"
          : "vi",
        agent: req.headers.get("user-agent")?.slice(0, 256),
        ip: req.headers.get("x-bandup-client-ip") || undefined,
      },
      async () => {
        let res: Response;
        try {
          res = await handle(req, path);
        } catch (e) {
          res = failure(
            e instanceof APIError
              ? 401
              : e instanceof z.ZodError || e instanceof SyntaxError
                ? 400
                : 503,
          );
        }
        if (!["get-session", "manage/list", "providers"].includes(path)) {
          try {
            await record(pool, req, path, res.status);
          } catch {
            console.error("Audit write failed");
          }
        }
        res = await navigation(path, req.headers.get("accept"), res);
        res.headers.set("Cache-Control", "no-store");
        res.headers.set("Referrer-Policy", "no-referrer");
        return res;
      },
    );
  };
  return route;
}
