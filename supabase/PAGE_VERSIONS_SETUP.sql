-- AI-Wise Workspace. Run once after ARRANGEMENTS_SETUP and CHAPTER_OPTIONS_SETUP.
begin;
create table if not exists aiwise_private.page_versions (
 id uuid primary key, chapter text not null check(chapter in ('c1','c2','c3','map','home')),
 locale text not null check(locale in ('en','nl')), revision int not null,
 name text not null, actor uuid not null, saved_at timestamptz not null default now(),
 layout_id uuid references aiwise_private.arrangement_events(id),
 unique(chapter,locale,revision), unique(chapter,locale,id)
);
create table if not exists aiwise_private.page_fields (
 page_id uuid references aiwise_private.page_versions(id), scope text not null,
 field_id uuid not null references aiwise_private.chapter_events(id), primary key(page_id,scope)
);
create table if not exists aiwise_private.page_heads (
 chapter text, locale text, version int not null default 0, star_version int not null default 0,
 star uuid, primary key(chapter,locale),
 foreign key(chapter,locale,star) references aiwise_private.page_versions(chapter,locale,id)
);
create table if not exists aiwise_private.page_requests (
 id uuid primary key, actor uuid not null, digest text not null, created_at timestamptz default now()
);
-- 'home' is the first page of the module (common/lobby.html): layouts only, no field panels.
alter table aiwise_private.page_versions drop constraint if exists page_versions_chapter_check;
alter table aiwise_private.page_versions add constraint page_versions_chapter_check check(chapter in ('c1','c2','c3','map','home'));
alter table aiwise_private.page_versions enable row level security;
alter table aiwise_private.page_fields enable row level security;
alter table aiwise_private.page_heads enable row level security;
alter table aiwise_private.page_requests enable row level security;
revoke all on aiwise_private.page_versions,aiwise_private.page_fields,aiwise_private.page_heads,
 aiwise_private.page_requests from public,anon,authenticated;

-- Import old copies once. If multiple components were starred, preserve their combination.
lock table aiwise_private.arrangements, aiwise_private.chapter_choices in share row exclusive mode;
do $$
declare r record; n int; combined uuid;
begin
 for r in
  select * from (
   select id,chapter,locale,actor,created_at at_time,null::text area,'Layout '||version title
    from aiwise_private.arrangement_events where payload->>'action'='save'
   union all
   select id,chapter,locale,actor,saved_at,scope,payload->>'name'
    from aiwise_private.chapter_events where payload->>'action'='save'
  ) old where not exists(select from aiwise_private.page_heads h where h.chapter=old.chapter and h.locale=old.locale)
  order by at_time,id
 loop
  select coalesce(max(revision),0)+1 into n from aiwise_private.page_versions where chapter=r.chapter and locale=r.locale;
  insert into aiwise_private.page_versions values(r.id,r.chapter,r.locale,n,r.title,r.actor,r.at_time,
    case when r.area is null then r.id end);
  if r.area is not null then insert into aiwise_private.page_fields values(r.id,r.area,r.id); end if;
 end loop;
 for r in select chapter,locale,max(revision) rev from aiwise_private.page_versions
  group by chapter,locale except select chapter,locale,version from aiwise_private.page_heads
 loop
  insert into aiwise_private.page_heads(chapter,locale,version) values(r.chapter,r.locale,r.rev);
  select star into combined from aiwise_private.arrangements where chapter=r.chapter and locale=r.locale;
  if combined is null and (select count(*) from aiwise_private.chapter_choices where chapter=r.chapter and locale=r.locale and star is not null)=1 then
   select star into combined from aiwise_private.chapter_choices where chapter=r.chapter and locale=r.locale and star is not null;
  elsif exists(select from aiwise_private.chapter_choices where chapter=r.chapter and locale=r.locale and star is not null) then
   insert into aiwise_private.page_versions(id,chapter,locale,revision,name,actor,layout_id)
    select gen_random_uuid(),r.chapter,r.locale,r.rev+1,'Previous team selection',e.actor,combined
    from aiwise_private.chapter_choices c join aiwise_private.chapter_events e on e.id=c.star
    where c.chapter=r.chapter and c.locale=r.locale order by e.saved_at desc limit 1 returning id into combined;
   insert into aiwise_private.page_fields
    select distinct on (c.scope) combined,c.scope,c.star from aiwise_private.chapter_choices c
    join aiwise_private.chapter_events e on e.id=c.star where c.chapter=r.chapter and c.locale=r.locale
    order by c.scope,e.saved_at desc;
   update aiwise_private.page_heads set version=version+1 where chapter=r.chapter and locale=r.locale;
  end if;
  update aiwise_private.page_heads set star=combined where chapter=r.chapter and locale=r.locale;
 end loop;
end $$;

-- Keep component writers internal. The page function calls their existing validation in the same transaction.
revoke execute on function aiwise_private.arrangement(jsonb), aiwise_private.chapter_options(jsonb),
 public.workspace_arrangement(jsonb), public.workspace_chapter_options(jsonb) from public,anon,authenticated;

create or replace function aiwise_private.page_version(p jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 uid uuid:=auth.uid(); ch text:=p->>'chapter'; lang text:=p->>'locale'; act text:=p->>'action';
 h aiwise_private.page_heads; v aiwise_private.page_versions;
 rid uuid; wanted uuid; layout uuid; fid uuid; fld record; data jsonb; context jsonb;
 fields jsonb:='{}'; options jsonb; prior uuid; stamp text; bases jsonb; releases jsonb;
begin
 if uid is null or coalesce(public.workspace_role(),'') not in ('admin','member') then
  raise exception 'Active team account required' using errcode='42501'; end if;
 if act='status' then return '{"page_versions":1,"separate_stars":1,"home":1}'::jsonb; end if;
 if coalesce(ch,'') not in ('c1','c2','c3','map','home') or coalesce(lang,'') not in ('en','nl')
    or coalesce(act,'') not in ('load','get','preview','star','save') then raise exception 'Invalid page'; end if;
 context:=jsonb_build_object('chapter',ch,'locale',lang);
 select jsonb_object_agg(s.course,md5(jsonb_build_array(b.submission_id,coalesce(b.slots,s.slots),
  other.submission_id,coalesce(other.slots,t.slots))::text)),
  jsonb_object_agg(s.course,jsonb_build_object('local',b.submission_id,'peer',other.submission_id))
  into bases,releases from public.workspace_content_sources s
  left join public.workspace_beta_content b using(course,chapter,locale)
  left join public.workspace_content_sources t on t.course=s.course and t.chapter=s.chapter and t.locale<>s.locale
  left join public.workspace_beta_content other on other.course=t.course and other.chapter=t.chapter and other.locale=t.locale
  where s.chapter=ch and s.locale=lang;
 if act in ('save','star') then
  rid:=(p->>'request_id')::uuid;
  if rid is null or octet_length(p::text)>8600000 or
   p-array['action','chapter','locale','request_id']-
    (case when act='save' then array['name','version','parent_id','fields','ops','base_hash']
     else array['star_version','option_id'] end)<>'{}'::jsonb then raise exception 'Invalid page request'; end if;
  insert into aiwise_private.page_heads(chapter,locale) values(ch,lang) on conflict do nothing;
  select * into h from aiwise_private.page_heads where chapter=ch and locale=lang for update;
  stamp:=encode(sha256(convert_to(p::text,'UTF8')),'hex');
  insert into aiwise_private.page_requests(id,actor,digest) values(rid,uid,stamp) on conflict do nothing;
  if not found then
   if not exists(select from aiwise_private.page_requests where id=rid and actor=uid and digest=stamp)
    then raise exception 'Request already used'; end if;
  elsif act='save' then
   if h.version is distinct from (p->>'version')::int then raise exception 'Another version was saved. Refresh the list.'; end if;
   if jsonb_typeof(p->'name') is distinct from 'string' or length(btrim(p->>'name')) not between 1 and 80
    or jsonb_typeof(p->'fields') is distinct from 'object' or (ch='home' and p->'fields'<>'{}'::jsonb)
    then raise exception 'Invalid page fields or name'; end if;
   prior:=(p->>'parent_id')::uuid;
   if prior is not null then
    select layout_id into layout from aiwise_private.page_versions where id=prior and chapter=ch and locale=lang;
    if not found then raise exception 'Unknown parent version'; end if;
   end if;
   if p?'ops' then
    if ch='map' or jsonb_typeof(p->'ops') is distinct from 'array' then raise exception 'Invalid page layout'; end if;
    layout:=null;
    if jsonb_array_length(p->'ops')>0 then
     layout:=gen_random_uuid();
     perform aiwise_private.arrangement(context||jsonb_build_object('action','save','request_id',layout,
      'base_hash',p->'base_hash','ops',p->'ops','version',coalesce((select version from aiwise_private.arrangements
       where chapter=ch and locale=lang),0)));
    end if;
   end if;
   insert into aiwise_private.page_versions(id,chapter,locale,revision,name,actor,layout_id)
    values(rid,ch,lang,h.version+1,btrim(p->>'name'),uid,layout);
   insert into aiwise_private.page_fields select rid,scope,field_id from aiwise_private.page_fields
    where page_id=prior and not (p->'fields' ? scope);
   for fld in select * from jsonb_each(p->'fields') order by key loop
    if jsonb_typeof(fld.value)<>'object' or fld.value-array['base','slots','maps','basis']<>'{}'::jsonb then
     raise exception 'Invalid field payload'; end if;
    data:=aiwise_private.chapter_options(context||jsonb_build_object('action','load','scope',fld.key));
    fid:=gen_random_uuid();
    perform aiwise_private.chapter_options(context||fld.value||jsonb_build_object('action','save','scope',fld.key,
     'name',p->'name','request_id',fid,'version',data->'version'));
    insert into aiwise_private.page_fields values(rid,fld.key,fid);
   end loop;
   if exists(select from aiwise_private.page_fields f join aiwise_private.chapter_events e on e.id=f.field_id
     where f.page_id=rid and e.basis is distinct from bases->>f.scope)
    then raise exception 'The source changed. Reopen this chapter.'; end if;
   if layout is null and not exists(select from aiwise_private.page_fields where page_id=rid)
    then raise exception 'No changes to save'; end if;
   update aiwise_private.page_heads set version=version+1 where chapter=ch and locale=lang returning * into h;
  else
   if not p?'option_id' or h.star_version is distinct from (p->>'star_version')::int
    then raise exception 'Someone moved the star. Refresh the list.'; end if;
   wanted:=(p->>'option_id')::uuid;
   if exists(select from aiwise_private.page_fields f join aiwise_private.chapter_events e on e.id=f.field_id
     where f.page_id=wanted and e.basis is distinct from bases->>f.scope)
    then raise exception 'This version uses an earlier source.'; end if;
   update aiwise_private.page_heads set star=wanted,star_version=star_version+1
    where chapter=ch and locale=lang returning * into h;
  end if;
 else
  select * into h from aiwise_private.page_heads where chapter=ch and locale=lang;
 end if;
 if act in ('get','preview') then
  wanted:=case when act='preview' then h.star else (p->>'option_id')::uuid end;
  if act='preview' and wanted is null then return '{}'::jsonb; end if;
  select * into v from aiwise_private.page_versions where chapter=ch and locale=lang and id=wanted;
  if not found then raise exception 'Page version unavailable'; end if;
  if exists(select from aiwise_private.page_fields f join aiwise_private.chapter_events e on e.id=f.field_id
    where f.page_id=wanted and e.basis is distinct from bases->>f.scope) then
   if act='preview' then return '{"stale":true}'::jsonb; end if;
   raise exception 'This version uses an earlier source.';
  end if;
  for fld in select f.scope,e.id,e.basis from aiwise_private.page_fields f join aiwise_private.chapter_events e
   on e.id=f.field_id where f.page_id=wanted and f.scope in ('common',p->>'scope') loop
   fields:=fields||jsonb_build_object(fld.scope,aiwise_private.chapter_options(context||jsonb_build_object(
    'scope',fld.scope,'action','get','basis',fld.basis,'option_id',fld.id)));
  end loop;
  select payload into data from aiwise_private.arrangement_events where id=v.layout_id;
  return jsonb_build_object('id',wanted,'name',v.name,'fields',fields,'ops',coalesce(data->'ops','[]'),'base_hash',data->'base_hash');
 end if;
 select jsonb_agg(jsonb_build_object('id',a.id,'name',a.name,'saved_at',a.saved_at,'mine',a.actor=uid,
  'version',a.revision,'base_hash',e.payload->'base_hash','count',coalesce(jsonb_array_length(e.payload->'ops'),0),
  'stale',exists(select from aiwise_private.page_fields f join aiwise_private.chapter_events x on x.id=f.field_id
    where f.page_id=a.id and x.basis is distinct from bases->>f.scope),
  'areas',coalesce((select jsonb_agg(scope order by scope) from aiwise_private.page_fields where page_id=a.id),'[]'))
  order by a.revision desc) into options from aiwise_private.page_versions a
  left join aiwise_private.arrangement_events e on e.id=a.layout_id
  where a.chapter=ch and a.locale=lang and a.revision<=h.version;
 return jsonb_build_object('version',coalesce(h.version,0),'star_version',coalesce(h.star_version,0),
  'star',h.star,'options',coalesce(options,'[]'),'bases',bases,'releases',releases);
end $$;
revoke all on function aiwise_private.page_version(jsonb) from public,anon,authenticated;
grant execute on function aiwise_private.page_version(jsonb) to authenticated;
create or replace function public.workspace_page_versions(p jsonb)
returns jsonb language sql security invoker set search_path='' as $$ select aiwise_private.page_version(p) $$;
revoke all on function public.workspace_page_versions(jsonb) from public,anon,authenticated;
grant execute on function public.workspace_page_versions(jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
