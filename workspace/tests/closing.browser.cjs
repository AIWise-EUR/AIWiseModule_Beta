const {PGlite}=require(process.env.PGLITE_MODULE||'@electric-sql/pglite');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const db=new PGlite(),root=path.resolve(__dirname,'../..');
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;
 create table auth.users(id uuid primary key,raw_user_meta_data jsonb default '{}',email text,email_confirmed_at timestamptz,created_at timestamptz default now(),deleted_at timestamptz,is_anonymous boolean default false);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema auth to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;`);
 for(const f of fs.readdirSync(path.join(root,'supabase/migrations')).filter(f=>f.endsWith('.sql')).sort())await db.exec(fs.readFileSync(path.join(root,'supabase/migrations',f),'utf8'));
 const sql=fs.readFileSync(path.join(root,'supabase/WORDING_SETUP.sql'),'utf8');await db.exec(sql);await db.exec(sql);
 for(const f of ['CHAPTER_OPTIONS_SETUP','ARRANGEMENTS_SETUP'])await db.exec(fs.readFileSync(path.join(root,'supabase',f+'.sql'),'utf8'));
 const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222',pending='33333333-3333-4333-8333-333333333333';
 for(const id of [a,b,pending])await db.query("insert into auth.users(id,email_confirmed_at) values($1,now())",[id]);
 await db.query("insert into workspace_members(user_id,role,active) values($1,'admin',true),($2,'member',true)",[a,b]);
 async function as(user,query,args=[]){await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user||'']);await db.exec('set role '+(user?'authenticated':'anon'));return db.query(query,args);}
 const call=async(user,r)=>(await as(user,'select workspace_wording($1) result',[r])).rows[0].result;

 const crypto=require('node:crypto');
 const source=(await db.query("select slots from workspace_content_sources where course='common' and chapter='c2' and locale='en'")).rows[0].slots;
 const key={chapter:'c2',scope:'common',locale:'en',block:'c2.block-0',item_key:'c2.block-0#Heading 1'};
 const base=source['c2.block-0']['Heading 1'];
 key.base_hash=crypto.createHash('sha256').update(JSON.stringify([key.item_key,['Heading 1'],[base.trim()]])).digest('hex');
 const {lease}=await call(b,{...key,action:'acquire'});
 const row=await call(b,{...key,lease,version:0,action:'save',words:['Candidate heading'],request_id:crypto.randomUUID()});
 await call(b,{...key,action:'star',option_id:row.options[0].id,version:1,request_id:crypto.randomUUID()});
 await call(b,{...key,action:'release',lease});
 const draft=structuredClone(source),label=Object.keys(draft).find(k=>k.includes('.extra-'));
 draft[label][Object.keys(draft[label])[0]]='Shared chapter change';
 const request=(await as(a,"select workspace_submit_localized_content($1,'common','c2',$2,$3,null,now(),'New navigation','en',null) id",[crypto.randomUUID(),draft,source])).rows[0].id;
 const chapter=async p=>(await as(b,'select workspace_chapter_options($1) result',[{scope:'common',chapter:'c2',locale:'en',...p}])).rows[0].result;
 const {basis}=await chapter({action:'load'});
 const saved=await chapter({action:'save',basis,base:source,slots:draft,name:'Updated labels',version:0,request_id:crypto.randomUUID(),maps:{}});
 await chapter({action:'star',basis,option_id:saved.options[0].id,star_version:saved.star_version,version:saved.version,request_id:crypto.randomUUID()});
 await db.exec('reset role');
 for(const file of ['ARRANGEMENTS','CHAPTER_OPTIONS','PAGE_VERSIONS'])
  await db.exec(fs.readFileSync(path.join(root,'supabase',file+'_SETUP.sql'),'utf8'));
 const http=require('node:http');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const server=http.createServer((req,res)=>{const f=path.join(root,new URL(req.url,'http://localhost').pathname);if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory())return res.writeHead(404).end();res.setHeader('Content-Type',({'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json'})[path.extname(f)]||'text/plain');res.end(fs.readFileSync(f));});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
 try {
 let queue=Promise.resolve();
 async function profile(id){
 const context=await browser.newContext({viewport:{width:1440,height:1000}});
 await context.exposeFunction('executeTest',({name,p})=>{
  const result=queue.then(async()=>{
   if(name==='workspace_studio_capabilities')return {blocks:1,sat_phases:1,example_boxes:1,bidirectional_layout:1};
   if(name==='workspace_role')return 'admin';
   if(name==='queue')return (await as(id,"select id,course,chapter,locale,summary from workspace_submissions where status='pending'")).rows;
   if(name==='workspace_beta_review_context')return (await as(id,'select workspace_beta_review_context(null) ctx')).rows[0].ctx;
   if(!['workspace_wording_closing','workspace_page_versions'].includes(name))throw Error('Unexpected RPC');
   return (await as(id,'select '+name+'($1) result',[p])).rows[0].result;
  }).then(data=>({data}),e=>({error:{code:e.code,message:e.message}}));
  queue=result;return result;
 });
 await context.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(url.pathname.startsWith('/rest/v1/'))return route.fulfill({json:[]});
  if(url.origin!==origin)return route.abort();
  if(url.pathname==='/workspace/supabase-connection.js')return route.fulfill({contentType:'text/javascript',body:`
    const rpc=(name,args)=>{const task=executeTest({name,p:args?.p});task.abortSignal=()=>task;return task;};
    const table={select(){return this},eq(){return this},order(){return rpc('queue')}};
    window.AIWiseBackend={getClient:async()=>({rpc,from:()=>table})}`});
  if(url.pathname==='/workspace/auth.js')return route.fulfill({contentType:'text/javascript',body:"window.AIWiseAuth={snapshot:()=>({status:'member',role:'admin',user:{id:'fixture'}}),subscribe(fn){fn(this.snapshot());}};"});
  return route.continue();
 });
 const page=await context.newPage();page.setDefaultTimeout(9000);
 page.on('pageerror',e=>console.error(e.message));
 await page.goto(origin+'/workspace/closing.html');
 await page.waitForFunction(()=>!document.querySelector('main').inert);
 return page;
 }
 const admin=await profile(a);
 try{
 assert.match(await admin.innerText('#request-count'),/1 awaiting/);
 assert.match(await admin.innerText('#release-count'),/reviewed|No changes/);
 assert.ok(await admin.isHidden('#final-review'));
 await admin.click('#show-requests');
 assert.equal(await admin.getAttribute('#request-list a','href'),'./#tower/request/'+request);
 await admin.getByText('★ Updated labels').waitFor();
 if(process.env.FIELD_SHOTS)await admin.screenshot({path:path.join(process.env.FIELD_SHOTS,'release-chapters.png')});
 await admin.getByText('★ Updated labels').click();
 const field=admin.frameLocator('#field-frame');
 await field.locator('#cs-studio > .cs-status').filter({hasText:'Team preview'}).waitFor();
 await admin.click('#field-back');
 await admin.waitForFunction(()=>!document.querySelector('main').inert);
 await admin.click('#show-requests');
 await admin.click('#all');assert.match(await admin.innerText('#list'),/Candidate heading/);
 await admin.click('#full');
 assert.equal(await admin.frameLocator('#frames iframe').getByText('Candidate heading',{exact:true}).first().innerText(),'Candidate heading');
 await admin.click('#stage');await admin.click('#confirm');
 await admin.waitForSelector('#cancel');
 await admin.waitForSelector('#final-review');
 assert.match(await admin.getAttribute('#final-review','href'),/publish=1&reviewed=[0-9a-f]{32}/);
 if(process.env.FIELD_SHOTS)await admin.screenshot({path:path.join(process.env.FIELD_SHOTS,'release-ready.png')});
 await admin.setViewportSize({width:390,height:800});
 assert.ok(await admin.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await admin.setViewportSize({width:1440,height:1000});
 assert.ok(await admin.isHidden('#controls'));
 await admin.click('#show-words');
 assert.ok(await admin.isVisible('#pending pre'));
 // A change by another team member invalidates the pending review.
 const fresh=await call(b,{...key,action:'load'});
 await call(b,{...key,action:'star',option_id:null,version:fresh.version,star_version:fresh.star_version,request_id:crypto.randomUUID()});
 await admin.click('#reload');
 await admin.locator('#pending p').filter({hasText:'changed'}).waitFor();
 assert.ok(await admin.isHidden('#final-review'));
 await admin.click('#cancel');await admin.waitForSelector('#pending',{state:'hidden'});
 await admin.click('#archive');await admin.waitForSelector('#title:text("Publication archive")');
 await admin.goto(origin+'/workspace/closing.html?course=dpas.dpas-skills&lang=nl&page=c3');
 await admin.waitForFunction(()=>!document.querySelector('main').inert);
 assert.equal(await admin.inputValue('#locale'),'nl');
 assert.equal(await admin.inputValue('#scope'),'dpas');
 assert.ok(await admin.isVisible('#final-review'));
 const member=await profile(b);assert.ok(await member.isHidden('#release-review'));assert.ok(await member.isHidden('#review'));
 console.log('PASS closing UI: two roles, full page, starred wording, staging, cancellation, archive');
 }catch(e){if(await admin.isVisible('#field-frame'))console.error((await admin.frameLocator('#field-frame').locator('body').innerText()).slice(0,500));console.error(await admin.innerText('body'));throw e;}
 }finally{await browser.close();server.close();await db.close()}
})().catch(e=>{console.error(e);process.exit(1)})
