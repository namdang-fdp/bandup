// Shows every email with sample data, sends nothing: `bun run email:preview`.
import { join } from "node:path";
import { template, templates } from "../src/email/render";
const pictures = join(import.meta.dir, "../../frontend/public/email");
const agent = "Mozilla/5.0 (X11; Linux x86_64; rv:162.0) Firefox/162.0";
const page = (body: string) =>
  new Response("<!doctype html><meta charset=utf-8>" + body, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
const server = Bun.serve({
  hostname: "127.0.0.1",
  port: Number(process.env.PORT || 3002),
  async fetch(req) {
    const { origin, pathname, searchParams } = new URL(req.url);
    const [, folder, name] = pathname.split("/");
    if (folder === "email" && /^[\w-]+\.png$/.test(name ?? ""))
      return new Response(Bun.file(join(pictures, name)));
    const locale = searchParams.get("lang") === "en" ? "en" : "vi";
    const mail = (event: string) =>
      template(
        {
          event,
          locale,
          agent,
          provider: "google",
          url: origin + "/",
          values: {
            name: "Ngân",
            streak: 7,
            next: 8,
            minutes: 12,
            target: 20,
            left: 8,
            time: "20:00",
            plan: "Pro",
            ends:
              locale === "en"
                ? "4 March 2027 at 20:00"
                : "20:00 ngày 4 tháng 3, 2027",
          },
          unsubscribe: "preview",
        },
        origin,
      );
    if (folder === "mail" && Object.hasOwn(templates, name ?? ""))
      return page((await mail(name)).html);
    if (pathname !== "/") return new Response(null, { status: 404 });
    const width = searchParams.has("phone") ? 360 : 600;
    const cards = await Promise.all(
      Object.keys(templates).map(
        async (event, i) =>
          `<section><h2>${i + 1}. ${(await mail(event)).subject} <code>${event}</code></h2><iframe src="/mail/${event}?lang=${locale}" width="${width}" height="680" title="${event}"></iframe></section>`,
      ),
    );
    return page(
      `<title>BandUp emails</title><style>body{font-family:sans-serif;margin:24px}main{display:flex;flex-wrap:wrap;gap:24px}h2{font-size:16px}code{color:#777}iframe{border:1px solid #ccc}nav a{margin-right:16px}</style><nav><a href="/">Tiếng Việt</a><a href="/?lang=en">English</a><a href="/?phone">Tiếng Việt, điện thoại</a><a href="/?lang=en&phone">English, phone</a></nav><main>${cards.join("")}</main>`,
    );
  },
});
console.log("Emails: " + server.url);
