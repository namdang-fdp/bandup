// Random single-use proofs. Only their digest is stored.
import { randomBytes } from "node:crypto";
import { APIError } from "better-auth/api";
import type { PoolClient } from "pg";
import { digest } from "../db";
export const token = () => randomBytes(32).toString("base64url");
export function deny(): never {
  throw new APIError("UNAUTHORIZED", {
    code: "INVALID_PROOF",
    message: "Authentication required",
  });
}
export async function challenge(
  db: PoolClient,
  purpose: string,
  subject: string,
  data: object,
  minutes = 5,
) {
  const raw = token();
  await db.query(
    "insert into challenge values($1,$2,$3,$4,now()+$5*interval '1 minute')",
    [digest(raw), purpose, subject, data, minutes],
  );
  return raw;
}
export async function consume(db: PoolClient, purpose: string, raw: string) {
  const row = (
    await db.query(
      "delete from challenge where digest=$1 and purpose=$2 and expires_at>clock_timestamp() returning *",
      [digest(raw), purpose],
    )
  ).rows[0];
  if (!row) deny();
  return row;
}
