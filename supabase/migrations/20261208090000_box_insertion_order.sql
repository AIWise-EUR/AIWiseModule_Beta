-- Run this complete migration in the Supabase SQL editor after bidirectional layout.
-- No existing drafts, releases, wording or approval records are rewritten.
begin;
create or replace function aiwise_private.box_group(b jsonb) returns jsonb
language sql immutable set search_path='' as $$
 select jsonb_build_array(b->'slot',b->'template',b->'anchor',coalesce(b->'example','0'))
$$;

-- C2 example boxes can also share a stable family and card across two new IDs.
create or replace function aiwise_private.box_family(b jsonb) returns jsonb
language sql immutable set search_path='' as $$
 select case when b->>'slot'='c2.examples' and b->>'template'='text' and b ? 'family' and b ? 'example'
 then jsonb_build_array(b->'family',b->'example') end
$$;

do $$begin
 if to_regprocedure('aiwise_private.approval_merge_values(jsonb,jsonb,jsonb,jsonb)') is null then
  alter function aiwise_private.approval_merge(jsonb,jsonb,jsonb,jsonb) rename to approval_merge_values;
 end if;
end$$;

create or replace function aiwise_private.approval_merge(b jsonb,m jsonb,l jsonb,resolutions jsonb)
returns jsonb language plpgsql immutable set search_path='' as $$
declare bb jsonb=coalesce(b#>'{_studio,boxes}','[]'); mb jsonb=coalesce(m#>'{_studio,boxes}','[]'); lb jsonb=coalesce(l#>'{_studio,boxes}','[]');
 value_choices jsonb; positions jsonb; merged jsonb; ordered jsonb; ids text[]; base_ids text[]; latest_ids text[];
 family_key jsonb; counterpart jsonb; mine_blank boolean; beta_blank boolean;
 base_order jsonb; draft_order jsonb; beta_order jsonb; mine_moved boolean; beta_moved boolean;
 item jsonb; g jsonb; anchor jsonb; left_side boolean; target text; choice jsonb; idx integer; last_idx integer; used integer=0; entry record;
begin
 if jsonb_typeof(resolutions) is distinct from 'array' or octet_length(resolutions::text)>2000000 then raise exception 'Invalid review choices.';end if;
 select coalesce(jsonb_agg(x) filter(where x->>'kind' is distinct from 'position'),'[]'),
        coalesce(jsonb_agg(x) filter(where x->>'kind'='position'),'[]') into value_choices,positions from jsonb_array_elements(resolutions) x;
 -- Canonicalize only unique independently added placements, retaining the approved ID.
 for entry in select x,n from jsonb_array_elements(mb) with ordinality t(x,n) where aiwise_private.box_family(x) is not null loop
  item=entry.x; family_key=aiwise_private.box_family(item);
  if exists(select 1 from jsonb_array_elements(bb) x where x->'id'=item->'id' or aiwise_private.box_family(x)=family_key)
   or exists(select 1 from jsonb_array_elements(lb) x where x->'id'=item->'id')
   or (select count(*) from jsonb_array_elements(mb) x where aiwise_private.box_family(x)=family_key)<>1
   or (select count(*) from jsonb_array_elements(lb) x where aiwise_private.box_family(x)=family_key)<>1 then continue;end if;
  select x into counterpart from jsonb_array_elements(lb) x where aiwise_private.box_family(x)=family_key;
  if exists(select 1 from jsonb_array_elements(bb||mb) x where x->'id'=counterpart->'id') then continue;end if;
  item=jsonb_set(item,'{id}',counterpart->'id');
  mb=jsonb_set(mb,array[(entry.n-1)::text],item);
  if item-'fields'=counterpart-'fields' then
   mine_blank=not jsonb_path_exists(item,'$.fields[*][*] ? (@.text != "")');
   beta_blank=not jsonb_path_exists(counterpart,'$.fields[*][*] ? (@.text != "")');
   if mine_blank<>beta_blank then
    value_choices=value_choices||jsonb_build_array(jsonb_build_object('kind','box','path',jsonb_build_array(item->'id'),'choice',case when beta_blank then 'draft' else 'beta' end));
   end if;
  end if;
 end loop;
 if m#>'{_studio,boxes}' is not null then m=jsonb_set(m,'{_studio,boxes}',mb);end if;
 select coalesce(jsonb_agg(x->'id'),'[]') into base_order from jsonb_array_elements(bb) x;
 select coalesce(jsonb_agg(x->'id'),'[]') into draft_order from jsonb_array_elements(mb) x;
 select coalesce(jsonb_agg(x->'id'),'[]') into beta_order from jsonb_array_elements(lb) x;
 mine_moved=aiwise_private.approval_reordered(base_order,draft_order);
 beta_moved=aiwise_private.approval_reordered(base_order,beta_order);
 if mine_moved<>beta_moved and base_order<>draft_order and base_order<>beta_order and draft_order<>beta_order then
  value_choices=value_choices||jsonb_build_array(jsonb_build_object('kind','order','path','["box-order"]'::jsonb,'choice',case when mine_moved then 'draft' else 'beta' end));
 end if;
 merged=aiwise_private.approval_merge_values(b,m,l,value_choices);
 ordered=coalesce(merged#>'{_studio,boxes}','[]');
 base_ids=array(select x->>'id' from jsonb_array_elements(bb) x);
 latest_ids=array(select x->>'id' from jsonb_array_elements(lb) x);
 if not exists(select 1 from jsonb_array_elements(mb) x where not(x->>'id'=any(base_ids||latest_ids))) then
  if positions<>'[]' then raise exception 'Unexpected position choice.';end if;
  return merged;
 end if;
 if array(select jsonb_build_array(x->'id',aiwise_private.box_group(x)) from jsonb_array_elements(bb) x)
    =array(select jsonb_build_array(x->'id',aiwise_private.box_group(x)) from jsonb_array_elements(lb) x) then
  if positions<>'[]' then raise exception 'Unexpected position choice.';end if;
  ids=array(select x->>'id' from jsonb_array_elements(mb||ordered) with ordinality t(x,n) group by x->>'id' order by min(n));
 else
  ids=array(select x->>'id' from jsonb_array_elements(ordered) x where x->>'id'=any(base_ids||latest_ids));
  for entry in select x,n from jsonb_array_elements(mb) with ordinality t(x,n) where not(x->>'id'=any(base_ids||latest_ids)) order by n loop
   item=entry.x; g=aiwise_private.box_group(item);
   select x,n<entry.n into anchor,left_side from jsonb_array_elements(mb) with ordinality t(x,n)
    where x->>'id'=any(base_ids) and aiwise_private.box_group(x)=g
    order by (n<entry.n) desc,abs(n-entry.n) limit 1;
   target=null;
   if anchor is not null and not exists(select 1 from jsonb_array_elements(lb) x where x->'id'=anchor->'id' and aiwise_private.box_group(x)=g) then
    select x into choice from jsonb_array_elements(positions) x where x->'path'=jsonb_build_array(item->'id');
    if choice is null or choice->>'choice' is distinct from 'position' or not(choice ? 'before') then raise exception 'Choose an available position in the original section.';end if;
    used=used+1;target=choice->>'before';
    if target is not null and not(target=any(latest_ids) and target=any(ids) and exists(select 1 from jsonb_array_elements(ordered) x where x->>'id'=target and aiwise_private.box_group(x)=g)) then raise exception 'Invalid replacement position.';end if;
   elsif anchor is not null then
    idx=array_position(ids,anchor->>'id');
    if idx is null or not exists(select 1 from jsonb_array_elements(ordered) x where x->'id'=anchor->'id' and aiwise_private.box_group(x)=g) then raise exception 'The chosen anchor is unavailable. Review the box choices.';end if;
    if left_side then
     select id into target from unnest(ids) with ordinality t(id,n) join jsonb_array_elements(ordered) x on x->>'id'=id
      where n>idx and id=any(base_ids) and aiwise_private.box_group(x)=g order by n limit 1;
    else target=anchor->>'id';end if;
   end if;
   idx=array_position(ids,target);
   if idx is null then
    select max(n) into last_idx from unnest(ids) with ordinality t(id,n) join jsonb_array_elements(ordered) x on x->>'id'=id where aiwise_private.box_group(x)=g;
    idx=coalesce(last_idx,cardinality(ids))+1;
   end if;
   ids=ids[1:idx-1]||array[item->>'id']||ids[idx:cardinality(ids)];
  end loop;
  if used<>jsonb_array_length(positions) then raise exception 'Unexpected position choice.';end if;
 end if;
 select coalesce(jsonb_agg(x order by n),'[]') into ordered from unnest(ids) with ordinality t(id,n) join jsonb_array_elements(ordered) x on x->>'id'=id;
 return jsonb_set(merged,'{_studio,boxes}',ordered);
end; $$;

-- During review only a request that exclusively inserts boxes may cross a newer shared layout.
-- Other snapshot changes keep the original bilingual review gate.
create or replace function aiwise_private.only_box_changes(old_copy jsonb,new_copy jsonb)
returns boolean language sql immutable set search_path='' as $$
 select old_copy-'_studio'=new_copy-'_studio'
 and coalesce(old_copy#>'{_studio,formats}','[]')=coalesce(new_copy#>'{_studio,formats}','[]')
 and not exists(select 1 from jsonb_array_elements(coalesce(old_copy#>'{_studio,boxes}','[]')) a
  join jsonb_array_elements(coalesce(new_copy#>'{_studio,boxes}','[]')) z on a->'id'=z->'id' where a->'fields'<>z->'fields')
$$;
create or replace function aiwise_private.can_rebase_boxes(base jsonb,draft jsonb,latest jsonb,old_peer jsonb,peer jsonb,maps jsonb)
returns boolean language sql immutable set search_path='' as $$
 with boxes as (select coalesce(base#>'{_studio,boxes}','[]') b,coalesce(draft#>'{_studio,boxes}','[]') d,
 coalesce(latest#>'{_studio,boxes}','[]') l,coalesce(peer#>'{_studio,boxes}','[]') p)
 select aiwise_private.only_box_changes(base,draft) and aiwise_private.only_box_changes(base,latest)
 and aiwise_private.only_box_changes(old_peer,peer) and jsonb_array_length(d)>jsonb_array_length(b)
 and b=coalesce((select jsonb_agg(x order by n) from jsonb_array_elements(d) with ordinality t(x,n) where exists(select 1 from jsonb_array_elements(b) a where a->'id'=x->'id')),'[]')
 and array(select x-'fields' from jsonb_array_elements(l) x)=array(select x-'fields' from jsonb_array_elements(p) x)
 and not exists(select 1 from jsonb_each(maps) e cross join lateral jsonb_array_elements(e.value) with ordinality t(x,n) where x<>to_jsonb(n-1))
 from boxes
$$;
revoke all on function aiwise_private.box_family(jsonb),aiwise_private.box_group(jsonb),aiwise_private.approval_merge(jsonb,jsonb,jsonb,jsonb),
 aiwise_private.only_box_changes(jsonb,jsonb),aiwise_private.can_rebase_boxes(jsonb,jsonb,jsonb,jsonb,jsonb,jsonb) from public,anon,authenticated;
create or replace function aiwise_private.prepare_content_approval(p_id uuid,p_revision integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.workspace_submissions; latest jsonb; current_release uuid; b jsonb; m jsonb; english_release uuid;
begin
 if public.workspace_role() is distinct from 'admin' then raise exception 'Administrator permission is required.' using errcode='42501'; end if;
 select * into r from public.workspace_submissions where id=p_id;
 if not found or r.status<>'pending' or r.revision is distinct from p_revision then raise exception 'This request already changed. Refresh before reviewing.'; end if;
 select coalesce(bc.slots,s.slots),bc.submission_id into latest,current_release from public.workspace_content_sources s
 left join public.workspace_beta_content bc on (bc.course,bc.chapter,bc.locale)=(s.course,s.chapter,s.locale)
 where (s.course,s.chapter,s.locale)=(r.course,r.chapter,r.locale);
 if latest is null or r.base_slots is null then raise exception 'Original comparison data is unavailable. Request revision.'; end if;
 if r.locale='nl' then
  select submission_id into english_release from public.workspace_beta_content where course=r.course and chapter=r.chapter and locale='en';
  if english_release is distinct from r.source_release and (r.layout_plan is null or not coalesce(aiwise_private.can_rebase_boxes(r.base_slots,r.slots,latest,r.layout_plan->'peer_base',
   (select slots from public.workspace_beta_content where course=r.course and chapter=r.chapter and locale='en'),r.layout_plan->'maps'),false)) then raise exception 'English source changed. Request a translation revision.'; end if;
 end if;
 b=r.base_slots; m=r.slots;
 if r.course='common' and r.catalog_version=1 then b=aiwise_private.normalize_common_copy(r.chapter,b); m=aiwise_private.normalize_common_copy(r.chapter,m); end if;
 return jsonb_build_object('base',b,'draft',m,'latest',latest,'release',current_release);
end; $$;
create or replace function aiwise_private.layout_context(p_id uuid,p_revision integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.workspace_submissions; context jsonb; peer jsonb; peer_release uuid; other_locale text;
begin
 context=aiwise_private.prepare_content_approval(p_id,p_revision);
 select * into r from public.workspace_submissions where id=p_id;
 if exists(select 1 from public.workspace_beta_content where course=r.course and chapter=r.chapter and locale=r.locale and (structure_only or layout_review_required)) then context=context||jsonb_build_object('language_review_required',true);end if;
 if r.layout_plan is null then return context;end if;
 other_locale=case when r.locale='en' then 'nl' else 'en' end;
 select coalesce(b.slots,s.slots),b.submission_id into peer,peer_release from public.workspace_content_sources s left join public.workspace_beta_content b using(course,chapter,locale)
 where s.course=r.course and s.chapter=r.chapter and s.locale=other_locale;
 if (peer is distinct from r.layout_plan->'peer_base' or peer_release is distinct from nullif(r.layout_plan->>'peer_release','')::uuid or context->'latest' is distinct from context->'base')
 and not coalesce(aiwise_private.can_rebase_boxes(context->'base',context->'draft',context->'latest',r.layout_plan->'peer_base',peer,r.layout_plan->'maps'),false)
 then raise exception 'One language changed after this layout draft was prepared. Reopen Studio and review the saved draft before submitting a new request. Both translations are preserved.'; end if;
 perform aiwise_private.layout_project(context->'base',context->'draft',peer,r.layout_plan->'maps');
 return context||jsonb_build_object('layout',r.layout_plan||jsonb_build_object('locale',other_locale,'peer_base',peer,'peer_release',peer_release));
end; $$;

create or replace function aiwise_private.apply_layout_approval(p_id uuid,p_revision integer,p_expected_release uuid,p_expected_slots jsonb,p_resolutions jsonb,p_result jsonb,p_reason text,p_peer_result jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare r public.workspace_submissions; context jsonb; projected jsonb; other_locale text; peer_id uuid:=gen_random_uuid(); reviewer text; peer_row public.workspace_beta_content;
begin
 if public.workspace_role() is distinct from 'admin' then raise exception 'Administrator permission is required.' using errcode='42501';end if;
 select * into r from public.workspace_submissions where id=p_id for update;
 if r.layout_plan is null then raise exception 'This request has no shared layout change.';end if;
 perform pg_advisory_xact_lock(hashtextextended('aiwise-beta:'||r.course||':'||r.chapter||':en',0));
 perform pg_advisory_xact_lock(hashtextextended('aiwise-beta:'||r.course||':'||r.chapter||':nl',0));
 context=aiwise_private.layout_context(p_id,p_revision);
 projected=aiwise_private.layout_project(context->'base',p_result,(context->'layout'->'peer_base'),r.layout_plan->'maps');
 if projected is distinct from p_peer_result then raise exception 'The other-language preview changed. Reload and review again.';end if;
 perform aiwise_private.apply_content_approval_single(p_id,p_revision,p_expected_release,p_expected_slots,p_resolutions,p_result,p_reason);
 if r.locale='nl' and r.source_release is distinct from (context#>>'{layout,peer_release}')::uuid then
  update public.workspace_beta_content set source_release=(context#>>'{layout,peer_release}')::uuid
   where course=r.course and chapter=r.chapter and locale=r.locale and submission_id=r.id;
 end if;
 if projected is distinct from (context->'layout'->'peer_base') then
  other_locale=case when r.locale='en' then 'nl' else 'en' end;
  select * into peer_row from public.workspace_beta_content where course=r.course and chapter=r.chapter and locale=other_locale;
  select reviewer_name into reviewer from public.workspace_submissions where id=p_id;
  insert into public.workspace_submissions(id,client_id,course,chapter,author_id,author_name,summary,slots,base_slots,base_release,saved_at,locale,source_release,catalog_version,status,revision,reviewer_id,reviewer_name,decision_reason,decided_at,approval_result)
  values(peer_id,gen_random_uuid(),r.course,r.chapter,auth.uid(),reviewer,'Shared layout synchronized from '||p_id,projected,(context->'layout'->'peer_base'),peer_row.submission_id,now(),other_locale,peer_row.source_release,2,'approved',2,auth.uid(),reviewer,p_reason,now(),
   jsonb_build_object('base_release',peer_row.submission_id,'base_slots',(context->'layout'->'peer_base'),'slots',projected,'resolutions','[]'::jsonb,'no_op',false,'layout_origin',p_id,'translation_required',true));
  insert into public.workspace_beta_content(course,chapter,locale,submission_id,slots,source_release,structure_only,layout_review_required)
  values(r.course,r.chapter,other_locale,peer_id,projected,peer_row.source_release,coalesce(peer_row.structure_only,true),true)
  on conflict(course,chapter,locale) do update set submission_id=excluded.submission_id,slots=excluded.slots,source_release=excluded.source_release,structure_only=excluded.structure_only,layout_review_required=true,approved_at=now();
  update public.workspace_submissions set approval_result=approval_result||jsonb_build_object('layout_counterpart',peer_id,'layout_before',(context->'layout'->'peer_base'),'layout_after',projected) where id=p_id;
 end if;
 return p_id;
end; $$;

commit;
