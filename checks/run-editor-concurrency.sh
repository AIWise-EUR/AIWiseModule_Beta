#!/bin/sh
# Use only a fresh cluster behind a private Unix socket. Never connect to an
# existing PostgreSQL service, even when the shell has database credentials.
set -eu
cd "$(dirname "$0")/.."
bin="$(pg_config --bindir)"
tmp="$(mktemp -d /tmp/aiwise-edit.XXXXXXXX)"
export PATH="$bin:$PATH" PGHOST="$tmp" PGUSER=postgres PGDATABASE=postgres PGPORT=5432
unset PGHOSTADDR PGSERVICE PGSERVICEFILE PGOPTIONS PGPASSWORD PGPASSFILE
export LC_ALL=C
initdb -U postgres -D "$tmp/db" --no-locale -E UTF8 -A trust >/dev/null
cleanup() {
  pg_ctl -D "$tmp/db" -m immediate -w stop >/dev/null && rm -rf "$tmp"
}
trap cleanup EXIT
pg_ctl -D "$tmp/db" -l "$tmp/server.log" -o "-k $tmp -c listen_addresses= -c statement_timeout=30000" -w start
psql -Xq -v ON_ERROR_STOP=1 <<'SQL'
create role anon;
create role authenticated;
create role service_role bypassrls;
create schema auth;
create table auth.users(id uuid primary key, raw_user_meta_data jsonb default '{}',email text,email_confirmed_at timestamptz,created_at timestamptz default now(),deleted_at timestamptz,is_anonymous boolean default false);
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
grant usage on schema auth to authenticated,anon;
grant execute on function auth.uid() to authenticated,anon;
SQL
for file in supabase/migrations/*.sql supabase/WORDING_SETUP.sql supabase/ARRANGEMENTS_SETUP.sql supabase/CHAPTER_OPTIONS_SETUP.sql; do
  psql -Xq -v ON_ERROR_STOP=1 -f "$file" >/dev/null
done
node workspace/tests/editor-concurrency.browser.cjs
