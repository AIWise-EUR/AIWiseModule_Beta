-- Install after PAGE_VERSIONS, WORDING and the layout-aware aiwise-release worker.
begin;
alter table public.workspace_submissions add column if not exists editor_snapshot jsonb;
create table if not exists aiwise_private.reviewed_layouts (
 chapter text, locale text, request_id uuid not null references public.workspace_submissions,
 layout jsonb not null, primary key(chapter,locale)
);
alter table aiwise_private.reviewed_layouts enable row level security;
revoke all on aiwise_private.reviewed_layouts from public,anon,authenticated;

-- Match identity() in wording-options.js, including the editor's single-run and example keys.
create or replace function aiwise_private.editor_word_hash(k text,fields jsonb,slots jsonb)
returns text language sql immutable strict set search_path='' as $$
 with runs as (
  select f,n,case when f='' then slots->>split_part(k,'#',1) else slots->split_part(k,'#',1)->>f end v
  from jsonb_array_elements_text(fields) with ordinality a(f,n)
 )
 select encode(sha256(convert_to('['||to_jsonb(k)::text||',['||
   case when fields='[""]' then '"Text"' when fields='["bad","good"]' then ''
    else string_agg(to_jsonb(f)::text,',' order by n) end||'],['||
   string_agg(to_jsonb(case when fields='["bad","good"]' then v else regexp_replace(v,'^\s+|\s+$','','g') end)::text,',' order by n)
   ||']]','UTF8')),'hex') from runs having count(v)=count(*)
$$;
revoke all on function aiwise_private.editor_word_hash(text,jsonb,jsonb) from public,anon,authenticated;

-- Stage only immutable server records. The browser supplies the mapping of text runs,
-- never the replacement text, draft HTML or operation list.
create or replace function aiwise_private.editor_review(p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 ch text:=p->>'chapter'; loc text:=p->>'locale'; sc text:=p->>'scope'; act text:=p->>'action';
 pg jsonb; f jsonb; src record; draft jsonb; w record; fields jsonb; k text; slot text;
 path text[]; raw text; val text; i int; selected jsonb; plan jsonb:='[]'; part jsonb;
 prior aiwise_private.reviewed_layouts; layout jsonb; stamp text; rid uuid; ids jsonb:='[]';
 summary text; peer jsonb; peer_id uuid; preview jsonb:='[]'; known uuid; changes jsonb; first_dutch boolean;
begin
 if auth.uid() is null or public.workspace_role() is distinct from 'admin' then raise exception 'Administrator required' using errcode='42501'; end if;
 if act='status' then return '{"editor_review":1}'::jsonb; end if;
 if coalesce(act,'') not in ('preview','submit') or coalesce(ch,'') not in ('home','c1','c2','c3')
 or coalesce(loc,'') not in ('en','nl') or sc is null or sc='common' or not exists(
 select from public.workspace_content_scopes where id=sc and not retired) then raise exception 'Invalid review scope';end if;
 perform pg_advisory_xact_lock(hashtextextended('editor-review:'||ch||loc,0));
 if exists(select from aiwise_private.wording_closings where version_id is null) then
  raise exception 'Finish or cancel the prepared release first.';end if;
 pg:=aiwise_private.page_version(jsonb_build_object('action','preview','scope',sc,'chapter',ch,'locale',loc));
 if pg->>'stale'='true' then raise exception 'The starred page uses an earlier source. Refresh and choose a current page.';end if;
 if pg->>'base_hash' is not null and pg->>'base_hash' is distinct from p->>'layout_hash' then
  raise exception 'Layout source changed. Refresh and compare the page again.';end if;
 select * into prior from aiwise_private.reviewed_layouts where chapter=ch and locale=loc;
 for src in select s.course,coalesce(b.slots,s.slots) as slots,b.submission_id
   from public.workspace_content_sources s left join public.workspace_beta_content b using(course,chapter,locale)
   where s.chapter=ch and s.locale=loc and s.course in ('common',sc) order by s.course loop
  f:=pg->'fields'->src.course;
  draft:=coalesce(f->'slots',src.slots);selected:='[]';layout:=null;
  if src.course='common' and pg?'id' and (jsonb_array_length(pg->'ops')>0 or prior.request_id is not null) then
   layout:=jsonb_build_object('ops',pg->'ops','base_hash',pg->'base_hash');
   if layout=prior.layout then layout:=null;end if;
  end if;
  for w in select t.item_key,t.base_hash,t.star,o.revision,r.words from aiwise_private.wording_items t
    join aiwise_private.wording_options o on o.id=t.star and o.item_id=t.id
    join aiwise_private.wording_revisions r on r.option_id=o.id and r.revision=o.revision
    where t.closed_in is null and t.chapter=ch and t.locale=loc and t.scope=src.course order by t.id loop
   k:=w.item_key;slot:=split_part(k,'#',1);fields:=p->'runs'->k->'fields';
   if p->'runs'->k->>'hash' is distinct from w.base_hash or jsonb_typeof(fields) is distinct from 'array'
     or jsonb_array_length(fields)<>jsonb_array_length(w.words) or slot not like ch||'.%'
     or (src.course='common' and (slot !~ '^(c[123]|home)[.]block-[0-9]+$' or fields->>0 is distinct from split_part(k,'#',2)))
     or (src.course<>'common' and fields not in ('["bad","good"]'::jsonb,'[""]'::jsonb))
     then raise exception 'Refresh the page and check the starred text for %',k; end if;
   if aiwise_private.editor_word_hash(k,fields,src.slots) is distinct from w.base_hash then
    raise exception 'Source changed. Compare the saved text for %',k;end if;
   for i in 0..jsonb_array_length(fields)-1 loop
    path:=array[slot];if fields->>i<>'' then path:=path||(fields->>i);end if;
    if jsonb_typeof(src.slots#>path) is distinct from 'string' or draft#>path is distinct from src.slots#>path then
     raise exception 'Conflicting text or chapter fields at %',k;end if;
    raw:=src.slots#>>path;
    val:=substring(raw from '^\s*')||btrim(w.words->>i)||substring(raw from '\s*$');
    draft:=jsonb_set(draft,path,to_jsonb(val),false);
   end loop;
   selected:=selected||jsonb_build_array(jsonb_build_object('key',k,'fields',fields,'hash',w.base_hash,'option',w.star,'revision',w.revision));
  end loop;
  -- Dutch examples can only be published from an approved copy. Seeded Dutch that nobody
  -- has edited is offered once as it stands; its first approval ends this.
  first_dutch:=loc='nl' and src.course<>'common' and src.submission_id is null and draft=src.slots and layout is null;
  if draft=src.slots and layout is null and not first_dutch then continue;end if;
  select coalesce(b.slots,s.slots),b.submission_id into peer,peer_id from public.workspace_content_sources s
   left join public.workspace_beta_content b using(course,chapter,locale)
   where s.course=src.course and s.chapter=ch and s.locale<>loc;
  select coalesce(jsonb_object_agg(key,value),'{}') into changes from jsonb_each(draft) where value is distinct from src.slots->key;
  part:=jsonb_build_object('course',src.course,'slots',draft,'base',src.slots,'release',src.submission_id,
    'peer',peer,'peer_id',peer_id,'maps',f->'maps','snapshot',jsonb_build_object(
    'words',selected,'page',pg->'id','layout',layout,'previous_layout',prior.request_id));
  plan:=plan||jsonb_build_array(part);
  preview:=preview||jsonb_build_array(jsonb_build_object('scope',src.course,'changes',changes,'layout',layout,'words',jsonb_array_length(selected),'first_dutch',first_dutch));
 end loop;
 stamp:=encode(sha256(convert_to(jsonb_build_array(ch,loc,sc,plan)::text,'UTF8')),'hex');
 if act='preview' then return jsonb_build_object('fingerprint',stamp,'requests',preview,'page',pg->'name');end if;
 if p->>'fingerprint' is distinct from stamp or plan='[]'::jsonb then raise exception 'Selection changed. Reopen review.' using errcode='40001';end if;
 summary:=btrim(p->>'summary');
 if coalesce(length(summary),0) not between 1 and 1000 then raise exception 'Add a short review summary.';end if;
 for part in select value from jsonb_array_elements(plan) loop
  select id into known from public.workspace_submissions where course=part->>'course' and chapter=ch and locale=loc and status='pending'
    and editor_snapshot=part->'snapshot' and slots=part->'slots' and base_slots=part->'base' and base_release is not distinct from (part->>'release')::uuid limit 1;
  if known is not null then ids:=ids||jsonb_build_array(known);continue;end if;
  peer_id:=case when loc='nl' then (part->>'peer_id')::uuid end;
  if part->'maps' is not null and part->'maps' not in ('null'::jsonb,'{}'::jsonb) and part->'peer'<>'null'::jsonb
   and aiwise_private.layout_project(part->'base',part->'slots',part->'peer',part->'maps')<>part->'peer' then
   rid:=aiwise_private.submit_layout_content(gen_random_uuid(),part->>'course',ch,part->'slots',part->'base',(part->>'release')::uuid,
    now(),summary,loc,peer_id,jsonb_build_object('version',1,'peer_base',part->'peer','peer_release',part->'peer_id','maps',part->'maps'));
  else
   rid:=aiwise_private.submit_localized_content(gen_random_uuid(),part->>'course',ch,part->'slots',part->'base',(part->>'release')::uuid,now(),summary,loc,peer_id);
  end if;
  update public.workspace_submissions set editor_snapshot=part->'snapshot' where id=rid;
  ids:=ids||jsonb_build_array(rid);
 end loop;
 return jsonb_build_object('ids',ids);
end$$;
revoke all on function aiwise_private.editor_review(jsonb) from public,anon,authenticated;
grant execute on function aiwise_private.editor_review(jsonb) to authenticated;
create or replace function public.workspace_editor_review(p jsonb) returns jsonb language sql security invoker set search_path=''
 as $$select aiwise_private.editor_review(p)$$;
revoke all on function public.workspace_editor_review(jsonb) from public,anon;
grant execute on function public.workspace_editor_review(jsonb) to authenticated;

-- Layout-only requests must also create a Beta row (including first Dutch approval).
do $$
declare d text:=pg_get_functiondef('aiwise_private.apply_content_approval_single(uuid,integer,uuid,jsonb,jsonb,jsonb,text)'::regprocedure);
begin
 if position('editor_snapshot' in d)=0 then
  if position('if not unchanged then' in d)=0 then raise exception 'Check the installed approval function';end if;
  execute replace(d,'if not unchanged then',
   'if r.editor_snapshot->>''layout'' is not null then unchanged:=false;end if; if not unchanged then');
 end if;
end$$;

-- A first Dutch approval with unchanged wording must also create its Beta row. Without it
-- the request would read as approved while the release still has no Dutch copy to publish.
do $$
declare d text:=pg_get_functiondef('aiwise_private.apply_content_approval_single(uuid,integer,uuid,jsonb,jsonb,jsonb,text)'::regprocedure);
begin
 if position('first Dutch copy' in d)=0 then
  if position('if not unchanged then' in d)=0 then raise exception 'Check the installed approval function';end if;
  execute replace(d,'if not unchanged then',
   'if r.locale=''nl'' and r.course<>''common'' and p_expected_release is null then unchanged:=false;/* first Dutch copy */end if; if not unchanged then');
 end if;
end$$;

create or replace function aiwise_private.accept_editor_layout() returns trigger language plpgsql security definer set search_path='' as $$
declare previous uuid; entry jsonb; revised text;
begin
 if old.status<>'pending' or new.status<>'approved' or old.editor_snapshot is null then return new;end if;
 -- Keep the team's options editable against the new approved text. Never change a later star.
 for entry in select value from jsonb_array_elements(old.editor_snapshot->'words') loop
  revised:=aiwise_private.editor_word_hash(entry->>'key',entry->'fields',new.approval_result->'slots');
  if revised is not null and revised<>entry->>'hash' then
   update aiwise_private.wording_items set base_hash=revised where closed_in is null and chapter=new.chapter
    and locale=new.locale and scope=new.course and item_key=entry->>'key' and base_hash=entry->>'hash';
  end if;
 end loop;
 if old.editor_snapshot->>'layout' is not null then
  if new.approval_result is null or new.approval_result->>'no_op' is distinct from 'false' then
    raise exception 'Review the page layout in Control Tower first.';end if;
  select request_id into previous from aiwise_private.reviewed_layouts where chapter=new.chapter and locale=new.locale for update;
  if previous is distinct from (old.editor_snapshot->>'previous_layout')::uuid then
    raise exception 'Another layout was approved. Resubmit from the editor.';end if;
  insert into aiwise_private.reviewed_layouts values(new.chapter,new.locale,new.id,old.editor_snapshot->'layout')
   on conflict(chapter,locale) do update set request_id=excluded.request_id,layout=excluded.layout;
 end if;
 return new;
end$$;
revoke all on function aiwise_private.accept_editor_layout() from public,anon,authenticated;
drop trigger if exists editor_layout_approval on public.workspace_submissions;
create trigger editor_layout_approval after update of status on public.workspace_submissions
 for each row execute function aiwise_private.accept_editor_layout();

-- Include only approved operations. No author, request summary or private drafts in the public bundle.
do $$begin
 if to_regprocedure('aiwise_private.beta_before_layouts()') is null then
  alter function aiwise_private.unstaged_beta_copy() rename to beta_before_layouts;
 end if;
end$$;
create or replace function aiwise_private.unstaged_beta_copy() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(case when l.request_id is not null and jsonb_array_length(l.layout->'ops')>0
  then v||jsonb_build_object('page_layout',l.layout) else v end order by n),'[]')
 from jsonb_array_elements(aiwise_private.beta_before_layouts()) with ordinality a(v,n)
 left join aiwise_private.reviewed_layouts l on v->>'course'='common' and l.chapter=v->>'chapter' and l.locale=v->>'locale'
$$;
revoke all on function aiwise_private.unstaged_beta_copy() from public,anon,authenticated;
grant execute on function aiwise_private.unstaged_beta_copy() to service_role;

-- Compare layout as its own checklist item without changing any source slot schema.
create or replace function aiwise_private.review_row(v jsonb) returns jsonb language sql immutable strict set search_path='' as $$
 select case when v?'page_layout' then jsonb_set(v,'{slots}',(v->'slots')||jsonb_build_object((v->>'chapter')||'.page_layout',v->'page_layout')) else v end
$$;
revoke all on function aiwise_private.review_row(jsonb) from public,anon,authenticated;
do $$
declare d text:=pg_get_functiondef('aiwise_private.beta_review_context(uuid)'::regprocedure);
begin
 if position('aiwise_private.review_row' in d)=0 then
  if position('a.v new_row,b.v old_row' in d)=0 then raise exception 'Check the installed Beta review function';end if;
  execute replace(d,'a.v new_row,b.v old_row','aiwise_private.review_row(a.v) new_row,aiwise_private.review_row(b.v) old_row');
 end if;
end$$;
-- Retire direct wording staging. Existing pending choices can still be cancelled or finished.
create or replace function aiwise_private.require_editor_review() returns trigger language plpgsql set search_path='' as $$
begin raise exception 'Submit starred changes through the editor and approve them in Control Tower.';end$$;
revoke all on function aiwise_private.require_editor_review() from public,anon,authenticated;
drop trigger if exists require_editor_review on aiwise_private.wording_closings;
create trigger require_editor_review before insert on aiwise_private.wording_closings for each row execute function aiwise_private.require_editor_review();
notify pgrst,'reload schema';
commit;
