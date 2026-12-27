import { config } from "./env";
import { database, ready } from "./db";
import { createService } from "./auth";
import { cleanup } from "./audit";
import { mailer } from "./email/mailer";
import { logged } from "./http/log";
async function start() {
  const c = config(process.env);
  const pool = database(process.env.BETTER_AUTH_DATABASE_URL!);
  pool.on("error", () => console.error("Auth connection lost"));
  const send = mailer(c.origin);
  let app: ReturnType<typeof createService> | undefined;
  async function available() {
    try {
      if (!(await ready(pool))) return false;
      app ??= createService(c, pool, send);
      return true;
    } catch {
      return false;
    }
  }
  await available();
  const server = Bun.serve({
    port: 3001,
    maxRequestBodySize: 65536,
    async fetch(req) {
      const path = new URL(req.url).pathname;
      if (path === "/healthz") return new Response("ok");
      if (path === "/readyz")
        return new Response(null, { status: (await available()) ? 200 : 503 });
      if (!app) return new Response(null, { status: 503 });
      return logged(req, app);
    },
    error() {
      return new Response(null, { status: 503 });
    },
  });
  const clean = () =>
    cleanup(pool, c.retention).catch(() =>
      console.error("Audit cleanup failed"),
    );
  if (app) void clean();
  const timer = setInterval(clean, 86400000);
  const stop = async () => {
    clearInterval(timer);
    await server.stop();
    await pool.end();
  };
  process.once("SIGTERM", stop);
  process.once("SIGINT", stop);
}
start().catch(() => {
  console.error("Auth startup failed. Check configuration.");
  process.exit(1);
});
