-- Run once per local database as the bootstrap owner. Never pass secrets on the CLI.
\set ON_ERROR_STOP on
\getenv auth_pass AUTH_DB_PASSWORD
\getenv spring_pass SPRING_DB_PASSWORD

BEGIN;

SELECT format('CREATE ROLE bandup_auth LOGIN PASSWORD %L', :'auth_pass')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'bandup_auth')
\gexec

SELECT format('CREATE ROLE bandup_app LOGIN PASSWORD %L', :'spring_pass')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'bandup_app')
\gexec

CREATE SCHEMA IF NOT EXISTS auth AUTHORIZATION bandup_auth;
REVOKE ALL ON SCHEMA auth FROM public, bandup_app;

-- The existing local bootstrap role created all nine schemas via Flyway.
-- Transfer only the known application schemas and their objects on upgrade.
DO $$
DECLARE
  s text;
  obj record;
BEGIN
  FOREACH s IN ARRAY ARRAY[
    'identity', 'billing', 'content', 'practice', 'vocabulary',
    'analytics', 'engagement', 'room', 'community'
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
    EXECUTE format('REVOKE ALL ON SCHEMA %I FROM public, bandup_auth', s);
  END LOOP;
END $$;

COMMIT;
