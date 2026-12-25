// Mailpit locally, Resend in production.
import { createTransport } from "nodemailer";
import type { Send } from "../auth";
import { unsubscribeHeaders } from "./reminder";
import { template } from "./render";
export function mailer(origin: string): Send {
  const local = origin.startsWith("http:");
  const key = process.env.RESEND_API_KEY;
  const address = process.env.EMAIL_FROM || (local ? "auth@bandup.test" : "");
  if (!local && (!key || !address)) throw Error("Missing Resend configuration");
  const from = address.includes("<") ? address : `BandUp <${address}>`;
  const smtp = local
    ? createTransport({
        host: process.env.MAILPIT_HOST || "localhost",
        port: 1025,
        connectionTimeout: 5000,
      })
    : null;
  return async ({ email, key: once, ...content }) => {
    if (content.url && new URL(content.url).origin !== origin)
      throw Error("Invalid email link");
    const message = {
      from,
      to: email,
      ...(await template(content, origin)),
      ...(content.unsubscribe && {
        headers: unsubscribeHeaders(origin, content.unsubscribe),
      }),
    };
    if (smtp) {
      await smtp.sendMail(message);
      return;
    }
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
        ...(once && { "Idempotency-Key": once }),
      },
      body: JSON.stringify(message),
      signal: AbortSignal.timeout(5000),
    });
    if (res.ok) return;
    // This key delivered a mail before; only the words changed since, for example the name.
    if (
      once &&
      res.status === 409 &&
      ((await res.json().catch(() => null)) as { name?: string } | null)
        ?.name === "invalid_idempotent_request"
    )
      return;
    throw Error("Email delivery failed");
  };
}
