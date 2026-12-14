-- One-time installation. GitHub stores the registry and bilingual example file
-- together. Stage privately so a failed GitHub write cannot add a live scope.
begin;
do $$ begin
  if (select count(*) from public.workspace_content_sources where course='general'
      and chapter in ('c2','c3') and locale in ('en','nl')) <> 4 then
    raise exception 'Install General AI Orientation first';
  end if;
end $$;
create table if not exists aiwise_private.course_registrations (
  ticket uuid primary key default gen_random_uuid(),
  scope_id text not null, title text not null, seed jsonb,
  created_at timestamptz not null default now(),
  activated_at timestamptz
);
alter table aiwise_private.course_registrations enable row level security;
revoke all on aiwise_private.course_registrations from public, anon, authenticated;

create or replace function public.workspace_register_examples(p_request jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  target text := p_request->>'id';
  title_text text := p_request->>'title';
  source_id text := p_request->>'source';
  draft aiwise_private.course_registrations%rowtype;
  catalog jsonb;
  item jsonb;
begin
  if auth.uid() is null or public.workspace_role() is distinct from 'admin' then
    raise exception 'Administrator required' using errcode='42501';
  end if;
  if p_request->>'action'='status' then
    return jsonb_build_object('version',1,'pending',coalesce((
      select jsonb_agg(ticket) from aiwise_private.course_registrations where activated_at is null
    ),'[]'::jsonb));
  end if;
  if p_request->>'action'='prepare' then
    if coalesce(target,'') !~ '^[a-z][a-z0-9-]{0,39}$' or target in ('common','new','edit','other','aws1','ped','constructor','prototype')
      or coalesce(length(btrim(title_text)),0) not between 1 and 80 or title_text <> btrim(title_text)
      or title_text ~ '[[:cntrl:]]' or exists(select 1 from public.workspace_content_scopes where id=target)
    then raise exception 'Invalid or occupied scope'; end if;
    select jsonb_agg(jsonb_build_object('chapter',s.chapter,'locale',s.locale,'slots',
      case when p_request->>'mode'='copy' and not b.structure_only then coalesce(b.slots,s.slots) else s.slots end)
      order by s.locale,s.chapter) into catalog
    from public.workspace_content_sources s
    join public.workspace_content_scopes c on c.id=s.course and not c.retired and c.kind='bachelor'
    left join public.workspace_beta_content b using(course,chapter,locale)
    where s.course=source_id and s.chapter in ('c2','c3') and s.locale in ('en','nl')
      and (p_request->>'mode'='copy' or (p_request->>'mode'='independent' and source_id='general'));
    if coalesce(jsonb_array_length(catalog),0)<>4 then raise exception 'Incomplete example source'; end if;
    for item in select value from jsonb_array_elements(catalog) loop
      if public.workspace_valid_content(item->'slots',item->'slots') is not true then raise exception 'Invalid example source'; end if;
    end loop;
    insert into aiwise_private.course_registrations(scope_id,title,seed)
      values(target,title_text,catalog) returning * into draft;
    return jsonb_build_object('ticket',draft.ticket,'rows',catalog);
  end if;
  if p_request->>'action'='activate' then
    select * into strict draft from aiwise_private.course_registrations
      where ticket=(p_request->>'ticket')::uuid and scope_id=target for update;
    if draft.activated_at is null then
      insert into public.workspace_content_scopes(id,kind,name,retired) values(target,'bachelor',draft.title,false);
      insert into public.workspace_content_sources(course,chapter,locale,slots)
        select target,value->>'chapter',value->>'locale',value->'slots' from jsonb_array_elements(draft.seed);
      update aiwise_private.course_registrations set activated_at=now(),seed=null where ticket=draft.ticket;
    end if;
    return jsonb_build_object('active',true);
  end if;
  raise exception 'Invalid registration action';
end $$;
revoke all on function public.workspace_register_examples(jsonb) from public,anon;
grant execute on function public.workspace_register_examples(jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
