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
 const page=await browser.newPage({viewport:{width:1380,height:850}});
 const errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.error(e);});
 page.setDefaultTimeout(8000);
 // Build the translation seed from the same slot catalog as a fresh chapter.
 const source=require('../../course-specific/aws1/course-specific-content_aws1.json');
 const html=fs.readFileSync(path.join(root,'common/aiwise-c3-final.html'),'utf8');
 const slots=Object.fromEntries([...html.matchAll(/data-slot="([^"]+)"/g)].map(([,key])=>
  [key,key.split('.').reduce((obj,name)=>obj?.[name],source)]));
 await page.route('**/*',route=>{
  const u=new URL(route.request().url());
  if(u.pathname==='/rest/v1/workspace_content_sources' && u.searchParams.get('course')==='eq.psychology' &&
     u.searchParams.get('locale')==='eq.nl')return route.fulfill({json:[{course:'psychology',chapter:'c3',locale:'nl',slots}]});
  if(u.pathname.startsWith('/rest/v1/'))return route.fulfill({json:[]});
  if(u.origin!==origin)return route.abort();
  if(u.pathname==='/workspace/auth.js')return route.fulfill({contentType:'text/javascript',body:`
   window.AIWiseAuth={snapshot:()=>({status:'member',role:localStorage.getItem('test-role')||'admin',user:{id:'fixture',displayName:'Alex'}}),
    subscribe(fn){fn(this.snapshot());window.disconnect=()=>fn({status:'access-error'});this.refresh=()=>fn(this.snapshot());window.revoke=()=>fn({status:'signed-out'});return ()=>{};}};`});
  if(u.pathname==='/workspace/supabase-connection.js')return route.fulfill({contentType:'text/javascript',body:`
   const chain=(data=[])=>new Proxy({then:resolve=>Promise.resolve({data,error:null}).then(resolve)},
    {get:(target,key)=>key==='then'?target.then:()=>chain(data)});
   window.AIWiseBackend={getClient:async()=>({
     from:table=>chain(table==='workspace_content_sources'?[{}]:[]),
     rpc(name,args){
      if(name==='workspace_final_review' && localStorage.getItem('test-final')){
       if(args.p.action==='status')return chain({final_review:1});
       if(args.p.action==='preview')return chain({fingerprint:'fixture',requests:[{scope:'common',words:1,before:{title:'Before'},changes:{title:'After'}}]});
       window.staged=args.p;
       return chain({ids:['fixture']});
      }
      const item={course:'common',locale:'en',chapter:'c1',key:'c1.block-0',kind:'changed',before:'Before',after:'After'};
      if(name==='workspace_check_beta_draft_item'){window.reviewed=args.p_reviewed;return chain(null);}
      if(name==='workspace_beta_review_context')return chain({fingerprint:'fixture',changes:[item],checks:window.reviewed?[{...item,reviewed:true}]:[],current_content:[]});
      if(name==='workspace_editor_review')return chain({editor_review:1});
      if(name==='workspace_wording_closing')return chain({admin:localStorage.getItem('test-role')!=='member'});
      if(name==='workspace_studio_capabilities')return chain({blocks:1,sat_phases:1,example_boxes:1,bidirectional_layout:1});
      if(name.startsWith('workspace_submit_')){window.submitted=args;return chain('test-request');}
      return chain(name==='workspace_role'?'admin':[]);
     }
   })};`});
  return route.continue();
 });
 const field=page.frameLocator('#field-frame');
 const input=field.locator('.cs-editor[open] .cs-fields :is(input:not([type]),input[type=text],textarea)').first();
 const open=async id=>{
  const selector='#'+id;
  if(selector==='#system-map') {
   await page.evaluate(()=>AIWiseFields.open('System map',{scope:'common',chapter:'map',lang:'en',course:AIWiseLab.state.course}));
  } else {
   const frame=page.frameLocator('#lab-frame');
   const node=selector==='#chapter-fields'?'#sideNav [data-copy-use="nav-c1"]':'[data-slot="c2.examples"] .carousel-card';
   await frame.locator(node).first().dblclick();
  }
  await input.waitFor();
 };
 const back=()=>page.click('#field-back');
 const closed=()=>page.locator('#field-dialog').waitFor({state:'hidden'});
 const stored=key=>page.evaluate(k=>localStorage.getItem(k),key);
 const shot=async name=>{if(process.env.FIELD_SHOTS)await page.waitForTimeout(700);if(process.env.FIELD_SHOTS)await page.screenshot({path:path.join(process.env.FIELD_SHOTS,name+'.png')});};
 try{
  await page.goto(origin+'/workspace/editor.html?page=c2&mode=edit');
  await page.waitForFunction(()=>window.AIWiseLab?.state.model?.chapter==='c2' && document.querySelector('#recovery-status').textContent.startsWith('Recovery saved'));
  const moduleFrame=page.frameLocator('#lab-frame');
  async function verifyDirect(selector,expected) {
   await moduleFrame.locator(selector).first().dblclick();
   const target=field.locator('.cs-fields [name="'+expected+'"]');
   await target.waitFor({state:'visible'});
   assert.equal(await target.evaluate(el=>el.ownerDocument.activeElement===el),true,selector);
   assert.equal(await field.locator('[data-cs-submit]').isVisible(),false);
   await back();await closed();
  }
  await verifyDirect('#sideNav [data-copy-use="nav-c2-section-2"]','Navigation c2 section 2 1');
  await verifyDirect('.header-logo','alt 1');
  if(!await moduleFrame.locator('details.sat-example').evaluate(el=>el.open)) await moduleFrame.locator('details.sat-example summary').click();
  await verifyDirect('.sat-example-body','phases.0.label');
  await verifyDirect('.carousel-card .layer-thinking p','thinking');
  await open('example-fields');
  await shot('fields-example');
  await field.locator('[data-chapter-open]').click();
  await field.locator('#chapter-options [role=status]').filter({hasText:'unavailable'}).waitFor();
  assert.ok(await field.locator('[data-share]').isDisabled());
  await field.locator('#chapter-options [data-close]').click();
  const title=await input.inputValue()+' test';
  await input.fill(title);
  await field.locator('body').evaluate(()=>window.disconnect());
  assert.equal(await input.isVisible(),false);
  await field.getByRole('button',{name:'Retry'}).click();
  assert.equal(await input.inputValue(),title);
  await field.locator('[data-cs-next]').click();
  assert.notEqual(await input.inputValue(),title);
  await field.locator('[data-cs-prev]').click();
  assert.equal(await input.inputValue(),title);
  await back();await page.click('#field-confirm [data-stay]');
  await back();await page.click('#field-confirm [data-save]');await closed();
  const key='aiwise_content_studio_psychology_c2_v1';
  const saved=await stored(key);
  assert.ok(saved?.includes(title));
  const record=JSON.parse(saved);
  assert.equal(record.schema,2);
  const old={...record,schema:1,course:record.scope,slot:'c2.examples',examples:record.slots['c2.examples'],baseExamples:record.baseSlots['c2.examples']};
  delete old.scope;delete old.chapter;delete old.slots['c2.examples'];delete old.baseSlots['c2.examples'];
  const raw=JSON.stringify(old);
  await page.evaluate(([key,raw])=>localStorage.setItem(key,raw),[key,raw]);
  await page.goto(origin+'/workspace/editor.html?mode=edit&launch=1&page=c2&course=psychology.aws1&lang=en&draftScope=psychology&draftChapter=c2');
  await input.waitFor();
  assert.equal(await input.inputValue(),title);
  assert.equal(await stored(key),raw);
  await input.fill(title+' updated');
  await back();await page.click('#field-confirm [data-save]');await closed();
  const upgraded=JSON.parse(await stored(key));
  assert.equal(upgraded.schema,2);
  assert.ok(upgraded.recoveryBackup);
  await page.evaluate(([key,saved])=>localStorage.setItem(key,saved),[key,saved]);
  await open('example-fields');
  assert.equal(await input.inputValue(),title);
  await input.fill('Discard me');
  // A save in another tab must leave both versions intact.
  const other=JSON.stringify({...JSON.parse(saved),savedAt:'2026-12-12T00:00:00Z'});
  await page.evaluate(([k,v])=>localStorage.setItem(k,v),[key,other]);
  await back();await page.click('#field-confirm [data-save]');
  await field.locator('#cs-studio > .cs-status[data-error=true]').waitFor();
  assert.equal(await input.inputValue(),'Discard me');
  assert.equal(await stored(key),other);
  await page.evaluate(([k,v])=>localStorage.setItem(k,v),[key,saved]);
  await input.press('Escape');await page.click('#field-confirm [data-discard]');await closed();
  assert.equal(await stored(key),saved);
  await open('system-map');
  await shot('fields-map');
  const label=await input.inputValue()+' changed';
  await input.fill(label);await field.locator('[data-cs-save]').click();
  await field.locator('.cs-status').first().filter({hasText:'Draft saved'}).waitFor();
  assert.ok((await stored('aiwise_common_studio_map_v1')).includes(label));
  assert.equal(await field.locator('body').evaluate(()=>window.submitted),undefined);
  assert.equal(await field.locator('[data-cs-submit]').count(),0);
  assert.equal(await field.locator('body').evaluate(()=>typeof window.AIWiseControlTower),'undefined');
  await back();await closed();
  await open('system-map');assert.equal(await input.inputValue(),label);
  await page.setViewportSize({width:390,height:790});
  await shot('fields-mobile');
  await field.locator('.cs-editor-head [data-cs-close]').click();
  await field.locator('[data-cs-edit]').click();await input.waitFor();
  await back();await closed();
  await page.setViewportSize({width:1380,height:850});
  await open('chapter-fields');
  assert.match(await field.locator('.cs-fields').innerText(),/Shared headings/);
  await field.locator('[data-chapter-open]').click();
  await field.locator('body').evaluate(()=>window.revoke());
  assert.equal(await field.locator('#chapter-options').isVisible(),false);
  await field.getByText(/Team access required/).waitFor();
  await back();await closed();
  await page.goto(origin+'/workspace/editor.html?page=c2&lang=en&course=general.orientation&mode=edit&launch=1');
  await page.waitForFunction(()=>window.AIWiseLab?.state.model?.chapter==='c2');
  if(!await moduleFrame.locator('details.sat-example').evaluate(el=>el.open)) await moduleFrame.locator('details.sat-example summary').click();
  await verifyDirect('.sat-step-text','phases.0.steps.0.text');
  await page.goto(origin+'/workspace/editor.html?page=c3&lang=nl&course=psychology.aws1&mode=edit&launch=1');
  await page.waitForFunction(()=>window.AIWiseLab?.state.model?.chapter==='c3');
  await page.waitForFunction(()=>document.querySelector('#review-link').href.includes('page=c3'));
  assert.equal(await page.innerText('#review-link'),'Retry review access');
  const reviewUrl=new URL(await page.locator('#review-link').evaluate(a=>a.href));
  assert.equal(reviewUrl.searchParams.get('lang'),'nl');
  assert.equal(reviewUrl.searchParams.get('course'),'psychology.aws1');
  await verifyDirect('[data-slot="c3.template_compare.md"] .comment','0.lines.0');
  await verifyDirect('[data-slot="c3.template_compare.xml"] .tag','0.tag');
  await verifyDirect('.amd-reason','items.0.reason');
  await page.frameLocator('#lab-frame').locator('[data-slot="c3.amd_example"]').dblclick();
  await input.waitFor();
  assert.equal(await field.locator('[data-cs-language]').inputValue(),'nl');
  assert.match(await field.locator('#cs-editor-title').innerText(),/A.?M.?D|adopt/i);
  await input.fill('Dutch example draft');
  await back();await page.click('#field-confirm [data-save]');await closed();
  assert.ok((await stored('aiwise_content_studio_psychology_c3_nl_v1')).includes('Dutch example draft'));
  assert.equal(await stored('aiwise_content_studio_psychology_c3_v1'),null);
  await page.evaluate(()=>localStorage.setItem('test-final','yes'));
  await page.goto(origin+'/workspace/editor.html?page=c1&mode=edit&launch=1');
  await page.waitForFunction(()=>window.AIWiseLab?.state.model?.chapter==='c1' && document.body.hasAttribute('data-recovery-ready'));
  await page.locator('#review-link',{hasText:'Final review'}).click();
  await page.waitForSelector('#editor-review textarea');
  assert.equal(await page.evaluate(()=>window.staged),undefined);
  await page.click('#editor-review details summary');
  assert.match(await page.innerText('#editor-review details'),/Before[\s\S]*After/);
  await page.fill('#editor-review textarea','Check the wording');
  await page.click('#editor-review [data-submit]');
  assert.equal(await page.evaluate(()=>window.staged.fingerprint),'fixture');
  const preview=page.frameLocator('#site-review iframe');
  const checks=preview.locator('[data-preview-checklist]');
  await checks.locator('[data-check-summary]').filter({hasText:'0 of 1'}).waitFor();
  const publish=preview.locator('.br-top a[href*="current?publish=1"]');
  assert.equal(await publish.isVisible(),false);
  await checks.locator('.beta-change-row summary').first().click();
  await checks.locator('[data-check-item]').click();
  await checks.locator('[data-check-summary]').filter({hasText:'1 of 1'}).waitFor();
  assert.equal(await publish.isVisible(),true);
  assert.ok((await publish.getAttribute('href')).includes('reviewed=fixture'));
  await page.click('#site-review [data-return]');
  await page.locator('#site-review').waitFor({state:'hidden'});
  // Decision 44: a team member who is not an administrator opens the panel, edits and saves a draft.
  // Sending for review stays with administrators.
  await page.evaluate(()=>localStorage.setItem('test-role','member'));
  await page.goto(origin+'/workspace/editor.html?page=c2&lang=en&course=psychology.aws1&mode=edit&launch=1');
  await page.waitForFunction(()=>window.AIWiseLab?.state.model?.chapter==='c2');
  await open('example-fields');
  await page.locator('#review-link',{hasText:'Archive'}).waitFor();
  await input.fill('Member draft title');
  await field.locator('[data-cs-save]').first().click();
  await page.waitForFunction(()=>Object.keys(localStorage).some(k=>k.startsWith('aiwise_content_studio_psychology_c2')&&localStorage.getItem(k).includes('Member draft title')));
  assert.equal(await field.locator('[data-cs-submit]').count(),0);
  assert.equal(await field.locator('body').evaluate(()=>typeof window.AIWiseControlTower),'undefined');
  await back();await closed();
  assert.deepEqual(errors,[]);
  console.log('PASS field editor: navigation, save, discard, map, shared copy, mobile preview, access changes, isolated fields, Dutch example, team member');
 } catch(e){
  console.error((await field.locator('body').innerText({timeout:800}).catch(()=>'' )).slice(0,600));
  await shot('fields-error');
  throw e;
 } finally {await browser.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
