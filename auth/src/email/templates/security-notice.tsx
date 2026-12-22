import { Layout } from "../layout";
import type { Template } from "../template";
export const securityNotice: Template = {
  titles: {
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
    recovery: [
      "Đã đặt lại xác thực hai bước",
      "Two-factor authentication reset",
    ],
  },
  Body: Layout,
};
