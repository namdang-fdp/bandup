// Administrators can pause new accounts. Spring keeps that decision; whoever already has an account
// never gets here.
export async function signUpsOpen() {
  const backend = process.env.BACKEND_URL;
  if (!backend) return true;
  const res = await fetch(backend + "/api/v1/sign-up", {
    signal: AbortSignal.timeout(2000),
  });
  // Without an answer nobody new gets in, and the visitor is told to try again later.
  if (!res.ok) throw Error("Backend answered " + res.status);
  const body = (await res.json()) as { data?: { open?: boolean } };
  return body.data?.open === true;
}
