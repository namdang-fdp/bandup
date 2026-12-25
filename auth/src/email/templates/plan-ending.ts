import type { Content, Template, Text } from "../template";
const ending = (title: Text): Content => ({
  title,
  body: [
    "{name} ơi, gói {plan} của bạn hết hạn lúc {ends} (giờ Việt Nam). Sau đó tài khoản về gói miễn phí, bài làm của bạn vẫn còn nguyên.",
    "Hi {name}, your {plan} plan ends on {ends} (Vietnam time). Your account then moves to the free plan, and your work stays.",
  ],
  action: {
    label: ["Xem gói của tôi", "View my plan"],
    path: "/account/plan",
  },
  note: [
    "Gói không tự gia hạn và BandUp không tự trừ tiền. Bạn nhận thư này vì gói của bạn có ngày hết hạn.",
    "Plans do not renew by themselves and BandUp takes no money on its own. You get this mail because your plan has an end date.",
  ],
  mascot: true,
});
/** Calm: it states the date and pushes nothing. */
export const planEndings: Template = {
  PLAN_ENDING: ending(["Gói {plan} sắp hết hạn", "Your {plan} plan ends soon"]),
  PLAN_LAST_DAY: ending([
    "Gói {plan} còn chưa đầy một ngày",
    "Your {plan} plan ends within a day",
  ]),
};
