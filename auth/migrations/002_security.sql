alter table "user" add column factor text, add column backups text,
 add column locked boolean not null default false, add column revision integer not null default 0,
 add column last_step bigint, add column reset_factor boolean not null default false;
alter table account add unique ("providerId","accountId"), add unique ("userId","providerId");
create table challenge (
 digest text primary key, purpose text not null, subject text not null,
 payload jsonb not null, expires_at timestamptz not null
);
create index challenge_subject on challenge(subject);
create index challenge_expiry on challenge(expires_at);
create table audit_log (
 id uuid primary key default gen_random_uuid(), user_id text,
 event_type text not null, outcome text not null, reason text,
 ip_address inet, user_agent varchar(256), provider text, email_hash text,
 created_at timestamptz not null default now()
);
create index audit_created on audit_log(created_at);
