import { database, migrate } from "./db";
const pool = database(process.env.BETTER_AUTH_DATABASE_URL!);
try {
  await migrate(pool);
} catch {
  console.error(
    "Auth migration failed. Check schema privileges and migration history.",
  );
  process.exitCode = 1;
} finally {
  await pool.end();
}
