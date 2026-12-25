import type { Content, Template, Text } from "../template";
const reminder = (title: Text, body: Text): Content => ({
  title,
  body,
  action: { label: ["Học ngay", "Study now"], path: "/account" },
  note: [
    "Bạn nhận thư này vì đã bật nhắc học lúc {time}.",
    "You get this mail because you turned on reminders at {time}.",
  ],
  links: [
    {
      label: ["Đổi giờ nhắc", "Change the time"],
      path: "/account/habit",
    },
    // After the #, so the proof reaches no server log on the way to the page.
    {
      label: ["Tắt email nhắc học", "Turn reminders off"],
      path: "/reminders/off#{unsubscribe}",
    },
  ],
  mascot: true,
});
/** Friendly, never blaming. The names are Spring's ReminderKind. */
export const reminders: Template = {
  STREAK_RISK: reminder(
    ["Chuỗi {streak} ngày đang đợi bạn", "Your {streak}-day streak is waiting"],
    [
      "{name} ơi, học một chút hôm nay là chuỗi lên {next} ngày.",
      "Hi {name}, a little study today makes it {next} days.",
    ],
  ),
  GOAL_UNMET: reminder(
    ["Còn {left} phút là đạt mục tiêu", "{left} min to your goal"],
    [
      "Hôm nay bạn đã học {minutes}/{target} phút. Làm nốt nhé?",
      "You have done {minutes} of {target} minutes today. Finish it off?",
    ],
  ),
  START: reminder(
    ["Hôm nay học một chút nhé?", "A little study today?"],
    [
      "{name} ơi, một bài ngắn thôi là đủ để bắt đầu chuỗi mới.",
      "Hi {name}, one short exercise is enough to start a new streak.",
    ],
  ),
  LAST: reminder(
    ["Mình tạm ngừng nhắc nhé", "We will pause the reminders"],
    [
      "Bạn đã nghỉ một tuần, nên đây là thư nhắc cuối. Khi bạn học lại, mình sẽ nhắc tiếp.",
      "You have been away for a week, so this is the last one. They start again when you do.",
    ],
  ),
};
