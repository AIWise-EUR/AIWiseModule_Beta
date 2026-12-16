const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..');
const server=http.createServer((req,res)=>{
 let p=new URL(req.url,'http://localhost').pathname;if(p.endsWith('/'))p+='index.html';
 const file=path.join(root,p);if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
 try{res.setHeader('Content-Type',({'.svg':'image/svg+xml','.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json'})[path.extname(file)]||'application/octet-stream');res.end(fs.readFileSync(file));}catch{res.writeHead(404).end();}
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true});
const {PGlite}=require(process.env.PGLITE_MODULE||'@electric-sql/pglite');
 const db=new PGlite();
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;
 create table auth.users(id uuid primary key,raw_user_meta_data jsonb default '{}',email text,email_confirmed_at timestamptz,created_at timestamptz default now(),deleted_at timestamptz,is_anonymous boolean default false);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema auth to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;`);
 for(const f of fs.readdirSync(path.join(root,'supabase/migrations')).filter(f=>f.endsWith('.sql')).sort())await db.exec(fs.readFileSync(path.join(root,'supabase/migrations',f),'utf8'));
 const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222',pending='33333333-3333-4333-8333-333333333333';
 for(const id of [a,b,pending])await db.query("insert into auth.users(id,email_confirmed_at) values($1,now())",[id]);
 await db.query("insert into workspace_members(user_id,role,active) values($1,'admin',true),($2,'member',true)",[a,b]);
 async function as(user,query,args=[]){await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user||'']);await db.exec('set role '+(user?'authenticated':'anon'));return db.query(query,args);}
 await db.exec(fs.readFileSync(path.join(root,'supabase/WORDING_SETUP.sql'),'utf8'));
 await db.exec(fs.readFileSync(path.join(root,'supabase/CHAPTER_OPTIONS_SETUP.sql'),'utf8'));
 await db.exec('reset role');
 for(const file of ['ARRANGEMENTS','CHAPTER_OPTIONS','PAGE_VERSIONS'])
  await db.exec(fs.readFileSync(path.join(root,'supabase',file+'_SETUP.sql'),'utf8'));
 // The second profile stays an ordinary team member: decision 44 lets it save, load and star.
 const errors=[];
 let queue=Promise.resolve();
 function transaction(task){
  const next=queue.then(task);
  queue=next.catch(()=>{});
  return next;
 }
 async function visit(id){
  const page=await browser.newPage({viewport:{width:1340,height:850}});
  page.setDefaultTimeout(6500);
  page.on('pageerror',e=>{console.error(e);errors.push(e.message);});
  await page.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.pathname.startsWith('/rest/v1/')){
    const table=url.pathname.endsWith('workspace_content_sources')?'workspace_content_sources':'workspace_beta_content';
    const rows=await transaction(async()=>{
     await db.exec('reset role');
     return db.query('select * from '+table+' where course=$1 and locale=$2',[url.searchParams.get('course')?.slice(3),url.searchParams.get('locale')?.slice(3)]);
    });
    return route.fulfill({json:rows.rows});
   }
   if(url.origin!==origin)return route.abort();
   if(url.pathname==='/workspace/auth.js')return route.fulfill({contentType:'text/javascript',body:`
    window.AIWiseAuth={snapshot:()=>({status:'member',role:'admin',user:{id:'${id}',displayName:'Tester'}}),subscribe(f){f(this.snapshot())}};`});
   if(['/test-options','/test-wording'].includes(url.pathname)){
    try{
     const args=route.request().postDataJSON();
     const query=url.pathname==='/test-options'?'select workspace_page_versions($1) result':'select workspace_wording($1) result';
     const row=await transaction(()=>as(id,query,[args]));
     return route.fulfill({json:{data:row.rows[0].result}});
    }catch(e){console.log('RPC',e.message);return route.fulfill({json:{error:{message:e.message,code:e.code}}});}
   }
   if(url.pathname==='/workspace/supabase-connection.js')return route.fulfill({contentType:'text/javascript',body:`
    const chain=data=>new Proxy({then:f=>Promise.resolve({data,error:null}).then(f)},{get:(o,k)=>k==='then'?o.then:()=>chain(data)});
    window.AIWiseBackend={getClient:async()=>({from:()=>chain([]),rpc(name,args){
     if(name==='workspace_wording')return {abortSignal:signal=>fetch('/test-wording',{method:'POST',body:JSON.stringify(args.p_request),signal}).then(r=>r.json())};
     if(name==='workspace_page_versions')return {abortSignal:signal=>fetch('/test-options',{method:'POST',body:JSON.stringify(args.p),signal}).then(r=>r.json())};
     if(name==='workspace_studio_capabilities')return chain({blocks:1,sat_phases:1,example_boxes:1,bidirectional_layout:1});
     return chain(name==='workspace_role'?'admin':[]);
    }})};`});
   return route.continue();
  });
  await page.goto(origin+'/workspace/editor.html?page=c2&mode=edit');
  await page.waitForFunction(()=>window.AIWiseLab?.state.model?.chapter==='c2' && !document.querySelector('#lab-frame').hasAttribute('data-loading'));
  return page;
 }
 async function open(page,selector){
  if(selector==='#system-map') {
   await page.evaluate(()=>AIWiseFields.open('System map',{scope:'common',chapter:'map',lang:'en',course:AIWiseLab.state.course}));
  } else {
   const frame=page.frameLocator('#lab-frame');
   const node=selector==='#chapter-fields'?'#sideNav [data-copy-use="nav-c1"]':'[data-slot="c2.examples"] .carousel-card';
   await frame.locator(node).first().dblclick();
  }
  const f=page.frameLocator('#field-frame');
  const input=f.locator('.cs-fields input:not([type]),.cs-fields input[type=text],.cs-fields textarea').first();
  await input.waitFor();
  return {f,input,dialog:f.locator('#chapter-options'),team:f.locator('[data-chapter-open]')};
 }
 try{
  const one=await visit(a);
  const share=async(panel,title)=>{
   const {input,f,team,dialog}=panel;
   await input.fill(title);
   await team.click();
   await dialog.locator('[data-share]:enabled').waitFor();
   await dialog.locator('input').fill('First version');
   await dialog.locator('[data-share]').click();
   await dialog.locator('section [data-action=star]:enabled').first().click();
   await dialog.getByText('★ Team preview').waitFor();
   await dialog.locator('[data-close]').click();
  };
  const title='New team example';
  await share(await open(one,'#example-fields'),title);
  await one.click('#field-back');
  const two=await visit(b);
  assert.match(await two.frameLocator('#lab-frame').locator('.carousel-card-header').first().innerText(),/New team example/);
  const second=await open(two,'#example-fields');
  await second.f.locator('#cs-studio > .cs-status').filter({hasText:'Team preview'}).waitFor();
  assert.equal(await second.input.inputValue(),title);
  assert.equal(await two.evaluate(()=>localStorage.getItem('aiwise_content_studio_psychology_c2_v1')),null);
  await second.input.fill('Private edit');
  await second.f.locator('[data-cs-save]').click();
  await second.f.locator('#cs-studio > .cs-status').filter({hasText:'Draft saved'}).waitFor();
  await second.team.click();
  await second.dialog.locator('[data-action=load]').waitFor();
  if(process.env.FIELD_SHOTS)await two.screenshot({path:path.join(process.env.FIELD_SHOTS,'team-chapter.png')});
  const teammate=await open(one,'#example-fields');
  await teammate.team.click();
  await teammate.dialog.locator('[data-action=star]:enabled').click();
  await teammate.dialog.getByText(/Star updated/).waitFor();
  await teammate.dialog.locator('[data-close]').click();
  await one.click('#field-back');
  await second.dialog.locator('input').fill('Another version');
  await second.dialog.locator('[data-share]').click();
  await second.dialog.getByText('Another version',{exact:true}).waitFor();
  assert.equal(await second.dialog.getByText('★ Team preview').count(),0);
  await second.dialog.locator('section').filter({hasText:'First version'}).locator('[data-action=load]').click();
  await second.dialog.waitFor({state:'hidden'});
  assert.equal(await second.input.inputValue(),title);
  await two.click('#field-back');await two.click('#field-confirm [data-discard]');
  const restored=await open(two,'#example-fields');
  assert.equal(await restored.input.inputValue(),'Private edit');
  await two.click('#field-back');
  await share(await open(one,'#system-map'),'Team map label');
  const map=await open(two,'#system-map');
  await map.f.locator('#cs-studio > .cs-status').filter({hasText:'Team preview'}).waitFor();
  assert.equal(await map.input.inputValue(),'Team map label');
  await one.click('#field-back');await two.click('#field-back');
  const common=await open(one,'#chapter-fields');
  assert.equal(await common.f.locator('[data-cs-choice="0"]').count(),0);
  const item=await one.evaluate(()=>{
   const part=AIWiseLab.hub.items().find(i=>i.scope==='common' && i.live?.length===1);
   return [part.id,part.base.keys,[part.values[0].trim()]];
  });
  await share(common,'Shared navigation test');
  await one.click('#field-back');
  await two.reload();
  const waitPage=()=>two.waitForFunction(()=>window.AIWiseLab?.state.model?.chapter==='c2' && !document.querySelector('#lab-frame').hasAttribute('data-loading'));
  await waitPage();
  const visibleTitle=()=>two.evaluate(id=>AIWiseLab.hub.items().find(i=>i.id===id).live[0].nodeValue.trim(),item[0]);
  assert.equal(await visibleTitle(),item[2][0]);
  assert.equal(await two.frameLocator('#lab-frame').locator('[data-common-copy] [data-copy]').first().textContent(),'Shared navigation test');
  const base={chapter:'c2',locale:'en',scope:'common',item_key:item[0],block:item[0].split('#')[0],
    base_hash:require('node:crypto').createHash('sha256').update(JSON.stringify(item)).digest('hex')};
  const call=async req=>(await transaction(()=>as(a,'select workspace_wording($1) result',[{...base,...req}]))).rows[0].result;
  const {lease}=await call({action:'acquire'});
  const row=await call({action:'save',lease,version:0,request_id:crypto.randomUUID(),words:['Individual title']});
  await call({action:'star',version:row.version,star_version:row.star_version,request_id:crypto.randomUUID(),option_id:row.options[0].id});
  await call({action:'release',lease});
  await two.reload();await waitPage();
  assert.equal(await visibleTitle(),'Individual title');
  const earlier=await one.evaluate(([id,keys])=>{
    const key='aiwise_common_studio_c2_v1';
    const draft=JSON.parse(localStorage.getItem(key));
    draft.slots[id.split('#')[0]][keys[0]]='Earlier draft sentence';
    const raw=JSON.stringify(draft);
    localStorage.setItem(key,raw);
    return raw;
  },item);
  const compare=await open(one,'#chapter-fields');
  assert.ok(await compare.f.locator('[data-cs-submit]').isDisabled());
  await compare.team.click();
  await compare.dialog.locator('[data-compare] summary').click();
  assert.match(await compare.dialog.locator('[data-compare]').innerText(),/Earlier draft sentence/);
  assert.ok(await compare.dialog.locator('[data-share]').isDisabled());
  await compare.dialog.locator('[data-action=separate]').click();
  await compare.dialog.waitFor({state:'hidden'});
  assert.equal(await compare.input.inputValue(),'Shared navigation test');
  await one.click('#field-back');await one.click('#field-confirm [data-discard]');
  assert.equal(await one.evaluate(()=>localStorage.getItem('aiwise_common_studio_c2_v1')),earlier);
  const separate=await open(one,'#chapter-fields');
  await separate.team.click();
  await separate.dialog.locator('[data-action=separate]').click();
  await separate.f.locator('[data-cs-save]').click();
  await separate.f.locator('#cs-studio > .cs-status').filter({hasText:'Draft saved'}).waitFor();
  const saved=await one.evaluate(()=>JSON.parse(localStorage.getItem('aiwise_common_studio_c2_v1')));
  assert.ok(saved.recoveryBackup);
  assert.equal(saved.slots[item[0].split('#')[0]][item[1][0]],saved.baseSlots[item[0].split('#')[0]][item[1][0]]);
  assert.ok(JSON.stringify(saved.slots).includes('Shared navigation test'));
  assert.deepEqual(errors,[]);
  console.log('PASS chapter team options between isolated profiles and disposable PostgreSQL');
 }catch(e){
  for(const ctx of browser.contexts())for(const page of ctx.pages()){
   const f=page.frameLocator('#field-frame');
   console.log(await f.locator('#chapter-options').innerText({timeout:500}).catch(()=>''));
   console.log((await f.locator('body').innerText({timeout:500}).catch(()=>'' )).slice(0,400));
  }
  throw e;
 } finally{await browser.close();server.close();await db.close();}
})().catch(e=>{console.error(e);process.exit(1)});
