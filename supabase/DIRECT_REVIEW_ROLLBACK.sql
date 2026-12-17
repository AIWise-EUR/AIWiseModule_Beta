-- Restore the previous approval path without changing any approved history.
begin;
set local lock_timeout='5s';
lock table public.workspace_submissions in share row exclusive mode;
do $guard$
begin
 if (select md5(replace(prosrc,chr(13),'')) from pg_proc where oid='aiwise_private.final_review(jsonb)'::regprocedure)
     not in ('65f4cc4a543119d86f73fa1c9b421676','c579a905ceeeaf407565a84da7f73136') then
  raise exception 'Review code changed since installation. Check before rollback.';
 end if;
end $guard$;
create or replace function aiwise_private.final_review(p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  review jsonb; submitted jsonb; item jsonb; req uuid; ctx jsonb; projection jsonb;
  existing uuid[]; original jsonb; changed jsonb; rows jsonb := '[]';
  ch text := p->>'chapter'; loc text := p->>'locale'; sc text; lang text;
begin
  if auth.uid() is null or public.workspace_role() is distinct from 'admin' then
    raise exception 'Administrator required' using errcode='42501';
  end if;
  if p->>'action'='status' then
    perform aiwise_private.editor_review('{"action":"status"}');
    return '{"final_review":1}'::jsonb;
  end if;
  if coalesce(p->>'action','') not in ('preview','stage') then raise exception 'Invalid review action'; end if;
  review := aiwise_private.editor_review(p || '{"action":"preview"}'::jsonb);
  if p->>'action'='preview' then
    for item in select value from jsonb_array_elements(review->'requests') loop
      select coalesce(b.slots,s.slots) into original from public.workspace_content_sources s
        left join public.workspace_beta_content b using(course,chapter,locale)
        where s.course=item->>'scope' and s.chapter=ch and s.locale=loc;
      select jsonb_object_agg(key,value) into changed from jsonb_each(original) where (item->'changes') ? key;
      rows := rows || jsonb_build_array(item || jsonb_build_object('before',changed));
    end loop;
    return jsonb_set(review,'{requests}',rows);
  end if;
  -- Lock both language baselines in the same order as layout approval.
  for sc in select value->>'scope' from jsonb_array_elements(review->'requests') order by 1 loop
    foreach lang in array array['en','nl'] loop
      perform pg_advisory_xact_lock(hashtextextended('aiwise-beta:'||sc||':'||ch||':'||lang,0));
    end loop;
  end loop;
  select array_agg(id) into existing from public.workspace_submissions
    where status='pending' and chapter=ch and locale=loc and course in ('common',p->>'scope');
  -- The original submission function reconstructs and validates the selection again.
  submitted := aiwise_private.editor_review(p || '{"action":"submit"}'::jsonb);
  for req in select value::uuid from jsonb_array_elements_text(submitted->'ids') loop
    if req=any(existing) then
      raise exception 'This exact selection is already awaiting review. Resolve the previous request first.';
    end if;
    ctx := public.workspace_prepare_content_approval(req,1);
    if ctx->'latest' is distinct from ctx->'base' then raise exception 'Content changed. Reopen review.'; end if;
    if ctx->>'layout' is not null then
      projection := aiwise_private.layout_project(ctx->'base',ctx->'draft',ctx#>'{layout,peer_base}',ctx#>'{layout,maps}');
      perform aiwise_private.apply_layout_approval(req,1,(ctx->>'release')::uuid,ctx->'latest','[]',ctx->'draft',p->>'summary',projection);
    else
      perform public.workspace_apply_content_approval(req,1,(ctx->>'release')::uuid,ctx->'latest','[]',ctx->'draft',p->>'summary');
    end if;
  end loop;
  return submitted;
end $$;
grant execute on function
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
 to authenticated;

alter table public.workspace_submissions drop constraint if exists editor_no_pending;
drop trigger if exists editor_layout_approval on public.workspace_submissions;

create trigger editor_layout_approval after update of status on public.workspace_submissions
 for each row execute function aiwise_private.accept_editor_layout();
notify pgrst, 'reload schema';
commit;
