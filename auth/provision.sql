-- Run once per local database as the bootstrap owner. Never pass secrets on the CLI.
\set ON_ERROR_STOP on
\getenv app_pass APP_DB_PASSWORD

BEGIN;

SELECT format('CREATE ROLE bandup_app LOGIN PASSWORD %L', :'app_pass')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'bandup_app')
\gexec

-- One application role owns every schema: auth, the nine module schemas, platform and ai_cost.
-- The existing local bootstrap role created the nine module schemas via Flyway.
-- Transfer only the known application schemas and their objects on upgrade.
DO $$
DECLARE
  s text;
  obj record;
BEGIN
  FOREACH s IN ARRAY ARRAY[
    'auth', 'identity', 'billing', 'content', 'practice', 'vocabulary',
    'analytics', 'engagement', 'room', 'community', 'platform', 'ai_cost'
  ] LOOP
    IF NOT EXISTS (SELECT FROM pg_namespace WHERE nspname = s) THEN
      EXECUTE format('CREATE SCHEMA %I AUTHORIZATION bandup_app', s);
    ELSIF EXISTS (
      SELECT FROM pg_namespace WHERE nspname = s AND nspowner = current_user::regrole
    ) THEN
      EXECUTE format('ALTER SCHEMA %I OWNER TO bandup_app', s);
      FOR obj IN
        SELECT tablename FROM pg_tables WHERE schemaname = s AND tableowner = current_user
      LOOP
        EXECUTE format('ALTER TABLE %I.%I OWNER TO bandup_app', s, obj.tablename);
      END LOOP;
    END IF;
    EXECUTE format('REVOKE ALL ON SCHEMA %I FROM public', s);
  END LOOP;
END $$;

COMMIT;
