/* Local dashboard regression. Use separate fake accounts, no live requests. */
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
 try{
 const errors=[];
 for(const role of ['admin','member']) {
  const page=await browser.newPage({viewport:{width:1360,height:970},reducedMotion:'reduce'});
  page.setDefaultTimeout(6500);
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  await page.route('**/*',route=>{
   const u=new URL(route.request().url());
   if(u.origin!==origin)return route.abort();
   if(u.pathname==='/docs/course-structure.md')return route.fulfill({body:[
    '- **2026-12-20** (Claude) Added a label.',
    '- **2026-12-20** (Codex) Updated the editor.',
    '- **2026-12-19** (Claude) Checked the preview.'
   ].join('\n')});
   if(u.pathname==='/workspace/supabase-connection.js')return route.fulfill({contentType:'text/javascript',body:`
    const members=[{id:'fixture',name:'Alex'},{id:'silent',name:'Sam'}];
    const updates=[{scope:'common',item_key:'c1.block-1#Text 1',options:[{id:'save',actor:'fixture',words:['Sample'],saved_at:'2026-12-20T11:30:00Z'}]}];
    const chain=data=>new Proxy(Promise.resolve({data,error:null}),{get:(o,k)=>k==='then'?o.then.bind(o):()=>chain(data)});
    window.AIWiseBackend={getClient:async()=>({from:()=>chain([]),rpc:(name,a)=>chain(name==='workspace_beta_people'?members:name==='workspace_wording'&&a?.p_request?.chapter==='c1'&&a.p_request.locale==='en'?updates:[])})};
   `});
   if(u.pathname==='/workspace/auth.js')return route.fulfill({contentType:'text/javascript',body:`
    const state={status:'member',role:'${role}',user:{id:'fixture',name:'Alex'}};
    for(const id of ['welcome','welcome-member','home','courses'])localStorage.setItem('aiwise_guides_v1:fixture:${role}:'+id,'seen');
    window.AIWiseAuth={snapshot:()=>state,subscribe:fn=>fn(state),refresh:async()=>{}};
   `});
   return route.continue();
  });
  await page.goto(origin+'/workspace/');
  assert.equal(await page.locator('#my-page,.mp-tab').count(),0);
  if(role==='member'){
   await page.waitForSelector('.beta-welcome');
   assert.ok(await page.isHidden('#home'));
   assert.equal(await page.getAttribute('.beta-welcome a','href'),'#beta');
   await page.close();continue;
  }
  await page.waitForSelector('#home:not([hidden]) .home-open');
  assert.equal(await page.getAttribute('#home .home-open','href'),'editor.html?mode=edit');
  await page.waitForSelector('#home-feed .feed-ai');
  const ai=page.locator('#home-feed .feed-ai'),member=page.locator('#home-feed a.feed-entry');
  assert.equal(await ai.count(),2);
  assert.equal(await ai.first().locator('li').count(),2);
  assert.equal(await member.count(),1);
  assert.notEqual(await ai.first().evaluate(el=>getComputedStyle(el).backgroundColor),await member.evaluate(el=>getComputedStyle(el).backgroundColor));
  assert.match(await member.getAttribute('href'),/editor.html.*item=/);
  await page.click('.feed-filter-open');
  const panel=page.locator('.feed-filter-panel');
  const choice=name=>panel.getByRole('checkbox',{name,exact:true});
  assert.deepEqual(await panel.locator('label').allTextContents(),['All','Alex','Sam','Claude','Codex']);
  assert.ok(await choice('All').isChecked());
  await choice('All').uncheck();
  assert.equal(await page.locator('#home-feed .feed-entry').count(),0);
  await choice('Sam').check();
  assert.equal(await page.locator('#home-feed .feed-entry').count(),0);
  assert.ok(await choice('All').evaluate(el=>el.indeterminate));
  await choice('Codex').check();
  await ai.first().waitFor();
  assert.equal(await ai.count(),1);
  assert.equal(await ai.locator('li').count(),1);
  assert.match(await ai.innerText(),/Updated the editor/);
  await choice('All').check();
  await ai.nth(1).waitFor();
  assert.equal(await member.count(),1);
  await page.keyboard.press('Escape');
  await panel.waitFor({state:'hidden'});
  await page.locator('.aw-account-trigger').evaluate(el=>el.click());
  await page.waitForSelector('#aw-account-dialog[open]');
  await page.click('.aw-account-close');
  await page.waitForSelector('#aw-account-dialog',{state:'hidden'});
  console.log('PASS daily AI list, All, inactive contributor, agent selection and Account');
  assert.equal(await page.locator('#home a:is([href="#studio"],[href="#common"],[href="#manager"],[href="#profiler"]),.sidebar-area:is([data-area-row="manager"],[data-area-row="profiler"],[data-area-row="common"],[data-area-row="studio"])').count(),0);
  assert.ok(await page.isHidden('#home .campus'));
  assert.equal(await page.locator('#home a:is([href="#beta"],[href="https://aiwise-eur.github.io/AI-Wise/"]):visible').count(),0);
  // The history pages moved from the home screen to the sidebar.
  assert.equal(await page.locator('#workspace-sidebar a[href$="#history/all"]').count(),1);
  assert.equal(await page.locator('#workspace-sidebar a[href$="#beta/current?publish=1"]').count(),1);
  for(const width of [1360,768,390,320]){
   await page.setViewportSize({width,height:970});
   if(process.env.HOME_SHOTS)await page.screenshot({path:process.env.HOME_SHOTS+'/dashboard-'+width+'.png',fullPage:width===1360});
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow at '+width);
  }
  assert.equal(await page.locator('#home').count(),1);
  await page.click('[data-share-open]');
  await page.waitForSelector('#share-dialog[open] [hreflang="nl"]');
  await page.click('[data-share-close]');
  await page.evaluate(()=>location.hash='#updates');
  await page.click('#updates-close');
  await page.evaluate(()=>location.hash='#courses/psychology.aws1');
  await page.waitForSelector('#room .course-campus .studio',{state:'attached'});
  const href='editor.html?mode=edit&launch=1&page=c2&course=psychology.aws1';
  assert.equal(await page.getAttribute('#room .course-campus .studio','href'),href);
  await page.click('#course-list-view');
  assert.equal(await page.getByRole('link',{name:'Open editor',exact:true}).getAttribute('href'),href);
  await page.evaluate(()=>location.hash='#history/all');
  await page.waitForSelector('#ct-rows');
  assert.equal(await page.locator('#ct-map,.sidebar-area[data-area-row="tower"]').count(),0);
  assert.equal(await page.locator('script[src*="chapter-form"],script[src*="approval-review"],script[src*="control-tower"]').count(),0);
  const id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const record=JSON.stringify({schema:1,requests:[{id,route:'common',type:'submission',title:'Original draft',author:{name:'Tester'},rev:1,status:'draft',events:[],seenBy:{}}]});
  await page.evaluate(([id,record])=>{
    localStorage.setItem('aiwise_control_tower_v1',record);
    location.hash='#tower/edit/'+id;
  },[id,record]);
  await page.waitForSelector('.ct-detail-grid');
  assert.equal(await page.locator('.ct-detail-grid form').count(),0);
  assert.equal(await page.evaluate(()=>localStorage.getItem('aiwise_control_tower_v1')),record);
  await page.goto(origin+'/workspace/?recover=1&lang=nl#common/map');
  await page.waitForURL(/editor.html.*draftChapter=map/);
  assert.equal(new URL(page.url()).searchParams.get('draftScope'),'common');
  await page.goto(origin+'/workspace/?lang=nl#studio/psychology/c3/c3.template_compare.xml');
  await page.waitForURL(/editor.html.*slot=c3.template_compare.xml/);
  const target=new URL(page.url());
  assert.equal(target.searchParams.get('lang'),'nl');
  assert.equal(target.searchParams.get('course'),'psychology.aws1');
  await page.close();
 }
 assert.deepEqual(errors,[]);
 console.log('PASS dashboard entry, admin and member access, course map, links and responsive layouts');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1)});
