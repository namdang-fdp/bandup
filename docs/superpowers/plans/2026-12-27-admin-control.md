# Admin control Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Owner chose native execution on 2026-12-27. On the same day the owner chose one PR for all parts, kept admins out of the visit counts, and accepted 100 MB of logs per service.

**Goal:** The owner runs BandUp from the web: switches per person, money, live users, routes, alerts, logs.

**Architecture:** `control` (bottom module) holds decisions and is asked by every other module. `monitor` (top module) holds what was observed and raises alerts. Each module serves its own `/admin` numbers and the web composes them.

**Tech Stack:** Spring Boot 4, Modulith, JPA, Flyway, JobRunr; FastAPI; Bun + Better Auth; Next.js, TanStack Query, shadcn, recharts.

**Spec:** [design](../specs/2026-12-27-admin-control-design.md)

## Global Constraints

- First deploy changes no behavior. Environment values only seed the first row.
- Gate at admission, never inside a job. A failed read is closed.
- No query string, IP, email, or learner content in logs or in `monitor`.
- Money uses Asia/Ho_Chi_Minh days and months; Cloudflare GB uses UTC months.
- Migrations only in `control`, `monitor`, `billing` V6. No auth migration. Nothing in `practice/attempt`.
- JPA only. Every route has `@PreAuthorize`. vi and en for every string.
- Heavy builds go through `flock ~/.cache/bandup-heavy.lock`.

## Review Focus

1. Calls switched on after boot: GB is metered and both caps hold. (Task 3)
2. A chosen person's end date passes while the page is open: refused on the next call. (Task 2)
3. AI cap reached while a grading is queued: the grading finishes and the use is kept. (Task 5)
4. A bonus use spent on a failed grading returns to the bonus, not to the plan. (Task 6)
5. A path with an id or an unknown path must not create one route row per value. (Task 9)

## Part 1: control

- [x] **1. Module `control`.** Schema, entities, `ControlApi`, seeding, ADR, architecture tests, deploy step. Test: seeds follow the environment once and never overwrite.
- [x] **2. Admin API of `control`.** Features, people, settings, history. `GET/PUT /admin/features/**`, `/admin/settings`, `/admin/history`. Test: three levels, end date, permissions, video cap over audio cap refused.
- [x] **3. Room and calls.** `RoomSwitchPolicy` and `CallPolicy` read `ControlApi`; clocks always run; the handshake asks. Test: on while running, both caps, off ends a call.
- [x] **4. AI features.** Each admission point asks for its own feature and person. Test: one per feature, a running speaking session finishes.
- [x] **5. AI money guard.** `AiGate` seam, monthly cap, daily budget from settings. Test: cap refuses new work, keeps queued work, frees on the first of the Vietnamese month.
- [x] **6. Gift uses.** `billing` V6 `bonus_use`; hold, commit, release, access. Test: order of use, expiry, release to its source.
- [x] **7. Money numbers.** ai-service usage by day, feature, model, user; billing revenue by day, people per plan. Test: month border at 17:00 UTC.
- [x] **8. Request log.** One line per request in backend, auth, ai-service with one `req`. Test: no query string.

## Part 2: users and routes

- [x] **9. Module `monitor`.** Route minutes, visits, active days, errors, retention. `POST /pulse`. Test: unknown paths share one row, flush survives an empty minute.
- [x] **10. Traffic numbers.** Online, active users, retention, peak hours, pages, routes, funnel.
- [x] **11. People.** Search by email through auth, one person's page, devices.

## Part 3: operations

- [x] **12. Alerts.** Rules, Discord, no repeats; remove the alert from ai-service. Test: opens once, closes, opens again.
- [x] **13. Operations.** Jobs, health, payOS re-check, announcement, sign-up pause, work to handle.

## Web

- [x] **14. Admin shell.** Admin-only menu, redirect from learner pages, re-auth screen.
- [x] **15. Pages.** Overview, features, money, traffic, users, system, alerts, history. Learner menus follow the pulse.
- [x] **16. Privacy page**, vi and en, with its date.
- [x] **17. Checks.** `sh mvnw verify`; frontend lint, types, test, build; ai-service and auth tests; the browser at 1440 and 390 px in vi and en.
