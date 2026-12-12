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

  await page.goto(origin+'/lab/group-view.html?page=c2&mode=edit');await ready('c2');
  const first=await cards();assert(first.length>=4,'The comparison row has at least four cards: '+first.length);
  // 1. Opened from the actions panel: the student site, three options, the first with the star.
  await choose(1);await act('options');await page.waitForSelector('#lab-options[open]');
  let t=await table();
  assert.deepEqual(t.heads,['On the student site','Option 1 *','Option 2','Option 3']);
  const n=first.length,numbers=Array.from({length:n},(_,i)=>String(i+1));
  assert.deepEqual(t.columns[0],[numbers[0],'',...numbers.slice(1,3),'','',...numbers.slice(3)].slice(0,t.columns[0].length),'The student site: numbers in order, a row left empty wherever an option has a letter: '+JSON.stringify(t.columns[0]));
  assert.deepEqual(t.columns[0].filter(Boolean),numbers);assert.deepEqual(t.columns[1].filter(Boolean),numbers);
  // Mila moved the second to the front and added one after the third; Jonas added two and hid the last.
  assert.deepEqual(t.columns[2].filter(Boolean),['2 Moved','1','3','A Added',...numbers.slice(3)],JSON.stringify(t.columns[2]));
  assert.deepEqual(t.columns[3].filter(Boolean),['1','B Added','2','3','C Added',...numbers.slice(3,-1),n+' Hidden'],JSON.stringify(t.columns[3]));
  // Two letters in the same gap have a row each, and what follows stays level in every column.
  const rowOf=(column,label)=>t.columns[column].findIndex(cell=>cell.startsWith(label));
  assert.notEqual(rowOf(2,'A'),rowOf(3,'C'),'A and C stand after the third, on rows of their own');
  assert.equal(t.columns[3][rowOf(2,'A')],'','Jonas’s column is empty on the row of A');assert.equal(t.columns[2][rowOf(3,'C')],'','Mila’s column is empty on the row of C');
  for(const c of [0,1,3])assert.equal(rowOf(c,'4'),rowOf(2,'4'),'The fourth is on the same row in every column');
  assert(t.level&&t.apart,'Rows are level and no cell lies on another');assert.equal(t.clipped,0,'No number or label is cut off');
  assert.deepEqual(t.buttons,[]);await shot('lab-options-1-open');
  await page.evaluate(()=>{const l=window.AIWiseLab,i=l.state.model.items.find(i=>i.node.matches('.fn-card-title'));l.hub.record('words','',[{id:i.id,place:l.hub.placeOf(i)}],{words:['Separate wording edit']});});
  await page.waitForFunction(()=>!document.querySelector('#lab-undo').disabled);
  // 2. The star moves to Mila's option: the page behind takes that arrangement.
  await page.click('#lab-options [data-star="2"]');await ready('c2');await page.waitForFunction(()=>/shows option 2/.test(document.querySelector('#lab-options [data-opt-said]')?.textContent||''));
  t=await table();assert.deepEqual(t.heads,['On the student site','Option 1','Option 2 *','Option 3']);
  assert.equal(await page.isDisabled('#lab-undo'),false,'choosing an arrangement keeps Undo available');
  await page.evaluate(()=>{const l=window.AIWiseLab;l.state.ops=l.state.ops.filter(op=>op.words?.[0]!=='Separate wording edit');l.hub.reload();});await ready('c2');
  let now=await cards();assert.equal(now.length,n+1);assert.deepEqual(now.slice(0,3),[first[1],first[0],first[2]],'Second card first: '+now.join(' | '));assert.match(now[3],/Mila/,'Mila’s card after the third: '+now[3]);
  await page.click('#lab-options [data-close]');assert(await gone('#lab-options'));await shot('lab-options-2-page-mila');
  // 3. The author hides a card: not saved yet, a column of its own; the other stars wait.
  await choose(1);await act('hide');await act('options');await page.waitForSelector('#lab-options[open]');
  t=await table();assert.deepEqual(t.heads,['On the student site','Option 1','Option 2 *','Option 3','Not saved yet']);
  assert.deepEqual(t.columns[4].filter(Boolean),['2 Hidden','1','3','A Added',...numbers.slice(3)],JSON.stringify(t.columns[4]));
  assert.deepEqual(t.buttons,['Save as a new option','Overwrite option 2','Put option 2 back']);
  assert.equal(await page.$eval('#lab-options [data-star="3"]',b=>b.disabled),true);assert(t.level&&t.apart);await shot('lab-options-3-unsaved');
  // 4. Saved as a new option: it has the star, and Mila's is as it was.
  await page.click('#lab-options [data-save="new"]');t=await table();
  assert.deepEqual(t.heads,['On the student site','Option 1','Option 2','Option 3','Option 4 *']);assert.deepEqual(t.columns[2].filter(Boolean),['2 Moved','1','3','A Added',...numbers.slice(3)]);
  assert.deepEqual(t.columns[4].filter(Boolean),['2 Hidden','1','3','A Added',...numbers.slice(3)]);assert.match(t.said,/Saved as option 4/);await shot('lab-options-4-saved');
  // 5. Jonas's option, then the student site's again: the page follows each time and ends as it began.
  await page.click('#lab-options [data-star="3"]');await ready('c2');await page.waitForFunction(()=>/shows option 3/.test(document.querySelector('#lab-options [data-opt-said]')?.textContent||''));
  now=await cards();assert.equal(now.length,n+2);assert.match(now[1],/Jonas’s first/);assert.match(now[4],/Jonas’s second/);assert.match(now.at(-1),/\(hidden\)$/);
  await page.click('#lab-options [data-star="1"]');await ready('c2');await page.waitForFunction(()=>/shows option 1/.test(document.querySelector('#lab-options [data-opt-said]')?.textContent||''));
  assert.deepEqual(await cards(),first,'The page is as the student site has it');assert.equal(await page.evaluate(()=>window.AIWiseLab.state.ops.length),0);
  // 6. Changed and put back.
  await page.click('#lab-options [data-close]');await choose(2);await act('later');await act('options');await page.waitForSelector('#lab-options[open]');
  t=await table();assert.equal(t.heads.at(-1),'Not saved yet');assert.deepEqual(t.columns.at(-1).filter(Boolean).slice(0,3),['1','3','2 Moved']);
  await page.click('#lab-options [data-save="back"]');await ready('c2');await page.waitForFunction(()=>!document.querySelector('#lab-options .lab-opt-acts'));
  assert.deepEqual(await cards(),first);
  // 6b. Undo and Redo change the page without the comparison: the star goes with the page, and nothing is asked.
  await page.click('#lab-options [data-star="2"]');await ready('c2');await page.waitForFunction(()=>/shows option 2/.test(document.querySelector('#lab-options [data-opt-said]')?.textContent||''));
  await page.click('#lab-options [data-close]');assert.equal((await cards())[0],first[1]);
  const star=()=>page.evaluate(()=>[...window.AIWiseLab.options.rows.values()][0].star);
  await page.click('#lab-undo');await ready('c2');await page.waitForFunction(()=>[...window.AIWiseLab.options.rows.values()][0].star===1);
  assert.deepEqual(await cards(),first,'Undo puts the student site’s arrangement back');
  await choose(1);await act('options');await page.waitForSelector('#lab-options[open]');
  t=await table();assert.deepEqual(t.heads.slice(0,4),['On the student site','Option 1 *','Option 2','Option 3'],'The star is on the option the page shows: '+t.heads.join(', '));assert.deepEqual(t.buttons,[],'Nothing is unsaved');
  await page.click('#lab-options [data-close]');await page.click('#lab-redo');await ready('c2');await page.waitForFunction(()=>[...window.AIWiseLab.options.rows.values()][0].star===2);
  assert.equal(await star(),2);assert.equal((await cards())[0],first[1],'Redo shows option 2 again');
  await page.click('#lab-undo');await ready('c2');await page.waitForFunction(()=>[...window.AIWiseLab.options.rows.values()][0].star===1);assert.deepEqual(await cards(),first);
  await choose(1);await act('options');await page.waitForSelector('#lab-options[open]');
  // 7. Overwriting: option 1 becomes what is on the page.
  await page.click('#lab-options [data-close]');await choose(3);await act('copy');await act('options');await page.waitForSelector('#lab-options[open]');
  assert.equal((await table()).heads.at(-1),'Not saved yet','An arrangement that is no option leaves the star and is offered for saving');
  await page.click('#lab-options [data-save="over"]');t=await table();assert.equal(t.heads.length,5);assert.equal(t.heads[1],'Option 1 *');assert.equal(t.columns[1].filter(Boolean).length,n+1);assert.match(t.said,/overwritten/);
  await page.click('#lab-options [data-close]');
  // 8. A part with nothing of its shape beside it has no comparison to open.
  const alone=await page.evaluate(()=>{const lab=window.AIWiseLab,item=lab.state.model.all.find(item=>!lab.options.available(item));return item?{opened:lab.options.open(item),dialog:document.querySelector('#lab-options').open}:null;});
  assert.deepEqual(alone,{opened:false,dialog:false},'A part that stands alone opens no comparison');
  // 9. A phone: the columns scroll sideways inside the pane; the pane itself does not.
  await page.setViewportSize({width:390,height:844});await page.goto(origin+'/lab/group-view.html?page=c2&mode=edit');await ready('c2');
  await choose(1);await page.evaluate(()=>window.AIWiseLab.options.open(window.AIWiseLab.state.model.all[window.AIWiseLab.state.selected]));await page.waitForSelector('#lab-options[open]');
  const phone=await page.evaluate(()=>{const d=document.querySelector('#lab-options'),s=d.querySelector('.lab-opt-scroll');return {pane:d.scrollWidth<=d.clientWidth+1,scrolls:s.scrollWidth>s.clientWidth,inside:d.getBoundingClientRect().right<=innerWidth+1};});
  assert.deepEqual(phone,{pane:true,scrolls:true,inside:true});await shot('lab-options-5-phone');
  assert.deepEqual(errors,[]);
  console.log('lab options browser check passed');
 }finally{await browser.close();server.close();}
})().catch(error=>{console.error(error);process.exit(1);});
