import { render } from "@react-email/render";
import { createElement } from "react";
import type { Send } from "../auth";
import { deviceName } from "./device";
import { Layout } from "./layout";
import type { Template, Text } from "./template";
import { confirmEmailChange } from "./templates/confirm-email";
import { planEndings } from "./templates/plan-ending";
import { reminders } from "./templates/reminder";
import { resetPassword } from "./templates/reset-password";
import { securityNotice } from "./templates/security-notice";
import { verifyEmail } from "./templates/verify";
export const templates: Template = {
  ...verifyEmail,
  ...confirmEmailChange,
  ...resetPassword,
  ...securityNotice,
  ...reminders,
  ...planEndings,
};
const providers: Record<string, string> = {
  google: "Google",
  facebook: "Facebook",
  github: "GitHub",
};
export async function template(
  {
    event,
    url,
    locale,
    provider = "",
    agent,
    values,
    unsubscribe = "",
  }: Omit<Parameters<Send>[0], "email">,
  origin: string,
) {
  const content = templates[event];
  if (!content) throw Error("Unknown email: " + event);
  const en = locale === "en";
  const gaps: Record<string, string | number> = {
    ...values,
    provider: providers[provider] ?? provider,
    unsubscribe,
  };
  // In one pass, so a name with braces stays a name.
  const fill = (text: string) =>
    text.replace(/\{(\w+)\}/g, (_, gap) => String(gaps[gap] ?? ""));
  const say = (text: Text) => fill(text[en ? 1 : 0]);
  const { action } = content;
  const href = action?.path ? origin + action.path : url;
  const details: [string, string][] = [];
  if (content.details) {
    const time = new Intl.DateTimeFormat(en ? "en-GB" : "vi-VN", {
      dateStyle: "short",
      timeStyle: "short",
      timeZone: "Asia/Ho_Chi_Minh",
    }).format(new Date());
    details.push([
      say(["Thời gian", "Time"]),
      time + say([" (giờ Việt Nam)", " (Vietnam)"]),
    ]);
    const device = deviceName(agent);
    if (device) details.push([say(["Thiết bị", "Device"]), device]);
  }
  const subject = say(content.title);
  const element = createElement(Layout, {
    locale: en ? "en" : "vi",
    origin,
    title: subject,
    text: say(content.body),
    button:
      action && href ? { label: say(action.label), url: href } : undefined,
    details,
    note: say(content.note),
    links: content.links?.map(({ label, path }) => ({
      label: say(label),
      url: origin + fill(path),
    })),
    footer: say([
      "BandUp gửi email này tự động, bạn không cần trả lời.",
      "BandUp sent this email automatically. No reply is needed.",
    ]),
    mascot: content.mascot,
  });
  return {
    subject,
    html: await render(element),
    text: await render(element, { plainText: true }),
  };
}
