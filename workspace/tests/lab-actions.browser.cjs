/* Real-browser check of stage 2 of the lab prototype (lab/actions.js): adding, moving, hiding and deleting,
   another kind, different for one bachelor, emphasis and links, and the list of operations behind them.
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
  let allowDeletion=true,confirmations=0;
  page.on('dialog',async dialog=>{errors.push('Unexpected native dialog');await dialog.dismiss();});
  const chooseCourse=async value=>{await page.click('#lab-course-trigger');await page.click('#lab-course-menu [data-value="'+value+'"]');};
  const inner=()=>page.frames().find(frame=>/\/common\/aiwise-c\d-final\.html/.test(frame.url()));
  // A pane fades out before it is taken away, so its going is waited for.
  const gone=selector=>page.waitForSelector(selector,{state:'hidden',timeout:3000}).then(()=>true,()=>false);
  const goTo=(chapter,section='')=>page.evaluate(([chapter,section])=>window.AIWiseLab.go({chapter,section}),[chapter,section]);
  const ready=async(chapter,bachelor)=>{await page.waitForFunction(([c,b])=>{const lab=window.AIWiseLab;return lab?.state.model?.chapter===c&&(!b||lab.bachelor().id===b);},[chapter,bachelor]).catch(async error=>{console.error('Readiness failure',await page.evaluate(()=>({status:document.querySelector('.lab-status').textContent,chapter:window.AIWiseLab.state.chapter,model:window.AIWiseLab.state.model?.chapter,frame:document.querySelector('iframe').src})),errors);throw error;});await page.waitForTimeout(400);};
  const shot=async name=>{if(shots){await page.waitForTimeout(500);await page.screenshot({path:path.join(shots,name+'.png')});}};
  const inWindow=(fn,arg)=>inner().evaluate(([source,value])=>new Function('box','value','return ('+source+')(box,value)')(document.querySelector('[data-lab-popup]').shadowRoot.querySelector('.box'),value),[fn.toString(),arg]);
  const windowOpen=()=>inner().evaluate(()=>!document.querySelector('[data-lab-popup]').hidden);
  const type=(value,at=0)=>inWindow((box,[value,at])=>{const field=box.querySelectorAll('[data-current] textarea')[at];field.value=value;field.dispatchEvent(new Event('input',{bubbles:true}));},[value,at]);
  const closeWindow=async()=>{if(await windowOpen())await inWindow(box=>box.querySelector('[data-close]').click());};
  const changes=()=>page.evaluate(()=>window.AIWiseLab.changes().map(line=>line.place.label+' ['+line.what.join(', ')+']'+(line.who?' '+line.who:'')));
  const ops=()=>page.evaluate(()=>window.AIWiseLab.state.ops.map(op=>op.type));
  const answerDelete=async()=>{
    await page.waitForSelector('#lab-confirm-delete[open]');
    assert.equal(await page.evaluate(()=>document.querySelector('#lab-confirm-delete').matches(':modal')),true);
    assert.equal(await page.evaluate(()=>document.activeElement?.value),'cancel','Cancel receives initial focus');
    assert.match(await page.textContent('#lab-confirm-note'),/Undo/);
    if(!confirmations)await shot('lab-delete-confirm');
    confirmations++;
    await page.evaluate(()=>{window.deleteDialogClosed=false;document.querySelector('#lab-confirm-delete').addEventListener('close',()=>{window.deleteDialogClosed=true;},{once:true});});
    if(allowDeletion==='escape')await page.keyboard.press('Escape');
    else await page.click('#lab-confirm-delete [value="'+(allowDeletion?'delete':'cancel')+'"]');
    await page.waitForFunction(()=>window.deleteDialogClosed);
    await page.waitForSelector('#lab-confirm-delete',{state:'hidden'});
  };
  const deleteHovered=async()=>{await inner().click('[data-lab-delete]');await answerDelete();};
  const act=async(name,level,kind)=>{await page.click('#lab-actions [data-act="'+name+'"][data-level="'+level+'"]'+(kind?'[data-kind-id="'+kind+'"]':''));if(name==='delete')await answerDelete();};
  const openPanel=async()=>{if(await page.getAttribute('.lab-tools [data-actions]','aria-expanded')!=='true')await page.click('.lab-tools [data-actions]');};
  const cards=()=>inner().evaluate(()=>[...document.querySelector('.comparison-col-body').children].filter(card=>getComputedStyle(card).display!=='none').map(card=>card.querySelector('.fn-card-title').textContent.trim()+(card.getAttribute('data-lab-off')?' ('+card.getAttribute('data-lab-off')+')':'')));

  // 1. The panel says what can be done to the chosen part, its card and its section.
  await page.goto(origin+'/lab/group-view.html?page=c2&mode=edit');await ready('c2');
  const first=await cards();assert.equal(first.length,4);
  // Hover-to-delete: crossing onto the corner button keeps the exact hovered part.
  await inner().hover('.fn-card-title');
  await inner().waitForSelector('[data-lab-delete]:not([hidden])');
  assert.match(await inner().getAttribute('[data-lab-delete]','aria-label'),/Delete title: Perception/);
  await inner().hover('[data-lab-delete]');
  assert.equal(await inner().isVisible('[data-lab-delete]'),true);
  await shot('lab-hover-delete');
  assert.equal(await page.isDisabled('#lab-undo'),true);assert.equal(await page.isDisabled('#lab-redo'),true);
  allowDeletion=false;
  await deleteHovered();
  assert.deepEqual(await ops(),[],'cancel leaves content and history unchanged');
  assert.equal(await inner().evaluate(()=>document.querySelector('.fn-card-title').checkVisibility()),true);
  assert.equal(await page.isDisabled('#lab-undo'),true);
  allowDeletion=true;await inner().hover('.fn-card-title');
  await deleteHovered();
  assert.equal(await inner().evaluate(()=>document.querySelector('.fn-card-title').checkVisibility()),false);
  assert.equal(await inner().evaluate(()=>document.querySelector('.fn-card').getAttribute('data-lab-off')),null,'only the highlighted part is deleted, not its card');
  await page.hover('#lab-mode');
  assert.equal(await inner().isVisible('[data-lab-delete]'),false);
  assert.deepEqual(await ops(),['off']);
  assert.equal(confirmations,2,'one prompt for each attempt, including cancellation');
  await page.click('#lab-undo');await ready('c2');
  assert.equal(await inner().evaluate(()=>document.querySelector('.fn-card-title').checkVisibility()),true);
  assert.equal(await page.isDisabled('#lab-redo'),false);
  await page.click('#lab-redo');await ready('c2');
  assert.equal(await inner().evaluate(()=>document.querySelector('.fn-card-title').checkVisibility()),false);
  assert.equal(confirmations,2,'redo replays the confirmed action without a second dialog');
  await goTo('c1');await ready('c1');await goTo('c2','section-2');await ready('c2');
  assert.equal(await inner().evaluate(()=>document.querySelector('.fn-card-title').checkVisibility()),false);
  await page.evaluate(()=>window.AIWiseLab.undo(window.AIWiseLab.changes()[0].key));await ready('c2');
  assert.equal(await inner().evaluate(()=>document.querySelector('.fn-card-title').checkVisibility()),true);
  // Reading offers no delete control, and hovering another part overrides selection.
  await page.click('#lab-mode');await inner().hover('.fn-card-title');
  assert.equal(await inner().isVisible('[data-lab-delete]'),false);
  await page.click('#lab-mode');await inner().click('.fn-card-title');
  await inner().hover('.fn-card:nth-child(2) .fn-card-title');
  assert.match(await inner().getAttribute('[data-lab-delete]','aria-label'),/Emotional processing/);
  await inner().focus('[data-lab-delete]');await page.keyboard.press('Enter');await answerDelete();
  assert.equal(await inner().evaluate(()=>document.querySelector('.fn-card-title').checkVisibility()),true);
  assert.equal(await inner().evaluate(()=>document.querySelector('.fn-card:nth-child(2) .fn-card-title').checkVisibility()),false);
  await page.evaluate(()=>window.AIWiseLab.undoAll());await ready('c2');
  // A fresh action after Undo discards Redo, including across a page change.
  await inner().hover('.fn-card-title');await deleteHovered();
  await goTo('c1');await ready('c1');await page.click('#lab-undo');await ready('c2');
  assert.equal(await page.isDisabled('#lab-redo'),false);
  await inner().hover('.fn-card:nth-child(2) .fn-card-title');await deleteHovered();
  assert.equal(await page.isDisabled('#lab-redo'),true);
  await page.evaluate(()=>window.AIWiseLab.undoAll());await ready('c2');
  await inner().click('.fn-card-title');await openPanel();
  // The panel hangs from the floating controls: next to them, not over them, and inside the screen.
  // The panel grows a little as it comes; it is measured once it has arrived.
  await page.waitForFunction(()=>!document.querySelector('#lab-actions').getAnimations().length);
  assert.deepEqual(await page.evaluate(()=>{const panel=document.querySelector('#lab-actions').getBoundingClientRect(),pane=document.querySelector('#lab-dock').getBoundingClientRect();return {inside:panel.left>=0&&panel.right<=innerWidth&&panel.top>=0&&panel.bottom<=innerHeight,beside:panel.bottom<=pane.top||panel.top>=pane.bottom,ends:Math.abs(panel.right-pane.right)<1};}),{inside:true,beside:true,ends:true});
  assert.deepEqual(await page.$$eval('#lab-actions h3',heads=>heads.map(head=>head.textContent.replace(/\s+/g,' ').trim())),['This part Title','This card '+first[0],'This section Human vs GenAI: a functional comparison']);
  assert.match(await page.textContent('.lab-actions-note'),/Undo it under Tools/);
  assert.equal(await page.isDisabled('#lab-actions [data-act="earlier"][data-level="unit"]'),true,'the first card has nothing before it');
  await shot('lab2-1-panel');

  // Direct deletion needs no preliminary hide. Undo restores the affected level.
  for (const level of ['part','unit','section']) {
    await inner().click('.fn-card-title');await openPanel();
    allowDeletion=false;await act('delete',level);
    assert.deepEqual(await ops(),[],'cancelling Actions deletion changes nothing');
    allowDeletion=true;
    await act('delete',level);
    assert.equal(await page.evaluate(()=>window.AIWiseLab.state.selected),null);
    assert.equal(await inner().evaluate(()=>document.querySelector('.fn-card-title').checkVisibility()),false);
    assert.deepEqual(await page.evaluate(()=>window.AIWiseLab.state.ops.map(op=>op.how)),['deleted']);
    await goTo('c1');await ready('c1');await goTo('c2','section-2');await ready('c2');
    assert.equal(await inner().evaluate(()=>document.querySelector('.fn-card-title').checkVisibility()),false,'deletion survives navigating away and back');
    await page.evaluate(()=>window.AIWiseLab.undo(window.AIWiseLab.changes()[0].key));await ready('c2');
    assert.equal(await inner().evaluate(()=>document.querySelector('.fn-card-title').checkVisibility()),true,'undo restores the deleted target');
    assert.deepEqual(await ops(),[]);
  }
  await inner().click('.fn-card-title');await openPanel();

  // 2. One more of the same: another card after the chosen one, opened so it can be typed.
  await page.hover('#lab-actions [data-act="copy"]');
  assert.match(await inner().textContent('[data-lab-insert]'),/New card here/);
  await act('copy','unit');
  assert.deepEqual(await cards(),[first[0],'Title',...first.slice(1)]);
  assert.equal(await windowOpen(),true);
  assert.deepEqual(await inWindow(box=>({name:box.querySelector('.kind').textContent,parts:[...box.querySelectorAll('.part .label')].map(label=>label.textContent),values:[...box.querySelectorAll('.part textarea')].map(field=>field.value)})),{name:'New card',parts:['Title','Body'],values:['Title','Body']});
  await type('Attention');
  assert.equal((await cards())[1],'Attention');
  await page.click('#lab-undo');await ready('c2');
  assert.equal((await cards())[1],'Title','Undo restores the previous wording, retaining the addition');
  await page.click('#lab-redo');await ready('c2');
  assert.equal((await cards())[1],'Attention','Redo restores the edited wording');
  // The copy opens and closes like the page's own cards.
  await closeWindow();
  const openNow=()=>inner().evaluate(()=>document.querySelector('[data-lab-added]').classList.contains('open'));
  const was=await openNow();await inner().click('[data-lab-added] .fn-card-title');assert.equal(await openNow(),!was);
  assert.deepEqual(await ops(),['add','words']);
  await shot('lab2-2-added-card');

  // 3. Moving: the card changes places with its neighbours; several steps are one move.
  await openPanel();await act('later','unit');await act('later','unit');
  assert.deepEqual(await cards(),[first[0],first[1],first[2],'Attention',first[3]]);
  await act('earlier','unit');
  assert.deepEqual(await cards(),[first[0],first[1],'Attention',first[2],first[3]]);
  assert.deepEqual(await ops(),['add','words','move']);

  // 4. Hiding stays separate from direct deletion; the hidden list still supports deletion.
  await inner().click('.fn-card:nth-child(2) .fn-card-title');await act('hide','unit');
  assert.equal((await cards())[1],first[1]+' (hidden)');
  assert.equal(await page.getAttribute('#lab-actions [data-act="hide"][data-level="unit"]','aria-pressed'),'true');
  await page.click('#lab-mode');assert.deepEqual(await cards(),[first[0],'Attention',first[2],first[3]]);
  await page.click('#lab-mode');assert.equal((await cards()).length,5);
  await inner().click('.fn-card:nth-child(4) .fn-card-title');await openPanel();
  assert.equal(await page.locator('#lab-actions [data-act="delete"]').count(),3,'the panel offers direct deletion at each level');
  await act('hide','unit');
  await page.click('#lab-side-open');await page.click('#lab-side [data-tab="tools"]');
  assert.deepEqual(await page.$$eval('#lab-side .lab-hidden strong',names=>names.map(name=>name.textContent)),['card “'+first[1]+'”','card “'+first[2]+'”']);
  await page.click('#lab-side [data-hidden-delete="1"]');await answerDelete();
  assert.deepEqual(await cards(),[first[0],first[1]+' (hidden)','Attention',first[3]]);
  assert.equal((await page.evaluate(()=>window.AIWiseLab.state.selected)),null,'what was chosen inside the deleted card is let go');
  assert.deepEqual(await page.$$eval('#lab-side .lab-hidden strong',names=>names.map(name=>name.textContent)),['card “'+first[1]+'”']);

  // 5. The list of changes names each step, and one step can be taken back without the others.
  assert.deepEqual(await changes(),['Added: card after “'+first[0]+'” [added]','Title: Attention [reworded]','Moved: card “Attention” [moved]','Hidden: card “'+first[1]+'” [hidden]','Deleted: card “'+first[2]+'” [deleted]']);
  await shot('lab2-5-changes');
  await page.click('#lab-side [data-back="4"]');await ready('c2');
  assert.deepEqual(await cards(),[first[0],first[1]+' (hidden)','Attention',first[2],first[3]],'the deleted card is back; everything else is replayed');

  // 6. Another page and back: the list is replayed.
  await goTo('c1');await ready('c1');
  await goTo('c2','section-2');await ready('c2');
  assert.deepEqual(await cards(),[first[0],first[1]+' (hidden)','Attention',first[2],first[3]]);
  // Taking back what was added takes what was done to it along.
  await page.click('#lab-side [data-back="0"]');await ready('c2');
  assert.deepEqual(await cards(),[first[0],first[1]+' (hidden)',first[2],first[3]]);
  assert.deepEqual(await changes(),['Hidden: card “'+first[1]+'” [hidden]']);
  // Shown again from the same list.
  await page.click('#lab-side [data-hidden-show="0"]');
  assert.deepEqual(await cards(),first);assert.deepEqual(await ops(),[]);
  assert.equal(await page.locator('#lab-side .lab-hidden').count(),0);
  await page.click('#lab-side [data-close]');

  // 7. Another kind: the part takes the look the page gives that kind, and can be put back.
  const look=selector=>inner().evaluate(selector=>{const style=getComputedStyle(document.querySelector(selector));return style.fontSize+' '+style.fontWeight+' '+style.fontFamily;},selector);
  const bodyLook=await look('.fn-card-body'),headLook=await look('.part-header');
  await inner().click('.fn-card-title');await inner().click('.fn-card-body');await openPanel();
  assert.deepEqual(await page.$$eval('#lab-actions [data-kind] option',options=>options.map(option=>option.textContent)),['Body (as the page has it)','Sub-heading','Title']);
  await page.selectOption('#lab-actions [data-kind]','sub-heading');
  assert.equal(await look('.fn-card-body'),headLook);
  assert.match(await page.getAttribute('.lab-tools','aria-label'),/^Selected part: Sub-heading, Common$/);
  assert.deepEqual(await changes(),['Sub-heading: '+(await inner().evaluate(()=>window.parent.AIWiseLab.clip(document.querySelector('.fn-card-body').textContent.replace(/\s+/g,' ').trim())))+' [kind changed]']);
  await inner().dblclick('.fn-card-body');await inWindow(box=>box.querySelector('[data-reset]').click());
  assert.equal(await look('.fn-card-body'),bodyLook);assert.deepEqual(await ops(),[]);
  await closeWindow();

  // 8. Different for one bachelor: the wording becomes that bachelor's own; the others keep the Common wording.
  const bodyText=()=>inner().evaluate(()=>document.querySelector('.fn-card-body').textContent.trim());
  const common=await bodyText();
  await inner().click('.fn-card-body');await openPanel();await act('differ','part');
  assert.match(await page.getAttribute('.lab-tools','aria-label'),/Differs by bachelor · showing Psychology/);
  await inner().dblclick('.fn-card-body');await type('For psychology students only.');
  assert.deepEqual(await changes(),['Body: For psychology students only. [made to differ, reworded] Psychology']);
  await closeWindow();
  await chooseCourse('pedagogical-sciences.inleiding');await ready('c2','pedagogical-sciences');
  assert.equal(await bodyText(),common,'another bachelor keeps the Common wording');
  await chooseCourse('psychology.aws1');await ready('c2','psychology');
  assert.equal(await bodyText(),'For psychology students only.');
  await inner().click('.fn-card-title');await inner().click('.fn-card-body');await openPanel();
  assert.equal(await page.textContent('#lab-actions [data-act="differ"]'),'Common again');
  await act('differ','part');
  assert.equal(await bodyText(),common);assert.deepEqual(await ops(),[]);
  await page.click('#lab-undo');await ready('c2');
  assert.equal(await bodyText(),'For psychology students only.','the multi-record Common again action is one Undo step');
  await page.click('#lab-redo');await ready('c2');
  assert.equal(await bodyText(),common);assert.deepEqual(await ops(),[]);
  await inner().evaluate(()=>document.querySelector('.fn-card').classList.add('open'));

  // 9. Inside the wording: emphasis and a link on the words selected in the window.
  await inner().dblclick('.fn-card-body');
  const pick=(start,end,at=0)=>inWindow((box,[start,end,at])=>{const field=box.querySelectorAll('[data-current] textarea')[at];field.focus();field.setSelectionRange(start,end);field.dispatchEvent(new Event('select',{bubbles:true}));},[start,end,at]);
  assert.equal(await inWindow(box=>box.querySelector('[data-mark="emphasis"]').disabled),true,'nothing is selected yet');
  await pick(0,6);
  await inWindow(box=>box.querySelector('[data-mark="emphasis"]').click());
  assert.equal(await inner().evaluate(()=>document.querySelector('.fn-card-body strong[data-lab-mark="emphasis"]').textContent),common.slice(0,6));
  assert.equal(await bodyText(),common,'the wording itself is unchanged');
  assert.deepEqual(await inWindow(box=>[...box.querySelectorAll('[data-current] textarea')].map(field=>field.className+'|'+field.value.slice(0,6))),['is-bold|'+common.slice(0,6),'|'+common.slice(6).trim().slice(0,6)]);
  await pick(0,5,1);
  await inWindow(box=>box.querySelector('[data-mark="link"]').click());
  await inWindow(box=>{const input=box.querySelector('.linkrow input');input.value='example.org/page';box.querySelector('[data-link-add]').click();});
  assert.equal(await inner().evaluate(()=>document.querySelector('.fn-card-body a[data-lab-mark="link"]').getAttribute('href')),'https://example.org/page');
  assert.deepEqual(await ops(),['inline','inline']);
  await pick(0,4,2);await shot('lab2-6-marks');
  // The marks come back after another page, and go when the part is put back.
  await closeWindow();
  await goTo('c1');await ready('c1');
  await goTo('c2','section-2');await ready('c2');
  assert.equal(await inner().evaluate(()=>document.querySelectorAll('.fn-card-body [data-lab-mark]').length),2);
  assert.equal(await bodyText(),common);
  await inner().click('.fn-card-title');await inner().dblclick('.fn-card-body');
  await inWindow(box=>box.querySelector('[data-reset]').click());
  assert.equal(await inner().evaluate(()=>document.querySelectorAll('.fn-card-body [data-lab-mark]').length),0);
  assert.equal(await bodyText(),common);assert.deepEqual(await ops(),[]);
  await closeWindow();

  // 9b. The stage 2 review. R13: a part made different for one bachelor and Common again keeps its Common marks, for every bachelor.
  const chooseBody=async()=>{await inner().evaluate(()=>document.querySelector('.fn-card').classList.add('open'));await inner().click('.fn-card-body');};
  const marks=()=>inner().evaluate(()=>[...document.querySelectorAll('.fn-card-body [data-lab-mark]')].map(mark=>mark.getAttribute('data-lab-mark')));
  await inner().dblclick('.fn-card-body');await pick(0,6);await inWindow(box=>box.querySelector('[data-mark="emphasis"]').click());
  await pick(0,5,1);await inWindow(box=>box.querySelector('[data-mark="link"]').click());
  await inWindow(box=>{const input=box.querySelector('.linkrow input');input.value='example.org/page';box.querySelector('[data-link-add]').click();});
  await closeWindow();
  await chooseBody();await openPanel();await act('differ','part');
  assert.equal(await page.textContent('#lab-actions [data-act="differ"]'),'Common again');
  await act('differ','part');
  assert.deepEqual([await marks(),await ops(),await bodyText()],[['emphasis','link'],['inline','inline'],common]);
  await chooseCourse('pedagogical-sciences.inleiding');await ready('c2','pedagogical-sciences');
  assert.deepEqual([await marks(),await bodyText()],[['emphasis','link'],common],'another bachelor still has the Common marks');
  await chooseCourse('psychology.aws1');await ready('c2','psychology');
  // The bachelor's own wording and marks go; the Common ones underneath stay.
  await chooseBody();await openPanel();await act('differ','part');
  await chooseBody();await inner().dblclick('.fn-card-body');await type('Psychology only.',2);await closeWindow();
  assert.deepEqual(await ops(),['inline','inline','differ','words']);
  await chooseBody();await openPanel();await act('differ','part');
  assert.deepEqual([await marks(),await ops(),await bodyText()],[['emphasis','link'],['inline','inline'],common]);
  await chooseBody();await inner().dblclick('.fn-card-body');await inWindow(box=>box.querySelector('[data-reset]').click());await closeWindow();
  assert.deepEqual([await marks(),await ops()],[[],[]]);

  // R12: taking back an addition takes along what was built on it, however far: a copy of the copy and the wording typed into that.
  const back=async label=>{const at=(await changes()).findIndex(line=>line.startsWith(label));assert.notEqual(at,-1,label);if(!await page.isVisible('#lab-side'))await page.click('#lab-side-open');await page.click('#lab-side [data-tab="tools"]');await page.click('#lab-side [data-back="'+at+'"]');await ready('c2');};
  await inner().click('.fn-card-title');await openPanel();await act('copy','unit');await type('One');await closeWindow();
  await inner().click('.fn-card[data-lab-added] .fn-card-title');await openPanel();await act('copy','unit');await type('Two');await closeWindow();
  assert.deepEqual([(await cards()).slice(0,3),await ops()],[[first[0],'One','Two'],['add','words','add','words']]);
  // A step that reaches other parts as well keeps those.
  await page.evaluate(()=>{const lab=window.AIWiseLab,titles=lab.hub.items().filter(item=>item.node.matches('.fn-card-title'));lab.hub.record('style','',titles.map(item=>({id:item.id,place:lab.hub.placeOf(item)})),{look:'emphasis'});});
  const styled=await page.evaluate(()=>window.AIWiseLab.state.ops.at(-1).targets.length);
  await back('Added: card after “'+first[0]+'”');
  assert.deepEqual([await cards(),await ops(),await page.evaluate(()=>window.AIWiseLab.state.ops[0].targets.length)],[first,['style'],styled-2]);
  assert.equal((await changes()).some(line=>/One|Two|added/.test(line)),false,'nothing of either card is left in the list');
  await page.evaluate(()=>window.AIWiseLab.undoAll());await ready('c2');

  // R14: one more of a part that was added in this visit is another part of its kind, after it.
  // The side menu lies over the left of the page; closed, the parts under it can be clicked.
  if(await page.isVisible('#lab-side')){await page.click('#lab-side [data-close]');await gone('#lab-side');}
  await inner().click('.fn-card-title');await openPanel();await act('part','part','body');await type('First added');await closeWindow();
  await inner().click('[data-lab-added]');await openPanel();
  assert.equal(await page.textContent('#lab-actions [data-act="copy"][data-level="unit"]'),'Add another body after it');
  await act('copy','unit');await type('Second added');await closeWindow();
  assert.deepEqual(await inner().evaluate(()=>[...document.querySelectorAll('[data-lab-added]')].map(node=>node.textContent+'|'+node.getAttribute('data-lab-kind')+'|'+(node.previousElementSibling.textContent.trim().slice(0,11)))),['First added|body|Perception','Second added|body|First added']);
  assert.deepEqual(await ops(),['add','words','add','words']);
  // And it goes with the part it was added after.
  await back('Added: body after “'+first[0]+'”');
  assert.deepEqual([await inner().evaluate(()=>document.querySelectorAll('[data-lab-added]').length),await ops()],[0,[]]);
  if(await page.isVisible('#lab-side'))await page.click('#lab-side [data-close]');

  // 10. C3: a seventh technique, with a tab and a panel of its own.
  await goTo('c3','section-1');await ready('c3');
  const techniques=()=>inner().evaluate(()=>{const panel=document.querySelector('.technique-panel');return {tabs:[...panel.querySelectorAll('.technique-tab')].filter(tab=>getComputedStyle(tab).display!=='none').map(tab=>tab.textContent.replace(/\s+/g,' ').trim()),panes:panel.querySelectorAll('.technique-pane').length,active:panel.querySelector('.technique-pane.active .technique-pane-title')?.textContent.trim()};});
  const before=await techniques();assert.equal(before.tabs.length,6);
  await inner().click('.technique-tab-label');await openPanel();
  assert.match(await page.textContent('#lab-actions section:nth-of-type(2) h3'),/^This technique/);
  await act('copy','unit');
  let now=await techniques();
  assert.deepEqual([now.tabs.length,now.panes,now.tabs[1]],[7,7,'2Tab label']);
  assert.deepEqual(now.tabs.map(tab=>tab[0]),['1','2','3','4','5','6','7'],'the numbers on the tabs follow the order');
  await type('Constraints');
  await closeWindow();
  // Its tab opens its own panel, and the page's tabs still open theirs.
  await inner().click('.technique-tab[data-lab-added]');
  assert.equal((await techniques()).active,'Title');
  await inner().click('.technique-tab[data-tab="3"]');
  assert.equal((await techniques()).active,before.active===undefined?undefined:await inner().evaluate(()=>document.querySelector('.technique-pane[data-pane="3"] .technique-pane-title').textContent.trim()));
  await inner().click('.technique-tab[data-lab-added]');
  // The new panel is a block of its own: its window lists the same kinds as the technique it was shaped after.
  await inner().dblclick('.technique-pane[data-lab-added] .technique-pane-title');
  assert.deepEqual(await inWindow(box=>[...box.querySelectorAll('.part .label')].map(label=>label.textContent)),['Concept','Title','Body','Caution','Evidence']);
  await closeWindow();
  await shot('lab2-3-seventh-technique');

  // 11. One more part inside a block: a caution after the chosen part, looking like the page's cautions.
  await inner().click('.technique-pane[data-lab-added] .technique-pane-title');await openPanel();
  await act('part','part','caution');
  const made=await inner().evaluate(()=>{const node=document.querySelector('.technique-pane[data-lab-added] div[data-lab-kind="caution"]'),model=document.querySelector('.technique-pane[data-pane="1"] .technique-warn'),a=getComputedStyle(node),b=getComputedStyle(model);
   return {after:node.previousElementSibling?.matches('.technique-pane-title'),same:a.backgroundColor===b.backgroundColor&&a.fontSize===b.fontSize&&a.paddingLeft===b.paddingLeft,text:node.textContent};});
  assert.deepEqual(made,{after:true,same:true,text:'Caution'});
  await type('Too many constraints leave no room.');
  assert.deepEqual(await inWindow(box=>[...box.querySelectorAll('.part .label')].map(label=>label.textContent)),['Concept','Title','Caution','Body','Caution','Evidence']);
  await closeWindow();

  // 12. A whole new section after this one, listed in the contents.
  await inner().click('.technique-pane[data-lab-added] .technique-pane-title');await openPanel();await act('section','section');
  assert.deepEqual(await inner().evaluate(()=>{const section=document.querySelector('section[data-lab-added]');return {after:section.previousElementSibling.id,children:[...section.children].map(child=>child.tagName.toLowerCase()+(child.classList[0]?'.'+child.classList[0]:'')),title:section.querySelector('h3').textContent.trim()};}),
   {after:'section-1',children:['div.section-tag','h3','div.section-body'],title:'Section title'});
  await type('Limits of prompting');await closeWindow();
  // The Map lists the new section where it stands, and goes to it.
  const mapped=async()=>{await page.click('#lab-map-open');return page.$$eval('#lab-map section:nth-child(3) li span',names=>names.map(name=>name.textContent));};
  assert.equal((await mapped())[2],'New section');
  await page.click('#lab-map [data-close]');
  await goTo('c3','section-2');await page.waitForTimeout(700);
  await page.click('#lab-map-open');await page.click('#lab-map section:nth-child(3) li:nth-child(3) button');await page.waitForTimeout(700);
  assert.equal(await page.evaluate(()=>window.AIWiseLab.state.section),await inner().evaluate(()=>document.querySelector('section[data-lab-added]').id));
  // Moving a section moves it in the Map too; taking the tab bar past its space is reported, not prevented.
  await inner().click('section[data-lab-added] h3');await openPanel();await act('later','section');
  assert.equal((await mapped())[3],'New section');
  await page.click('#lab-map [data-close]');
  assert.deepEqual(await changes(),['Added: technique after “Clear Instruction” [added]','Tab label: Constraints [reworded]','Added: caution after “Title” [added]','Caution: Too many constraints leave no room. [reworded]','Added: section after “Designing the input” [added]','Section title: Limits of prompting [reworded]','Moved: section “New section” [moved]']);
  // All of it survives another bachelor being shown, since none of it is one bachelor's.
  await chooseCourse('dpas.dpas-skills');await ready('c3','dpas');
  now=await techniques();
  assert.deepEqual([now.tabs.length,now.tabs[1]],[7,'2Constraints']);
  assert.equal(await inner().evaluate(()=>document.querySelector('section[data-lab-added] h3').textContent.trim()+' / '+document.querySelector('section[data-lab-added]').previousElementSibling.id+' / '+document.querySelector('.technique-pane[data-lab-added] [data-lab-kind="caution"]').textContent),'Limits of prompting / section-2 / Too many constraints leave no room.');
  // What the page's own script counts cannot be copied or moved, and the panel says so.
  await inner().click('.critique-slide.active .critique-slide-title, .critique-slide .critique-slide-title');await openPanel();
  assert.match(await page.textContent('#lab-actions section:nth-of-type(2)'),/Not offered here/);
  await page.evaluate(()=>window.AIWiseLab.undoAll());await ready('c3');
  assert.deepEqual([(await techniques()).tabs.length,await inner().evaluate(()=>document.querySelectorAll('[data-lab-added],[data-lab-kind],[data-lab-off]').length),await ops()],[6,0,[]]);

  // 13. A narrow screen: the panel opens above the tools, inside the screen.
  await page.click('#lab-actions [data-close]');assert.equal(await gone('#lab-actions'),true);
  await page.setViewportSize({width:390,height:844});await page.waitForTimeout(400);
  await chooseCourse('psychology.aws1');await ready('c3','psychology');
  await inner().click('.technique-pane.active .technique-pane-title');await openPanel();
  assert.deepEqual(await page.evaluate(()=>{const panel=document.querySelector('#lab-actions').getBoundingClientRect(),bar=document.querySelector('.lab-tools').getBoundingClientRect();return {inside:panel.left>=0&&panel.right<=innerWidth&&panel.top>=0,above:panel.bottom<=bar.top+1,part:panel.height<=innerHeight*0.6+1,sideways:document.documentElement.scrollWidth>document.documentElement.clientWidth+1};}),{inside:true,above:true,part:true,sideways:false});
  await shot('lab2-4-phone-panel');
  await page.keyboard.press('Escape');
  assert.equal(await gone('#lab-actions'),true);

  // The themed confirmation also fits a phone and Escape cancels without changing data.
  await inner().click('.technique-pane.active .technique-pane-title');
  const beforeCancel=await ops();
  await inner().click('[data-lab-delete]');await page.waitForSelector('#lab-confirm-delete[open]');
  await shot('lab-delete-confirm-phone');
  assert.ok(await page.evaluate(()=>{const r=document.querySelector('#lab-confirm-delete').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight;}));
  allowDeletion='escape';await answerDelete();allowDeletion=true;
  assert.deepEqual(await ops(),beforeCancel);

  // Course-language choices load the real translated page and isolate visit edits and history.
  await page.setViewportSize({width:1440,height:900});
  await goTo('c2','section-2');await ready('c2');
  await inner().dblclick('.fn-card-title');await type('English-only edit');await closeWindow();
  await chooseCourse('psychology.aws1|nl');await ready('c2','psychology');
  assert.match(inner().url(),/lang=nl/);
  assert.equal(await inner().evaluate(()=>document.documentElement.lang),'nl');
  assert.deepEqual(await ops(),[]);
  assert.equal(await page.isDisabled('#lab-undo'),true);
  const dutchTitle=await inner().textContent('.fn-card-title');assert.notEqual(dutchTitle,'English-only edit');
  await inner().dblclick('.fn-card-title');await type('Nederlandse bewerking');await closeWindow();
  await page.click('#lab-undo');await ready('c2');assert.equal(await inner().textContent('.fn-card-title'),dutchTitle);
  await page.click('#lab-redo');await ready('c2');assert.equal(await inner().textContent('.fn-card-title'),'Nederlandse bewerking');
  await chooseCourse('psychology.aws1');await ready('c2');
  assert.equal(await inner().textContent('.fn-card-title'),'English-only edit');
  await chooseCourse('psychology.aws1|nl');await ready('c2');
  assert.equal(await inner().textContent('.fn-card-title'),'Nederlandse bewerking');
  await goTo('c1');await ready('c1');assert.match(inner().url(),/lang=nl/);
  await goTo('c2','section-2');await ready('c2');assert.equal(await inner().textContent('.fn-card-title'),'Nederlandse bewerking');
  await shot('lab-dutch-language');
  assert.deepEqual(errors,[]);
  console.log('PASS lab actions: panel, add, move, hide, delete, undo one step, replay, kind, differ, emphasis and link, technique, part, section, phone.');
 }finally{await browser.close();server.close();}
})().catch(error=>{console.error(error);process.exit(1);});
