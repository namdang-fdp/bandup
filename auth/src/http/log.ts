// One line per call, for Dozzle. The path is only named when it is one of ours, so nothing a visitor
// types ends up here: no query (it can hold a proof), no address, no email.
import { get, post } from "./routes";

const internal = [
  "admin",
  "devices",
  "erase",
  "google-account",
  "people",
  "plan-ending",
  "refused-sign-ins",
  "reminder",
  "session",
].map((v) => "/internal/" + v);
const known = new Set([
  ...[...get, ...post].map((v) => "/api/auth/" + v),
  ...internal,
]);

/** Spring asks these for every call it gets, and logs that call itself. */
const quiet = new Set(["/api/auth/get-session", "/internal/session"]);

export function line(
  method: string,
  path: string,
  status: number,
  ms: number,
  id: string,
) {
  if (quiet.has(path) && status < 400) return null;
  return `[${id}] ${method} ${known.has(path) ? path : "(unknown)"} ${status} ${Math.round(ms)}ms`;
}

export async function logged(
  req: Request,
  app: (req: Request) => Promise<Response>,
) {
  const started = performance.now();
  const given = req.headers.get("x-request-id");
  // Only Spring can send one: the proxies drop what a browser says.
  const id =
    req.headers.has("x-auth-service") && given?.match(/^[\w-]{1,36}$/)
      ? given
      : crypto.randomUUID().slice(0, 13);
  const res = await app(req);
  const text = line(
    req.method,
    new URL(req.url).pathname,
    res.status,
    performance.now() - started,
    id,
  );
  if (text) console.log(text);
  res.headers.set("X-Request-Id", id);
  return res;
}
