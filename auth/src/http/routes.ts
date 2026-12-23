// The public allowlist under /api/auth/. Anything else is 404.
export const post = [
  "sign-in/email",
  "sign-up/email",
  "link-social",
  "sign-in/social",
  "sign-out",
  "send-verification-email",
  "request-password-reset",
  "reset-password",
  "two-factor/verify",
  ...[
    "enable",
    "enroll",
    "disable",
    "regenerate",
    "list",
    "revoke",
    "revoke-all",
    "password",
    "unlink",
    "email",
  ].map((v) => "manage/" + v),
];
export const get = [
  "get-session",
  "providers",
  "confirm-email",
  "verify-email",
  "verify-provider",
  "callback/google",
  "callback/github",
  "callback/facebook",
];
