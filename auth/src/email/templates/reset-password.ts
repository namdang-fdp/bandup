import type { Template } from "../template";
export const resetPassword: Template = {
  reset: {
    title: ["Đặt lại mật khẩu", "Reset your password"],
    body: [
      "Bấm nút bên dưới để chọn mật khẩu mới. Liên kết dùng được một lần, trong 30 phút.",
      "Press the button below to choose a new password. The link works once, for 30 minutes.",
    ],
    action: { label: ["Chọn mật khẩu mới", "Choose a new password"] },
    note: [
      "Không phải bạn yêu cầu? Cứ bỏ qua email này, mật khẩu của bạn không đổi.",
      "Not you? Ignore this email. Your password has not changed.",
    ],
  },
};
