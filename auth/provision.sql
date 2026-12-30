-- Run once per local database as the bootstrap owner. Never pass secrets on the CLI.
\set ON_ERROR_STOP on
\getenv app_pass APP_DB_PASSWORD
\getenv ai_pass AI_DB_PASSWORD
\if :{?ai_pass}
\else
  \set ai_pass :app_pass
\endif

BEGIN;

SELECT format('CREATE ROLE bandup_app LOGIN PASSWORD %L', :'app_pass')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'bandup_app')
\gexec

-- The AI service talks to the internet all day. It sees its own costs and nothing about learners.
SELECT format('CREATE ROLE bandup_ai LOGIN PASSWORD %L', :'ai_pass')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'bandup_ai')
\gexec

-- One application role owns every other schema: auth, the module schemas and platform.
-- The existing local bootstrap role created the module schemas via Flyway.
-- Transfer only the known application schemas and their objects on upgrade.
DO $$
DECLARE
  s text;
  obj record;
BEGIN
  FOREACH s IN ARRAY ARRAY[
    'auth', 'identity', 'intake', 'billing', 'content', 'practice', 'vocabulary',
    'analytics', 'engagement', 'room', 'community', 'control', 'monitor', 'town', 'platform'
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

  -- ai_cost belonged to bandup_app before BAND-76.
  CREATE SCHEMA IF NOT EXISTS ai_cost;
  ALTER SCHEMA ai_cost OWNER TO bandup_ai;
  FOR obj IN
    SELECT tablename FROM pg_tables WHERE schemaname = 'ai_cost' AND tableowner <> 'bandup_ai'
  LOOP
    EXECUTE format('ALTER TABLE ai_cost.%I OWNER TO bandup_ai', obj.tablename);
  END LOOP;
  REVOKE ALL ON SCHEMA ai_cost FROM public;
END $$;

COMMIT;
