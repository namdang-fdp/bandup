// Mailpit locally, Resend in production.
import { createTransport } from "nodemailer";
import type { Send } from "../auth";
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
  return async ({ email, ...content }) => {
    if (content.url && new URL(content.url).origin !== origin)
      throw Error("Invalid email link");
    const message = {
      from,
      to: email,
      ...(await template(content, origin)),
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
      },
      body: JSON.stringify(message),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw Error("Email delivery failed");
  };
}
