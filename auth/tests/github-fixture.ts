// Test-only network fixture. Not copied into the runtime image.
const native = globalThis.fetch;
const id = crypto.randomUUID();
const profile = { id, email: id + "@example.test", login: "fixture" };
globalThis.fetch = Object.assign(
  async (
    input: Parameters<typeof fetch>[0],
    init?: Parameters<typeof fetch>[1],
  ) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    if (
      url.hostname === "github.com" &&
      url.pathname === "/login/oauth/access_token"
    )
      return Response.json({
        access_token: "fixture",
        scope: "user:email",
        token_type: "bearer",
      });
    if (url.hostname === "api.github.com" && url.pathname === "/user/emails")
      return Response.json([
        { email: profile.email, verified: true, primary: true },
      ]);
    if (url.hostname === "api.github.com" && url.pathname === "/user")
      return Response.json(profile);
    return native(input, init);
  },
  native,
);
