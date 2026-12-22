// Exercise only the disposable sample and loopback fixtures. No credentials.
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {start,server}=require('./editor-targets.browser.cjs');
(async()=>{
 const origin=await start();
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 try{
  const context=await browser.newContext({viewport:{width:1440,height:960},serviceWorkers:'block'});
  const other=await context.newPage();
  await other.goto(origin+'/workspace/practice-ended.html');
  const snapshot=()=>other.evaluate(async()=>[Object.entries(localStorage),await indexedDB.databases(),await caches.keys(),window.changes]);
  await other.evaluate(()=>{
   localStorage.setItem('aiwise_workspace_editor_recovery_v1','untouched recovery');
   localStorage.setItem('aiwise_common_studio_c2_v1','untouched draft');
   localStorage.setItem('aiwise_workspace_editor_recovery_v1:archive:fixture','untouched archive');
   window.changes=[];
   addEventListener('storage',e=>changes.push(e.key));
  });
  const before=await snapshot(), unexpected=[], errors=[];
  await context.route('**/*',route=>{
   const req=route.request(), url=new URL(req.url());
   const allowed=['practice.html','practice-ended.html','practice-data.js','practice.js','control-pad.js',
     'group-view.js','group-model.js','actions.js','options.js','side-area.js','practice.css','group-view.css',
     'recovery-session.css','editor-shell.css','version-cards.css','control-pad.css'];
   if(req.method()==='GET' && url.origin===origin && allowed.includes(url.pathname.split('/').pop()))return route.continue();
   unexpected.push([req.method(),url.pathname]);return route.abort();
  });
  // A clean second practice session must not see another tab's mock saves.
  const second=await context.newPage();
  let testingPolicy=false;
  function inspect(m){
   if(m.type()!=='error')return;
   if(testingPolicy && /Content Security Policy/i.test(m.text()))return;
   console.log(m.text());errors.push(m.text());
  }
  second.on('console',inspect);
  second.on('pageerror',e=>errors.push(e.message));
  await context.addInitScript(()=>{
   if(window!==window.top)return;
   for(const [proto,keys] of [[Storage.prototype,['getItem','setItem','removeItem','clear']],
      [IDBFactory.prototype,['open','deleteDatabase']],[window,['fetch','WebSocket','BroadcastChannel']],
      [Navigator.prototype,['sendBeacon']],[XMLHttpRequest.prototype,['open']]]){
    for(const key of keys)proto[key]=function(){console.error('Forbidden practice API '+key);throw Error(key)};
   }
  });
  const page=await context.newPage();
  page.setDefaultTimeout(7000);
  page.on('pageerror',e=>{errors.push(e.message);console.log(e.stack)});
  page.on('console',inspect);
  const frame=page.frameLocator('#lab-frame');
  const ready=()=>page.waitForFunction(()=>window.AIWiseLab?.state.model&&!document.querySelector('#lab-frame').hasAttribute('data-loading'));
  const first=frame.locator('.fn-card-title').first();
  const button=name=>page.getByRole('button',{name,exact:true}).click();
  const click=s=>page.locator(s).click();
  // Wait in the parent. The scriptless sample cannot schedule its own animation frames.
  async function closePopup(){
   await page.evaluate(async()=>{
    const el=AIWiseLab.state.host;
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    await Promise.allSettled([...el.getAnimations(),...AIWiseLab.state.box.getAnimations()].map(a=>a.finished));
   });
   const rect=await frame.locator('[data-lab-popup] [data-close]').boundingBox();
   await page.mouse.click(rect.x+rect.width/2,rect.y+rect.height/2);
   await page.waitForFunction(()=>!AIWiseLab.state.editing);
  }
  const edit=async value=>{
   await first.dblclick();
   await frame.locator('[data-current] textarea').first().fill(value);
   await closePopup();
   assert.equal(await first.innerText(),value);
  };
  async function act(name){
   const opener=name==='copy'?'#pad-add':'.lab-tools [data-actions]';
   if(await page.getAttribute(opener,'aria-expanded')!=='true')await click(opener);
   await click('.lab-actions [data-act="'+name+'"][data-level="unit"]');
  }
  try{
   await page.goto(origin+'/workspace/practice.html?launch=1&course=ignored&page=c3');
   // No model wait, explicit focus or fill. A user's first click must take typing.
   await click('#pg-try');
   await page.keyboard.type('Ask first');
   await page.keyboard.press('Escape');
   assert.equal(await first.innerText(),'Ask first');
   await page.locator('.pg-state.is-done').waitFor();
   await click('#pg-next');
   await click('#pg-try');await ready();
   assert.equal(await first.innerText(),'Start with a question');
   await page.locator('.pg-state.is-done').waitFor();
   await click('#pg-back');
   await click('button.pg-example .pg-box.is-new');
   await page.keyboard.type('Another question');
   await page.keyboard.press('Escape');
   assert.equal(await first.innerText(),'Another question');
   await click('#lab-undo');await ready();
   console.log('PASS immediate practice typing via guide and example, Escape, completion and undo');
   assert.equal(await page.evaluate(()=>AIWiseLab.state.course),'sample.lesson');
   assert.equal(await page.evaluate(()=>!!(window.AIWiseBackend||window.AIWiseKeys||window.AIWiseWorkspaceRecovery||window.opener)),false);
   // Independently check the sandbox boundary, including failure of a script probe.
   assert.deepEqual(await page.locator('#lab-frame').evaluate(el=>[...el.sandbox].sort()),['allow-same-origin','allow-scripts']);
   assert.equal(await page.evaluate(()=>{
     const d=document.querySelector('#lab-frame').contentDocument;
     return d.scripts.length;
   }),0);
   const original=await first.innerText();
   await edit('Sample edit');
   await click('#lab-undo');await ready();assert.equal(await first.innerText(),original);
   await click('#lab-redo');await ready();assert.equal(await first.innerText(),'Sample edit');
   await click('#save');await button('Save practice version');
   await second.goto(origin+'/workspace/practice.html');
   await second.waitForFunction(()=>window.AIWiseLab?.state.model);
   assert.equal(await second.evaluate(()=>document.querySelector('#lab-frame').contentDocument.querySelector('.fn-card-title').innerText),original);
   await second.click('#pad-versions');await second.click('#layout-open');
   assert.match(await second.innerText('#entries'),/No practice saves/);
   // Walk the guide out of order too. A skipped prerequisite must give feedback.
   const next=()=>second.click('#pg-next');
   const attempt=()=>second.click('#pg-try');
   await second.click('#dismiss');
   await next();await attempt();
   assert.match(await second.innerText('.pg-state'),/Make a change first/);
   for(const action of ['copy','later','hide']){
    await next();
    if(action==='later')await second.click('.pg-example .is-new');
    else await attempt();
    await second.locator('#lab-actions [data-level="unit"][data-act="'+action+'"]:enabled').waitFor();
    assert.equal(await second.evaluate(()=>AIWiseLab.state.ops.length),0);
   }
   await next();await attempt();
   assert.equal(await second.getAttribute('#show-edits','aria-checked'),'true');
   for(const title of ['Simulate team save','Page layout','Final review']){
    await next();await attempt();
    assert.equal(await second.innerText('#heading'),title);
    await second.click('#dismiss');
   }
   await second.close();
   console.log('PASS guide actions for all nine steps without automatic deletion, saving or approval');
   await first.click();await act('copy');
   await closePopup();
   assert.equal(await frame.locator('.fn-card').count(),4);
   await frame.locator('[data-lab-added] .fn-card-title').first().click();
   await act('later');
   assert.equal(await frame.locator('.fn-card:nth-child(3)[data-lab-added]').count(),1);
   await first.click();await act('hide');
   assert.equal(await frame.locator('.fn-card[data-lab-off="hidden"]').count(),1);
   await frame.locator('.fn-card-title').nth(1).click();await act('delete');
   assert.match(await page.innerText('#lab-confirm-note'),/Only the sample changes/);
   await click('#lab-confirm-delete [value="delete"]');
   await frame.locator('.fn-card[data-lab-off="deleted"]').waitFor({state:'attached'});
   await click('#review');await button('Simulate approval');await button('Continue editing');
   await click('#pad-versions');await click('#layout-open');await button('Restore Version 1');await ready();
   assert.equal(await frame.locator('.fn-card').count(),3);
   assert.equal(await first.innerText(),'Sample edit');
   await first.click();await click('#pad-versions');await click('#pad-text');
   assert.match(await page.innerText('#entries'),/Version 1 · Sample edit/);await click('#dismiss');
   await click('#reset');await button('Reset sample');await ready();
   assert.equal(await first.innerText(),original);
   await click('#pad-versions');await click('#layout-open');
   assert.match(await page.innerText('#entries'),/No practice saves/);await click('#dismiss');
   await edit('Temporary');await page.reload();await ready();assert.equal(await first.innerText(),original);
   await page.setViewportSize({width:390,height:800});
   assert.ok(await page.locator('#exit').evaluate(el=>el.getBoundingClientRect().right<=innerWidth));
   const heading=page.locator('#recovery-menu-open');
   assert.ok(await heading.isVisible());
   assert.equal(await heading.innerText(),'New workspace tutorial');
   assert.ok(await heading.evaluate(el=>el.scrollWidth<=el.clientWidth && el.offsetHeight<=el.parentElement.clientHeight));
   await click('#pg-try');
   await page.keyboard.type('Mobile title');
   await page.keyboard.press('Escape');
   assert.equal(await first.innerText(),'Mobile title');
   testingPolicy=true;
   const rejected=await page.evaluate(async()=>{
     const d=document.querySelector('#lab-frame').contentDocument;
     const blocked=[];
     d.addEventListener('securitypolicyviolation',e=>{
       if(e.effectiveDirective.startsWith('script-src'))blocked.push(e.blockedURI);
     });
     const inline=d.createElement('script'),external=d.createElement('script');
     inline.textContent='document.body.dataset.executed="true"';
     external.src='/practice-probe.js';
     d.body.append(inline,external);
     await new Promise(resolve=>setTimeout(resolve,200));
     return {blocked,executed:!!d.body.dataset.executed};
   });
   testingPolicy=false;
   assert.equal(rejected.executed,false);
   assert.ok(rejected.blocked.includes('inline') && rejected.blocked.some(url=>url.endsWith('/practice-probe.js')),JSON.stringify(rejected));
   console.log('PASS sample policy blocked inline and same-origin scripts');
   await click('#exit');await button('Exit tutorial');
   if(!page.isClosed())await Promise.race([page.waitForEvent('close'),page.waitForURL('**/practice-ended.html')]).catch(e=>{if(!page.isClosed())throw e});
   assert.deepEqual(await snapshot(),before);
   assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);
   console.log('PASS practice edits, undo/redo, card changes, mock save, review, restore, reset and exit with no project API or storage activity');
  }catch(e){
   if(!page.isClosed())console.log(await page.evaluate(()=>[document.querySelector('.lab-status')?.textContent,document.body.innerText.slice(0,450),window.AIWiseLab?.state.ops.map(o=>o.type)]));
   console.log({unexpected,errors});throw e;
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close());
