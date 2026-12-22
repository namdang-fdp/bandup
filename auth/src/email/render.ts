import { render } from "@react-email/render";
import { createElement } from "react";
import { confirmEmailChange } from "./templates/confirm-email";
import { resetPassword } from "./templates/reset-password";
import { securityNotice } from "./templates/security-notice";
import { verifyEmail } from "./templates/verify";
const templates = [
  verifyEmail,
  confirmEmailChange,
  resetPassword,
  securityNotice,
];
export async function template(event: string, url?: string, locale = "vi") {
  const { titles, Body } = templates.find((t) => event in t.titles)!;
  const subject = "BandUp · " + titles[event][locale === "en" ? 1 : 0];
  const html = await render(createElement(Body, { subject, url, locale }));
  return { subject, html };
}
