// What happens when Better Auth asks us to send a verification or reset email.
import type { Pool } from "pg";
import type { Config, Send } from "../auth";
import { audit, actor, notice } from "../audit";
import { transaction, digest } from "../db";
type Account = { id: string; email: string };
export const emailHooks = (pool: Pool, c: Config, send: Send) => ({
  async sendVerificationEmail({
    user,
    url,
    token,
  }: {
    user: Account;
    url: string;
    token: string;
  }) {
    const browser = audit.getStore()?.browser;
    await pool.query(
      `insert into challenge values($1,'verify',$2,$3,now()+interval '24 hours') on conflict do nothing`,
      [digest(token), user.id, { browser: browser && digest(browser) }],
    );
    await send({
      email: user.email,
      url,
      event: "verify",
      locale: audit.getStore()?.locale,
    });
  },
  async sendResetPassword({ user, token }: { user: Account; token: string }) {
    if (
      (
        await pool.query(
          'select 1 from account where "userId"=$1 and "providerId"=\'credential\'',
          [user.id],
        )
      ).rowCount
    )
      await notice(send, {
        email: user.email,
        url: c.origin + "/reset-password#" + token,
        event: "reset",
      });
  },
  async onPasswordReset({ user }: { user: Account }) {
    actor(user.id);
    await transaction(pool, async (db) => {
      await db.query('update "user" set revision=revision+1 where id=$1', [
        user.id,
      ]);
      await db.query("delete from verification where value=$1", [user.id]);
      await db.query('delete from session where "userId"=$1', [user.id]);
    });
    await notice(send, { email: user.email, event: "password" });
  },
});
