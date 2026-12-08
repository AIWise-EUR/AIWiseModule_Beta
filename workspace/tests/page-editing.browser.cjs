/* Isolated real-browser check of editing on the page. No production requests or personal browser profile.
   PLAYWRIGHT_MODULE=/path/to/playwright CHROMIUM_PATH=/path/to/chrome node this-file
   PAGE_EDITING_SHOTS=/a/folder also writes screenshots there. */
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..');
const harness=`<!doctype html><html><head><meta charset="utf-8">
${['theme','workspace','auth','content-studio','studio-editing','draft-recovery','motion'].map(f=>`<link rel="stylesheet" href="${f}.css">`).join('')}
<script src="motion.js"></script><script src="course-registry.js"></script>
<script src="../pipelines/course-loader.js" data-render-only></script><script src="../pipelines/content-language.js" data-editor-only></script><script src="../pipelines/common-content.js" data-editor-only></script><script src="../pipelines/beta-content.js"></script>
<script>
window.AIWiseAuth={snapshot:()=>({status:'member',role:'admin'}),subscribe(){}};
window.AIWiseBackend={getClient:async()=>({rpc:async()=>({data:{blocks:1,sat_phases:1,example_boxes:1,bidirectional_layout:1}})})};
window.AIWiseControlTower={submissionName:()=> 'Isolated test editor',submitCommonDraft:async data=>{window.submitted=data;return {id:'test-request'};},submitStudioDraft:async data=>{window.submitted=data;return {id:'test-request'};}};
const readFixtures=async(scope,locale='en')=>fetch('/__fixtures/'+scope+'?lang='+locale).then(r=>r.json());
window.AIWiseBetaContent={apply:window.AIWiseBetaContent.apply,editing:readFixtures,read:readFixtures,sources:async()=>[]};
</script>
<script src="layout-sync.js"></script><script src="common-studio.js"></script><script src="page-editing.js"></script><script src="editor-targets.js"></script><script src="studio-editing.js"></script><script src="draft-storage.js"></script><script src="draft-recovery.js"></script><script src="content-studio.js"></script>
</head><body><main></main><script>
window.startStudio=async(scope,chapter,item=0)=>{await AIWiseCourseRegistry.ready;AIWiseContentStudio.dispose();await AIWiseContentStudio.render((id,title,description,body)=>{document.querySelector('main').innerHTML='<h1>'+title+'</h1>'+description+body;},scope,chapter,item);};
</script></body></html>`;
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost');
 if(url.pathname==='/workspace/page-editing-test.html'){res.setHeader('Content-Type','text/html');res.end(harness);return;}
 if(url.pathname.startsWith('/__fixtures/')){
  const scope=url.pathname.slice('/__fixtures/'.length),locale=url.searchParams.get('lang');
  if(!['common','psychology','pedagogical-sciences','dpas'].includes(scope)||!['en','nl'].includes(locale)){res.writeHead(400).end();return;}
  const dir=path.join(root,'content/approved',locale,scope);
  res.setHeader('Content-Type','application/json');res.end(JSON.stringify(fs.readdirSync(dir).filter(f=>f.endsWith('.json')).map(f=>JSON.parse(fs.readFileSync(path.join(dir,f),'utf8')))));return;
 }
 const file=path.resolve(root,'.'+url.pathname);
 if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
 try{res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json'})[path.extname(file)]||'application/octet-stream');res.end(fs.readFileSync(file));}catch{res.writeHead(404).end();}
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true});
  const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
  await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',dialog=>dialog.accept());
  const shot=async name=>{if(process.env.PAGE_EDITING_SHOTS)await page.screenshot({path:path.join(process.env.PAGE_EDITING_SHOTS,name+'.png')});};
  const ready=()=>page.waitForFunction(()=>document.querySelector('[data-cs-edit]')?.disabled===false);
  const start=async(chapter='c2',locale='en')=>{await page.goto(origin+'/workspace/page-editing-test.html?lang='+locale);await page.evaluate(chapter=>startStudio('common',chapter),chapter);await ready();};
  const frame=page.frameLocator('#cs-studio iframe'),win=page.locator('[data-pe-window]'),toggle=page.locator('[data-pe-switch]');
  const status=()=>page.locator('.cs-status').first().textContent();
  const draft=()=>page.evaluate(()=>{const raw=localStorage.getItem(AIWiseLanguage.draftKey('common','c2','en'));return raw&&JSON.parse(raw);});
  const session=fn=>page.evaluate(fn);

  // Only Common, C2, English has the switch.
  await start('c3');assert.equal(await toggle.count(),0,'C3 has no switch');
  await start('c2','nl');assert.equal(await toggle.count(),0,'Dutch has no switch');

  await start();
  assert.equal(await toggle.getAttribute('aria-pressed'),'false','off until switched on');
  assert.equal(await frame.locator('[data-pe-part]').count(),0);
  const editable=await frame.locator('.cs-editable').count();
  await toggle.click();
  await frame.locator('[data-pe-part]').first().waitFor({state:'attached'});
  assert.equal(await toggle.getAttribute('aria-pressed'),'true');
  assert.equal(await frame.locator('.comparison-grid .cs-editable').count(),0,'the comparison no longer opens the side editor');
  assert.equal(await frame.locator('.cs-editable').count(),editable-13,'13 blocks handed over, the rest unchanged');
  assert.equal(await frame.locator('.comparison-grid .cs-edit-label:visible').count(),0,'their Edit buttons are hidden');
  const parts=await frame.locator('[data-pe-part]').count();
  assert.ok(parts>=23,'headings, titles and bodies are parts: '+parts);

  // A click selects and lets the card open as on the page; the side editor stays closed.
  const title=frame.locator('.fn-card-title').first(),card=frame.locator('.fn-card').first(),original=await title.textContent();
  await title.click();
  assert.equal(await card.evaluate(n=>n.classList.contains('open')),true,'the card still opens');
  assert.equal(await page.locator('dialog.cs-editor').evaluate(d=>d.open),false,'side editor stays closed');
  assert.equal(await frame.locator('[data-pe-tint=selected]').count(),1);
  assert.equal(await win.isVisible(),false,'one click does not open the window');
  const over=await frame.locator('body').evaluate(()=>{const a=document.querySelector('[data-pe-tint=selected]').getBoundingClientRect(),b=document.querySelector('.fn-card-title').getBoundingClientRect();return a.left<=b.left&&a.top<=b.top&&a.right>=b.right&&a.bottom>=b.bottom;});
  assert.equal(over,true,'the tint covers the chosen part');
  assert.equal(await page.locator('[data-pe-edit]').isEnabled(),true);

  // Double-click opens the window on that part.
  await title.dblclick();
  await win.waitFor({state:'visible'});
  assert.equal(await win.locator('.kind').textContent(),'Title');
  assert.equal(await win.locator('.tag').textContent(),'Common');
  const field=win.locator('textarea');
  assert.equal(await field.count(),1);assert.equal(await field.inputValue(),original.trim());
  assert.equal(await win.locator('[data-save]').isDisabled(),await page.locator('[data-cs-save]').first().isDisabled(),'Save follows the editor’s own button');
  const typed=original.trim()+' — typed on the page 🙂';
  await field.fill(typed);
  assert.equal((await title.textContent()).trim(),typed,'the page shows the wording as typed');
  assert.match(await win.locator('.status').textContent(),/Unsaved edits/);
  assert.equal(await win.locator('[data-undo]').isVisible(),true);
  assert.equal(await draft(),null,'typing alone stores nothing');
  await shot('typed');
  await win.locator('[data-save]').click();
  await page.waitForFunction(()=>document.querySelector('.cs-status')?.textContent.startsWith('Draft saved in this browser'));
  assert.match(await win.locator('.status').textContent(),/^Draft saved in this browser/);
  const saved=await draft(),path0=await session(()=>AIWisePageEditing&&[...document.querySelector('#cs-studio iframe').contentDocument.querySelectorAll('.fn-card')][0].dataset.csCommonItem);
  assert.equal(saved.schema,1);assert.equal(saved.scope,'common');assert.equal(saved.chapter,'c2');assert.equal(saved.locale,'en');
  const changed=Object.entries(saved.slots).flatMap(([block,fields])=>block==='_studio'?[]:Object.keys(fields).filter(key=>fields[key]!==saved.baseSlots[block][key]).map(key=>[block,key]));
  assert.equal(changed.length,1,'one field differs from the baseline');
  const [block,key]=changed[0];
  assert.equal(saved.slots[block][key].trim(),typed);
  assert.equal(saved.slots[block][key].replace(typed,original.trim()),saved.baseSlots[block][key],'white space around the wording is kept');
  assert.ok(path0!==undefined);

  // A heading stays one line; a body can be typed and taken back.
  await field.fill('First line\nsecond line');
  assert.equal(await field.inputValue(),'First line second line');
  await win.locator('[data-undo]').click();
  assert.equal(await field.inputValue(),original.trim(),'undo returns to the wording the window opened with');
  await field.fill(typed);
  assert.equal(await win.locator('[data-save]').isDisabled(),true,'the same wording as the saved draft leaves nothing to save');
  const body=frame.locator('.fn-card-body').first(),bodyText=await body.textContent();
  await body.click();
  await win.locator('.kind').filter({hasText:'Body'}).waitFor();
  assert.equal(await win.locator('textarea').first().inputValue(),bodyText.trim().slice(0,(await win.locator('textarea').first().inputValue()).length),'a click moves the open window to the next part');
  await win.locator('textarea').first().fill('Changed body');
  assert.match(await body.textContent(),/Changed body/);
  await win.locator('[data-undo]').click();
  assert.equal(await body.textContent(),bodyText);
  assert.equal(await win.locator('[data-undo]').isVisible(),false);

  // The window moves by its title bar, resizes, and stays inside the Workspace window.
  await page.waitForTimeout(150);
  const before=await win.locator('.box').boundingBox();
  await page.mouse.move(before.x+120,before.y+18);await page.mouse.down();await page.mouse.move(before.x+420,before.y+118,{steps:5});await page.mouse.up();
  const moved=await win.locator('.box').boundingBox();
  assert.ok(Math.abs(moved.x-before.x-300)<3&&Math.abs(moved.y-before.y-100)<3,'dragged by the title bar');
  await page.mouse.move(moved.x+60,moved.y+18);await page.mouse.down();await page.mouse.move(5000,5000,{steps:5});await page.mouse.up();
  const edge=await win.locator('.box').boundingBox();
  assert.ok(edge.x+edge.width<=1440&&edge.y+edge.height<=1000,'kept inside the window');
  assert.equal(await win.isVisible(),true,'dragging does not close it');
  await shot('window');
  await page.keyboard.press('Escape');
  assert.equal(await win.isVisible(),false,'Escape closes');

  // The saved draft is the editor's own: it is restored on reload and the side editor shows it.
  const raw=await page.evaluate(()=>localStorage.getItem(AIWiseLanguage.draftKey('common','c2','en')));
  await page.reload();await page.evaluate(()=>startStudio('common','c2'));await ready();
  assert.match(await status(),/Saved browser draft restored/);
  await frame.locator('[data-pe-part]').first().waitFor({state:'attached'});
  assert.equal(await toggle.getAttribute('aria-pressed'),'true','the switch is remembered for this tab');
  assert.equal((await title.textContent()).trim(),typed);
  assert.equal(await page.evaluate(()=>localStorage.getItem(AIWiseLanguage.draftKey('common','c2','en'))),raw,'opening is not a write');
  await toggle.click();
  assert.equal(await frame.locator('[data-pe-part]').count(),0);assert.equal(await frame.locator('[data-pe-layer]').count(),0);
  assert.equal(await frame.locator('.cs-editable').count(),editable,'switching off gives every block back');
  await card.locator('xpath=preceding-sibling::button[1]').click();
  assert.equal(await page.locator('.cs-fields [name]').first().inputValue(),await page.evaluate(([block,key])=>JSON.parse(localStorage.getItem(AIWiseLanguage.draftKey('common','c2','en'))).slots[block][key],[block,key]),'the side editor shows the same saved field');
  await page.locator('[data-cs-close]').first().click();

  // Review path unchanged: the saved draft is what gets sent.
  assert.equal(await page.locator('[data-cs-submit]').isEnabled(),true);
  await page.locator('[data-cs-submit]').click();await page.locator('[data-cs-submit-summary]').fill('Isolated check');await page.locator('.cs-submit-form [type=submit]').click();
  await page.waitForFunction(()=>!!window.submitted);
  assert.equal(await page.evaluate(()=>submitted.raw),raw);assert.equal(await page.evaluate(([block,key])=>submitted.slots[block][key].trim(),[block,key]),typed);
  assert.deepEqual(errors,[]);
  console.log('PASS editing on the page: switch, select, window, type, save, undo, move, reload, side editor, submission. '+parts+' parts.');
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);server.close();process.exitCode=1;});
