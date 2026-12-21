-- Run once per local database as the bootstrap owner. Never pass secrets on the CLI.
\set ON_ERROR_STOP on
\getenv auth_pass AUTH_DB_PASSWORD
\getenv spring_pass SPRING_DB_PASSWORD
begin;
select format('create role bandup_auth login password %L', :'auth_pass')
 where not exists(select 1 from pg_roles where rolname='bandup_auth') \gexec
select format('create role bandup_app login password %L', :'spring_pass')
 where not exists(select 1 from pg_roles where rolname='bandup_app') \gexec
create schema if not exists auth authorization bandup_auth;
revoke all on schema auth from public, bandup_app;
-- The existing local bootstrap role created all nine schemas via Flyway.
-- Transfer only the known application schemas and their objects on upgrade.
do $$
declare s text; obj record;
begin
 foreach s in array array['identity','billing','content','practice','vocabulary','analytics','engagement','room','community'] loop
   if not exists(select from pg_namespace where nspname=s) then
     execute format('create schema %I authorization bandup_app',s);
   elsif exists(select from pg_namespace where nspname=s and nspowner=current_user::regrole) then
     execute format('alter schema %I owner to bandup_app',s);
     for obj in select tablename from pg_tables where schemaname=s and tableowner=current_user loop
       execute format('alter table %I.%I owner to bandup_app',s,obj.tablename);
     end loop;
   end if;
   execute format('revoke all on schema %I from public, bandup_auth',s);
 end loop;
end $$;
commit;
