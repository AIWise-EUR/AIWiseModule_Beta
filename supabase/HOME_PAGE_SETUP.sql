-- The home page of the module (common/lobby.html) becomes Common content: chapter 'home'.
-- Run after the two Edge Functions are deployed (see HOME_PAGE_SETUP.md), and before
-- WORDING_SETUP.sql and ARRANGEMENTS_SETUP.sql are run again. Safe to run again.
-- Adds two source rows. No approval, release or existing content changes.
begin;
alter table public.workspace_content_sources
 drop constraint if exists workspace_content_sources_chapter_check,
 add constraint workspace_content_sources_chapter_check
  check ((course='common' and chapter in ('c1','c2','c3','map','home')) or (course<>'common' and chapter in ('c2','c3')));
-- A comment can be addressed to an item on the home page.
alter table public.workspace_beta_memos
 drop constraint if exists beta_memo_studio_address,
 add constraint beta_memo_studio_address check (
 (content_course is null and content_chapter is null and content_locale is null and item_key is null) or
 (content_course is not null and content_chapter is not null and content_locale is not null and item_key is not null
 and content_course ~ '^[a-z][a-z0-9-]{0,39}$' and content_chapter in ('c1','c2','c3','map','home')
 and content_locale in ('en','nl') and length(item_key) between 1 and 160 and item_key like content_chapter||'.%')
 );
-- The text of common/lobby.html as it is deployed. Dutch is the page's own Dutch
-- (common/lobby-language.js): four descriptions, the rest English.
insert into public.workspace_content_sources(course,chapter,locale,slots) values
('common','home','en',$home${
 "home.block-0": {
  "Heading 1": "AI-Wise Module",
  "Text 1": "\n        Use GenAI in a course-aligned and academically responsible way —\n        supporting your thinking and writing process through ",
  "Text 2": ".\n      "
 },
 "home.block-1": {
  "Text 1": "Not sure where to start? Watch our quick tutorial"
 },
 "home.block-2": {
  "Text 1": "Where would you like to start?"
 },
 "home.block-3": {
  "Text 1": "External e-module",
  "Text 2": "A Student's Guide to Generative AI",
  "Text 3": "\n            A broader introductory module on responsible GenAI use in academic contexts.\n            Builds a general foundation before ",
  "Text 4": " specific orientation.\n          ",
  "Text 5": "Erasmus University Library & Community for Learning & Innovation",
  "Text 6": "Open module ↗"
 },
 "home.block-4": {
  "Text 1": "AI-Wise Module",
  "Text 2": "AI Orientation",
  "Text 3": "\n            Explore how GenAI is positioned within ",
  "Text 4": ", what it is useful for,\n            and how to use it responsibly within this module.\n          ",
  "Text 5": "Developed for university students, Erasmus University Rotterdam",
  "Text 6": "Start orientation →"
 },
 "home.block-5": {
  "Text 1": "GenAI in ",
  "Text 2": "Apply it to your writing now",
  "Text 3": "\n            Use the Diagnostic Questionnaire to identify the most relevant step\n            for your current stage and get directly to work.\n          ",
  "Text 4": "Includes Diagnostic Questionnaire and Activity Modules 1–7",
  "Text 5": "Go to questionnaire →"
 },
 "home.block-6": {
  "Heading 1": "Check the guided video to learn about AI-Wise Module"
 },
 "home.block-7": {
  "Text 1": "\n        Your browser doesn't support the video tag.\n      "
 },
 "home.block-8": {
  "Text 1": "Last updated: August 26, 2026"
 },
 "home.block-9": {
  "Text 1": "Community for Learning & Innovation",
  "Text 2": "Erasmus University Rotterdam"
 },
 "home.extra-0": {
  "Text 1": "▶"
 },
 "home.extra-1": {
  "Text 1": "↓"
 },
 "home.extra-2": {
  "Page title 1": "AI-Wise · Erasmus University Rotterdam"
 },
 "home.extra-3": {
  "alt 1": "Erasmus University Rotterdam"
 },
 "home.extra-4": {
  "aria-label 1": "Tutorial video link"
 },
 "home.extra-5": {
  "aria-label 1": "AI-Wise guide video"
 }
}$home$::jsonb),
('common','home','nl',$home${
 "home.block-0": {
  "Heading 1": "AI-Wise Module",
  "Text 1": "Gebruik GenAI op een manier die aansluit bij je vak en academisch verantwoord is — ter ondersteuning van je denk- en schrijfproces binnen ",
  "Text 2": "."
 },
 "home.block-1": {
  "Text 1": "Not sure where to start? Watch our quick tutorial"
 },
 "home.block-2": {
  "Text 1": "Where would you like to start?"
 },
 "home.block-3": {
  "Text 1": "External e-module",
  "Text 2": "A Student's Guide to Generative AI",
  "Text 3": "Een brede introductie tot verantwoord gebruik van GenAI in een academische context. Leg een algemene basis voordat je begint met de vakspecifieke oriëntatie voor ",
  "Text 4": ".",
  "Text 5": "Erasmus University Library & Community for Learning & Innovation",
  "Text 6": "Open module ↗"
 },
 "home.block-4": {
  "Text 1": "AI-Wise Module",
  "Text 2": "AI Orientation",
  "Text 3": "Ontdek welke rol GenAI speelt binnen ",
  "Text 4": ", waarvoor het nuttig is en hoe je het verantwoord kunt gebruiken binnen deze module.",
  "Text 5": "Developed for university students, Erasmus University Rotterdam",
  "Text 6": "Start orientation →"
 },
 "home.block-5": {
  "Text 1": "GenAI in ",
  "Text 2": "Apply it to your writing now",
  "Text 3": "Gebruik de diagnostische vragenlijst om te bepalen welke stap het beste past bij waar je nu bent in je schrijfproces, en ga direct aan de slag.",
  "Text 4": "Includes Diagnostic Questionnaire and Activity Modules 1–7",
  "Text 5": "Go to questionnaire →"
 },
 "home.block-6": {
  "Heading 1": "Check the guided video to learn about AI-Wise Module"
 },
 "home.block-7": {
  "Text 1": "\n        Your browser doesn't support the video tag.\n      "
 },
 "home.block-8": {
  "Text 1": "Last updated: August 26, 2026"
 },
 "home.block-9": {
  "Text 1": "Community for Learning & Innovation",
  "Text 2": "Erasmus University Rotterdam"
 },
 "home.extra-0": {
  "Text 1": "▶"
 },
 "home.extra-1": {
  "Text 1": "↓"
 },
 "home.extra-2": {
  "Page title 1": "AI-Wise · Erasmus University Rotterdam"
 },
 "home.extra-3": {
  "alt 1": "Erasmus University Rotterdam"
 },
 "home.extra-4": {
  "aria-label 1": "Tutorial video link"
 },
 "home.extra-5": {
  "aria-label 1": "AI-Wise guide video"
 }
}$home$::jsonb)
on conflict(course,chapter,locale) do nothing;
-- A release also writes the module's first page: lobby.html and lobby-language.js, both or neither.
-- The body is the one in PUBLISH_BASED_VERSIONS_SETUP.sql with the two names and the count added.
create or replace function public.workspace_store_release_candidate(p_id uuid,p_author uuid,p_source text,p_target text,p_files jsonb,p_content jsonb,p_fingerprint text) returns uuid
language plpgsql security invoker set search_path='' as $$
declare old public.workspace_releases; latest jsonb; k text; val jsonb; manifest jsonb;
begin
 if not exists(select 1 from public.workspace_members where user_id=p_author and active and role='admin') then raise exception 'Administrator required' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('beta-publish-cycle',0));
 select * into old from public.workspace_releases where id=p_id;
 if found then
  if old.author_id<>p_author or old.candidate_fingerprint is distinct from p_fingerprint then raise exception 'Release identity changed';end if;return p_id;
 end if;
 latest:=public.workspace_release_candidate();
 if p_fingerprint is distinct from latest->>'fingerprint' or p_content is distinct from latest->'content' then raise exception 'approved_content_changed' using errcode='40001';end if;
 if p_files is null or jsonb_typeof(p_files)<>'object' or octet_length(p_files::text)>4000000 then raise exception 'Invalid release files';end if;
 for k,val in select * from jsonb_each(p_files) loop
  if k not in ('aiwise-c1-final.html','aiwise-c2-final.html','aiwise-c3-final.html','aiwise-c1-anatomy-2d.html','published-content.json','published-content.js','published-common-content.js','published-course-loader.js','published-content-language.js','published-ui-effects.js','published-feedback-widget.js','lobby.html','lobby-language.js') or jsonb_typeof(val)<>'string' then raise exception 'Unsupported release file';end if;
 end loop;
 if (select count(*) from jsonb_object_keys(p_files))<>(case when p_files ? 'lobby.html' and p_files ? 'lobby-language.js' then 13 else 11 end) then raise exception 'Incomplete release';end if;
 manifest:=(p_files->>'published-content.json')::jsonb;
 if manifest->>'release_id' is distinct from p_id::text or manifest->>'version_id' is distinct from p_id::text or manifest->>'version_number' is not null or manifest->>'source_sha' is distinct from p_source or manifest->>'target_sha' is distinct from p_target or manifest->'content' is distinct from p_content then raise exception 'Invalid candidate manifest';end if;
 insert into public.workspace_releases(id,version_title,author_id,source_sha,target_sha,files,candidate_content,candidate_fingerprint) values(p_id,'Next release',p_author,p_source,p_target,p_files,p_content,p_fingerprint);return p_id;
end $$;
notify pgrst,'reload schema';
commit;
