import { expect, test, vi } from "vitest";
import { line, logged } from "../../src/http/log";

test("names only our own paths", () => {
  expect(line("POST", "/api/auth/sign-in/email", 401, 12.4, "a1")).toBe(
    "[a1] POST /api/auth/sign-in/email 401 12ms",
  );
  expect(line("GET", "/api/auth/me@example.test", 404, 1, "a1")).toBe(
    "[a1] GET (unknown) 404 1ms",
  );
});

test("leaves out what Spring asks for every call, unless it fails", () => {
  expect(line("GET", "/api/auth/get-session", 200, 1, "a1")).toBeNull();
  expect(line("GET", "/api/auth/get-session", 503, 1, "a1")).toContain("503");
});

test("keeps the id of Spring and never writes the query", async () => {
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  const app = async () => Response.json({});
  const url = "http://localhost/api/auth/verify-email?token=secret";
  const own = await logged(
    new Request(url, { headers: { "X-Request-Id": "forged" } }),
    app,
  );
  expect(own.headers.get("X-Request-Id")).not.toBe("forged");
  const ours = await logged(
    new Request(url, {
      headers: { "X-Request-Id": "019b-1", "X-Auth-Service": "key" },
    }),
    app,
  );
  expect(ours.headers.get("X-Request-Id")).toBe("019b-1");
  expect(log.mock.calls.flat().join()).not.toContain("secret");
  log.mockRestore();
});
