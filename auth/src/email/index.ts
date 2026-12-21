import { render } from "@react-email/render";
import { createElement as h } from "react";
import { createTransport } from "nodemailer";
import type { Send } from "../auth";
const titles: Record<string, [string, string]> = {
  verify: ["Xác minh email của bạn", "Verify your email"],
  confirm: ["Xác nhận yêu cầu đổi email", "Confirm your email change"],
  reset: ["Đặt lại mật khẩu", "Reset your password"],
  password: ["Mật khẩu đã thay đổi", "Password changed"],
  device: ["Đăng nhập trên thiết bị mới", "New device sign-in"],
  enable: ["Đã bật xác thực hai bước", "Two-factor authentication enabled"],
  disable: ["Đã tắt xác thực hai bước", "Two-factor authentication disabled"],
  regenerate: ["Đã tạo lại mã dự phòng", "Backup codes regenerated"],
  link: ["Đã liên kết tài khoản", "Account linked"],
  unlink: ["Đã gỡ liên kết tài khoản", "Account unlinked"],
  email: ["Email đã thay đổi", "Email changed"],
  lock: ["Tài khoản đã bị khóa", "Account locked"],
  unlock: ["Tài khoản đã được mở khóa", "Account unlocked"],
  recovery: ["Đã đặt lại xác thực hai bước", "Two-factor authentication reset"],
};
export async function template(event: string, url?: string, locale = "vi") {
  const en = locale === "en";
  const subject = "BandUp · " + titles[event][en ? 1 : 0];
  const html = await render(
    h(
      "html",
      { lang: locale },
      h(
        "body",
        { style: { fontFamily: "sans-serif", color: "#14213d" } },
        h("h1", null, subject),
        url ? h("a", { href: url }, en ? "Continue" : "Tiếp tục") : null,
        h(
          "p",
          null,
          en
            ? "If you did not request this, contact BandUp support."
            : "Nếu bạn không thực hiện yêu cầu này, hãy liên hệ hỗ trợ BandUp.",
        ),
      ),
    ),
  );
  return { subject, html };
}
export function mailer(origin: string): Send {
  const local = origin.startsWith("http:");
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM || (local ? "auth@bandup.test" : "");
  if (!local && (!key || !from)) throw Error("Missing Resend configuration");
  const smtp = local
    ? createTransport({
        host: process.env.MAILPIT_HOST || "localhost",
        port: 1025,
        connectionTimeout: 5000,
      })
    : null;
  return async ({ event, email, url, locale }) => {
    if (url && new URL(url).origin !== origin)
      throw Error("Invalid email link");
    const message = {
      from,
      to: email,
      ...(await template(event, url, locale)),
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
