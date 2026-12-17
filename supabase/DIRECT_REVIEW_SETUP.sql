-- Owner migration after FINAL_REVIEW_SETUP.sql. Run this entire file together.
begin;
set local lock_timeout='5s';
lock table public.workspace_submissions in share row exclusive mode;
do $guard$
begin
 if exists(select from public.workspace_submissions where status='pending')
    or exists(select from aiwise_private.wording_closings where version_id is null) then
   raise exception 'Pending reviews or a prepared wording release exist. Stop and reconcile them first.';
 end if;
 if not exists(select from pg_trigger where tgrelid='public.workspace_beta_versions'::regclass
     and tgname='require_final_checks' and tgenabled in ('O','A')) then
   raise exception 'Final review checklist missing or disabled.';
 end if;
 if (select md5(replace(prosrc,chr(13),'')) from pg_proc where oid='aiwise_private.final_review(jsonb)'::regprocedure)
    not in ('65f4cc4a543119d86f73fa1c9b421676','c579a905ceeeaf407565a84da7f73136') or
    (select md5(replace(prosrc,chr(13),'')) from pg_proc where oid='aiwise_private.editor_review(jsonb)'::regprocedure)
    <> '4987182754a7999b8b35ff4289056f79' then
   raise exception 'Unexpected review definitions. Check the installed versions before proceeding.';
 end if;
end $guard$;

-- Preserve table IDs, foreign keys, attribution and the Beta sync queue.
-- These routines remain available to the owner for rollback and older internal
-- release code. Browsers cannot start or decide a separate submission.
revoke execute on function
 aiwise_private.apply_content_approval(uuid,integer,uuid,jsonb,jsonb,jsonb,text),
 aiwise_private.apply_layout_approval(uuid,integer,uuid,jsonb,jsonb,jsonb,text,jsonb),
 aiwise_private.decide_localized_content(uuid,integer,text,text),
 aiwise_private.editor_review(jsonb),
 aiwise_private.prepare_content_approval(uuid,integer),
 aiwise_private.submit_layout_content(uuid,text,text,jsonb,jsonb,uuid,timestamp with time zone,text,text,uuid,jsonb),
 aiwise_private.submit_localized_content(uuid,text,text,jsonb,jsonb,uuid,timestamp with time zone,text,text,uuid),
 public.workspace_apply_content_approval(uuid,integer,uuid,jsonb,jsonb,jsonb,text),
 public.workspace_apply_layout_approval(uuid,integer,uuid,jsonb,jsonb,jsonb,text,jsonb),
 public.workspace_decide_content(uuid,integer,text,text),
 public.workspace_editor_review(jsonb),
 public.workspace_prepare_content_approval(uuid,integer),
 public.workspace_submit_content(uuid,text,text,jsonb,jsonb,uuid,timestamp with time zone,text),
 public.workspace_submit_layout_content(uuid,text,text,jsonb,jsonb,uuid,timestamp with time zone,text,text,uuid,jsonb),
 public.workspace_submit_localized_content(uuid,text,text,jsonb,jsonb,uuid,timestamp with time zone,text,text,uuid)
 from authenticated;

-- Fence off an old client already executing when the migration acquires the lock.
alter table public.workspace_submissions drop constraint if exists editor_no_pending;
alter table public.workspace_submissions add constraint editor_no_pending check (status <> 'pending');
drop trigger if exists editor_layout_approval on public.workspace_submissions;

create or replace function aiwise_private.final_review(p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 ch text:=p->>'chapter'; loc text:=p->>'locale'; sc text:=p->>'scope'; act text:=p->>'action';
 pg jsonb; f jsonb; src record; draft jsonb; w record; fields jsonb; k text; slot text;
 path text[]; raw text; val text; i int; selected jsonb; plan jsonb:='[]'; part jsonb;
 prior aiwise_private.reviewed_layouts; layout jsonb; stamp text; rid uuid; ids jsonb:='[]';
 summary text; peer jsonb; peer_id uuid; preview jsonb:='[]'; target text; baseline jsonb; snapshot jsonb; release_id uuid; reviewer text; result jsonb;
 projected jsonb; counterpart uuid; layout_plan_data jsonb; other_locale text; peer_row public.workspace_beta_content;
 entry jsonb; revised text; unchanged boolean; changes jsonb; first_dutch boolean;
begin
 if auth.uid() is null or public.workspace_role() is distinct from 'admin' then raise exception 'Administrator required' using errcode='42501'; end if;
 if act='status' then
  -- Detect a later legacy installer restoring an obsolete RPC grant.
  return jsonb_build_object('final_review',1,'direct_approval',case when exists(
    select from pg_catalog.pg_proc proc where proc.pronamespace in ('public'::regnamespace,'aiwise_private'::regnamespace)
      and proc.proname in (
        'apply_content_approval',
        'apply_layout_approval',
        'decide_localized_content',
        'editor_review',
        'prepare_content_approval',
        'submit_layout_content',
        'submit_localized_content',
        'workspace_apply_content_approval',
        'workspace_apply_layout_approval',
        'workspace_decide_content',
        'workspace_editor_review',
        'workspace_prepare_content_approval',
        'workspace_submit_content',
        'workspace_submit_layout_content',
        'workspace_submit_localized_content')
      and (has_function_privilege('authenticated',proc.oid,'execute')
           or has_function_privilege('anon',proc.oid,'execute'))
  ) then 0 else 1 end);
 end if;
 if coalesce(act,'') not in ('preview','stage') or coalesce(ch,'') not in ('home','c1','c2','c3')
 or coalesce(loc,'') not in ('en','nl') or sc is null or sc='common' or not exists(
 select from public.workspace_content_scopes where id=sc and not retired) then raise exception 'Invalid review scope';end if;
 perform pg_advisory_xact_lock(hashtextextended('editor-review:'||ch||loc,0));
 if exists(select from aiwise_private.wording_closings where version_id is null) then
  raise exception 'Finish or cancel the prepared release first.';end if;
 if act='stage' then
  perform pg_advisory_xact_lock(hashtextextended('beta-publish-cycle',0));
  for target in select unnest(array['common',sc]) order by 1 loop
   perform pg_advisory_xact_lock(hashtextextended('aiwise-beta:'||target||':'||ch||':en',0));
   perform pg_advisory_xact_lock(hashtextextended('aiwise-beta:'||target||':'||ch||':nl',0));
  end loop;
  -- Hold the choices used to validate the preview until both copies are written.
  perform 1 from aiwise_private.page_heads where chapter=ch and locale=loc for update;
  perform 1 from aiwise_private.wording_items where closed_in is null and chapter=ch
    and locale=loc and scope in ('common',sc) order by id for update;
  select coalesce(nullif(left(btrim(raw_user_meta_data->>'display_name'),80),''),'Administrator')
   into strict reviewer from auth.users where id=auth.uid();
 end if;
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
  preview:=preview||jsonb_build_array(jsonb_build_object('scope',src.course,'changes',changes,
    'before',(select jsonb_object_agg(key,value) from jsonb_each(src.slots) where changes ? key),'layout',layout,'words',jsonb_array_length(selected),'first_dutch',first_dutch));
 end loop;
 stamp:=encode(sha256(convert_to(jsonb_build_array(ch,loc,sc,plan)::text,'UTF8')),'hex');
 if act='preview' then return jsonb_build_object('fingerprint',stamp,'requests',preview,'page',pg->'name');end if;
 if p->>'fingerprint' is distinct from stamp or plan='[]'::jsonb then raise exception 'Selection changed. Reopen review.' using errcode='40001';end if;
 summary:=btrim(p->>'summary');
 if coalesce(length(summary),0) not between 1 and 1000 then raise exception 'Add a short review summary.';end if;
 for part in select value from jsonb_array_elements(plan) loop
  target:=part->>'course';
  baseline:=part->'base';
  draft:=part->'slots';
  snapshot:=part->'snapshot';
  release_id:=(part->>'release')::uuid;
  peer_id:=(part->>'peer_id')::uuid;
  peer:=part->'peer';
  other_locale:=case when loc='nl' then 'en' else 'nl' end;
  if octet_length(draft::text)>2000000 or public.workspace_valid_content(draft,baseline) is not true then
   raise exception 'Invalid preview content for %',target;
  end if;
  -- Preserve the canonical format and no-op checks of the previous merge.
  if aiwise_private.approval_merge(baseline,draft,baseline,'[]') is distinct from draft then
   raise exception 'Content changed. Refresh the editor and compare again.';
  end if;
  unchanged:=draft=aiwise_private.approval_merge(baseline,baseline,baseline,'[]')
    and snapshot->>'layout' is null and not(loc='nl' and target<>'common' and release_id is null)
    and not exists(select from public.workspace_beta_content where course=target and chapter=ch
      and locale=loc and (structure_only or layout_review_required));
  rid:=gen_random_uuid();
  counterpart:=null; layout_plan_data:=null;
  result:=jsonb_build_object('base_release',release_id,'base_slots',baseline,'slots',draft,
     'resolutions','[]'::jsonb,'no_op',unchanged);
  if part->'maps' is not null and part->'maps' not in ('null'::jsonb,'{}'::jsonb) and peer<>'null'::jsonb then
   projected:=aiwise_private.layout_project(baseline,draft,peer,part->'maps');
   if projected is distinct from peer then
    counterpart:=gen_random_uuid();
    layout_plan_data:=jsonb_build_object('version',1,'peer_base',peer,'peer_release',peer_id,'maps',part->'maps');
    if octet_length(layout_plan_data::text)>2500000 then raise exception 'Layout too large.';end if;
    result:=result||jsonb_build_object('layout_counterpart',counterpart,'layout_before',peer,'layout_after',projected);
   end if;
  end if;
  insert into public.workspace_submissions
   (id,client_id,course,chapter,author_id,author_name,summary,slots,base_slots,base_release,saved_at,locale,
    source_release,catalog_version,status,revision,reviewer_id,reviewer_name,decision_reason,decided_at,approval_result,editor_snapshot,layout_plan)
   values(rid,gen_random_uuid(),target,ch,auth.uid(),reviewer,summary,draft,baseline,release_id,now(),loc,
    case when loc='nl' then peer_id end,2,'approved',2,auth.uid(),reviewer,summary,now(),result,snapshot,layout_plan_data);
  if not unchanged then
   insert into public.workspace_beta_content(course,chapter,locale,submission_id,slots,source_release)
    values(target,ch,loc,rid,draft,case when loc='nl' then peer_id end)
    on conflict(course,chapter,locale) do update set submission_id=excluded.submission_id,
      slots=excluded.slots,source_release=excluded.source_release,approved_at=now();
  end if;
  -- Rebase only the reviewed wording. Keep stars and revision history intact.
  for entry in select value from jsonb_array_elements(snapshot->'words') loop
   revised:=aiwise_private.editor_word_hash(entry->>'key',entry->'fields',draft);
   if revised is not null and revised<>entry->>'hash' then
    update aiwise_private.wording_items set base_hash=revised where closed_in is null and chapter=ch
     and locale=loc and scope=target and item_key=entry->>'key' and base_hash=entry->>'hash';
   end if;
  end loop;
  if snapshot->>'layout' is not null then
   insert into aiwise_private.reviewed_layouts(chapter,locale,request_id,layout) values(ch,loc,rid,snapshot->'layout')
    on conflict(chapter,locale) do update set request_id=excluded.request_id,layout=excluded.layout;
  end if;
  if counterpart is not null then
   select * into peer_row from public.workspace_beta_content where course=target and chapter=ch and locale=other_locale;
   insert into public.workspace_submissions
    (id,client_id,course,chapter,author_id,author_name,summary,slots,base_slots,base_release,saved_at,locale,
     source_release,catalog_version,status,revision,reviewer_id,reviewer_name,decision_reason,decided_at,approval_result)
    values(counterpart,gen_random_uuid(),target,ch,auth.uid(),reviewer,'Shared layout synchronized from '||rid,
     projected,peer,peer_id,now(),other_locale,peer_row.source_release,2,'approved',2,auth.uid(),reviewer,summary,now(),
     jsonb_build_object('base_release',peer_id,'base_slots',peer,'slots',projected,'resolutions','[]'::jsonb,
       'no_op',false,'layout_origin',rid,'translation_required',true));
   insert into public.workspace_beta_content(course,chapter,locale,submission_id,slots,source_release,structure_only,layout_review_required)
    values(target,ch,other_locale,counterpart,projected,peer_row.source_release,coalesce(peer_row.structure_only,true),true)
    on conflict(course,chapter,locale) do update set submission_id=excluded.submission_id,slots=excluded.slots,
     source_release=excluded.source_release,structure_only=excluded.structure_only,layout_review_required=true,approved_at=now();
  end if;
  ids:=ids||jsonb_build_array(rid);
 end loop;
 return jsonb_build_object('ids',ids);
end $$;
notify pgrst, 'reload schema';
commit;
