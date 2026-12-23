import type { Template } from "../template";
export const verifyEmail: Template = {
  verify: {
    title: ["Xác minh email của bạn", "Verify your email"],
    body: [
      "Chỉ còn một bước nữa thôi. Bấm nút bên dưới, trên chính trình duyệt bạn vừa dùng, để vào thẳng BandUp.",
      "Just one more step. Press the button below in the browser you just used to go straight into BandUp.",
    ],
    action: { label: ["Xác minh email", "Verify email"] },
    note: [
      "Bạn không đăng ký BandUp? Cứ bỏ qua email này, sẽ không có gì xảy ra.",
      "Did not sign up for BandUp? Ignore this email and nothing will happen.",
    ],
    mascot: true,
  },
};
