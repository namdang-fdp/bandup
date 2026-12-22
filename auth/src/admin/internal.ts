import { z } from "zod";
import type { Pool } from "pg";
import { transaction } from "../db";
import { deny } from "../security/challenge";
import { notice } from "../audit";
import type { Send } from "../auth";
import { rotate } from "../account/sessions";

const command = z.object({
  action: z.enum(["lock", "unlock", "recovery", "revoke"]),
  subject: z.string().min(1),
  reason: z.enum(["security", "lost_factor", "policy", "owner_request"]),
  proof: z.string().min(1),
});
// Waits for a task that supplies a service-authenticated, single-use authorization verifier
// (deferred in the BAND-19 spec, Q5).
// Deliberately not registered with the HTTP router.
type Verify = (request: z.infer<typeof command>) => Promise<{
  adminId: string;
  reauthenticatedAt: number;
  identityChecked: boolean;
} | null>;
export async function administer(
  pool: Pool,
  send: Send,
  verify: Verify,
  input: unknown,
) {
  const request = command.parse(input);
  const { action, subject, reason } = request;
  const proof = await verify(request);
  if (
    !proof ||
    !proof.adminId ||
    proof.adminId === subject ||
    !proof.identityChecked ||
    !Number.isFinite(proof.reauthenticatedAt) ||
    proof.reauthenticatedAt > Date.now() ||
    Date.now() - proof.reauthenticatedAt > 300000
  )
    deny();
  const email = await transaction(pool, async (db) => {
    const user = (
      await db.query('select email from "user" where id=$1 for update', [
        subject,
      ])
    ).rows[0];
    if (!user) deny();
    if (action === "recovery")
      await db.query(
        'update "user" set factor=null,backups=null,last_step=null,reset_factor=true where id=$1',
        [subject],
      );
    if (action === "lock" || action === "unlock")
      await db.query('update "user" set locked=$2 where id=$1', [
        subject,
        action === "lock",
      ]);
    await rotate(db, subject);
    await db.query(
      "insert into audit_log(user_id,actor_id,event_type,reason,outcome) values($1,$2,$3,$4,'success')",
      [subject, proof.adminId, action, reason],
    );
    return user.email;
  });
  if (action !== "revoke") await notice(send, { email, event: action });
}
