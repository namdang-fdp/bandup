import type { Template, Text } from "../template";
const security = {
  label: ["Xem bảo mật tài khoản", "Review account security"] as Text,
  path: "/account/security",
};
const signIn = {
  label: ["Đăng nhập", "Sign in"] as Text,
  path: "/auth/login",
};
const secure: Text = [
  "Không phải bạn? Mở phần bảo mật, đăng xuất các thiết bị lạ rồi đổi mật khẩu.",
  "Not you? Open account security, sign out the devices you do not know and change your password.",
];
const administrator: Text = [
  "Có gì chưa đúng? Hãy liên hệ người quản trị BandUp.",
  "Something not right? Contact the BandUp administrator.",
];
export const securityNotice: Template = {
  password: {
    title: ["Mật khẩu đã thay đổi", "Your password was changed"],
    body: [
      "Mật khẩu BandUp của bạn vừa được đổi.",
      "Your BandUp password was just changed.",
    ],
    action: {
      label: ["Đặt lại mật khẩu", "Reset password"],
      path: "/auth/forgot-password",
    },
    note: [
      "Nếu là bạn thì không cần làm gì. Nếu không phải, hãy đặt lại mật khẩu ngay.",
      "If this was you, there is nothing to do. If not, reset your password now.",
    ],
    details: true,
  },
  device: {
    title: ["Đăng nhập trên thiết bị mới", "New device sign-in"],
    body: [
      "Tài khoản của bạn vừa được đăng nhập trên một trình duyệt chưa từng dùng. Nếu là bạn thì không cần làm gì.",
      "Your account was just used in a browser we have not seen before. If this was you, there is nothing to do.",
    ],
    action: security,
    note: secure,
    details: true,
  },
  enable: {
    title: ["Đã bật xác thực hai bước", "Two-factor authentication is on"],
    body: [
      "Từ giờ, mỗi lần đăng nhập sẽ cần thêm mã từ ứng dụng xác thực. Nhớ cất mã dự phòng ở nơi an toàn nhé.",
      "From now on, signing in also needs a code from your authenticator app. Keep your backup codes somewhere safe.",
    ],
    action: security,
    note: secure,
    details: true,
  },
  disable: {
    title: ["Đã tắt xác thực hai bước", "Two-factor authentication is off"],
    body: [
      "Đăng nhập không còn cần mã từ ứng dụng xác thực nữa.",
      "Signing in no longer needs a code from your authenticator app.",
    ],
    action: security,
    note: secure,
    details: true,
  },
  regenerate: {
    title: ["Đã tạo lại mã dự phòng", "New backup codes created"],
    body: [
      "Các mã dự phòng cũ không dùng được nữa. Hãy cất bộ mã mới ở nơi an toàn.",
      "Your old backup codes no longer work. Keep the new ones somewhere safe.",
    ],
    action: security,
    note: secure,
    details: true,
  },
  link: {
    title: ["Đã thêm cách đăng nhập", "Sign-in method added"],
    body: [
      "Bạn có thể vào tài khoản BandUp hiện có bằng {provider}.",
      "You can now open your existing BandUp account with {provider}.",
    ],
    action: security,
    note: [
      "Không phải bạn? Mở phần bảo mật, gỡ cách đăng nhập này rồi đổi mật khẩu.",
      "Not you? Open account security, remove this sign-in method and change your password.",
    ],
    details: true,
  },
  unlink: {
    title: ["Đã gỡ cách đăng nhập", "Sign-in method removed"],
    body: [
      "Tài khoản BandUp của bạn không còn đăng nhập được bằng {provider}.",
      "Your BandUp account can no longer be opened with {provider}.",
    ],
    action: security,
    note: secure,
    details: true,
  },
  email: {
    title: ["Email đã thay đổi", "Your email was changed"],
    body: [
      "Tài khoản BandUp của bạn đã chuyển sang địa chỉ email khác. Địa chỉ này không còn dùng để đăng nhập.",
      "Your BandUp account moved to another email address. This one no longer signs you in.",
    ],
    note: administrator,
    details: true,
  },
  lock: {
    title: ["Tài khoản đã bị khóa", "Your account is locked"],
    body: [
      "Người quản trị đã khóa tài khoản BandUp của bạn và đăng xuất mọi thiết bị.",
      "An administrator locked your BandUp account and signed out every device.",
    ],
    note: administrator,
  },
  unlock: {
    title: ["Tài khoản đã được mở khóa", "Your account is unlocked"],
    body: [
      "Bạn có thể đăng nhập BandUp trở lại.",
      "You can sign in to BandUp again.",
    ],
    action: signIn,
    note: administrator,
  },
  revoke: {
    title: ["Đã đăng xuất mọi thiết bị", "Every device was signed out"],
    body: [
      "Người quản trị đã đăng xuất tài khoản BandUp của bạn trên mọi thiết bị. Bạn có thể đăng nhập lại ngay.",
      "An administrator signed your BandUp account out on every device. You can sign in again right away.",
    ],
    action: signIn,
    note: administrator,
  },
  recovery: {
    title: [
      "Đã đặt lại xác thực hai bước",
      "Two-factor authentication was reset",
    ],
    body: [
      "Người quản trị đã gỡ xác thực hai bước cũ. Hãy đăng nhập và cài lại.",
      "An administrator removed your old two-factor setup. Sign in and set it up again.",
    ],
    action: signIn,
    note: administrator,
  },
};
