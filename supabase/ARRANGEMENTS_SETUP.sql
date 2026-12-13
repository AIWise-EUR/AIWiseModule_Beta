-- After WORDING_SETUP.sql. Editor previews only.
begin;
create table if not exists aiwise_private.arrangements (
 chapter text not null check (chapter in ('home','c1','c2','c3')),
 locale text not null check (locale in ('en','nl')),
 version integer not null default 0,
 star uuid,
 primary key(chapter,locale)
);
-- The home page (common/lobby.html) joined the pages on 2026-12-13.
alter table aiwise_private.arrangements drop constraint if exists arrangements_chapter_check;
alter table aiwise_private.arrangements add constraint arrangements_chapter_check check (chapter in ('home','c1','c2','c3'));
-- Retain the previous event number as the starting save version. The sum of
-- the two counters remains the unique sequence in the immutable event log.
alter table aiwise_private.arrangements add column if not exists star_version integer not null default 0;
create table if not exists aiwise_private.arrangement_events (
 id uuid primary key,
 chapter text not null, locale text not null, version integer not null,
 actor uuid not null, created_at timestamptz not null default now(),
 payload jsonb not null,
 foreign key(chapter,locale) references aiwise_private.arrangements,
 unique(chapter,locale,version)
);
alter table aiwise_private.arrangements enable row level security;
alter table aiwise_private.arrangement_events enable row level security;
revoke all on aiwise_private.arrangements,aiwise_private.arrangement_events from public,anon,authenticated;

create or replace function aiwise_private.arrangement(p jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor_id uuid:=auth.uid();
 ch text:=p->>'chapter'; lang text:=p->>'locale'; act text:=p->>'action';
 current_row aiwise_private.arrangements;
 rid uuid; chosen uuid; op jsonb; typ text; target text; field text; allowed text[];
 additions text[]:='{}'; options jsonb;
begin
 if actor_id is null or coalesce(public.workspace_role(),'') not in ('admin','member') then
  raise exception 'Active team account required' using errcode='42501';
 end if;
 if act='status' then return '{"arrangements":1,"separate_stars":1,"home":1}'::jsonb; end if;
 if coalesce(ch,'') not in ('home','c1','c2','c3') or coalesce(lang,'') not in ('en','nl')
    or coalesce(act,'') not in ('load','save','star') then raise exception 'Invalid layout request'; end if;
 if act='load' then
  select * into current_row from aiwise_private.arrangements where chapter=ch and locale=lang;
 else
  rid:=(p->>'request_id')::uuid;
  if rid is null or coalesce(p->>'base_hash','') !~ '^[a-f0-9]{64}$' or octet_length(p::text)>131072
   or p - array['action','chapter','locale','request_id','version','base_hash'] -
      (case when act='save' then array['ops'] else array['option_id','star_version'] end) <> '{}'::jsonb
   then raise exception 'Invalid layout payload'; end if;
  insert into aiwise_private.arrangements(chapter,locale) values(ch,lang) on conflict do nothing;
  select * into current_row from aiwise_private.arrangements where chapter=ch and locale=lang for update;
  if exists(select 1 from aiwise_private.arrangement_events where id=rid) then
   if not exists(select 1 from aiwise_private.arrangement_events where id=rid and actor=actor_id and payload=p)
    then raise exception 'Request already used'; end if;
  else
   if act='save' and current_row.version is distinct from (p->>'version')::integer then raise exception 'Someone changed the team layout. Reopen and review.'; end if;
   if act='save' then
    if jsonb_typeof(p->'ops') is distinct from 'array' or jsonb_array_length(p->'ops') not between 1 and 300
     then raise exception 'Expected 1 to 300 layout operations'; end if;
    for op in select value from jsonb_array_elements(p->'ops') loop
     typ:=op->>'type'; target:=op->>'target';
     allowed:=array['type','target'];
     if typ='add' and target ~ '^new-[1-9][0-9]{0,8}$' and not target=any(additions) and cardinality(additions)<50 then
      allowed:=allowed||array['as'];
      if op->>'as'='copy' and op->>'of' is not null then allowed:=allowed||array['of'];
      elsif op->>'as'='section' and op->>'after' is not null then allowed:=allowed||array['after'];
      elsif op->>'as'='part' and op->>'after' is not null and op->>'kind' in ('sub-heading','title','concept','body','caution','evidence','note','notice')
       then allowed:=allowed||array['after','kind'];
      else raise exception 'Invalid addition'; end if;
     elsif typ='move' and coalesce(op->>'before',op->>'after') is not null then allowed:=allowed||array['before','after'];
     elsif typ='off' and op->>'how' in ('hidden','deleted') then allowed:=allowed||array['how'];
     elsif typ='words' and target ~ '^new-[0-9]+/[0-9]+$' and jsonb_typeof(op->'words')='array'
      and jsonb_array_length(op->'words') between 1 and 256
      and not exists(select 1 from jsonb_array_elements(op->'words') where jsonb_typeof(value)<>'string')
      then allowed:=allowed||array['words'];
     else raise exception 'Invalid layout operation'; end if;
     if target is null or op-allowed <> '{}'::jsonb then raise exception 'Unexpected layout fields'; end if;
     foreach field in array array['target','before','after','of'] loop
      if op->>field is null or (field='target' and typ='add') then continue; end if;
      if jsonb_typeof(op->field)<>'string' or length(op->>field)>500
       or (op->>field) !~ (case when typ='words' or (typ='add' and op->>'as'='part') then '^[^^]+$' else '^[^^]+\^[0-9]{1,2}$' end)
       or (op->>field like 'new-%' and not split_part(op->>field,'/',1)=any(additions))
       then raise exception 'Invalid layout reference'; end if;
     end loop;
     if typ='add' then additions:=array_append(additions,target); end if;
    end loop;
    update aiwise_private.arrangements set version=version+1
      where chapter=ch and locale=lang returning * into current_row;
   else
    if not p?'star_version' then raise exception 'Reload the editor before changing the star.'; end if;
    if current_row.star_version is distinct from (p->>'star_version')::integer then
      raise exception 'Someone moved the star. Refresh before choosing again.' using errcode='40001'; end if;
    if not p?'option_id' then raise exception 'Missing option'; end if;
    chosen:=(p->>'option_id')::uuid;
    if chosen is not null and not exists(select 1 from aiwise_private.arrangement_events where id=chosen and chapter=ch and locale=lang
     and payload->>'action'='save' and payload->>'base_hash'=p->>'base_hash') then raise exception 'Layout unavailable for this page'; end if;
    update aiwise_private.arrangements set star_version=star_version+1,star=chosen
      where chapter=ch and locale=lang returning * into current_row;
   end if;
   insert into aiwise_private.arrangement_events values(rid,ch,lang,current_row.version+current_row.star_version,actor_id,now(),p);
  end if;
 end if;
 select jsonb_agg(jsonb_build_object('id',id,'version',(payload->>'version')::integer+1,'mine',actor=actor_id,'at',created_at,
   'ops',payload->'ops','base_hash',payload->>'base_hash') order by version desc) into options
 from aiwise_private.arrangement_events where chapter=ch and locale=lang and version<=current_row.version+current_row.star_version and payload->>'action'='save';
 return jsonb_build_object('version',coalesce(current_row.version,0),'star_version',coalesce(current_row.star_version,0),'star',current_row.star,'options',coalesce(options,'[]'));
end $$;
revoke all on function aiwise_private.arrangement(jsonb) from public,anon,authenticated;
grant execute on function aiwise_private.arrangement(jsonb) to authenticated;
create or replace function public.workspace_arrangement(p jsonb)
returns jsonb language sql security invoker set search_path='' as $$select aiwise_private.arrangement(p)$$;
revoke all on function public.workspace_arrangement(jsonb) from public,anon,authenticated;
grant execute on function public.workspace_arrangement(jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
