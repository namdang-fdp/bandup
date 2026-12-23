import type { Template } from "../template";
export const confirmEmailChange: Template = {
  confirm: {
    title: ["Xác nhận đổi email", "Confirm your email change"],
    body: [
      "Có yêu cầu đổi email của một tài khoản BandUp. Cả địa chỉ cũ và địa chỉ mới đều cần xác nhận trong 30 phút.",
      "Someone asked to change the email of a BandUp account. Both the old and the new address must confirm within 30 minutes.",
    ],
    action: { label: ["Xác nhận", "Confirm"] },
    note: [
      "Không phải bạn yêu cầu? Đừng bấm nút, email sẽ giữ nguyên.",
      "Not you? Do not press the button and the email will stay the same.",
    ],
  },
};
