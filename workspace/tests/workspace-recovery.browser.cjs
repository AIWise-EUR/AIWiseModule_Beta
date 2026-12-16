/* Real-browser check of lab/options.js: the options of an arrangement side by side, numbers for what the student
   site has and letters for what was added, the star, and saving as a new option or overwriting.
   Serves the repository from a local port and blocks every other address. No production requests.
   PLAYWRIGHT_MODULE=/path/to/playwright CHROMIUM_PATH=/path/to/chrome node this-file
   LAB_VIEW_SHOTS=/a/folder also writes screenshots there. */
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..'),shots=process.env.LAB_VIEW_SHOTS;
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg'};
const server=http.createServer((req,res)=>{
 const file=path.join(root,decodeURIComponent(new URL(req.url,'http://localhost').pathname));
 if(!file.startsWith(root)||!fs.existsSync(file)||fs.statSync(file).isDirectory()){res.writeHead(404).end();return;}
 res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');res.end(fs.readFileSync(file));
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port,browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
 try{
  const context=await browser.newContext({viewport:{width:1440,height:900}});
  await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
  const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
  page.on('dialog',async dialog=>{errors.push('Unexpected native dialog');await dialog.dismiss();});
  const inner=()=>page.frames().find(frame=>/\/common\/aiwise-c\d-final\.html/.test(frame.url()));
  const gone=selector=>page.waitForSelector(selector,{state:'hidden',timeout:3000}).then(()=>true,()=>false);
  const ready=chapter=>page.waitForFunction(c=>window.AIWiseLab?.state.model?.chapter===c,chapter).catch(async error=>{console.error('Not ready:',await page.evaluate(()=>({status:document.querySelector('.lab-status').textContent,chapter:window.AIWiseLab?.state.chapter,frame:document.querySelector('#lab-frame').src})));throw error;});
  const shot=async name=>{if(shots){await page.waitForTimeout(500);await page.screenshot({path:path.join(shots,name+'.png')});}};
  const openPanel=async()=>{if(await page.getAttribute('.lab-tools [data-actions]','aria-expanded')!=='true')await page.click('.lab-tools [data-actions]');};
  const act=async(name,level='unit')=>{await openPanel();await page.click('.lab-actions [data-act="'+name+'"][data-level="'+level+'"]');};
  // The comparison as it is drawn: one array per column, top to bottom, an empty row as ''.
  const table=()=>page.evaluate(()=>{
   const grid=document.querySelector('#lab-options .lab-opt-grid'),n=Number(grid.style.getPropertyValue('--columns')),heads=[...grid.querySelectorAll('.lab-opt-head')],cells=[...grid.querySelectorAll('.lab-opt-cell')];
   const text=cell=>cell.classList.contains('is-empty')?'':cell.querySelector('b').textContent+(cell.querySelector('i')?' '+cell.querySelector('i').textContent:'');
   return {heads:heads.map(head=>head.querySelector('strong').textContent+(head.querySelector('[aria-pressed="true"]')?' *':'')),columns:heads.map((_,c)=>cells.filter((_,i)=>i%n===c).map(text)),
    // Rows are level: every cell of a row has the same top; and no two cells lie on each other.
    level:cells.every((cell,i)=>Math.abs(cell.getBoundingClientRect().top-cells[i-i%n].getBoundingClientRect().top)<1),
    apart:cells.every((cell,i)=>cells.every((other,j)=>{if(j<=i)return true;const a=cell.getBoundingClientRect(),b=other.getBoundingClientRect();return a.right<=b.left||b.right<=a.left||a.bottom<=b.top||b.bottom<=a.top;})),
    clipped:[...grid.querySelectorAll('.lab-opt-cell i,.lab-opt-cell b')].filter(el=>{const a=el.getBoundingClientRect(),b=el.closest('.lab-opt-cell').getBoundingClientRect();return a.left<b.left||a.right>b.right;}).length,
    buttons:[...document.querySelectorAll('#lab-options .lab-opt-acts button')].map(b=>b.textContent),said:document.querySelector('#lab-options [data-opt-said]').textContent};
  });
  const cards=()=>inner().evaluate(()=>[...document.querySelector('.fn-card').parentElement.querySelectorAll(':scope > .fn-card')].filter(card=>card.getAttribute('data-lab-off')!=='deleted').map(card=>card.querySelector('.fn-card-title').textContent.trim()+(card.getAttribute('data-lab-off')?' (hidden)':'')));
  const choose=async n=>{await inner().click('.fn-card:nth-child('+n+') .fn-card-title');};

  const key='aiwise_workspace_editor_recovery_v1';
  const saved=()=>page.waitForFunction(()=>document.querySelector('#recovery-status').textContent.startsWith('Recovery saved'));
  const edit=async text=>{
    await inner().dblclick('.fn-card-title');
    await inner().evaluate(value=>{const box=document.querySelector('[data-lab-popup]').shadowRoot.querySelector('.box'),field=box.querySelector('[data-current] textarea');field.value=value;field.dispatchEvent(new Event('input',{bubbles:true}));box.querySelector('[data-close]').click();},text);
    await page.click("#popup-confirm [data-keep]");
    await saved();
  };
  await context.route('**/lab/options.js*',async route=>{await new Promise(resolve=>setTimeout(resolve,180));await route.continue();});
  await page.goto(origin+'/workspace/editor.html?page=c2&mode=edit');await ready('c2');await saved();
  assert.equal(await page.title(),'AI-Wise Workspace');
  await edit('Recovery title');
  // A second editing session can cancel without losing the earlier local draft.
  await inner().dblclick('.fn-card-title');
  await inner().evaluate(()=>{
    const box=document.querySelector('[data-lab-popup]').shadowRoot;
    const field=box.querySelector('[data-current] textarea');
    field.value='Do not keep';field.dispatchEvent(new Event('input',{bubbles:true}));
    box.querySelector('[data-cancel]').click();
  });
  await ready('c2');await saved();
  assert.equal(await inner().textContent('.fn-card-title'),'Recovery title');
  await page.reload();await ready('c2');await saved();
  assert.equal(await inner().textContent('.fn-card-title'),'Recovery title','closed window and reload restore wording');
  assert.equal(await page.isDisabled('#lab-undo'),true,'new visit starts new Undo history');
  // A second editor cannot overwrite the first tab's browser recovery.
  const other=await context.newPage();await other.goto(origin+'/workspace/editor.html?page=c2&mode=edit');
  await other.waitForFunction(()=>document.querySelector('#recovery-status').textContent.includes('another tab'));
  assert.equal(await other.isDisabled('#lab-mode'),true);await other.close();
  // Each language retains its own work and options.
  await page.click('#lab-course-trigger');await page.click('#lab-course-menu [data-value="psychology.aws1|nl"]');await ready('c2');await saved();
  await edit('Nederlandse hersteltekst');await page.reload();await ready('c2');await saved();
  assert.equal(await inner().textContent('.fn-card-title'),'Nederlandse hersteltekst');
  await page.click('#lab-course-trigger');await page.click('#lab-course-menu [data-value="psychology.aws1"]');await ready('c2');await saved();
  assert.equal(await inner().textContent('.fn-card-title'),'Recovery title');
  // Explicit shortcuts override only the view. Both recovered language visits survive.
  const launch='&mode=edit&launch=1';
  await page.goto(origin+'/workspace/editor.html?page=c3&course=pedagogical-sciences.inleiding&lang=nl'+launch);
  await ready('c3');await saved();
  assert.equal(await page.inputValue('#lab-course'),'pedagogical-sciences.inleiding|nl');
  assert.equal(new URL(page.url()).searchParams.has('launch'),false);
  await page.hover('#wording-reload');
  await page.waitForSelector('#tool-hint:popover-open');
  assert.match(await page.textContent('#tool-hint'),/latest changes/);
  await page.click('#wording-reload');
  await page.waitForSelector('#lab-frame:not([data-loading])');
  await ready('c3');await saved();
  await page.click('#recovery-menu-open');
  assert.equal(await page.locator('#recovery-menu summary:visible').count(),2);
  assert.equal(await page.locator('#recovery-menu button:visible').count(),2);
  await page.click('#tools-versions summary');
  await page.click('#tools-versions summary');
  await page.locator('#layout-open').waitFor({state:'hidden'});
  await page.click('#example-fields');
  const launched = new URL(await page.getAttribute('#field-frame','src'));
  assert.equal(launched.searchParams.get('scope'),'pedagogical-sciences');
  assert.equal(launched.searchParams.get('lang'),'nl');
  assert.equal(launched.searchParams.get('chapter'),'c3');
  await page.click('#field-back');
  await page.goto(origin+'/workspace/editor.html?page=c2&course=psychology.aws1'+launch);
  await ready('c2');await saved();
  assert.equal(await inner().textContent('.fn-card-title'),'Nederlandse hersteltekst');
  await page.goto(origin+'/workspace/editor.html?page=c2&lang=en'+launch);
  await ready('c2');await saved();
  assert.equal(await inner().textContent('.fn-card-title'),'Recovery title');
  // Real work only: no fabricated team proposals/options in the rollout editor.
  await choose(1);await act('options');await page.waitForSelector('#lab-options[open]');
  assert.equal(await page.locator('#lab-options [data-star]').count(),1);
  assert.match(await page.locator('#lab-options .lab-opt-cell').first().textContent(),/Perception/,'published reference keeps the original title');
  await page.click('#lab-options [data-close]');await gone('#lab-options');
  await choose(1);await act('copy');
  await inner().evaluate(()=>document.querySelector('[data-lab-popup]').shadowRoot.querySelector('[data-close]').click());
  await saved();await choose(1);await act('options');await page.click('#lab-options [data-save="new"]');await saved();
  await page.reload();await ready('c2');await saved();
  assert.equal((await cards()).length,5,'inserted card survives restart');
  await choose(1);await act('options');assert.equal(await page.locator('#lab-options [data-star]').count(),2,'saved option survives restart');
  await page.click('#lab-options [data-close]');await gone('#lab-options');
  // Quota failure must never claim a successful save; exporting remains available.
  await page.evaluate(()=>{window.originalSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='aiwise_workspace_editor_recovery_v1')throw new DOMException('full','QuotaExceededError');return window.originalSet.call(this,k,v);};});
  await inner().dblclick('.fn-card-title');
  await inner().evaluate(()=>{const f=document.querySelector('[data-lab-popup]').shadowRoot.querySelector('[data-current] textarea');f.value='Unsaved quota change';f.dispatchEvent(new Event('input',{bubbles:true}));});
  await page.waitForFunction(()=>document.querySelector('#recovery-status').textContent.startsWith('Not saved'));
  const downloading=page.waitForEvent('download');await page.click('#recovery-menu-open');if(!await page.isVisible('#recovery-archive'))await page.click('#tools-recovery > summary');if(!await page.isVisible('#recovery-export'))await page.click('#tools-files summary');await page.click('#recovery-export');const download=await downloading;assert.match(download.suggestedFilename(),/recovery/);const exportedFile=await download.path();
  await page.evaluate(()=>{Storage.prototype.setItem=window.originalSet;});
  await inner().evaluate(()=>{const f=document.querySelector('[data-lab-popup]').shadowRoot.querySelector('[data-current] textarea');f.value='Recovered after quota';f.dispatchEvent(new Event('input',{bubbles:true}));});await saved();
  await inner().evaluate(()=>document.querySelector('[data-lab-popup]').shadowRoot.querySelector('[data-close]').click());
  await page.click('#popup-confirm [data-keep]');
  await shot('workspace-recovery-desktop');
  // Archive and restore are reversible; original copies are retained.
  await page.click('#recovery-menu-open');if(!await page.isVisible('#recovery-archive'))await page.click('#tools-recovery > summary');await page.click('#recovery-restart');
  assert.ok(await page.isVisible('#recovery-choice [value="discard"]'));
  await Promise.all([page.waitForEvent('load'),page.click('.lab-confirm[open] [value="restart"]')]);await ready('c2');await saved();
  assert.equal((await cards()).length,4);
  await page.click('#recovery-menu-open');if(!await page.isVisible('#recovery-archive'))await page.click('#tools-recovery > summary');await page.click('#recovery-archive');await Promise.all([page.waitForEvent('load'),page.locator('.lab-confirm[open] .recovery-entry button').first().click()]);await ready('c2');await saved();
  assert.equal((await cards()).length,5);assert.equal(await inner().textContent('.fn-card-title'),'Recovered after quota');
  await Promise.all([page.waitForEvent('load'),page.setInputFiles('#recovery-file',exportedFile)]);await ready('c2');await saved();
  assert.equal(await inner().textContent('.fn-card-title'),'Unsaved quota change','exported unsaved work can be imported');
  // An archived copy is deleted only after a second press on the same button; the others and the working copy stay.
  const kept=()=>page.evaluate(key=>({archived:Object.keys(localStorage).filter(k=>k.startsWith(key+':archive:')).length,working:!!localStorage.getItem(key)}),key);
  const before=await kept();assert(before.archived>=2,'there are archived copies to delete: '+before.archived);
  await page.click('#recovery-menu-open');if(!await page.isVisible('#recovery-archive'))await page.click('#tools-recovery > summary');await page.click('#recovery-archive');assert.equal(await page.locator('.lab-confirm[open] .recovery-entry').count(),before.archived);
  await page.locator('.lab-confirm[open] .recovery-delete').first().click();assert.deepEqual(await kept(),before,'one press deletes nothing');
  assert.match(await page.locator('.lab-confirm[open] .recovery-delete').first().textContent(),/Press again/);
  await page.locator('.lab-confirm[open] .recovery-delete').first().click();
  assert.deepEqual(await kept(),{archived:before.archived-1,working:true});assert.equal(await page.locator('.lab-confirm[open] .recovery-entry').count(),before.archived-1);
  await page.locator('.lab-confirm[open]>button').last().click();assert.equal(await page.locator('.lab-confirm[open]').count(),0);
  assert.equal(await inner().textContent('.fn-card-title'),'Unsaved quota change','the working copy is untouched');
  // An incompatible source fingerprint is never replayed or overwritten.
  await page.evaluate(key=>{const data=JSON.parse(localStorage.getItem(key));for(const k in data.base)data.base[k]='changed';localStorage.setItem(key,JSON.stringify(data));},key);
  await page.reload();await page.waitForFunction(()=>document.querySelector('#recovery-status').textContent.startsWith('Recovery paused'));
  assert.equal(await page.isDisabled('#lab-mode'),true);
  assert.ok(await page.evaluate(key=>Object.values(JSON.parse(localStorage.getItem(key)).base).every(v=>v==='changed'),key));
  const snapshot=()=>page.evaluate(key=>({copy:localStorage.getItem(key),archive:Object.keys(localStorage).filter(k=>k.startsWith(key+':archive:')).sort().map(k=>localStorage.getItem(k))}),key);
  const paused=await snapshot();
  const choice=page.locator('#recovery-choice[open]');
  await choice.waitFor();
  assert.match(await choice.locator('h2').innerText(),/C2 · English/);
  await choice.locator('[value="cancel"]').click();
  assert.deepEqual(await snapshot(),paused);
  await page.click('#recovery-menu-open');
  for(const button of await page.locator('#recovery-menu button:visible').all()){
    await button.hover();
    assert.ok(await button.getAttribute('aria-description'));
    await page.waitForFunction(text=>document.querySelector('#tool-hint:popover-open')?.textContent.startsWith(text),await button.getAttribute('aria-description'),{timeout:2000});
  }
  await page.keyboard.press('Escape');
  await page.setViewportSize({width:390,height:844});await shot('workspace-recovery-phone');
  const resume=await page.locator('#resolve-recovery').boundingBox();
  assert.ok(resume.y+resume.height<=(await page.locator('.lab-bar').boundingBox()).y);
  await page.click('#recovery-menu-open');
  assert.ok(await page.isVisible('#recovery-export'));
  assert.ok(await page.evaluate(()=>{const bar=document.querySelector('#editor-tools');return bar.scrollWidth<=bar.clientWidth;}));
  await page.hover('#recovery-export');
  const hint=await page.locator('#tool-hint').boundingBox();
  assert.ok(hint.x>=0 && hint.x+hint.width<=390 && hint.y>=0 && hint.y+hint.height<=844);
  await page.keyboard.press('Escape');
  await page.click('#resolve-recovery');
  await Promise.all([page.waitForEvent('load'),choice.locator('[value="discard"]').click()]);
  await ready('c2');await saved();
  const fresh=await snapshot();
  assert.deepEqual(fresh.archive,paused.archive);
  assert.equal(JSON.parse(fresh.copy).session.course,JSON.parse(paused.copy).session.course);
  assert.equal(JSON.parse(fresh.copy).session.language,JSON.parse(paused.copy).session.language);
  assert.ok(!fresh.copy.includes('Unsaved quota change'));
  const nl=raw=>JSON.parse(raw).session.visits.find(([lang])=>lang==='nl');
  assert.deepEqual(nl(fresh.copy),nl(paused.copy));
  assert.match(fresh.copy,/Nederlandse hersteltekst/);
  await page.evaluate(({key,copy})=>localStorage.setItem(key,copy),{key,copy:paused.copy});
  await page.reload();await choice.waitFor();
  await Promise.all([page.waitForEvent('load'),choice.locator('[value="restart"]').click()]);
  await ready('c2');await saved();
  const archived=await snapshot();
  assert.ok(archived.archive.includes(paused.copy));
  assert.deepEqual(nl(archived.copy),nl(paused.copy));
  assert.ok(!archived.copy.includes('Unsaved quota change'));
  assert.equal(await page.isDisabled('#lab-mode'),false);
  assert.deepEqual(errors,[]);
  console.log('PASS Workspace recovery: restart, languages, options, cross-tab lock, storage failure, export, archive, source mismatch.');
 }finally{await browser.close();server.close();}
})().catch(error=>{console.error(error);process.exit(1);});
