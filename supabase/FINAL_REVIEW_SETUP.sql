-- Run after EDITOR_REVIEW_SETUP.sql. Existing requests and draft formats stay intact.
begin;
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
create or replace function public.workspace_final_review(p jsonb) returns jsonb
language sql security invoker set search_path='' as $$select aiwise_private.final_review(p)$$;
revoke all on function aiwise_private.final_review(jsonb),public.workspace_final_review(jsonb) from public,anon,authenticated;
grant execute on function aiwise_private.final_review(jsonb),public.workspace_final_review(jsonb) to authenticated;

-- Enforce the same checklist for older clients, inside the release transaction.
create or replace function aiwise_private.require_final_checks() returns trigger
language plpgsql security definer set search_path='' as $$
declare ctx jsonb;
begin
  if not exists(select from public.workspace_releases where id=new.id and status='prepared') then return new; end if;
  ctx:=aiwise_private.beta_review_context(null);
  if new.content is distinct from ctx->'current_content' or exists(
    select from jsonb_array_elements(ctx->'changes') d where not exists(
      select from jsonb_array_elements(ctx->'checks') c where c->>'reviewed'='true'
      and c->>'course'=d->>'course' and c->>'chapter'=d->>'chapter'
      and c->>'locale'=d->>'locale' and c->>'item_key'=d->>'key'
    )
  ) then raise exception 'Review every change before publishing.' using errcode='40001';end if;
  return new;
end $$;
revoke all on function aiwise_private.require_final_checks() from public,anon,authenticated;
drop trigger if exists require_final_checks on public.workspace_beta_versions;
create trigger require_final_checks before insert on public.workspace_beta_versions
for each row execute function aiwise_private.require_final_checks();
commit;
