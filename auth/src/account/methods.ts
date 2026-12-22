// Sign-in methods: set a password, unlink a provider.
import { randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import { deny } from "../security/challenge";
import { rotate } from "./sessions";
export async function setPassword(
  db: PoolClient,
  id: string,
  session: string,
  hash: string,
) {
  await db.query(
    `insert into account(id,"providerId","accountId","userId",password,"updatedAt") values($1,'credential',$2,$2,$3,now()) on conflict ("userId","providerId") do update set password=excluded.password,"updatedAt"=now()`,
    [randomUUID(), id, hash],
  );
  await rotate(db, id, session);
}
export async function unlink(db: PoolClient, id: string, provider: string) {
  if (
    !(
      await db.query(
        'delete from account where "userId"=$1 and "providerId"=$2',
        [id, provider],
      )
    ).rowCount
  )
    deny();
  await db.query('update "user" set revision=revision+1 where id=$1', [id]);
}
