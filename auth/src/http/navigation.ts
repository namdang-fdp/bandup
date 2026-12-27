// Only browser navigation gets a redirect. Never copy query strings or provider URLs.
export async function navigation(
  path: string,
  accept: string | null,
  response: Response,
) {
  const mail = path === "verify-email" || path === "confirm-email";
  if (
    !accept?.includes("text/html") ||
    (!mail && path !== "verify-provider" && !path.startsWith("callback/"))
  )
    return response;
  const data = (await response.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  const verification = "/auth/verify-email?result=";
  let location = mail ? verification + "invalid" : "/auth/login?error=oauth";
  if (response.status >= 500) location = "/auth/login?error=unavailable";
  else if (response.status === 429) location = "/auth/login?error=limited";
  else if (response.ok && data) {
    if (path === "confirm-email")
      location = verification + (data.completed ? "changed" : "change-pending");
    else if (data.signUpClosed) location = "/auth/login?error=closed";
    else if (data.emailVerificationRequired)
      location = verification + "provider-pending";
    else if (data.twoFactorRequired) location = "/auth/2fa";
    else if (data.twoFactorSetupRequired) location = "/auth/2fa/setup";
    else if (path === "verify-email")
      location = data.success ? "/account/goal" : verification + "verified";
    else if (data.success) location = "/home";
  }
  const headers = new Headers({ Location: location });
  for (const cookie of response.headers.getSetCookie())
    headers.append("Set-Cookie", cookie);
  return new Response(null, { status: 303, headers });
}
