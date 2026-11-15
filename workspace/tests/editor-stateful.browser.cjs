/* Stateful editor regressions. Fixtures, profiles and submissions are isolated.
   This deliberately exercises actual input handlers and preview rerenders. */
const {server,root}=require('./editor-operations.browser.cjs');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true});
  const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
  await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
  const capture=()=>page.evaluate(()=>{const mount=AIWiseStudioEditing.mount;AIWiseStudioEditing.mount=(s,api)=>{window.testState=s;return mount(s,api);};});
  async function start(scope,chapter,locale,item){
   await page.goto(origin+'/workspace/editor-operations-test.html?lang='+locale);await capture();
   await page.evaluate(async({scope,chapter,item})=>{localStorage.clear();await startStudio(scope,chapter,item);},{scope,chapter,item});
   await page.waitForFunction(()=>document.querySelector('[data-cs-edit]')?.disabled===false);
   if(typeof item==='string')await select(item);
  }
  const open=()=>page.locator('[data-cs-edit]').click();
  const close=()=>page.locator('[data-cs-close]').first().click();
  const values=()=>page.evaluate(()=>JSON.stringify(testState.values));
  const stored=()=>page.evaluate(()=>JSON.stringify(Object.entries(localStorage)));
  const select=async(slot,example)=>page.evaluate(({slot,example})=>{
   const i=testState.items.findIndex(v=>v.path===slot&&(example===undefined||v.example===example));
   if(i<0)throw Error('Missing item '+slot+'/'+example);document.querySelector('[data-cs-choice="'+i+'"]').click();
  },{slot,example});
  // Approved Dutch formatting used to detach the catalog node and crash on opening.
  for(const [chapter,slot,key] of [['c1','c1.block-3','Text 2'],['c2','c2.block-14','Text 3'],['c2','c2.block-24','Text 2']]){
   await start('common',chapter,'nl',slot);const before=await values(),raw=await stored();
   for(let pass=0;pass<2;pass++){
    await open();const input=page.locator('.cs-fields [name="'+key+'"]');await input.waitFor();
    assert.equal(await input.locator('..').locator('.cs-formatbar').count(),1,slot+' retains formatting controls');await close();
   }
   assert.equal(await values(),before);assert.equal(await stored(),raw);
   console.log('PASS approved formatted Common reopen '+slot+'/'+key);
  }
  // Newly formatted, not-yet-saved English text must survive close/reopen too.
  await start('common','c1','en','c1.block-3');await open();
  let input=page.locator('.cs-fields [name="Text 2"]');const text=(await input.inputValue())+' unsaved Nederlands 🙂';await input.fill(text);
  await input.evaluate(n=>{n.focus();n.setSelectionRange(0,8);n.dispatchEvent(new Event('select',{bubbles:true}));});
  await input.locator('..').getByRole('button',{name:'Bold',exact:true}).click();
  const unsaved=await values(),raw=await stored();await close();await open();
  assert.equal(await input.inputValue(),text);assert.equal(await values(),unsaved);assert.equal(await stored(),raw,'reopening must not save or replace unsaved work');
  await page.locator('[data-cs-save]').click();await page.waitForFunction(()=>document.querySelector('.cs-status').textContent.startsWith('Draft saved'));
  const saved=await stored();await page.reload();await capture();await page.evaluate(()=>startStudio('common','c1','c1.block-3'));
  await page.waitForFunction(()=>!document.querySelector('[data-cs-edit]').disabled);await select('c1.block-3');await open();
  assert.equal(await input.inputValue(),text);assert.equal(await values(),unsaved);assert.equal(await stored(),saved);
  console.log('PASS fresh Common formatting, unsaved reopen, save and restore');
  // Add beyond the baseline array; clearing the optional note used to call hasOwn(undefined).
  for(const locale of ['en','nl']){
   await start('psychology','c2',locale,'c2.examples');
   const length=await page.evaluate(()=>testState.values['c2.examples'].length);await select('c2.examples',length-1);await open();
   await page.getByRole('button',{name:'Add same card',exact:true}).click();await close();await select('c2.examples',length);await open();
   input=page.locator('.cs-fields [name="typing_note"]');await input.fill('Temporary note');await input.fill('');
   assert.equal(await page.evaluate(n=>Object.hasOwn(testState.values['c2.examples'][n],'typing_note'),length),false);
   await page.getByRole('button',{name:'Undo',exact:true}).click();assert.equal(await input.inputValue(),'Temporary note');
   await page.getByRole('button',{name:'Redo',exact:true}).click();assert.equal(await input.inputValue(),'');
   const final=await values();await page.locator('[data-cs-save]').click();await page.waitForFunction(()=>document.querySelector('.cs-status').textContent.startsWith('Draft saved'));
   const saved=await stored();await page.reload();await capture();await page.evaluate(()=>startStudio('psychology','c2','c2.examples'));
   await page.waitForFunction(()=>!document.querySelector('[data-cs-edit]').disabled);
   assert.deepEqual(JSON.parse(await values()),JSON.parse(final));assert.equal(await stored(),saved);await select('c2.examples',length);await open();assert.equal(await input.inputValue(),'');
   console.log('PASS new optional note clear/undo/redo/save/restore '+locale);
  }
  assert.deepEqual(errors,[]);console.log('PASS stateful regressions; no production access.');
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1;});
