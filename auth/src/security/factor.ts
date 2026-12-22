// The locked user row and its second factor (TOTP or backup code).
import { createOTP } from "@better-auth/utils/otp";
import {
  symmetricEncrypt,
  symmetricDecrypt,
  constantTimeEqual,
} from "better-auth/crypto";
import type { PoolClient } from "pg";
import { deny } from "./challenge";
export const seal = (key: string, data: string) =>
  symmetricEncrypt({ key, data });
export const open = (key: string, data: string) =>
  symmetricDecrypt({ key, data });
export interface User {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
  factor: string | null;
  backups: string | null;
  locked: boolean;
  revision: number;
  last_step: string | null;
  reset_factor: boolean;
}
export async function lockedUser(db: PoolClient, id: string) {
  const user: User = (
    await db.query('select * from "user" where id=$1 for update', [id])
  ).rows[0];
  if (!user || user.locked || !user.emailVerified) deny();
  return user;
}
export async function checkFactor(
  db: PoolClient,
  u: User,
  key: string,
  code: string,
) {
  if (!u.factor || !code) deny();
  const step = Math.floor(Date.now() / 30000);
  if (/^\d{6}$/.test(code)) {
    if (
      Number(u.last_step) >= step ||
      !(await createOTP(await open(key, u.factor)).verify(code, { window: 0 }))
    )
      deny();
    await db.query('update "user" set last_step=$2 where id=$1', [u.id, step]);
  } else {
    const codes: string[] = JSON.parse(await open(key, u.backups!));
    const index = codes.findIndex((v) => constantTimeEqual(v, code));
    if (index < 0) deny();
    codes.splice(index, 1);
    await db.query('update "user" set backups=$2 where id=$1', [
      u.id,
      await seal(key, JSON.stringify(codes)),
    ]);
  }
}
