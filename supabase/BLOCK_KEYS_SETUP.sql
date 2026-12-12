-- Apply after WORDING_OPTIONS_SETUP.sql. Keep the existing data and revision writer.
begin;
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
-- Resolve the actual parent in the source catalogue, never a client-supplied parent.
create or replace function aiwise_private.wording_block(k text)
returns text language sql immutable set search_path='' as $$
 select case
 when k ~ '^c[123][.]block-[0-9]+#.+$' then split_part(k,'#',1)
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

-- Only this guarded entry point may invoke the original writer.
revoke execute on function aiwise_private.wording(jsonb) from public,anon,authenticated;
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
 if a='capabilities' then return aiwise_private.wording(p_request)||'{"keys":1}'::jsonb; end if;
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
notify pgrst,'reload schema';
commit;
