/* Disposable database: approvals accumulate; only Publish allocates a dated immutable version. */
const {PGlite}=require(process.env.PGLITE_MODULE||'@electric-sql/pglite');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
async function exercise(direct){
 const db=new PGlite();await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;
 create table auth.users(id uuid primary key,raw_user_meta_data jsonb default '{}',email text,email_confirmed_at timestamptz,created_at timestamptz default now(),deleted_at timestamptz,is_anonymous boolean default false);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema auth to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;`);
 const root=path.resolve(__dirname,'../..');for(const f of fs.readdirSync(path.join(root,'supabase/migrations')).filter(f=>f.endsWith('.sql')).sort())await db.exec(fs.readFileSync(path.join(root,'supabase/migrations',f),'utf8'));
 await require('./registered-examples.js')(db,root);
 const approval=(await db.query("select pg_get_functiondef('aiwise_private.approve_release(uuid)'::regprocedure) definition")).rows[0].definition;assert.match(approval,/delete from aiwise_private\.beta_draft_checks where updated_at <= stamp/i,'publication cleanup must include a cutoff predicate for safe-update protection');assert.doesNotMatch(approval,/delete from aiwise_private\.beta_draft_checks\s*;/i);
 const admin='11111111-1111-4111-8111-111111111111',member='22222222-2222-4222-8222-222222222222',legacy=crypto.randomUUID();
 for(const u of [admin,member])await db.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[u,u+'@example.test']);
 await db.query("insert into workspace_members(user_id,role,active) values($1,'admin',true),($2,'member',true)",[admin,member]);
 async function as(user,sql,args=[]){await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user||'']);await db.exec('set role '+(user?'authenticated':'anon'));return (await db.query(sql,args)).rows;}
 async function service(sql,args=[]){await db.exec('reset role;set role service_role');return (await db.query(sql,args)).rows;}
 const context=async()=>(await as(member,'select workspace_beta_review_context(null) c'))[0].c;
 const {buildRelease,readRegistry,SOURCE_FILES}=await import('../functions/aiwise-release/index.ts');const source=Object.fromEntries(SOURCE_FILES.map(f=>[f,fs.readFileSync(path.join(root,f),'utf8')]));
 for(const b of readRegistry(source['common/courses/registry.json']).bachelors)source[b.content]=fs.readFileSync(path.join(root,b.content),'utf8');
 const store='select workspace_store_release_candidate($1,$2,$3,$4,$5,$6,$7)';
 async function prepare(){const c=(await service('select workspace_release_candidate() c'))[0].c,id=crypto.randomUUID(),files=buildRelease(id,{id,number:null,content:c.content},'a'.repeat(40),'b'.repeat(40),source),args=[id,admin,'a'.repeat(40),'b'.repeat(40),files,c.content,c.fingerprint];await service(store,args);await service(store,args);return {id,args};}
 await db.exec('reset role;update aiwise_private.release_settings set enabled=true');
 for(const file of ['HOME_PAGE','WORDING','ARRANGEMENTS','CHAPTER_OPTIONS','PAGE_VERSIONS','EDITOR_REVIEW','EDITOR_REVIEW','FINAL_REVIEW','FINAL_REVIEW'])await db.exec(fs.readFileSync(path.join(root,'supabase',file+'_SETUP.sql'),'utf8'));
 const rpc=async(user,p,fn='workspace_wording_closing')=>(await as(user,'select '+fn+'($1) result',[p]))[0].result;
 const migrate=async file=>{await db.exec('reset role');await db.exec(fs.readFileSync(path.join(root,'supabase',file+'.sql'),'utf8'));};
 const install=()=>migrate('DIRECT_REVIEW_SETUP');
 const rollback=()=>migrate('DIRECT_REVIEW_ROLLBACK');
 if(direct){
  await install();await install();
  assert.equal((await rpc(admin,{action:'status'},'workspace_final_review')).direct_approval,1);
  await assert.rejects(()=>rpc(admin,{action:'submit'},'workspace_editor_review'),/permission denied/);
  await assert.rejects(()=>rpc(admin,{action:'submit'},'workspace_final_review'),/Invalid review scope/);
  await assert.rejects(()=>rpc(null,{action:'status'},'workspace_final_review'));
  await db.exec('reset role;grant execute on function public.workspace_editor_review(jsonb) to authenticated');
  assert.equal((await rpc(admin,{action:'status'},'workspace_final_review')).direct_approval,0);
  await install();
  await rollback();await rollback();
  assert.equal((await rpc(admin,{action:'status'},'workspace_editor_review')).editor_review,1);
  await install();
  await db.exec(`create function public.reject_pending() returns trigger language plpgsql as $$
   begin if new.status='pending' then raise exception 'Pending insert';end if;return new;end $$;
   create trigger no_pending before insert on public.workspace_submissions for each row execute function public.reject_pending();`);
 }
 const area={scope:'psychology',locale:'en'},review=()=>rpc(admin,{...area,action:'review'});
 const hashText=text=>require('node:crypto').createHash('sha256').update(JSON.stringify(['c2.block-0#Heading 1',['Heading 1'],[text.trim()]])).digest('hex');
 const original=(await context()).current_content.find(x=>x.course==='common'&&x.chapter==='c2'&&x.locale==='en');
 const key={chapter:'c2',locale:'en',scope:'common',item_key:'c2.block-0#Heading 1',block:'c2.block-0',base_hash:hashText(original.slots['c2.block-0']['Heading 1'])};
 const word=(user,p)=>rpc(user,{...key,...p},'workspace_wording');
 const {lease}=await word(member,{action:'acquire'});
 const row=await word(member,{action:'save',version:0,lease,request_id:crypto.randomUUID(),words:['Closing test']});
 const option=row.options[0].id;
 await assert.rejects(()=>rpc(member,{...area,action:'review'}));
 await assert.rejects(()=>rpc(null,{action:'archive'}));
 const page={chapter:'c2',locale:'en'},hash='e'.repeat(64);
 const layout=async p=>rpc(admin,{...page,...p},'workspace_page_versions');
 const ops=[{type:'off',target:'c2.block-0#Heading 1^0',how:'hidden'}];
 const id=crypto.randomUUID();
 await layout({action:'save',version:0,request_id:id,name:'Team',ops,base_hash:hash,fields:{}});
 await layout({action:'star',option_id:id,star_version:0,request_id:crypto.randomUUID()});
 const send=(p={},user=admin)=>rpc(user,{...page,...area,action:'preview',runs:{[key.item_key]:{hash:key.base_hash,fields:['Heading 1']}},layout_hash:hash,...p},direct?'workspace_final_review':'workspace_editor_review');
 await assert.rejects(()=>send({},member),/Administrator/);
 const old=await send();
 await word(member,{action:'star',version:1,option_id:option,request_id:crypto.randomUUID()});
 const submit=v=>send({action:direct?'stage':'submit',summary:'Review',fingerprint:v.fingerprint});
 await assert.rejects(()=>submit(old),/Selection changed/);
 const current=await send();
 assert.equal(current.requests[0].words,1);
 const submitted=await submit(current);
 if(!direct) assert.deepEqual(await submit(current),submitted);
 assert.equal(submitted.ids.length,1);
 const request=submitted.ids[0];
 const contents=async()=> (await context()).current_content.find(x=>x.course==='common'&&x.chapter==='c2'&&x.locale==='en');
 if(!direct) assert.ok(!(await contents()).page_layout);
 if(direct) key.base_hash=hashText('Closing test');
 await word(member,{action:'star',version:1,option_id:null,star_version:1,request_id:crypto.randomUUID()});
 if(direct){
  const [saved]=await as(admin,'select status,slots,approval_result from workspace_submissions where id=$1',[request]);
  assert.equal(saved.status,'approved');
  assert.equal(saved.slots['c2.block-0']['Heading 1'],'Closing test');
  assert.deepEqual(saved.slots,saved.approval_result.slots);
  await assert.rejects(()=>submit(current));
 }else{
 const c=(await as(admin,'select workspace_prepare_content_approval($1,1) v',[request]))[0].v;
 assert.equal(c.draft['c2.block-0']['Heading 1'],'Closing test');
 await as(admin,'select workspace_apply_content_approval($1,1,$2,$3,$4,$5,$6)',[request,c.release,c.latest,[],c.draft,'Reviewed']);
 }
 assert.deepEqual((await contents()).page_layout.ops,ops);
 assert.ok((await context()).changes.some(d=>d.key==='c2.page_layout'));
 const refreshed=await word(member,{action:'load',base_hash:hashText('Closing test')});
 assert.equal(refreshed.star,null);
 assert.equal(refreshed.options.length,1);
 assert.equal((await send()).requests.length,0);
 const bundle=await prepare();
 assert.deepEqual(JSON.parse(bundle.args[4]['published-content.json']).content.find(x=>x.page_layout).page_layout.ops,ops);
 // A layout-only approval must create a reviewable change even with identical slots.
 const homeId=crypto.randomUUID();
 const homeOps=[{type:'off',target:'home.block-0#Heading 1^0',how:'hidden'}];
 await layout({chapter:'home',action:'save',version:0,request_id:homeId,name:'Home layout',ops:homeOps,base_hash:hash,fields:{}});
 await layout({chapter:'home',action:'star',option_id:homeId,star_version:0,request_id:crypto.randomUUID()});
 const home={chapter:'home',scope:'general'};
 const reviewHome=await send(home);
 assert.equal(reviewHome.requests[0].words,0);
 const final=(p,user=admin)=>rpc(user,{...home,locale:'en',layout_hash:hash,runs:{},...p},'workspace_final_review');
 await assert.rejects(()=>final({action:'preview'},member),/Administrator/);
 const preview=await final({action:'preview'});
 assert.equal(preview.fingerprint,reviewHome.fingerprint);
 const stage={action:'stage',summary:'Review home',fingerprint:preview.fingerprint};
 await assert.rejects(()=>final({...stage,fingerprint:'stale'}),/Selection changed/);
 await final(stage);
 assert.deepEqual((await context()).current_content.find(x=>x.chapter==='home'&&x.locale==='en').page_layout.ops,homeOps);
 // Seeded Dutch that nobody edited: offered once, approved as it stands, then publishable.
 const general=async()=>(await context()).current_content.filter(x=>x.course==='general'&&x.locale==='nl').map(x=>x.chapter);
 const sendDutch=(p={})=>send({scope:'general',locale:'nl',runs:{},...p});
 assert.deepEqual(await general(),[]);
 assert.equal((await send({scope:'general',chapter:'c3',runs:{}})).requests.length,0,'unchanged English needs no approval');
 for(const chapter of ['c2','c3']){
  const first=await sendDutch({chapter});
  assert.deepEqual(first.requests.map(r=>[r.scope,r.first_dutch,r.words,r.changes]),[['general',true,0,{}]]);
  const input={scope:'general',chapter,locale:'nl',runs:{},layout_hash:hash};
  const dutchPreview=await final({...input,action:'preview'});
  assert.equal(dutchPreview.requests[0].first_dutch,true);
  if(direct||chapter==='c3'){
   await final({...input,action:'stage',summary:'First Dutch copy',fingerprint:dutchPreview.fingerprint});
   assert.equal((await sendDutch({chapter})).requests.length,0);
   continue;
  }
  const post=()=>sendDutch({chapter,action:'submit',summary:'First Dutch approval',fingerprint:first.fingerprint});
  const {ids:[id]}=await post();
  assert.deepEqual((await post()).ids,[id],'a repeated submission reuses the pending request');
  await assert.rejects(()=>final({...input,action:'stage',summary:'Pending copy',fingerprint:dutchPreview.fingerprint}),/already awaiting/);
  const seeded=(await as(admin,"select slots from workspace_content_sources where course='general' and chapter=$1 and locale='nl'",[chapter]))[0].slots;
  await assert.rejects(install,/Pending reviews/);
  await db.exec('rollback');
  const duplicate=(await as(admin,"select workspace_submit_localized_content($1,'general',$2,$3,$3,null,now(),'Duplicate','nl',null) id",[crypto.randomUUID(),chapter,seeded]))[0].id;
  const approve=async request=>{const v=(await as(admin,'select workspace_prepare_content_approval($1,1) v',[request]))[0].v;
   await as(admin,'select workspace_apply_content_approval($1,1,$2,$3,$4,$5,$6)',[request,v.release,v.latest,[],v.draft,'Reviewed']);
   return (await as(admin,'select approval_result r from workspace_submissions where id=$1',[request]))[0].r;};
  assert.equal((await approve(id)).no_op,false);
  assert.equal((await approve(duplicate)).no_op,true,'only the first approval writes a copy');
  const [copy]=(await as(admin,"select submission_id,slots from workspace_beta_content where course='general' and chapter=$1 and locale='nl'",[chapter]));
  assert.equal(copy.submission_id,id);
  assert.deepEqual(copy.slots,seeded);
  assert.equal((await sendDutch({chapter})).requests.length,0);
 }
 assert.deepEqual((await general()).sort(),['c2','c3']);
 const dutch=JSON.parse((await prepare()).args[4]['published-content.json']).content.filter(x=>x.course==='general'&&x.locale==='nl');
 assert.equal(dutch.length,2);
 assert.ok(dutch.every(x=>x.submission_id&&!x.fallback_locale));
 const ready=await prepare();
 const approve=()=>as(admin,'select workspace_approve_release($1)',[ready.id]);
 await assert.rejects(approve,/Review every change/);
 const check=await context();
 for(const d of check.changes)await as(admin,'select workspace_check_beta_draft_item($1,$2,$3,$4,true,null,$5)',[d.course,d.chapter,d.locale,d.key,check.fingerprint]);
 await approve();
 if(direct){
  // A Dutch C2 example added in the Editor also creates the matching English structure.
  const nl={scope:'dpas',chapter:'c2',locale:'nl',runs:{},layout_hash:hash};
  const [source]=await as(admin,"select slots from workspace_content_sources where course='dpas' and chapter='c2' and locale='nl'");
  const slots=structuredClone(source.slots), examples=slots['c2.examples'];
  const indexes=examples.map((_,i)=>i);
  examples.push({...examples[0],title:'Nieuw voorbeeld'});
  const maps={'c2.examples':[...indexes,null],'c2.sat_example':slots['c2.sat_example'].phases.map((_,i)=>i)};
  const nlPage=p=>layout({locale:'nl',...p});
  const version=await nlPage({action:'load'}), nlId=crypto.randomUUID();
  await nlPage({action:'save',name:'Extra example',request_id:nlId,version:version.version,
    fields:{dpas:{basis:version.bases.dpas,base:source.slots,slots,maps}}});
  await nlPage({action:'star',option_id:nlId,star_version:version.star_version,request_id:crypto.randomUUID()});
  const before=await final({...nl,action:'preview'});
  const stageNL={...nl,action:'stage',fingerprint:before.fingerprint,summary:'Layout test'};
  await assert.rejects(()=>final(stageNL,member),/Administrator/);
  const {ids:[origin]}=await final(stageNL);
  const [pair]=await as(admin,`select a.approval_result->>'layout_counterpart' peer,b.submission_id,
   b.layout_review_required,b.structure_only,b.slots from workspace_submissions a
   join workspace_beta_content b on b.course=a.course and b.chapter=a.chapter and b.locale='en' where a.id=$1`,[origin]);
  assert.equal(pair.peer,pair.submission_id);
  assert.ok(pair.layout_review_required && pair.structure_only);
  assert.equal(pair.slots['c2.examples'].length,examples.length);
  assert.equal((await as(admin,"select count(*) n from workspace_submissions where status='pending'"))[0].n,0);
  const count=async()=> (await as(admin,'select count(*) n from workspace_submissions'))[0].n;
  const size=await count();await rollback();await install();assert.equal(await count(),size);
 }
 console.log(direct?'PASS direct approval, recovery and publication':'PASS editor review, immutable submissions, approval and release manifest');
 await db.close();
}
exercise(false).then(()=>exercise(true)).catch(e=>{console.error(e.message,e.where,e.stack?.slice(0,520));process.exitCode=1;});
