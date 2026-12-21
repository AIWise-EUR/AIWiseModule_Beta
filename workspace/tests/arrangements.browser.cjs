const {PGlite}=require(process.env.PGLITE_MODULE||'@electric-sql/pglite');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const db=new PGlite(),root=path.resolve(__dirname,'../..');
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;
 create table auth.users(id uuid primary key,raw_user_meta_data jsonb default '{}',email text,email_confirmed_at timestamptz,created_at timestamptz default now(),deleted_at timestamptz,is_anonymous boolean default false);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema auth to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;`);
 for(const f of fs.readdirSync(path.join(root,'supabase/migrations')).filter(f=>f.endsWith('.sql')).sort())await db.exec(fs.readFileSync(path.join(root,'supabase/migrations',f),'utf8'));
 await require('../../supabase/tests/registered-examples.js')(db,root);
 const sql=fs.readFileSync(path.join(root,'supabase/WORDING_SETUP.sql'),'utf8');await db.exec(sql);await db.exec(sql);
 const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222',pending='33333333-3333-4333-8333-333333333333';
 for(const id of [a,b,pending])await db.query("insert into auth.users(id,email_confirmed_at) values($1,now())",[id]);
 await db.query("insert into workspace_members(user_id,role,active) values($1,'admin',true),($2,'member',true)",[a,b]);
 async function as(user,query,args=[]){await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user||'']);await db.exec('set role '+(user?'authenticated':'anon'));return db.query(query,args);}
 const call=async(user,r)=>(await as(user,'select workspace_wording($1) result',[r])).rows[0].result;

 await db.exec(fs.readFileSync(path.join(root,'supabase/ARRANGEMENTS_SETUP.sql'),'utf8'));
 await db.exec('reset role');
 for(const file of ['ARRANGEMENTS','CHAPTER_OPTIONS','PAGE_VERSIONS','EDITOR_REVIEW','FINAL_REVIEW','DIRECT_REVIEW'])
  await db.exec(fs.readFileSync(path.join(root,'supabase',file+'_SETUP.sql'),'utf8'));
 const source=(await db.query("select slots from workspace_content_sources where course='common' and chapter='c2' and locale='en'")).rows[0].slots;
 const slots=structuredClone(source);
 const labels=Object.values(slots).find(v=>Object.keys(v).some(k=>k.startsWith('Navigation ')));
 labels['Navigation c1 1']='Combined layout and label';
 const http=require('node:http');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const server=http.createServer((req,res)=>{const f=path.join(root,new URL(req.url,'http://localhost').pathname);if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory())return res.writeHead(404).end();res.setHeader('Content-Type',({'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json'})[path.extname(f)]||'text/plain');res.end(fs.readFileSync(f));});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
 try {
 let queue=Promise.resolve();
 async function profile(id){
 const context=await browser.newContext({viewport:{width:1440,height:1000}});
 await context.exposeFunction('executeTest',(name,r)=>{
  const result=queue.then(async()=>(await as(id,name==='workspace_final_review'?'select workspace_final_review($1) result':name==='workspace_wording_closing'?'select workspace_wording_closing($1) result':name==='workspace_page_versions'?'select workspace_page_versions($1) result':'select workspace_wording($1) result',[r])).rows[0].result).then(data=>({data}),e=>({error:{code:e.code,message:e.message}}));
  queue=result;return result;
 });
 await context.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(url.pathname.startsWith('/rest/v1/'))return route.fulfill({json:[]});
  if(url.origin!==origin)return route.abort();
  if(url.pathname==='/workspace/supabase-connection.js')return route.fulfill({contentType:'text/javascript',body:'window.AIWiseBackend={getClient:async()=>({rpc:(name,args)=>Object.assign(executeTest(name,args.p||args.p_request),{abortSignal(){return this}})})}'});
  return route.continue();
 });
 const page=await context.newPage();page.setDefaultTimeout(9000);
 page.on('pageerror',e=>console.error(e.message));
 await page.goto(origin+'/workspace/editor.html?page=c2&mode=edit');
 await page.waitForSelector('#layout-open:enabled',{state:'attached'});
 return page;
 }
 const page=await profile(b), other=await profile(a);
 const frame=p=>p.frames().find(f=>f.url().includes('/common/aiwise-c2-final'));
 const cards=p=>frame(p).evaluate(()=>[...document.querySelectorAll('.fn-card')].map(n=>[n.querySelector('.fn-card-title').textContent,n.dataset.labOff||'']));
 const initial=await cards(page);
 const act=async name=>{
  const opener=name==='copy'?'#pad-add':'.lab-tools [data-actions]';if(await page.getAttribute(opener,'aria-expanded')!=='true')await page.click(opener);
  await page.click('.lab-actions [data-act="'+name+'"][data-level="unit"]');
 };
 await frame(page).click('.fn-card-title');
 // Exercise actual controls before mutating the page. Keep the same selection for Add.
 const dock=page.locator('#lab-dock');
 const settled=async()=>dock.evaluate(async el=>{
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   await Promise.allSettled(el.getAnimations({subtree:true}).map(a=>a.finished));
 });
 const geometry=async()=>{
   await settled();
   return page.evaluate(()=>{
     const rect=selector=>document.querySelector(selector).getBoundingClientRect().toJSON();
     return {mode:rect('#lab-mode'),pad:rect('#lab-dock'),tools:rect('#recovery-menu-open'),
       status:rect('#status-open'),refresh:rect('#wording-reload'),review:rect('#review-link'),header:rect('header')};
   });
 };
 const centered=({pad})=>assert.ok(Math.abs(pad.x+pad.width/2-page.viewportSize().width/2)<=1,JSON.stringify(pad));
 const headerRow=async()=>{
   const row=await page.evaluate(()=>{
     const rect=el=>el.getBoundingClientRect();
     const header=rect(document.querySelector('header'));
     const grip=rect(document.querySelector('#lab-grip'));
     const buttons=[...document.querySelectorAll('#editor-tools>button,#editor-tools>a,#lab-dock button:not(.lab-grip)')]
       .filter(el=>el.offsetWidth).map(el=>{
         const r=rect(el);
         return {id:el.id||el.innerText,height:r.height,top:r.top-header.top,bottom:header.bottom-r.bottom};
       });
     return {buttons,gripBottom:grip.bottom-header.top,gripTop:grip.top-header.top};
   });
   assert.ok(row.buttons.some(b=>b.id==='lab-mode') && row.buttons.some(b=>b.id==='pad-pin'));
   for(const b of row.buttons){
     assert.equal(b.height,32,JSON.stringify(b));
     assert.ok(Math.abs(b.top-b.bottom)<=1,JSON.stringify(b));
     assert.ok(row.gripTop>=0 && row.gripBottom<=b.top+0.5,JSON.stringify(row));
   }
 };
 const fixedMode=async(pinned=false)=>{
   await page.click('#lab-mode');
   const read=await geometry();
   if(pinned)await headerRow();
   assert.equal(await page.getAttribute('#lab-mode','aria-checked'),'false');
   await page.click('#lab-mode');
   const edit=await geometry();
   if(pinned)await headerRow();
   assert.equal(await page.getAttribute('#lab-mode','aria-checked'),'true');
   assert.equal(await dock.locator('.lab-hint').count(),0);
   assert.ok(edit.pad.width>read.pad.width,'Edit controls expand around the reading row');
   centered(read);centered(edit);
   for(const axis of ['x','y'])assert.ok(Math.abs(read.mode[axis]-edit.mode[axis])<=1,JSON.stringify({read,edit}));
   await frame(page).click('.fn-card-title');
   const selected=await geometry();centered(selected);
   if(pinned)await headerRow();
   assert.ok(Math.abs(read.mode.x-selected.mode.x)<=1,'Selection must preserve Edit mode');
 };
 const aligned=async vertical=>{
   await settled();
   await page.waitForFunction(vertical=>{
     const pad=document.querySelector('#lab-dock');
     if(!pad.classList.contains('pad') || pad.classList.contains('is-upright')!==vertical)return false;
     const buttons=[...pad.querySelectorAll('.pad-strip button')].filter(b=>b.offsetWidth);
     const mid=buttons.map(b=>{const r=b.getBoundingClientRect();return vertical?r.x+r.width/2:r.y+r.height/2;});
     return mid.length>=10 && Math.max(...mid)-Math.min(...mid)<2;
   },vertical,{timeout:4000}).catch(async error=>{
     console.error('Pad orientation',vertical,await dock.evaluate(el=>({
       position:el.className,rect:el.getBoundingClientRect().toJSON(),
       controls:[...el.querySelectorAll('.pad-strip button')].filter(b=>b.offsetWidth).map(b=>{
         const {x,y,width,height}=b.getBoundingClientRect();return [b.id||b.innerText,x,y,width,height];
       })
     })));
     throw error;
   });
 };
 await aligned(false);
 assert.equal(await dock.locator('[data-bookmark]').count(),0);
 const item=frame(page).locator('[data-lab-bookmark]').first();
 await item.click();
 assert.equal(await page.evaluate(()=>AIWiseLab.state.bookmarks.length),1);
 await page.click('#lab-side-open');
 assert.match(await page.locator('#lab-side [data-tab="priority"]').innerText(),/^Bookmarks\s+1$/);
 await page.click('#lab-side-open');
 await fixedMode();
 const beforePin=await geometry();
 await page.click('#pad-pin');
 await page.waitForSelector('#lab-dock.attached');
 await fixedMode(true);
 const pinned=await geometry();
 for(const name of ['tools','status','refresh','review']){
   for(const axis of ['x','y'])assert.ok(Math.abs(beforePin[name][axis]-pinned[name][axis])<=1,name+' moved on docking');
 }
 assert.ok(pinned.pad.left>pinned.tools.right && pinned.pad.right<pinned.status.left,JSON.stringify(pinned));
 assert.ok(pinned.pad.top>=pinned.header.top && pinned.pad.bottom<=pinned.header.bottom+1,'Fits header height');
 await aligned(false);
 await page.click('#pad-pin');
 await page.waitForSelector('#lab-dock:not(.attached)');
 await settled();
 centered(await geometry());
 await page.emulateMedia({reducedMotion:'reduce'});
 const handle=await page.locator('#lab-grip').boundingBox();
 await page.mouse.move(handle.x+handle.width/2,handle.y+6);
 await page.mouse.down();await page.mouse.move(550,920,{steps:6});await page.mouse.up();
 centered(await geometry());
 for(const x of [120, page.viewportSize().width-120]){
   const grip=await page.locator('#lab-grip').boundingBox();
   await page.mouse.move(grip.x+grip.width/2,grip.y+6);
   await page.mouse.down();await page.mouse.move(x,320,{steps:10});await page.mouse.up();
   await aligned(true);
   const side=await dock.boundingBox();
   assert.ok(x<200?side.x<=16:side.x+side.width>=page.viewportSize().width-16);
 }
 await page.click('#pad-pin');
 await aligned(false);
 await page.click('#pad-pin');
 await page.setViewportSize({width:390,height:800});
 await aligned(false);
 centered(await geometry());
 assert.ok(await dock.evaluate(el=>el.offsetWidth<=innerWidth));
 await page.setViewportSize({width:1440,height:1000});
 await settled();
 await page.emulateMedia({reducedMotion:'no-preference'});
 await frame(page).click('.fn-card-title');
 await act('copy');
 await frame(page).evaluate(()=>{
  const root=document.querySelector('[data-lab-popup]').shadowRoot,field=root.querySelector('[data-current] textarea');
  field.value='Team example';field.dispatchEvent(new Event('input',{bubbles:true}));root.querySelector('[data-close]').click();
 });
 await page.click('#popup-confirm [data-share]');
 await page.click('#layout-dialog [data-save]');
 await page.waitForSelector('#layout-dialog [data-star]');
 await page.click('#layout-dialog [data-close]');
 assert.equal(await page.evaluate(()=>AIWiseLab.state.editing),false);
 await frame(page).click('[data-lab-added] .fn-card-title');
 await act('later');
 await frame(page).click('.fn-card:nth-child(1) .fn-card-title');
 await act('delete');await page.click('#lab-confirm-delete [value="delete"]');
 await page.waitForFunction(()=>AIWiseLab.state.ops.some(op=>op.how==='deleted'));
 await frame(page).click('.fn-card:nth-child(4) .fn-card-title');
 await act('hide');
 const expected=await cards(page);
 assert.equal(expected[3][1],'hidden');
 assert.equal(expected[0][1],'deleted');assert.equal(expected[2][0],'Team example');
 await page.evaluate(({source,slots})=>localStorage.setItem('aiwise_common_studio_c2_v1',JSON.stringify({
    schema:2,scope:'common',chapter:'c2',locale:'en',baseSlots:source,slots})),{source,slots});
 await page.click('#pad-versions');await page.click('#layout-open');
 await page.check('#layout-dialog [data-draft]');
 await page.waitForSelector('#layout-dialog [data-save]:enabled');
 // The editor's open list survives a teammate moving the star.
 await other.click('#pad-versions');await other.click('#layout-open');await other.click('#layout-dialog [data-star]');
 await other.waitForSelector('#layout-dialog :text("Remove star")');
 const first=await other.locator('[data-star]').first().getAttribute('data-star');
 await other.click('#layout-dialog [data-close]');
 await page.click('#layout-dialog [data-save]');
 await page.waitForFunction(()=>document.querySelectorAll('#layout-dialog [data-star]').length===2);
 assert.equal(await page.locator('#layout-dialog [data-star]').first().getAttribute('data-star'),first);
 await page.locator('#layout-dialog [data-star]').last().click();
 await page.waitForFunction(id=>document.querySelector('#layout-dialog [data-star]').dataset.star!==id,first);
 await page.waitForSelector('#layout-dialog :text("Remove star")');
 const before=await other.evaluate(()=>JSON.stringify(AIWiseLab.state.ops));
 await other.click('#show-edits');
 await other.click('.version-page');
 const loaded='.whole-page [title="Next variation"]:enabled';
 await other.waitForSelector(loaded);
 assert.deepEqual(await cards(other),expected);
 await other.click(loaded);
 await other.waitForSelector(loaded);
 assert.notDeepEqual(await cards(other),expected);
 assert.equal(await other.evaluate(()=>JSON.stringify(AIWiseLab.state.ops)),before);
 await other.click('.whole-page [title="Close comparison"]');
 await other.waitForSelector('#layout-open:enabled',{state:'attached'});
 await other.click('#show-edits');
 await other.click('#pad-versions');await other.click('#layout-open');
 await other.waitForSelector('#layout-dialog :text("Remove star")');
 assert.deepEqual(await cards(other),initial);
 await other.click('#layout-dialog [data-load]');await other.click('#layout-dialog [data-confirm]');
 await other.waitForSelector('#layout-open:enabled',{state:'attached'});
 assert.deepEqual(await cards(other),expected);
 assert.equal(await frame(other).locator('[data-common-copy] [data-copy]').first().textContent(),'Combined layout and label');
 await other.click('#lab-undo');await other.waitForSelector('#layout-open:enabled',{state:'attached'});
 assert.deepEqual(await cards(other),initial);
 await other.click('#lab-redo');await other.waitForSelector('#layout-open:enabled',{state:'attached'});
 assert.deepEqual(await cards(other),expected);
 assert.equal(await frame(other).locator('[data-common-copy] [data-copy]').first().textContent(),'Combined layout and label');
 await other.reload();await other.waitForSelector('#layout-open:enabled',{state:'attached'});
 assert.deepEqual(await cards(other),expected);
 assert.equal(await frame(other).locator('[data-common-copy] [data-copy]').first().textContent(),'Combined layout and label');
 // A star changes the shared choice, preserving the explicitly loaded local layout.
 await other.click('#show-edits');
 await other.click('.version-page');
 await other.waitForSelector(loaded);
 await other.click(loaded);
 await other.waitForSelector('.whole-page .version-star:enabled');
 await other.click('.whole-page .version-star');
 await other.waitForSelector('#layout-open:enabled',{state:'attached'});
 await other.waitForSelector('.version-page');
 assert.deepEqual(await cards(other),expected);
 await other.click('#pad-versions');await other.click('#layout-open');
 await other.waitForSelector('#layout-dialog :text("Remove star")');
 assert.equal(await other.locator('#layout-dialog [data-star]').first().getAttribute('data-star'),first);
 // Verify the second variation through the actual approval flow after testing pre-approval comparisons.
 await other.locator('#layout-dialog [data-star]').last().click();
 await other.waitForFunction(id=>document.querySelector('#layout-dialog [data-star]').dataset.star!==id,first);
 await other.click('#layout-dialog [data-close]');
 await other.click('#review-link');
 await other.waitForSelector('#editor-review textarea');
 assert.ok(await other.isVisible('#editor-review textarea'),await other.innerText('#editor-review'));
 await other.fill('#editor-review textarea','Review changes');
 await other.click('#editor-review [data-submit]');
 await other.waitForSelector('#site-review[open]');
 await other.click('#site-review [data-return]');
 const submitted=(await as(a,"select slots,editor_snapshot from workspace_submissions where status='approved' and course='common' and chapter='c2' and locale='en'")).rows[0];
 assert.deepEqual(submitted.slots,slots);
 // Serve the actual generated release in memory. Approval stays in the temporary DB.
 const {buildRelease,readRegistry,SOURCE_FILES}=await import('../../supabase/functions/aiwise-release/index.ts');
 const files=Object.fromEntries(SOURCE_FILES.map(f=>[f,fs.readFileSync(path.join(root,f),'utf8')]));
 for(const entry of readRegistry(files['common/courses/registry.json']).bachelors)files[entry.content]=fs.readFileSync(path.join(root,entry.content),'utf8');
 const content=(await as(a,'select workspace_beta_review_context(null) c')).rows[0].c.current_content;
 const row=content.find(x=>x.course==='common'&&x.chapter==='c2'&&x.locale==='en');
 assert.deepEqual(row.slots,submitted.slots);
 assert.deepEqual(row.page_layout,submitted.editor_snapshot.layout);
 const release=buildRelease(crypto.randomUUID(),{id:crypto.randomUUID(),number:1,content},'a'.repeat(40),'b'.repeat(40),files);
 const reader=await other.context().newPage();
 await reader.route(origin+'/student/**',route=>{
  const f=new URL(route.request().url()).pathname.split('/').pop();
  return Object.hasOwn(release,f)?route.fulfill({contentType:f.endsWith('.html')?'text/html':f.endsWith('.json')?'application/json':'text/javascript',body:release[f]}):route.abort();
 });
 await reader.goto(origin+'/student/aiwise-c2-final.html?fixed=1&course=psychology.aws1&lang=en');
 await reader.evaluate(async()=>{await window.AIWiseCommonReady;await window.AIWiseLayoutReady;});
 assert.deepEqual(await reader.evaluate(()=>[...document.querySelectorAll('.fn-card')].map(n=>[n.querySelector('.fn-card-title').textContent,n.dataset.labOff||''])),expected);
 await reader.close();
 console.log('PASS arrangement save, star, two profiles, move, addition, text, delete, undo, redo, recovery');
 }finally{await browser.close();server.close();await db.close()}
})().catch(e=>{console.error(e);process.exit(1)})
