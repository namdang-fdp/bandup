# BandUp authentication

BAND-13 uses Bun 1.4.5, Better Auth 1.7.7 and PostgreSQL 18. The [approved design](../docs/superpowers/specs/2026-12-21-band-13-better-auth-session-design.md) describes the boundary with BAND-19.

## Local development

Use Docker Compose v2.24 or later. Preserve existing env files. For a fresh checkout copy the root [.env.example](../.env.example) to `.env` and fill `PG_USER` (e.g. bootstrap), `PG_DB=bandup`, `REGISTRY=local`, `BACKEND_TAG=dev`, `FRONTEND_TAG=dev` and independent random hex values for `PG_PASS`, `APP_DB_PASSWORD`, `AUTH_SERVICE_KEY`, `MINIO_ROOT_PASSWORD` and `STORAGE_SECRET_KEY`. Use a password manager or 32 random bytes per value. Keep DB passwords URL-safe. Copy `auth/.env.example` to `auth/.env` and set `BETTER_AUTH_SECRET` to another independent value. The root service key is injected into both applications by Compose. See [.env.example](.env.example) for provider pairs. Empty pairs disable providers. Never send secrets through chat or commit them.

From the repo root, build the images and run the API stack without the legacy web app.

```sh
docker compose config --quiet
docker compose build migrate backend
docker compose up -d --no-build proxy
docker compose ps -a
```

Use http://localhost:3000 for requests and http://localhost:8025 for Mailpit. To run several checkouts at once, give each its own `COMPOSE_PROJECT_NAME`, `PG_VOL`, `REDIS_VOL`, `MINIO_VOL`, `AUTH_IMAGE_TAG`, `AI_IMAGE_TAG`, `BACKEND_TAG`, `POSTGRES_PORT`, `REDIS_PORT`, `MAILPIT_PORT`, `BACKEND_PORT`, `AI_PORT`, `MINIO_PORT`, `MINIO_CONSOLE_PORT` and `PROXY_PORT` in the root `.env`. `PROXY_PORT` also sets `APP_URL`. Browsers share localhost cookies across ports, so use a separate browser profile per checkout. The two setup jobs should exit with status zero. The proxy routes other paths to the optional frontend. For the web UI run the [frontend dev stack](../frontend/README.md). Use [Bruno](../bruno/) with its cookie jar and private local variables. Skip Verify MFA for accounts without a second factor. The BAND-11 fixture collection runs separately.

**Existing databases.** Back up first. The local [provisioner](provision.sql) creates roles if absent and transfers the legacy Flyway schemas and tables owned by the bootstrap login to bandup_app, which also owns the auth, platform, intake, control, monitor and town schemas. It cannot rotate existing passwords. Use a dedicated local database. For managed deployments provision equivalent grants separately. Spring and auth share bandup_app and must never use the bootstrap credentials.

## HTTP contract

The base path is `/api/auth`. For every POST send JSON, the exact public Origin and cookies. No bearer login token is issued. Spring writes also require the X-XSRF-TOKEN header from the XSRF-TOKEN cookie. Return to the same host for email and OAuth proofs.

| Method and path                                                       | Body or purpose                                                                                                                                                                                                                        |
| --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| POST /sign-up/email                                                   | name, email, password. Verify the link in the mailbox within 24 hours                                                                                                                                                                  |
| POST /send-verification-email                                         | email                                                                                                                                                                                                                                  |
| POST /sign-in/email                                                   | email, password. twoFactorSetupRequired means an administrator reset the factor: only /manage/enroll and /manage/enable work until a new one is on                                                                                     |
| POST /sign-in/social or /link-social                                  | provider (google, github, facebook). Navigate to the returned url. Linking also needs the current session                                                                                                                              |
| GET /providers                                                        | Provider ids with credentials in the environment. Public. The web UI builds its buttons from this list                                                                                                                                 |
| GET /callback/{provider}                                              | Provider redirect. JSON indicates success, emailVerificationRequired or twoFactorRequired. Without verified provider email, open the new proof link in the initiating browser within 10 minutes                                        |
| POST /two-factor/verify                                               | code (TOTP or one backup code), with the pending cookie within 5 minutes                                                                                                                                                               |
| GET /get-session                                                      | Session with its mfa flag, or null. Only for Spring, over the private upstream: without a valid X-Auth-Service it answers 403. Browsers ask GET /api/v1/auth/me                                                                        |
| POST /sign-out                                                        | Empty JSON object                                                                                                                                                                                                                      |
| POST /request-password-reset                                          | email. Local test clients extract the token from the reset URL fragment. The web client consumes and removes the fragment                                                                                                              |
| POST /reset-password                                                  | token and newPassword within 30 minutes                                                                                                                                                                                                |
| POST /manage/list                                                     | Empty object. Returns providers, MFA status and session IDs                                                                                                                                                                            |
| POST /manage/revoke or /manage/revoke-all                             | id for a single session, empty object for all                                                                                                                                                                                          |
| POST /manage/enroll then /manage/enable                               | Confirm password or use an OAuth-only session less than five minutes old. Scan the returned URI locally, then submit code. Save all ten backup codes privately                                                                         |
| POST /manage/regenerate                                               | code. Replaces all old backup codes                                                                                                                                                                                                    |
| POST /manage/disable, /manage/unlink, /manage/password, /manage/email | Supply current password when present, otherwise a recent OAuth session. Include code when MFA is enabled. Unlink needs provider, password needs newPassword and email needs the new email. Confirm both change links within 30 minutes |
| GET /api/v1/auth/me (Spring, absolute path)                           | Active application UUID, displayName, permissions and adminAccess. Invalid session 401, inactive account 403, verification unavailable 503                                                                                             |

For HTML navigation only, GET verify-email, confirm-email, verify-provider and callback/{provider} return 303 to fixed UI routes after audit. API clients should send Accept application/json. Session and challenge cookies survive the redirect. The web UI offers every provider in GET /providers, so adding or removing its client ID and secret is the only switch.

Sign-up and resend set an HttpOnly cookie that lives 24 hours. Opening the verification link in that browser also signs the user in, still asking for the second factor when there is one. In any other browser the link only verifies the address, because a forwarded or leaked email must not open the account.

Better Auth handles provider exchange, state, password hashing, registration, email verification, reset, signed cookies and session validation. The BandUp plugin holds the user row lock across MFA verification, linking and session insertion. It never issues a session or inserts a new link before the challenge succeeds. The explicit route allowlist excludes alternate sign-in and admin endpoints. Recheck SQL and cookie behavior on each library upgrade.

## Pausing sign-ups and reading the log

Before it creates an account, auth asks Spring at `BACKEND_URL` whether sign-ups are open (`GET /api/v1/sign-up`). An administrator pauses them on `/admin/features`. While Spring does not answer, nobody can sign up; everybody else still signs in.

Every request writes one line with the request ID, method, route, status and time. The same ID is in the lines of Spring and the AI service. Emails, tokens, bodies and query strings are never written.

## First administrator

Set `INITIAL_ADMIN_EMAIL` in the root `.env` and restart the backend. The verified account with that email receives ADMIN at its next `/api/v1` request, once per database. Revoking it later is permanent, even if the variable stays set.

`adminAccess` in `/api/v1/auth/me` says what is missing. `MFA_REQUIRED`: call /manage/enroll, then /manage/enable. `REAUTH_REQUIRED`: the sign-in is over 12 hours old, so sign in again. `ADMIN_MFA_REQUIRED=false` skips MFA on a local http origin only. Spring refuses to start with it on https.

## Provider console redirects

| Provider | Local                                            | Production                                            |
| -------- | ------------------------------------------------ | ----------------------------------------------------- |
| Google   | http://localhost:3000/api/auth/callback/google   | https://bandup.dorriss.com/api/auth/callback/google   |
| Facebook | http://localhost:3000/api/auth/callback/facebook | https://bandup.dorriss.com/api/auth/callback/facebook |
| GitHub   | http://localhost:3000/api/auth/callback/github   | https://bandup.dorriss.com/api/auth/callback/github   |

Use separate registrations if a console accepts only one redirect. Check consent denial, missing email, verified email, linking and MFA with real provider credentials before release. Mock responses only cover the service logic.

## Verification

Use JDK 25, Node 24, Bun and Docker. The cross-service command picks free ports, creates and removes an isolated Compose project with random credentials, packages the auth image, runs Vitest against a separate database and exercises Caddy, Mailpit, auth and Spring. Only the test override mounts the GitHub network fixture.

```sh
(cd backend && sh mvnw -B verify)
cd auth
bun install --frozen-lockfile
bun run lint && bun run format:check && bun run typecheck
bun run test:unit && bun run build
bun run test:cross
```

## Production handoff

- Deploy auth before Spring. Spring answers 503 until auth reports the `mfa` flag.
- Use SOPS. Set APP_URL=https://bandup.dorriss.com in both services, AUTH_UPSTREAM_URL=http://auth:3001 in Spring on a trusted network, shared AUTH_SERVICE_KEY, BETTER_AUTH_DATABASE_URL for bandup_app, BETTER_AUTH_SECRET, EMAIL_FROM and RESEND_API_KEY. Use TLS outside a trusted network. Keep the signing/encryption key stable. The local Compose file forces localhost and Mailpit.
- Mirror [Caddy](Caddyfile) in core_nginx. Pass cookies and all Set-Cookie headers independently. Strip client service, identity and role headers. Set X-Bandup-Client-Ip from the trusted edge only. Disable URL/query and body logging for auth requests, including upstream errors. Keep port 3001, health checks and internal actions private.
- Run `bun dist/migrate.js` in the image before rollout. The source equivalent is `bun run db:migrate`. On checksum mismatch stop and inspect auth.migration_history. Never edit an applied migration. Add a new numbered SQL migration. Test restore on an isolated copy before destructive changes. Roll back the runtime only if schema-compatible.
- Check /healthz for the process and /readyz for migration readiness. Check failed mail delivery and audit writes separately. Notices are best effort. A new-device notice goes out when the browser has no signed `device` cookie for that account. The cookie lasts a year and survives sign-out, so clearing cookies triggers the notice again. The browser that signs up gets none. Emails follow the language chosen on the site (`NEXT_LOCALE`) and load their pictures from `frontend/public/email`. `bun run email:preview` shows all of them locally without sending any. Auth removes expired proofs and audit entries older than AUTH_AUDIT_RETENTION_DAYS (default 90) daily.
- Public signup is enabled. The Better Auth limiter counts requests per client IP and path and answers 429 with `X-Retry-After` in seconds. Per minute: 10 password sign-ins, 30 signups (a class shares one network), 5 second-factor attempts, 20 for each /manage route, 3 for each mail route. It does not stop an attacker who uses many addresses. Counters live in memory, so a restart clears them and several replicas would each count alone.
- The client IP comes only from `X-Bandup-Client-Ip`, which the proxy must overwrite with the real visitor address. Behind another proxy or a tunnel, Caddy's `{remote_host}` is that proxy, so all visitors would share one limit. Set the header from a trusted source there. Spring reads the same header, so set it for `/api/v1/*` as well as `/api/auth/*`: without it Spring skips its limit per address.
- Spring sends admin actions (lock, unlock, revoke, recovery) to `POST /internal/admin` on the private upstream with X-Auth-Service. Each one carries the administrator's own TOTP or backup code, which auth checks and uses up in the same transaction as the action. The proxy must never forward `/internal/*` here, and must not log bodies of `/api/v1/admin/*`, which hold that code. An account holding ADMIN is refused, so revoke the role first. The sole administrator must retain backup codes. There is no emergency bypass.
- Deleting an account uses the same route first: `erase` locks it and mails its owner, `spare` or `keep` takes that back within a day. When the day is over Spring calls `POST /internal/erase`, which sends the last mail and then deletes the user, the sessions, the sign-in methods and every open proof, and takes the id, the address hash, the IP and the browser out of the audit log. Repeating it is safe. See docs/operations/delete-account.md.
- Spring asks `GET /internal/google-account` with X-Auth-Service and the session cookie. The answer is `{"account": <SHA-256 of the linked Google id, or null>}`. Billing uses it to give the free AI uses once per Google account.
- Spring sends study reminders to `POST /internal/reminder` with X-Auth-Service. Auth looks up the address, writes the mail in the learner's language and sends it with `List-Unsubscribe`. Resend drops a repeat of the same reminder for 24 hours through its `Idempotency-Key`; Mailpit does not. The log must never hold the unsubscribe link.
- Spring says that a plan ends soon to `POST /internal/plan-ending` with X-Auth-Service, at most twice per end. Auth looks up the address and writes the mail with the plan name and the end in Vietnam time. It has no unsubscribe link. The same `Idempotency-Key` rule applies.
