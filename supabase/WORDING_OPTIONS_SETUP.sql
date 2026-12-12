-- Owner applies in SQL Editor after verifying a database backup.
-- Additive: does not change existing Studio, approval or publication tables/functions.
begin;
create table if not exists aiwise_private.wording_items (
 id bigint generated always as identity primary key,
 chapter text not null check(chapter in ('c1','c2','c3')),
 locale text not null check(locale in ('en','nl')),
 scope text not null references public.workspace_content_scopes(id),
 item_key text not null check(length(item_key) between 1 and 512),
 base_hash text not null check(base_hash ~ '^[a-f0-9]{64}$'),
 field_count integer not null check(field_count between 1 and 100),
 version bigint not null default 0,
 star uuid,
 unique(chapter,locale,scope,item_key)
);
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
-- Atomic guarded writes are required to preserve immutable revisions, serialize stars,
-- and reject stale updates. Clients never receive direct table-write privileges.
create or replace function aiwise_private.wording_snapshot(p_id bigint)
returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('version',i.version,'star',i.star,'base_hash',i.base_hash,
  'item_key',i.item_key,'scope',i.scope,'options',coalesce((
   select jsonb_agg(jsonb_build_object('id',o.id,'revision',o.revision,'words',r.words,'actor',r.actor,'saved_at',r.saved_at) order by r.saved_at,o.id)
   from aiwise_private.wording_options o join aiwise_private.wording_revisions r on r.option_id=o.id and r.revision=o.revision where o.item_id=i.id
  ),'[]'::jsonb)) from aiwise_private.wording_items i where i.id=p_id
$$;
revoke all on function aiwise_private.wording_snapshot(bigint) from public,anon,authenticated;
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
 if action='capabilities' then return '{"wording_options":1,"revisions":1,"stars":1,"keys":0,"publishing":0}'::jsonb; end if;
 if ch is null or ch not in ('c1','c2','c3') or loc is null or loc not in ('en','nl') or sc is null or
 not exists(select 1 from public.workspace_content_scopes where id=sc and not retired and (id='common' or kind='bachelor')) then
  raise exception 'Invalid content area.' using errcode='22023';
 end if;
 if action='page' then
  return coalesce((select jsonb_agg(aiwise_private.wording_snapshot(id) order by id) from aiwise_private.wording_items where chapter=ch and locale=loc and scope in ('common',sc)),'[]'::jsonb);
 end if;
 if k is null or length(k) not between 1 and 512 or h is null or h !~ '^[a-f0-9]{64}$' then
  raise exception 'Invalid item identity.' using errcode='22023';
 end if;
 if action='load' then
  select * into item from aiwise_private.wording_items where chapter=ch and locale=loc and scope=sc and item_key=k;
  if not found then return '{"version":0,"star":null,"options":[]}'::jsonb; end if;
  if item.base_hash<>h then raise exception 'Source text changed. Shared options need reconciliation.' using errcode='40001'; end if;
  return aiwise_private.wording_snapshot(item.id);
 end if;
 if action is null or action not in ('save','star') or p_request->>'request_id' is null or
 p_request->>'version' is null or (p_request->>'version') !~ '^[0-9]+$' then
  raise exception 'Invalid save request.' using errcode='22023';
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
 select * into item from aiwise_private.wording_items where chapter=ch and locale=loc and scope=sc and item_key=k for update;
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
  update aiwise_private.wording_items set star=option_id where id=item.id;
 end if;
 update aiwise_private.wording_items set version=version+1 where id=item.id;
 answer:=aiwise_private.wording_snapshot(item.id);
 insert into aiwise_private.wording_events(request_id,item_id,actor,request,result) values(v_request_id,item.id,actor,p_request,answer);
 return answer;
end $$;
revoke all on function aiwise_private.wording(jsonb) from public,anon,authenticated;
grant usage on schema aiwise_private to authenticated;
grant execute on function aiwise_private.wording(jsonb) to authenticated;
create or replace function public.workspace_wording(p_request jsonb)
returns jsonb language sql security invoker set search_path='' as $$select aiwise_private.wording(p_request)$$;
revoke all on function public.workspace_wording(jsonb) from public,anon,authenticated;
grant execute on function public.workspace_wording(jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
