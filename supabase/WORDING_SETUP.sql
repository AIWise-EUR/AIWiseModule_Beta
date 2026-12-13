-- Shared wording: options, stars, block editing keys, closing and archive. One installer.
-- Replaces WORDING_OPTIONS_SETUP, BLOCK_KEYS_SETUP and WORDING_CLOSING_SETUP (2026-12-12).
-- Owner applies the whole file in the SQL Editor. Safe to run again at any time, on a
-- database that has the three earlier installers or on one that has none.
-- No release, approval or content change on install.
begin;
create table if not exists aiwise_private.wording_items (
 id bigint generated always as identity primary key,
 chapter text not null check(chapter in ('home','c1','c2','c3')),
 locale text not null check(locale in ('en','nl')),
 scope text not null references public.workspace_content_scopes(id),
 item_key text not null check(length(item_key) between 1 and 512),
 base_hash text not null check(base_hash ~ '^[a-f0-9]{64}$'),
 field_count integer not null check(field_count between 1 and 100),
 version bigint not null default 0,
 star uuid,
 unique(chapter,locale,scope,item_key)
);
-- The home page (common/lobby.html) joined the pages on 2026-12-13.
alter table aiwise_private.wording_items drop constraint if exists wording_items_chapter_check;
alter table aiwise_private.wording_items add constraint wording_items_chapter_check check(chapter in ('home','c1','c2','c3'));
create table if not exists aiwise_private.wording_options (
 id uuid primary key,
 item_id bigint not null references aiwise_private.wording_items(id),
 revision integer not null check(revision>0),
 unique(item_id,id)
);
create table if not exists aiwise_private.wording_revisions (
 option_id uuid not null references aiwise_private.wording_options(id),
 revision integer not null,
 words jsonb not null,
 actor uuid not null,
 saved_at timestamptz not null default now(),
 primary key(option_id,revision)
);
create table if not exists aiwise_private.wording_events (
 request_id uuid primary key,
 item_id bigint not null references aiwise_private.wording_items(id),
 actor uuid not null,
 request jsonb not null,
 result jsonb not null,
 saved_at timestamptz not null default now()
);
create index if not exists wording_events_item on aiwise_private.wording_events(item_id);
alter table aiwise_private.wording_items enable row level security;
alter table aiwise_private.wording_options enable row level security;
alter table aiwise_private.wording_revisions enable row level security;
alter table aiwise_private.wording_events enable row level security;
revoke all on aiwise_private.wording_items,aiwise_private.wording_options,aiwise_private.wording_revisions,aiwise_private.wording_events from public,anon,authenticated;
alter table aiwise_private.wording_items add column if not exists star_version bigint not null default 0;
create table if not exists aiwise_private.block_keys (
 locale text not null check(locale in ('en','nl')),
 block text not null,
 holder uuid not null,
 lease uuid not null default gen_random_uuid(),
 generation uuid not null default gen_random_uuid(),
 warning timestamptz not null,
 primary key(locale,block)
);
alter table aiwise_private.block_keys enable row level security;
revoke all on aiwise_private.block_keys from public, anon, authenticated;
create table if not exists aiwise_private.wording_closings(
 id uuid primary key default gen_random_uuid(), scope text not null, locale text not null,
 created_at timestamptz not null default now(), author uuid not null,
 source_hash text not null, review jsonb not null, choices jsonb not null,
 candidate jsonb not null, summary text not null, version_id uuid unique references public.workspace_beta_versions(id)
);
create unique index if not exists one_pending_wording_close on aiwise_private.wording_closings ((true)) where version_id is null;
alter table aiwise_private.wording_closings enable row level security;
revoke all on aiwise_private.wording_closings from public,anon,authenticated;
alter table aiwise_private.wording_items add column if not exists closed_in uuid references aiwise_private.wording_closings(id);
create index if not exists wording_closed_in on aiwise_private.wording_items(closed_in);
create unique index if not exists current_wording_item on aiwise_private.wording_items(chapter,locale,scope,item_key) where closed_in is null;
alter table aiwise_private.wording_items drop constraint if exists wording_items_chapter_locale_scope_item_key_key;
create or replace function aiwise_private.wording_snapshot(p_id bigint)
returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('version',i.version,'star',i.star,'star_version',i.star_version,'base_hash',i.base_hash,
  'item_key',i.item_key,'scope',i.scope,'options',coalesce((
   select jsonb_agg(jsonb_build_object('id',o.id,'revision',o.revision,'words',r.words,'actor',r.actor,'saved_at',r.saved_at) order by r.saved_at,o.id)
   from aiwise_private.wording_options o join aiwise_private.wording_revisions r on r.option_id=o.id and r.revision=o.revision where o.item_id=i.id
  ),'[]'::jsonb)) from aiwise_private.wording_items i where i.id=p_id
$$;
revoke all on function aiwise_private.wording_snapshot(bigint) from public,anon,authenticated;
-- Atomic guarded writes keep revisions immutable and reject stale updates.
-- Never granted to clients: keyed_wording below is the only caller.
create or replace function aiwise_private.wording(p_request jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid(); action text:=p_request->>'action';
 ch text:=p_request->>'chapter'; loc text:=p_request->>'locale'; sc text:=p_request->>'scope';
 k text:=p_request->>'item_key'; h text:=p_request->>'base_hash';
 item aiwise_private.wording_items; old aiwise_private.wording_events;
 option_id uuid; rev integer; v_request_id uuid; answer jsonb; word_count integer;
begin
 if actor is null or public.workspace_role() not in ('member','admin') or public.workspace_role() is null then
  raise exception 'Active team membership required.' using errcode='42501';
 end if;
 if action='capabilities' then return '{"wording_options":1,"revisions":1,"stars":1,"keys":0,"publishing":0,"home":1}'::jsonb; end if;
 if ch is null or ch not in ('home','c1','c2','c3') or loc is null or loc not in ('en','nl') or sc is null or
 not exists(select 1 from public.workspace_content_scopes where id=sc and not retired and (id='common' or kind='bachelor')) then
  raise exception 'Invalid content area.' using errcode='22023';
 end if;
 if action='page' then
  return coalesce((select jsonb_agg(aiwise_private.wording_snapshot(id) order by id) from aiwise_private.wording_items where closed_in is null and chapter=ch and locale=loc and scope in ('common',sc)),'[]'::jsonb);
 end if;
 if k is null or length(k) not between 1 and 512 or h is null or h !~ '^[a-f0-9]{64}$' then
  raise exception 'Invalid item identity.' using errcode='22023';
 end if;
 if action='load' then
  select * into item from aiwise_private.wording_items where closed_in is null and chapter=ch and locale=loc and scope=sc and item_key=k;
  if not found then return '{"version":0,"star":null,"options":[]}'::jsonb; end if;
  if item.base_hash<>h then raise exception 'Source text changed. Shared options need reconciliation.' using errcode='40001'; end if;
  return aiwise_private.wording_snapshot(item.id);
 end if;
 if action is null or action not in ('save','star') or p_request->>'request_id' is null or
 p_request->>'version' is null or (p_request->>'version') !~ '^[0-9]+$' then
  raise exception 'Invalid save request.' using errcode='22023';
 end if;
 -- Dutch for the home page has no approved copy to close against yet; an option saved
 -- there would stop every Dutch closing. English only until it has one.
 if ch='home' and loc='nl' then
  raise exception 'The Dutch home page cannot be edited yet. Edit the English home page.' using errcode='22023';
 end if;
 v_request_id:=(p_request->>'request_id')::uuid;
 -- Same request and actor may retry after an interrupted network response.
 perform pg_advisory_xact_lock(hashtextextended(v_request_id::text,0));
 select * into old from aiwise_private.wording_events where wording_events.request_id=v_request_id;
 if found then
  if old.actor<>actor or old.request<>p_request then raise exception 'Request ID already used.' using errcode='22023'; end if;
  return old.result;
 end if;
 if action='save' then
  if jsonb_typeof(p_request->'words') is distinct from 'array' then raise exception 'Wording must be an array.' using errcode='22023'; end if;
  word_count:=jsonb_array_length(p_request->'words');
  if word_count not between 1 and 100 or length((p_request->'words')::text)>100000 or
   exists(select 1 from jsonb_array_elements(p_request->'words') w where jsonb_typeof(w)<>'string') then
   raise exception 'Invalid wording.' using errcode='22023';
  end if;
  insert into aiwise_private.wording_items(chapter,locale,scope,item_key,base_hash,field_count) values(ch,loc,sc,k,h,word_count) on conflict do nothing;
 end if;
 select * into item from aiwise_private.wording_items where closed_in is null and chapter=ch and locale=loc and scope=sc and item_key=k for update;
 if not found or item.version<>(p_request->>'version')::bigint then
  raise exception 'Someone changed this item. Refresh options before saving.' using errcode='40001';
 end if;
 if item.base_hash<>h then raise exception 'Source text changed. Shared options need reconciliation.' using errcode='40001'; end if;
 option_id:=nullif(p_request->>'option_id','')::uuid;
 if action='save' then
  if word_count<>item.field_count then raise exception 'Wording fields changed.' using errcode='22023'; end if;
  if option_id is null then
   option_id:=gen_random_uuid(); rev:=1;
   insert into aiwise_private.wording_options(id,item_id,revision) values(option_id,item.id,rev);
  else
   update aiwise_private.wording_options set revision=revision+1 where id=option_id and item_id=item.id returning revision into rev;
   if not found then raise exception 'Option belongs to another item or no longer exists.' using errcode='22023'; end if;
  end if;
  insert into aiwise_private.wording_revisions(option_id,revision,words,actor) values(option_id,rev,p_request->'words',actor);
 else
  if option_id is not null and not exists(select 1 from aiwise_private.wording_options where id=option_id and item_id=item.id) then
   raise exception 'Choose an option of this item.' using errcode='22023';
  end if;
  -- The star has its own counter: moving it never invalidates the save of the key holder.
  if p_request ? 'star_version' and item.star_version::text is distinct from p_request->>'star_version' then
   raise exception 'Someone moved the star. Refresh options before choosing.' using errcode='40001';
  end if;
  update aiwise_private.wording_items set star=option_id,star_version=star_version+1 where id=item.id;
 end if;
 if action='save' then update aiwise_private.wording_items set version=version+1 where id=item.id; end if;
 answer:=aiwise_private.wording_snapshot(item.id);
 insert into aiwise_private.wording_events(request_id,item_id,actor,request,result) values(v_request_id,item.id,actor,p_request,answer);
 return answer;
end $$;
revoke all on function aiwise_private.wording(jsonb) from public,anon,authenticated;
grant usage on schema aiwise_private to authenticated;
-- Resolve the actual parent in the source catalogue, never a client-supplied parent.
create or replace function aiwise_private.wording_block(k text)
returns text language sql immutable set search_path='' as $$
 select case
 when k ~ '^(c[123]|home)[.]block-[0-9]+#.+$' then split_part(k,'#',1)
 when k in ('c2.examples','c3.amd_example','c3.full_example_title','c3.full_example') then k
 when k in ('c2.sat_example','c2.sat_example_title') then 'c2.block-41'
 when k in ('c3.template_compare.md','c3.template_compare.xml') then 'c3.block-47'
 else (select 'c3.block-'||n from (values
 ('techniques.clear_instruction',9),('techniques.role',10),('techniques.task_decomposition',11),
 ('techniques.few_shot',12),('techniques.chain_of_thought',13),('techniques.output_format',14),
 ('critique.read',30),('critique.question',31),('critique.verify',32),('critique.decide',33)
 ) m(slot,n) where k='c3.'||slot) end
$$;
revoke all on function aiwise_private.wording_block(text) from public,anon,authenticated;
create or replace function aiwise_private.keyed_wording(p_request jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); team text:=public.workspace_role(); a text:=p_request->>'action';
 loc text:=p_request->>'locale'; b text:=aiwise_private.wording_block(p_request->>'item_key');
 token uuid:=(p_request->>'lease')::uuid; row_key aiwise_private.block_keys;
 active boolean; mine boolean; minutes integer; t timestamptz; label text;
begin
 if u is null or team is null or team not in ('member','admin') then
  raise exception 'Active team membership required.' using errcode='42501';
 end if;
 if a='capabilities' then return aiwise_private.wording(p_request)||'{"keys":1,"installer":2}'::jsonb; end if;
 if a in ('page','load','star') then return aiwise_private.wording(p_request); end if;
 if b is null or length(b)>128 or split_part(b,'.',1) is distinct from p_request->>'chapter'
  or loc is null or loc not in ('en','nl') or b is distinct from p_request->>'block' then
  raise exception 'Refresh the editor to use the correct block.' using errcode='22023';
 end if;
 perform pg_advisory_xact_lock(8174,hashtext(loc||'/'||b));
 select * into row_key from aiwise_private.block_keys where locale=loc and block=b for update;
 t:=clock_timestamp();
 active:=row_key.lease is not null and row_key.warning+interval '5 minutes'>t
  and exists(select 1 from public.workspace_members m where m.user_id=row_key.holder and m.active=true);
 mine:=active and row_key.holder=u and token is not distinct from row_key.lease;
 if a='save' then
  if not mine then raise exception 'Editing key lost. Keep your local wording and reopen the block.' using errcode='P0001'; end if;
  return aiwise_private.wording(p_request);
 elsif a='acquire' and not active then
  insert into aiwise_private.block_keys(locale,block,holder,warning) values(loc,b,u,t+interval '30 minutes')
  on conflict(locale,block) do update set holder=u,lease=gen_random_uuid(),generation=gen_random_uuid(),warning=excluded.warning returning * into row_key;
  active:=true; mine:=true;
 elsif a in ('release','revoke') then
  if a='revoke' and (team<>'admin' or row_key.generation is distinct from (p_request->>'generation')::uuid) then
   raise exception 'Administrator and current key required.' using errcode='42501';
  end if;
  if mine or a='revoke' then delete from aiwise_private.block_keys where locale=loc and block=b; end if;
  return jsonb_build_object('released',mine or a='revoke');
 elsif a in ('touch','snooze','cancel') and mine then
  minutes:=case when a='snooze' then (p_request->>'minutes')::integer else 30 end;
  if minutes is null or minutes not between 30 and 360 or minutes%30<>0 then raise exception 'Invalid duration'; end if;
  update aiwise_private.block_keys set warning=case when a='touch' then greatest(warning,t+interval '30 minutes')
   else t+make_interval(mins=>minutes) end where locale=loc and block=b returning * into row_key;
 elsif a is null or a not in ('status','acquire','touch','snooze','cancel') then raise exception 'Unknown key action'; end if;
 if active then
  select coalesce(nullif(left(trim(raw_user_meta_data->>'display_name'),50),''),'Team member') into label from auth.users where id=row_key.holder;
 end if;
 return jsonb_build_object('held',active,'mine',mine,'holder',label,'admin',team='admin',
  'generation',case when active and team='admin' then row_key.generation end,
  'lease',case when mine then row_key.lease end,
  'warning_seconds',case when active then extract(epoch from row_key.warning-t) end);
end $$;
revoke all on function aiwise_private.keyed_wording(jsonb) from public,anon,authenticated;
grant execute on function aiwise_private.keyed_wording(jsonb) to authenticated;
create or replace function public.workspace_wording(p_request jsonb)
returns jsonb language sql security invoker set search_path='' as $$ select aiwise_private.keyed_wording(p_request) $$;
revoke all on function public.workspace_wording(jsonb) from public,anon;
grant execute on function public.workspace_wording(jsonb) to authenticated;
-- Keep the original source query independent of the administrator's staged copy.
-- When an older installer has put its own approved_beta_copy back, that one is the
-- current source query: it replaces the kept copy.
do $$begin
 if to_regprocedure('aiwise_private.unstaged_beta_copy()') is null then
  alter function aiwise_private.approved_beta_copy() rename to unstaged_beta_copy;
 elsif not (select prosrc like '%wording_closings%' from pg_catalog.pg_proc where oid='aiwise_private.approved_beta_copy()'::regprocedure) then
  drop function aiwise_private.unstaged_beta_copy();
  alter function aiwise_private.approved_beta_copy() rename to unstaged_beta_copy;
 end if;
end$$;
create or replace function aiwise_private.approved_beta_copy() returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce((select candidate from aiwise_private.wording_closings where version_id is null),aiwise_private.unstaged_beta_copy())
$$;
revoke all on function aiwise_private.approved_beta_copy() from public,anon,authenticated;
grant execute on function aiwise_private.approved_beta_copy() to service_role;

create or replace function aiwise_private.closing_items(sc text,loc text) returns jsonb
language sql stable set search_path='' as $$
 select coalesce(jsonb_agg(aiwise_private.wording_snapshot(id)||jsonb_build_object('chapter',chapter,'id',id)
 order by chapter,scope,item_key),'[]') from aiwise_private.wording_items
 where closed_in is null and locale=loc and scope in ('common',sc)
$$;
revoke all on function aiwise_private.closing_items(text,text) from public,anon,authenticated;

create or replace function aiwise_private.wording_closing(p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 a text:=p->>'action'; sc text:=p->>'scope'; loc text:=p->>'locale'; uid uuid:=auth.uid();
 team text:=public.workspace_role(); pending aiwise_private.wording_closings;
 base jsonb; live jsonb; items jsonb; candidate jsonb; it jsonb; pick jsonb; option_row jsonb;
 fields jsonb; words jsonb; idx integer; ch text; k text; slot text; path text[]; j integer;
 fingerprint text; result jsonb; note text:=''; changed boolean:=false; raw text; val text;
begin
 if uid is null or team is null or team not in ('admin','member') then raise exception 'Team access required' using errcode='42501';end if;
 if a='status' then
  -- overlay: Preview and Publish still read prepared choices. An older installer can replace that query.
  return jsonb_build_object('closing',1,'admin',team='admin','overlay',coalesce((select prosrc like '%wording_closings%'
   from pg_catalog.pg_proc where oid=to_regprocedure('aiwise_private.approved_beta_copy()')),false));
 end if;
 if a='archive' then
  return coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'scope',c.scope,'locale',c.locale,'summary',c.summary,
   'items',c.review,'choices',c.choices,'version',v.number,'date',v.published_at,'deployment',r.deployment_status,'status',r.status)
   order by v.number desc) from aiwise_private.wording_closings c join public.workspace_beta_versions v on v.id=c.version_id
   left join public.workspace_releases r on r.version_id=c.version_id),'[]');
 end if;
 if team<>'admin' then raise exception 'Administrator required' using errcode='42501';end if;
 if a='restore' then
  select x into it from aiwise_private.wording_closings c cross join lateral jsonb_array_elements(c.review) x
   where c.id=(p->>'archive')::uuid and c.version_id is not null and x->>'id'=p->>'item' and c.locale=loc;
  select x into option_row from jsonb_array_elements(it->'options') x where x->>'id'=p->>'option';
  if option_row is null then raise exception 'Archived option unavailable';end if;
  return aiwise_private.keyed_wording(jsonb_build_object('action','save','chapter',it->>'chapter','scope',it->>'scope',
   'locale',loc,'item_key',it->>'item_key','block',aiwise_private.wording_block(it->>'item_key'),
   'lease',p->>'lease','words',option_row->'words','version',p->'version','base_hash',p->>'base_hash','request_id',p->>'request_id'));
 end if;
 if a is null or a not in ('review','stage','cancel') or loc is null or loc not in ('en','nl') or
  not exists(select from public.workspace_content_scopes where id=sc and kind='bachelor' and not retired) then raise exception 'Invalid closing';end if;
 perform pg_advisory_xact_lock(hashtextextended('beta-publish-cycle',0));
 select * into pending from aiwise_private.wording_closings where version_id is null;
 if a='cancel' then
  if pending.id is null or pending.id is distinct from (p->>'pending')::uuid then raise exception 'Review changed';end if;
  delete from aiwise_private.wording_closings where id=pending.id and version_id is null;
  return '{"cancelled":true}';
 end if;
 if a='stage' then lock table aiwise_private.wording_items in share row exclusive mode;end if;
 base:=aiwise_private.unstaged_beta_copy();
 select v.content into live from public.workspace_beta_versions v
  join public.workspace_releases r on r.version_id=v.id
  where v.published_at is not null and r.status='committed' and r.deployment_status='success'
  order by v.number desc limit 1;
 items:=aiwise_private.closing_items(sc,loc);
 fingerprint:=md5(jsonb_build_array(base,live,items,pending.id,sc,loc)::text);
 if a='review' then
  return jsonb_build_object('items',items,'fingerprint',fingerprint,'live',coalesce(live,'[]'),'base',base,
   'pending',pending.id,'pending_scope',pending.scope,'pending_locale',pending.locale,'pending_summary',pending.summary,
   'pending_stale',pending.id is not null and (pending.source_hash<>md5(base::text) or pending.review<>aiwise_private.closing_items(pending.scope,pending.locale)));
 end if;
 if fingerprint is distinct from p->>'fingerprint' or pending.id is not null then raise exception 'Review changed. Refresh before continuing.' using errcode='40001';end if;
 if jsonb_array_length(items)=0 or jsonb_typeof(p->'choices') is distinct from 'object' then raise exception 'No choices';end if;
 candidate:=base;
 for it in select * from jsonb_array_elements(items) loop
  pick:=p->'choices'->(it->>'id');ch:=it->>'chapter';k:=it->>'item_key';slot:=split_part(k,'#',1);
  if pick->>'choice' is null then raise exception 'Missing choice for %',k;end if;
  if pick->>'choice'='base' then note:=note||k||' · '||(it->>'scope')||' · keep Beta'||E'\n';continue;end if;
  select (ord-1)::integer into idx from jsonb_array_elements(base) with ordinality t(x,ord)
   where x->>'course'=it->>'scope' and x->>'chapter'=ch and x->>'locale'=loc;
  if idx is null or slot not like ch||'.%' then raise exception 'Source missing for %',k;end if;
  fields:=pick->'fields';
  if jsonb_typeof(fields) is distinct from 'array' or jsonb_array_length(fields)<>jsonb_array_length(it#>'{options,0,words}')
   or exists(select from jsonb_array_elements(fields) f where jsonb_typeof(f)<>'string')
   or (select count(distinct f) from jsonb_array_elements_text(fields) f)<>jsonb_array_length(fields) then raise exception 'Missing fields';end if;
  if it->>'scope'='common' then
   if slot !~ '^(c[123]|home)[.]block-[0-9]+$' or (fields->>0) is distinct from split_part(k,'#',2) then raise exception 'Invalid block fields';end if;
  elsif fields not in ('["bad","good"]'::jsonb,'[""]'::jsonb) then raise exception 'Invalid bachelor fields';end if;
  if pick->>'choice'<>'live' then
   select x->'words' into words from jsonb_array_elements(it->'options') x where x->>'id'=pick->>'choice';
   if words is null or jsonb_array_length(words)<>jsonb_array_length(fields) then raise exception 'Invalid option';end if;
  end if;
  for j in 0..jsonb_array_length(fields)-1 loop
   path:=array[slot];if fields->>j<>'' then path:=path||(fields->>j);end if;
   if jsonb_typeof(base->idx->'slots'#>path) is distinct from 'string' then raise exception 'Source shape changed for %',k;end if;
   raw:=base->idx->'slots'#>>path;
   if pick->>'choice'='live' then
    select x->'slots'#>>path into val from jsonb_array_elements(live) x where x->>'course'=it->>'scope' and x->>'chapter'=ch and x->>'locale'=loc;
   else
    val:=substring(raw from '^\s*')||btrim(words->>j)||substring(raw from '\s*$');
   end if;
   if val is null then raise exception 'Student text missing for %',k;end if;
   candidate:=jsonb_set(candidate,array[idx::text,'slots']||path,to_jsonb(val),false);
   if val<>raw then
    changed:=true;
    note:=note||k||' · '||(it->>'scope')||' · '||left(raw,180)||' → '||left(val,180)||E'\n';
   end if;
  end loop;

 end loop;
 if exists(select from public.workspace_releases where status in ('queued','processing') or
    (status='committed' and deployment_status in ('pending','building'))) then
  raise exception 'Wait for the current release to finish';end if;
 if not changed and not exists(
   select from jsonb_array_elements(candidate) x where not exists(
    select from jsonb_array_elements(live) y where y->>'course'=x->>'course' and y->>'chapter'=x->>'chapter'
     and y->>'locale'=x->>'locale' and y->'slots'=x->'slots')
  ) then raise exception 'No differences to publish';end if;
 if note='' then note:='Retain reviewed Beta wording';end if;
 insert into aiwise_private.wording_closings(scope,locale,author,source_hash,review,choices,candidate,summary)
 values(sc,loc,uid,md5(base::text),items,p->'choices',candidate,note) returning id into pending.id;
 return jsonb_build_object('pending',pending.id,'summary',note);
end$$;
revoke all on function aiwise_private.wording_closing(jsonb) from public,anon,authenticated;
grant execute on function aiwise_private.wording_closing(jsonb) to authenticated;
create or replace function public.workspace_wording_closing(p jsonb) returns jsonb language sql security invoker set search_path='' as $$select aiwise_private.wording_closing(p)$$;
revoke all on function public.workspace_wording_closing(jsonb) from public,anon;
grant execute on function public.workspace_wording_closing(jsonb) to authenticated;
-- Approval already owns the publication cycle lock. Archive at that exact boundary.
create or replace function aiwise_private.finish_wording_close() returns trigger
language plpgsql security definer set search_path='' as $$
declare c aiwise_private.wording_closings; r jsonb; original jsonb; english uuid; submission uuid;
begin
 if new.published_at is null then return new;end if;
 select * into c from aiwise_private.wording_closings where version_id is null for update;
 if not found then return new;end if;
 if auth.uid() is null or public.workspace_role() is distinct from 'admin' then raise exception 'Administrator required' using errcode='42501';end if;
 lock table aiwise_private.wording_items in share row exclusive mode;
 original:=aiwise_private.unstaged_beta_copy();
 if new.content is distinct from c.candidate or md5(original::text)<>c.source_hash or
    aiwise_private.closing_items(c.scope,c.locale) is distinct from c.review then
  raise exception 'Wording changed during review. Reopen Closing and review changes.' using errcode='40001';
 end if;
 for r in select x from jsonb_array_elements(c.candidate) x where not original @> jsonb_build_array(x) loop
  english:=null;
  if c.locale='nl' then select submission_id into english from public.workspace_beta_content where course=r->>'course' and chapter=r->>'chapter' and locale='en';end if;
  select aiwise_private.submit_localized_content(gen_random_uuid(),r->>'course',r->>'chapter',r->'slots',x->'slots',
    (x->>'submission_id')::uuid,now(),left(c.summary,11999),c.locale,english) into submission
   from jsonb_array_elements(original) x where x->>'course'=r->>'course' and x->>'chapter'=r->>'chapter' and x->>'locale'=c.locale;
  if submission is null then raise exception 'Missing source';end if;
  perform aiwise_private.decide_localized_content(submission,1,'approved','Approved during wording closing');
 end loop;
 update aiwise_private.wording_items set closed_in=c.id where closed_in is null and locale=c.locale and scope in ('common',c.scope);
 update aiwise_private.wording_closings set version_id=new.id where id=c.id;
 return new;
end$$;
revoke all on function aiwise_private.finish_wording_close() from public,anon,authenticated;
drop trigger if exists finish_wording_close on public.workspace_beta_versions;
create trigger finish_wording_close after insert on public.workspace_beta_versions for each row execute function aiwise_private.finish_wording_close();
notify pgrst,'reload schema';
commit;
