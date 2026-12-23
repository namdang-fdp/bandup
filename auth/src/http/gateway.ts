import { navigation } from "./navigation";
import { z } from "zod";
import { APIError } from "better-auth/api";
import { constantTimeEqual } from "better-auth/crypto";
import type { Pool } from "pg";
import type { Config, Send } from "../auth";
import { audit, identify, record } from "../audit";
import { confirmEmail } from "../account/email-change";
import { passwordSchema } from "../security/password-policy";
import { digest } from "../db";
import { get, post } from "./routes";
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
      // Only Spring uses this query variant. Authenticate before allowing any renewal.
      const key = headers.get("x-auth-service");
      if (
        (key !== null || url.searchParams.has("disableCookieCache")) &&
        (!key || !constantTimeEqual(key, c.serviceKey))
      )
        return failure(403);
    }
    let body;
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
      if (
        !(
          await pool.query(
            "delete from challenge where purpose='verify' and digest=$1 and expires_at>now()",
            [digest(proof)],
          )
        ).rowCount
      )
        return failure(400);
      url.searchParams.delete("callbackURL");
    }
    const res = await handler(
      new Request(url.href, {
        method: req.method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
      }),
    );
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
        if (headers.has("x-auth-service"))
          return Response.json(
            { ...session, mfa: status.mfa },
            { headers: out },
          );
      }
      return Response.json(session, { headers: out });
    }
    if (res.status >= 500) return failure(503);
    if (path.startsWith("callback/") && res.status >= 300) return failure(400);
    return res;
  }
  return async (req: Request) => {
    const url = new URL(req.url);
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
        locale: req.headers.get("accept-language")?.startsWith("en")
          ? "en"
          : "vi",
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
}
