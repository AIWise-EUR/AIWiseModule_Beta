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
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('Browser error: '+e.message);});page.on('dialog',d=>d.accept());
  const capture=()=>page.evaluate(()=>{const mount=AIWiseStudioEditing.mount;AIWiseStudioEditing.mount=(s,api)=>{window.testState=s;return mount(s,api);};});
  async function start(scope,chapter,locale,item,legacy=false){
   await page.goto(origin+'/workspace/editor-operations-test.html?lang='+locale);await capture();
   await page.evaluate(async({scope,chapter,item,legacy})=>{localStorage.clear();if(legacy)window.testCapabilities={blocks:1,sat_phases:1,example_boxes:1,bidirectional_layout:0};await startStudio(scope,chapter,item);},{scope,chapter,item,legacy});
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
   input=page.locator('.cs-fields [name="typing_note"]');await input.fill('Temporary note');
   await input.evaluate(n=>{n.focus();n.setSelectionRange(0,9);n.dispatchEvent(new Event('select',{bubbles:true}));});
   await input.locator('..').getByRole('button',{name:'Bold',exact:true}).click();await input.fill('');
   assert.equal(await page.evaluate(()=>AIWiseStudioBlocks.valid(testState.values._studio,testState.values)),true);
   assert.equal(await page.evaluate(n=>Object.hasOwn(testState.values['c2.examples'][n],'typing_note'),length),false);
   await page.getByRole('button',{name:'Undo',exact:true}).click();assert.equal(await input.inputValue(),'Temporary note');
   await page.getByRole('button',{name:'Redo',exact:true}).click();assert.equal(await input.inputValue(),'');
   const final=await values();await page.locator('[data-cs-save]').click();await page.waitForFunction(()=>document.querySelector('.cs-status').textContent.startsWith('Draft saved'));
   const saved=await stored();await page.reload();await capture();await page.evaluate(()=>startStudio('psychology','c2','c2.examples'));
   await page.waitForFunction(()=>!document.querySelector('[data-cs-edit]').disabled);
   assert.deepEqual(JSON.parse(await values()),JSON.parse(final));assert.equal(await stored(),saved);await select('c2.examples',length);await open();assert.equal(await input.inputValue(),'');
   console.log('PASS new optional note clear/undo/redo/save/restore '+locale);
  }
  // Compare descriptors with the independently implemented, real editor controls.
  // Include every item, already-formatted approved content and both language modes.
  let inspected=0;
  for(const locale of ['en','nl'])for(const scope of ['psychology','pedagogical-sciences','dpas','common'])for(const chapter of scope==='common'?['c1','c2','c3','map']:['c2','c3']){
   await start(scope,chapter,locale,0);
   const result=await page.evaluate(()=>{
    const s=testState,T=AIWiseEditorTargets,problems=[],before=JSON.stringify(s.values),raw=JSON.stringify(Object.entries(localStorage));let count=0;
    function leaves(value,path=[]){return typeof value==='string'?[{path,value}]:Object.entries(value).flatMap(([key,v])=>leaves(v,[...path,key]));}
    for(let index=0;index<s.items.length;index++){
     document.querySelector('[data-cs-choice="'+index+'"]').click();document.querySelector('[data-cs-edit]').click();
     const item=s.items[index],value=item.example===undefined?s.values[item.path]:s.values[item.path][item.example];
     const expected=item.example===undefined?leaves(value):T.exampleFields.map(key=>({path:[key],value:value[key]||''}));
     if(item.titlePath)expected.unshift({path:[],value:s.values[item.titlePath],slot:item.titlePath});
     const controls=[...document.querySelectorAll('.cs-fields [name]')];
     if(controls.length!==expected.length)problems.push({slot:item.path,kind:'field-count',actual:controls.length,expected:expected.length});
     expected.forEach((leaf,i)=>{
      const input=controls.find(n=>n.name===(leaf.path.join('.')||'value')),slot=leaf.slot||item.path,keys=item.example===undefined||leaf.slot?leaf.path:[String(item.example),...leaf.path];
      const rule=T.field(s,slot,keys,leaf.value),choices=input?.tagName==='SELECT'?[...input.options].map(o=>o.value):null;
      const actual={name:input?.name,control:input?.tagName.toLowerCase(),value:input?.value,choices,format:!!input?.parentElement.querySelector('.cs-formatbar')};
      const expected={name:leaf.path.join('.')||'value',control:rule.control,value:leaf.value,choices:rule.choices,format:rule.formatOffered&&T.capabilities(s).boxTools};
      if(JSON.stringify(actual)!==JSON.stringify(expected))problems.push({slot,keys,actual,expected});count++;
     });
     document.querySelector('[data-cs-close]').click();
    }
    if(JSON.stringify(s.values)!==before)problems.push('opening changed values');
    if(JSON.stringify(Object.entries(localStorage))!==raw)problems.push('opening changed storage');
    return {count,problems};
   });
   assert.deepEqual(result.problems,[],[scope,chapter,locale].join('/'));inspected+=result.count;
   console.log('PASS actual controls '+[scope,chapter,locale].join('/')+' '+result.count+' fields');
  }
  // Exercise the conditional states that are absent from some approved snapshots.
  await start('dpas','c3','en','c3.amd_example');
  await page.evaluate(()=>{testState.values['c3.amd_example'].items[0].tag='';testState.blockEditing.update();});await open();
  assert.deepEqual(await page.locator('.cs-fields [name="items.0.tag"] option').evaluateAll(ns=>ns.map(n=>n.value)),['','adopt','modify','discard']);await close();
  await select('c3.template_compare.xml');
  for(const value of ['role','adopt','modify','discard','']){
   await page.evaluate(value=>{testState.values['c3.template_compare.xml'][0].tag=value;testState.blockEditing.update();},value);await open();
   assert.equal(await page.locator('.cs-fields [name="0.tag"]').evaluate(n=>n.tagName),['adopt','modify','discard'].includes(value)?'SELECT':'INPUT');await close();
  }
  // Legacy Dutch entry remains plain, including the existing no-history box editor.
  await start('common','c2','nl',0,true);
  const boxSlot=await page.evaluate(()=>testState.values._studio.boxes[0].slot);await select(boxSlot);await open();
  assert.equal(await page.locator('.cs-fields .cs-formatbar').count(),0);
  const legacyInput=page.locator('.cs-block-actions textarea').first();const legacyBefore=await page.evaluate(()=>testState.undo.length);
  await legacyInput.fill((await legacyInput.inputValue())+' legacy edit');assert.equal(await page.evaluate(()=>testState.undo.length),legacyBefore);await close();
  await start('psychology','c2','nl','c2.sat_example',true);await open();
  assert.equal(await page.getByRole('button',{name:'Add Self–AI box',exact:true}).count(),0);
  assert.ok(await page.locator('.cs-fields [name="phases.0.steps.0.actor"]').count());await close();
  // Exercise all supported added-box templates, including ones absent from approved data.
  for(const template of ['gradient-row','fn-card','dual-card','sl-card','text']){
   let selected;
   for(const chapter of ['c1','c2','c3']){
    await start('common',chapter,'en',0);
    selected=await page.evaluate(template=>{
     const M=AIWiseStudioBlocks;
     const block=testState.commonBlocks.find(b=>!b.node.closest('header,footer,nav,svg')&&b.node.closest('main')&&M.candidates(b.node,template).length);
     if(!block)return null;
     const choices=M.templates.filter(t=>t!=='text').flatMap(type=>M.candidates(block.node,type).map(()=>type));
     return {slot:block.path,index:choices.indexOf(template),chapter:testState.chapter};
    },template);
    if(selected)break;
   }
   assert.ok(selected,'template source '+template);await select(selected.slot);await open();
   const previous=await page.evaluate(()=>testState.values._studio?.boxes.length||0);
   if(template==='text')await page.getByRole('button',{name:'Add text box',exact:true}).click();
   else await page.evaluate(index=>{
    const menu=[...document.querySelectorAll('.cs-block-actions details')].find(n=>n.querySelector('summary')?.textContent==='Add same box after…');
    menu.querySelectorAll('button')[index].click();
   },selected.index);
   assert.equal(await page.evaluate(()=>testState.values._studio.boxes.length),previous+1);
   const box=page.locator('.cs-block-actions > fieldset').last(),field=box.locator('textarea').first();await field.fill(template+' preserved 🙂');
   await field.evaluate(n=>{n.focus();n.setSelectionRange(0,4);n.dispatchEvent(new Event('select',{bubbles:true}));});
   await field.locator('..').getByRole('button',{name:'Bold',exact:true}).click();
   const state=await values(),id=await page.evaluate(()=>testState.values._studio.boxes.at(-1).id);
   await box.getByRole('button',{name:'Duplicate',exact:true}).click();await page.getByRole('button',{name:'Undo',exact:true}).click();assert.equal(await values(),state);
   await close();await open();assert.equal(await values(),state,'unsaved added box preserved');
   assert.equal(await page.evaluate(id=>testState.frame.contentDocument.querySelectorAll('[data-studio-box="'+id+'"]').length,id),1);
   await page.locator('[data-cs-save]').click();await page.waitForFunction(()=>document.querySelector('.cs-status').textContent.startsWith('Draft saved'));
   const raw=await stored();await page.reload();await capture();await page.evaluate(({chapter,slot})=>startStudio('common',chapter,slot),selected);
   await page.waitForFunction(()=>!document.querySelector('[data-cs-edit]').disabled);assert.deepEqual(JSON.parse(await values()),JSON.parse(state));assert.equal(await stored(),raw);
   console.log('PASS added template '+template+' create/edit/format/duplicate/undo/reopen/save/restore');
  }
  console.log('PASS empty AMD, XML chooser states, legacy Dutch box/SAT entry; '+inspected+' controls compared.');
  assert.deepEqual(errors,[]);console.log('PASS stateful regressions; no production access.');
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1;});
