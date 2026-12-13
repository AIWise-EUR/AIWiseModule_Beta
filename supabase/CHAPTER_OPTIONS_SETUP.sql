-- Run after BIDIRECTIONAL_LAYOUT_SETUP.sql. No approval, publication or draft import.
begin;
create table if not exists aiwise_private.chapter_choices (
 scope text not null references public.workspace_content_scopes(id),
 chapter text not null check(chapter in ('c1','c2','c3','map')),
 locale text not null check(locale in ('en','nl')),
 basis text not null,
 version integer not null default 0,
 star uuid,
 primary key(scope,chapter,locale,basis)
);
-- Retain the previous event number as the starting save version. The sum of
-- the two counters remains the unique sequence in the immutable event log.
alter table aiwise_private.chapter_choices add column if not exists star_version integer not null default 0;
create table if not exists aiwise_private.chapter_events (
 id uuid primary key, actor uuid not null, saved_at timestamptz not null default now(),
 scope text not null, chapter text not null, locale text not null, basis text not null,
 version integer not null, payload jsonb not null,
 foreign key(scope,chapter,locale,basis) references aiwise_private.chapter_choices,
 unique(scope,chapter,locale,basis,version)
);
alter table aiwise_private.chapter_choices enable row level security;
alter table aiwise_private.chapter_events enable row level security;
revoke all on aiwise_private.chapter_choices,aiwise_private.chapter_events from public,anon,authenticated;

create or replace function aiwise_private.chapter_options(p jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 uid uuid:=auth.uid(); team text:=public.workspace_role(); act text:=p->>'action';
 sc text:=p->>'scope'; ch text:=p->>'chapter'; lang text:=p->>'locale';
 current_choice aiwise_private.chapter_choices; selected aiwise_private.chapter_events;
 base jsonb; peer jsonb; fingerprint text; rid uuid; wanted uuid; options jsonb;
begin
 if uid is null or coalesce(team,'') not in ('member','admin') then
  raise exception 'Active team membership required' using errcode='42501';
 end if;
 if act='status' then return '{"chapter_options":1,"members":1,"separate_stars":1}'::jsonb; end if;
 if coalesce(act,'') not in ('load','get','save','star','preview')
   or coalesce(lang,'') not in ('en','nl') or coalesce(ch,'') not in ('c1','c2','c3','map')
   or (sc<>'common' and ch in ('c1','map'))
   or not exists(select from public.workspace_content_scopes where id=sc and not retired and (id='common' or kind='bachelor'))
   then raise exception 'Invalid chapter request'; end if;
 -- Decision 44: every active team member lists, saves, loads and stars chapter options.
 select coalesce(b.slots,s.slots),coalesce(other.slots,t.slots),
   md5(jsonb_build_array(b.submission_id,coalesce(b.slots,s.slots),other.submission_id,coalesce(other.slots,t.slots))::text)
 into base,peer,fingerprint
 from public.workspace_content_sources s
 left join public.workspace_beta_content b using(course,chapter,locale)
 left join public.workspace_content_sources t on t.course=s.course and t.chapter=s.chapter and t.locale<>s.locale
 left join public.workspace_beta_content other on other.course=t.course and other.chapter=t.chapter and other.locale=t.locale
 where s.course=sc and s.chapter=ch and s.locale=lang;
 if base is null then raise exception 'Chapter source is unavailable'; end if;
 if act not in ('load','preview') and p->>'basis' is distinct from fingerprint then
   raise exception 'Chapter source changed. Reopen the panel.'; end if;
 if act in ('save','star') then
   rid:=(p->>'request_id')::uuid;
   if rid is null or octet_length(p::text)>4200000 or
    p-array['action','scope','chapter','locale','basis','version','request_id'] -
      (case when act='save' then array['base','slots','maps','name'] else array['option_id','star_version'] end) <> '{}'::jsonb
    then raise exception 'Invalid chapter payload';end if;
   insert into aiwise_private.chapter_choices(scope,chapter,locale,basis) values(sc,ch,lang,fingerprint) on conflict do nothing;
   select * into current_choice from aiwise_private.chapter_choices
    where scope=sc and chapter=ch and locale=lang and basis=fingerprint for update;
   if exists(select from aiwise_private.chapter_events where id=rid) then
     if not exists(select from aiwise_private.chapter_events where id=rid and actor=uid and payload=p)
      then raise exception 'Request ID already used';end if;
   else
     if act='save' and current_choice.version is distinct from (p->>'version')::integer then
       raise exception 'Team options changed. Refresh before trying again.' using errcode='40001'; end if;
     if act='save' then
       if p->'base' is distinct from base then raise exception 'Different chapter source. Reload before sharing.';end if;
       if jsonb_typeof(p->'name') is distinct from 'string' or length(btrim(p->>'name')) not between 1 and 80
          or jsonb_typeof(p->'slots') is distinct from 'object' or octet_length((p->'slots')::text)>2000000
          or public.workspace_valid_content(p->'slots',base) is not true
          then raise exception 'Invalid chapter fields'; end if;
       if jsonb_typeof(p->'maps') is distinct from 'object' or (p->'maps') - array['c2.examples','c2.sat_example'] <> '{}'::jsonb
          then raise exception 'Invalid chapter layout'; end if;
       -- Decision 45: ordinary page wording belongs to the per-item RPC.
       if exists (select from jsonb_each(base) as part(k,v)
         where k <> '_studio' and p->'slots'->k is distinct from v
           and not ((sc='common' and (ch='map' or k like ch||'.extra-%'))
             or (sc<>'common' and k in ('c2.examples','c2.sat_example','c3.amd_example',
               'c3.template_compare.md','c3.template_compare.xml','c3.full_example'))))
       then raise exception 'Edit sentences on the page'; end if;
       if peer is not null then perform aiwise_private.layout_project(base,p->'slots',peer,p->'maps'); end if;
       update aiwise_private.chapter_choices set version=version+1
         where scope=sc and chapter=ch and locale=lang and basis=fingerprint returning * into current_choice;
     else
       if not p?'star_version' then raise exception 'Reload the editor before changing the star.'; end if;
       if current_choice.star_version is distinct from (p->>'star_version')::integer then
         raise exception 'Someone moved the star. Refresh before choosing again.' using errcode='40001'; end if;
       if not p?'option_id' then raise exception 'Missing option';end if;
       wanted:=(p->>'option_id')::uuid;
       if wanted is not null and not exists(select from aiwise_private.chapter_events where id=wanted
         and scope=sc and chapter=ch and locale=lang and basis=fingerprint and payload->>'action'='save')
         then raise exception 'Option unavailable for this chapter'; end if;
       update aiwise_private.chapter_choices set star_version=star_version+1,star=wanted
         where scope=sc and chapter=ch and locale=lang and basis=fingerprint returning * into current_choice;
     end if;
     insert into aiwise_private.chapter_events(id,actor,scope,chapter,locale,basis,version,payload)
       values(rid,uid,sc,ch,lang,fingerprint,current_choice.version+current_choice.star_version,p);
   end if;
 else
   select * into current_choice from aiwise_private.chapter_choices where scope=sc and chapter=ch and locale=lang and basis=fingerprint;
 end if;
 if act in ('get','preview') then
   wanted:=case when act='preview' then current_choice.star else (p->>'option_id')::uuid end;
   if act='preview' and wanted is null then return '{}'::jsonb; end if;
   select * into selected from aiwise_private.chapter_events where id=wanted and scope=sc and chapter=ch
     and locale=lang and basis=fingerprint
     and version<=current_choice.version+current_choice.star_version and payload->>'action'='save';
   if not found then raise exception 'Option unavailable for this chapter'; end if;
   return jsonb_build_object('id',wanted,'name',selected.payload->>'name','base',base,'slots',selected.payload->'slots','maps',selected.payload->'maps');
 end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',payload->>'name','saved_at',saved_at) order by version desc),'[]'::jsonb)
   into options from aiwise_private.chapter_events where scope=sc and chapter=ch and locale=lang and basis=fingerprint
     and version<=current_choice.version+current_choice.star_version and payload->>'action'='save';
 return jsonb_build_object('basis',fingerprint,'options',options,'version',coalesce(current_choice.version,0),'star_version',coalesce(current_choice.star_version,0),'star',current_choice.star);
end $$;
revoke all on function aiwise_private.chapter_options(jsonb) from public,anon,authenticated;
grant usage on schema aiwise_private to authenticated;
grant execute on function aiwise_private.chapter_options(jsonb) to authenticated;
create or replace function public.workspace_chapter_options(p jsonb)
returns jsonb language sql security invoker set search_path='' as $$ select aiwise_private.chapter_options(p) $$;
revoke all on function public.workspace_chapter_options(jsonb) from public,anon,authenticated;
grant execute on function public.workspace_chapter_options(jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
