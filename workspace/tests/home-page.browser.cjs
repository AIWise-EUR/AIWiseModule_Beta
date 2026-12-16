/* Local browser and simulated services only. The server side is covered by supabase/tests/home_page.cjs. */
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..');
const server=http.createServer((req,res)=>{const f=path.join(root,new URL(req.url,'http://localhost').pathname);if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory())return res.writeHead(404).end();res.setHeader('Content-Type',({'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.png':'image/png'})[path.extname(f)]||'text/plain');res.end(fs.readFileSync(f));});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
 try {
 const context=await browser.newContext({viewport:{width:1440,height:1000}});
 // What the server has approved for Beta. Each test step sets it.
 let approved=[];
 await context.route('**/*',async route=>{
  const u=new URL(route.request().url());
  if(u.pathname==='/rest/v1/workspace_beta_content'){
   const course=u.searchParams.get('course').slice(3),locale=u.searchParams.get('locale').slice(3);
   return route.fulfill({json:approved.filter(r=>r.course===course&&r.locale===locale)});
  }
  if(u.origin!==origin)return route.abort();
  if(u.pathname==='/workspace/supabase-connection.js')return route.fulfill({contentType:'text/javascript',body:`
   window.__requests=[];window.__rows=[];
   window.AIWiseBackend={getClient:async()=>({rpc:(name,args)=>({abortSignal:async()=>{
    if(name!=='workspace_wording')return {data:{}};
    const r=args.p_request;window.__requests.push(r);
    const key=r.chapter+'|'+r.locale+'|'+r.scope+'|'+r.item_key;
    let row=window.__rows.find(x=>x.key===key);
    if(r.action==='capabilities')return {data:{keys:0,home:window.__home===false?0:1}};
    if(r.action==='page')return {data:window.__rows.filter(x=>x.chapter===r.chapter&&x.locale===r.locale&&(x.scope==='common'||x.scope===r.scope))};
    if(r.action==='load')return {data:structuredClone(row||{version:0,star:null,options:[]})};
    if(!row){row={...r,key,version:0,star:null,options:[]};window.__rows.push(row);}
    if(r.action==='save'){const o={id:crypto.randomUUID(),revision:1,words:r.words};row.options.push(o);}
    if(r.action==='star')row.star=r.option_id;
    row.version++;return {data:structuredClone(row)};
   }})})};`});
  return route.continue();
 });
 const page=await context.newPage(),errors=[];page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));
 const text=selector=>page.locator(selector).first().innerText();

 // 1. The page itself: unchanged with nothing approved, in English and in its own Dutch.
 await page.goto(origin+'/common/lobby.html?course=psychology.aws1&fixed=1');
 await page.evaluate(()=>Promise.all([window.AIWiseCommonReady,window.AIWiseCourseReady]));
 assert.equal(await text('.hero-title'),'AI-Wise Module');
 assert.match(await text('.hero-desc'),/through AWS\sI\./);
 assert.equal(await page.locator('[data-language-notice]').count(),0);
 await page.goto(origin+'/common/lobby.html?course=psychology.aws1&fixed=1&lang=nl');
 await page.evaluate(()=>Promise.all([window.AIWiseCommonReady,window.AIWiseCourseReady]));
 assert.match(await text('.hero-desc'),/^Gebruik GenAI/);
 assert.equal(await page.locator('[data-language-notice]').count(),0);

 // 2. Approved English wording is shown; the Dutch page keeps its own Dutch and gives no notice.
 const slots=await page.evaluate(()=>{history.replaceState(null,'','?course=psychology.aws1&fixed=1');return fetch('lobby.html').then(r=>r.text()).then(html=>{
  const doc=new DOMParser().parseFromString(html,'text/html');return Object.fromEntries(AIWiseCommonContent.catalog(doc,'home').map(b=>[b.path,b.fields]));});});
 assert.equal(Object.keys(slots).filter(k=>k.includes('.block-')).length,10);
 slots['home.block-0']['Heading 1']='AI-Wise Start';slots['home.block-4']['Text 2']='Orientation first';
 approved=[{course:'common',chapter:'home',locale:'en',slots,submission_id:crypto.randomUUID(),sequence:1}];
 await page.goto(origin+'/common/lobby.html?course=psychology.aws1&fixed=1');
 await page.evaluate(()=>Promise.all([window.AIWiseCommonReady,window.AIWiseCourseReady]));
 assert.equal(await text('.hero-title'),'AI-Wise Start');assert.equal(await text('.card-accent .card-title'),'Orientation first');
 assert.match(await text('.hero-desc'),/through AWS\sI\./,'the course name stays in its place');
 await page.goto(origin+'/common/lobby.html?course=psychology.aws1&fixed=1&lang=nl');
 await page.evaluate(()=>Promise.all([window.AIWiseCommonReady,window.AIWiseCourseReady]));
 assert.match(await text('.hero-desc'),/^Gebruik GenAI/);assert.equal(await page.locator('[data-language-notice]').count(),0);
 // Text that no longer fits the page is refused with a notice, never half applied.
 approved=[{...approved[0],slots:{...slots,'home.block-0':{'Heading 1':'x'}}}];
 await page.goto(origin+'/common/lobby.html?course=psychology.aws1&fixed=1');
 await page.evaluate(()=>window.AIWiseCommonReady);
 assert.equal(await text('.hero-title'),'AI-Wise Module');assert.equal(await page.locator('[data-language-notice][role=alert]').count(),1);
 approved=[];

 // 3. The Editor opens the page, names its parts, and shares wording through the team service.
 await page.goto(origin+'/workspace/editor.html?page=home&lang=en&course=psychology.aws1&mode=edit&launch=1');
 const ready=()=>page.waitForFunction(()=>document.body.hasAttribute('data-recovery-ready')&&AIWiseLab.state.chapter==='home'&&AIWiseLab.state.model&&!document.querySelector('#lab-frame').hasAttribute('data-loading'));
 await ready();
 const items=await page.evaluate(()=>AIWiseLab.hub.items().map(i=>[i.id,i.kind.id]));
 assert.equal(items.length,24);assert.ok(items.every(([,kind])=>kind!=='unclassified'),JSON.stringify(items));
 assert.deepEqual(items.filter(([id])=>id.startsWith('home.block-4#')).map(([,kind])=>kind),['tag','title','body','note','control']);
 await page.click('#recovery-menu-open');assert.ok(await page.isHidden('#tools-chapter'));
 assert.equal(await page.locator('#chapter-fields').isHidden(),true);assert.equal(await page.locator('#example-fields').isHidden(),true);
 await page.keyboard.press('Escape');
 // A double-click on a card title opens it for typing and does not follow the card's link.
 const frame=page.frameLocator('#lab-frame');
 await frame.locator('.card-accent .card-title').dblclick();
 await page.waitForFunction(()=>AIWiseLab.state.editing&&AIWiseLab.hub.picked()?.id==='home.block-4#Text 2');
 assert.match(await page.evaluate(()=>document.querySelector('#lab-frame').contentWindow.location.pathname),/lobby\.html$/);
 await page.evaluate(()=>{const i=AIWiseLab.hub.picked();i.words=['Orientation first'];AIWiseLab.hub.record('words',AIWiseLab.hub.whoOf(i),[{id:i.id}],{words:i.words});});
 await page.keyboard.press('Escape');
 await page.evaluate(()=>{const a=AIWiseLab,i=a.hub.items().find(i=>i.id==='home.block-4#Text 2');a.hub.select(i.index);});
 await page.click('#recovery-menu-open');await page.click('#wording-open');await page.waitForSelector('[data-new]:enabled');
 await page.click('[data-new]');await page.waitForFunction(()=>window.__rows.length===1&&window.__rows[0].options.length===1);
 const saved=await page.evaluate(()=>({...window.__rows[0],options:window.__rows[0].options.map(o=>o.words)}));
 assert.equal(saved.chapter,'home');assert.equal(saved.scope,'common');assert.equal(saved.item_key,'home.block-4#Text 2');assert.deepEqual(saved.options,[['Orientation first']]);
 await page.click('[data-close]');

 await ready();
 await page.click('#show-edits');
 await page.locator('.version-mark .version-badge').click();
 const copy=await page.locator('.version-copy').boundingBox();
 await page.mouse.move(copy.x+115,copy.y+12);
 await page.mouse.down();
 await page.mouse.move(copy.x+15,copy.y+12);
 await page.mouse.up();
 assert.equal(await text('.version-copy'),'Orientation first');
 await page.keyboard.press('ArrowLeft');
 assert.notEqual(await text('.version-copy'),'Orientation first');
 await page.keyboard.press('ArrowRight');
 assert.equal(await text('.version-copy'),'Orientation first');
 assert.equal(await page.evaluate(()=>__requests.filter(r=>r.action==='star').length),0);
 await page.click('.version-star');
 await page.waitForFunction(()=>__rows[0].star===__rows[0].options[0].id);
 await ready();
 await page.click('#show-edits');
 assert.equal(await page.locator('.versions button').count(),0);

 // 4. Dutch, and a server without the installer: the reason is said and nothing is sent.
 for(const [url,home,reason] of [['lang=nl',true,/Dutch home page cannot be shared/],['lang=en',false,/not installed on the server/]]){
  await page.goto(origin+'/workspace/editor.html?page=home&'+url+'&course=psychology.aws1&mode=edit&launch=1');
  await page.evaluate(home=>{window.__home=home;window.__requests.length=0;AIWiseLab.hub.reload();},home);
  await page.waitForFunction(()=>window.__requests.some(r=>r.action==='capabilities'));await ready();
  await page.waitForFunction(reason=>new RegExp(reason).test(document.querySelector('#wording-status')?.textContent||document.body.innerText),reason.source);
  await page.evaluate(()=>{const a=AIWiseLab;a.setMode('edit');a.hub.select(a.hub.items().find(i=>i.live?.length).index);});
  await page.click('#recovery-menu-open');
  // Both ways in are closed, and both say why.
  assert.ok(await page.isDisabled('#wording-open'));
  assert.match(await page.locator('#wording-open').getAttribute('data-why'),reason);
  assert.ok(await page.isDisabled('.lab-tools [data-variations]'));
  assert.match(await page.locator('.lab-tools [data-variations]').getAttribute('title'),reason);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#wording-dialog[open], dialog[open] [data-new]').count(),0);
  assert.equal(await page.evaluate(()=>window.__requests.some(r=>['load','save','star','page'].includes(r.action))),false);
 }
 // A separate General choice for each language, with no course-specific destinations.
 approved=[];
 for(const lang of ['en','nl']){
  const query='?course=general.orientation&fixed=1&lang='+lang;
  for(const name of ['lobby','aiwise-c1-final','aiwise-c2-final','aiwise-c3-final']){
   await page.goto(origin+'/common/'+name+'.html'+query);
   await page.evaluate(()=>Promise.all([window.AIWiseCommonReady,window.AIWiseCourseReady]));
   assert.equal(await page.evaluate(()=>window.AIWISE_COURSE_ID),'general.orientation');
   assert.equal(await page.locator('#aiwiseCourseLabel, a[href*="sub-lobby"]:visible').count(),0);
   assert.doesNotMatch(await page.locator('body').innerText(),/AWS I|GenAI in AWS/);
   if(name==='lobby'){
    assert.equal(await page.locator('.card:visible').count(),1);
    assert.match(await text('.general-summary'),lang==='nl'?/Ontdek/:/Learn/);
    assert.equal(await page.locator('.hero-title:visible,.hero-eyebrow:visible,.card-tag:visible,.video-cta-section:visible,#guide-video:visible').count(),0);
    assert.equal(await text('.general-start'),lang==='nl'?'Start de AI-oriëntatie':'Start AI Orientation');
    const english=lang==='en';
    assert.equal(await page.locator('.general-summary:visible,.general-info summary:visible').count(),0);
    const credit=page.locator('.general-credit:visible'),question=page.locator('.team-toggle:visible');
    assert.match(await credit.innerText(),english?/Developed for students/:/Ontwikkeld voor studenten/);
    assert.match(await question.innerText(),english?/About the AI-Wise team/:/Over het AI-Wise-team/);
    const note=page.locator('#team-note-'+lang);
    const footerPositions=()=>page.locator('.site-footer span:visible').evaluateAll(labels=>labels.map(label=>{
      const {x,y}=label.getBoundingClientRect();
      return [x,y];
    }));
    await page.setViewportSize({width:1440,height:740});
    const desktopFooter=await footerPositions();
    assert.equal(desktopFooter.length,2);
    assert.equal(await question.getAttribute('aria-controls'),'team-note-'+lang);
    if(process.env.LOBBY_SHOTS)await page.screenshot({path:path.join(process.env.LOBBY_SHOTS,lang+'-desktop.png'),fullPage:true});
    await question.click();
    await note.waitFor({state:'visible'});
    assert.equal(await note.locator('p').count(),2);
    assert.match(await note.innerText(),english?/Special thanks/:/Speciale dank/);
    assert.doesNotMatch(await note.innerText(),/@/);
    await note.evaluate(n=>Promise.all(n.getAnimations().map(a=>a.finished)));
    assert.deepEqual(await footerPositions(),desktopFooter);
    if(process.env.LOBBY_SHOTS)await page.screenshot({path:path.join(process.env.LOBBY_SHOTS,lang+'-team.png'),fullPage:true});
    // Simulate the browser clipboard without replacing the tester's clipboard.
    await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{
      async writeText(value){if(window.rejectCopy)throw new Error('denied');window.copied=value;}
    }}));
    const contacts=note.locator('.team-email'),status=page.locator('.team-copy-status');
    assert.deepEqual(await contacts.allTextContents(),['Marike Polak','Bjorn de Koning']);
    const hint=page.locator('#team-copy-hint');
    const hintText=english?'Click to copy email address':'Klik om het e-mailadres te kopiëren';
    await contacts.first().evaluate(n=>n.scrollIntoView({block:'center'}));
    await page.mouse.move(5,5);
    await contacts.first().hover();
    await hint.waitFor({state:'visible'});
    assert.equal(await hint.innerText(),hintText);
    assert.equal(await page.evaluate(()=>window.copied),undefined);
    await page.mouse.move(5,5);
    assert.ok(await hint.isHidden());
    await contacts.last().hover();
    assert.ok(await hint.isVisible());
    await page.keyboard.press('Escape');
    assert.ok(await hint.isHidden());
    await contacts.first().click();
    assert.ok(await hint.isHidden());
    assert.equal(await page.evaluate(()=>window.copied),'polak@essb.eur.nl');
    assert.equal(await status.innerText(),english?'Email address copied':'E-mailadres gekopieerd');
    await page.keyboard.press('Tab');
    assert.ok(await contacts.last().evaluate(n=>n===document.activeElement));
    assert.ok(await hint.isVisible());
    await contacts.last().press('Enter');
    assert.ok(await hint.isHidden());
    assert.equal(await page.evaluate(()=>window.copied),'b.b.dekoning@essb.eur.nl');
    await page.evaluate(()=>{window.rejectCopy=true;});
    await contacts.first().click();
    assert.equal(await note.locator('.team-email-manual').evaluate(n=>n.value.slice(n.selectionStart,n.selectionEnd)),'polak@essb.eur.nl');
    await question.click();
    assert.equal(await question.getAttribute('aria-expanded'),'false');
    await note.waitFor({state:'hidden'});
    assert.deepEqual(await footerPositions(),desktopFooter);
    const href=new URL(await page.locator('.card-accent').evaluate(a=>a.href));
    assert.equal(href.searchParams.get('course'),'general.orientation');
    assert.equal(href.searchParams.get('fixed'),'1');
    await page.setViewportSize({width:390,height:844});
    await page.evaluate(()=>document.fonts.ready);
    await page.locator('.general-start').scrollIntoViewIfNeeded();
    // Exclude the stable scrollbar gutter on systems with non-overlay scrollbars.
    const contentWidth=await page.evaluate(()=>document.body.clientWidth);
    const box=await page.locator('.general-start').boundingBox();
    assert.ok(box.y+box.height<844);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
    if(process.env.LOBBY_SHOTS)await page.screenshot({path:path.join(process.env.LOBBY_SHOTS,lang+'-mobile.png'),fullPage:true});
    const mobileFooter=await footerPositions();
    await question.click();
    await note.waitFor({state:'visible'});
    await note.evaluate(n=>Promise.all(n.getAnimations().map(a=>a.finished)));
    assert.deepEqual(await footerPositions(),mobileFooter);
    await page.evaluate(()=>{ document.body.scrollTop=document.body.scrollHeight; });
    // At the scroll limit the browser rounds scrollTop to a device pixel.
    const scrolled=await footerPositions();
    mobileFooter.forEach(([x,y],i)=>{
      assert.equal(scrolled[i][0],x);
      assert.ok(Math.abs(scrolled[i][1]-y)<1);
    });
    const end=await note.boundingBox(),footer=await page.locator('.page-end').boundingBox();
    assert.ok(end.y+end.height<=footer.y,'The final line clears the footer');
    await question.click();
    await note.waitFor({state:'hidden'});
    assert.deepEqual(await footerPositions(),mobileFooter);
    await page.click('.general-start');
    await page.waitForURL('**/aiwise-c1-final.html*');
    assert.equal(new URL(page.url()).searchParams.get('course'),'general.orientation');
    if(lang==='nl')assert.equal(new URL(page.url()).searchParams.get('lang'),'nl');
    assert.ok(Math.abs(box.x+box.width/2-contentWidth/2)<2);
    assert.ok(box.width<390);
    await page.setViewportSize({width:1440,height:1000});
   }
   if(name==='aiwise-c2-final')assert.match(await page.locator('.carousel-card-header').first().textContent(),lang==='nl'?/Twee bronnen/:/Comparing two/);
   if(name==='aiwise-c3-final')assert.match(await page.locator('[data-slot="c3.techniques.clear_instruction"]').first().textContent(),lang==='nl'?/bezoekers/:/visitor counts/);
  }
 }
 await page.goto(origin+'/workspace/editor.html?page=home&lang=en&course=general.orientation&mode=edit&launch=1');
 await ready();
 assert.equal(await page.locator('#lab-course option[value^="general.orientation"]').count(),2);
 assert.equal(await frame.locator('.card:visible').count(),1);
 // Delete a whole background without first deleting the text inside it.
 const corner=frame.locator('[data-lab-delete]');
 const remove=async level=>{
  await frame.locator('[data-lab-delete][data-level="'+level+'"]').click();
  await page.waitForSelector('#lab-confirm-delete[open]');
  assert.match(await text('#lab-confirm-note'),/shared across courses/);
  await page.click('#lab-confirm-delete [value="delete"]');
 };
 const undo=async()=>{await page.click('#lab-undo');await ready();};
 await frame.locator('.card-accent').hover({position:{x:12,y:16}});
 await remove('box');
 await frame.locator('.card-accent').waitFor({state:'hidden'});
 assert.equal(await frame.locator('section.content').isVisible(),false);
 assert.ok(await frame.locator('.hero').isVisible());
 await undo();
 await frame.locator('.card-accent .card-title').click();
 await frame.locator('[data-lab-scope] [data-level="box"]').click();
 assert.equal(await corner.getAttribute('data-level'),'box');
 await corner.click();
 await page.click('#lab-confirm-delete [value="cancel"]');
 assert.ok(await frame.locator('.card-accent').isVisible());
 await frame.locator('.hero').hover({position:{x:22,y:24}});
 await remove('section');
 await frame.locator('.hero').waitFor({state:'hidden'});
 await undo();
 assert.equal(await frame.locator('#guide-video').isVisible(),false);
 assert.equal(await frame.locator('.team-toggle:visible').count(),1);
 await page.click('#lab-course-trigger');
 // The static fixture does not serve directory indexes. The signed-in form
 // at this route is tested separately in shared-courses.browser.cjs.
 await context.route(origin+'/workspace/',route=>route.fulfill({contentType:'text/html',body:'<main>Workspace</main>'}));
 const opened=context.waitForEvent('page');
 await page.click('#lab-course-menu [data-new-bachelor]');
 const tab=await opened;
 await tab.waitForLoadState();
 assert.equal(tab.url(),origin+'/workspace/#courses/new/bachelor');
 assert.equal(await page.inputValue('#lab-course'),'general.orientation');
 await tab.close();
 assert.deepEqual(errors,[]);
 // Other courses retain the tutorial and the editor can still remove it.
 await page.goto(origin+'/workspace/editor.html?page=home&course=psychology.aws1&mode=edit&launch=1');
 await ready();
 assert.equal(await frame.locator('.general-info:visible').count(),0);
 await frame.locator('#guide-video').evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));
 await frame.locator('#guide-video').hover({position:{x:14,y:20}});
 await remove('section');
 await frame.locator('#guide-video').waitFor({state:'hidden'});
 assert.equal(await frame.locator('.video-cta-section').isVisible(),false);
 await undo();
 assert.ok(await frame.locator('.video-cta-section').isVisible());
 console.log('PASS home page: unchanged without content, approved wording, Dutch kept, refused mismatch, editor kinds, double-click, team option, closed cases, General EN/NL mobile and chapters');
 } finally {await browser.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
