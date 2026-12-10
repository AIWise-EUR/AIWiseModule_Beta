/* Real-browser check of stage 3 of the lab prototype (lab/together.js): my draft, proposals side by side,
   presence, the Map, and viewing as team member or administrator. The colleagues are samples made up in that file.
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
  const team=()=>page.evaluate(()=>{const lab=window.AIWiseLab,t=lab.together.team;return {role:t.role,proposals:t.proposals.filter(p=>p.language===lab.state.language).map(p=>p.by+' '+p.block+' '+p.state),presence:Object.fromEntries(Object.entries(t.presence).map(([who,place])=>[who,place.block])),ops:lab.state.ops.length,settled:lab.state.settled.length,changes:lab.changes().length};});
  // The names and counts drawn over the page: what they say, and whether one lies on a line of wording that shows, or on another.
  const chips=()=>inner().evaluate(()=>{
   const crosses=(a,b)=>a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1,range=document.createRange(),lines=[];
   for(const node of document.querySelectorAll('[data-lab-item]')){
    const show={left:-1e9,top:-1e9,right:1e9,bottom:1e9};
    for(let up=node;up&&up!==document.body;up=up.parentElement){const style=getComputedStyle(up);if(style.overflowX==='visible'&&style.overflowY==='visible')continue;const box=up.getBoundingClientRect();show.left=Math.max(show.left,box.left);show.top=Math.max(show.top,box.top);show.right=Math.min(show.right,box.right);show.bottom=Math.min(show.bottom,box.bottom);}
    range.selectNodeContents(node);lines.push(...[...range.getClientRects()].filter(line=>crosses(line,show)));
   }
   const rows=[...document.querySelectorAll('[data-lab-team] [data-chips]')].filter(row=>row.getClientRects().length),boxes=rows.map(row=>row.getBoundingClientRect());
   return {shown:getComputedStyle(document.querySelector('[data-lab-team]')).display!=='none',text:rows.map(row=>row.closest('[data-block]').dataset.block+': '+[...row.children].map(chip=>chip.textContent).join(' + ')),
    onWording:boxes.filter(box=>lines.some(line=>crosses(box,line))).length,onEachOther:boxes.filter((box,i)=>boxes.some((other,j)=>j>i&&crosses(box,other))).length,tints:document.querySelectorAll('[data-lab-team] [data-tint]').length};
  });
  const columns=()=>page.$$eval('#lab-proposals .lab-team-col',cols=>cols.map(col=>col.querySelector('h3').textContent+' ['+[...col.querySelectorAll('.lab-team-acts button')].map(b=>b.textContent).join(', ')+'] changed '+col.querySelectorAll('.is-changed').length));
  const typeTitle=async(card,value)=>{
   await inner().dblclick('.fn-card:nth-child('+card+') .fn-card-title');
   await inner().evaluate(value=>{const box=document.querySelector('[data-lab-popup]').shadowRoot.querySelector('.box'),field=box.querySelector('[data-current] textarea');field.value=value;field.dispatchEvent(new Event('input',{bubbles:true}));box.querySelector('[data-close]').click();},value);
   await page.mouse.move(700,300);await page.waitForTimeout(250);
  };
  const openTeam=async()=>{if(!await page.isVisible('#lab-side'))await page.click('#lab-side-open');await page.click('#lab-side [data-tab="team"]');};
  const closeSide=async()=>{if(await page.isVisible('#lab-side')){await page.click('#lab-side [data-close]');await gone('#lab-side');}};
  const closeProposals=async()=>{await page.click('#lab-proposals [data-close]');await gone('#lab-proposals');};

  // 1. On the page: where a sample colleague is, and where proposals wait. Reading leaves the page unmarked.
  await page.goto(origin+'/lab/group-view.html?page=c2&mode=edit');await ready('c2');
  await page.evaluate(()=>window.AIWiseLab.go({chapter:'c2',section:'section-2'}));await page.waitForTimeout(500);
  let now=await team();
  assert.deepEqual(now.proposals,['mila c2.block-19 waiting','jonas c2.block-19 waiting','noor c3.block-9 waiting']);
  assert.equal(now.role,'member');
  let marks=await chips();
  assert.deepEqual(marks.text.sort(),['c2.block-19: 2 proposals','c2.block-20: Mila']);
  assert.deepEqual([marks.shown,marks.tints,marks.onWording,marks.onEachOther],[true,1,0,0],'names and counts lie on no wording and not on each other');
  await inner().hover('.fn-card-title');await page.waitForTimeout(200);
  assert.deepEqual(await inner().evaluate(()=>{const a=document.querySelector('[data-lab-delete]').getBoundingClientRect();return [...document.querySelectorAll('[data-lab-team] [data-chips]')].filter(row=>{const b=row.getBoundingClientRect();return a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom;}).length;}),0,'the delete button and the names keep apart');
  await shot('lab-together-page');
  await page.click('#lab-mode');assert.equal((await chips()).shown,false,'reading shows no names');await page.click('#lab-mode');

  // 2. A team member sees the proposals side by side and cannot decide.
  await inner().click('[data-lab-team] [data-proposals="c2.block-19"]');
  await page.waitForSelector('#lab-proposals[open]');
  assert.deepEqual(await columns(),['On the page now [] changed 0','Mila’s proposal [] changed 1','Jonas’s proposal [] changed 2']);
  assert.match(await page.textContent('#lab-proposals'),/Viewing as team member/);
  await shot('lab-together-compare');await closeProposals();
  assert.equal((await team()).ops,0,'looking changes nothing');

  // 3. My draft is mine until proposed; proposed, it stands beside the others; changed again, it says so; it can be withdrawn.
  await typeTitle(3,'Thinking about thinking');
  assert.ok((await chips()).text.includes('c2.block-21: Your draft'));
  await inner().click('[data-lab-team] [data-proposals="c2.block-21"]');await page.waitForSelector('#lab-proposals[open]');
  assert.deepEqual(await columns(),['On the page now [] changed 0','Your draft [Propose this draft] changed 1']);
  await page.click('#lab-proposals [data-propose]');
  assert.deepEqual(await columns(),['On the page now [] changed 0','Your proposal [Withdraw] changed 1']);
  await closeProposals();
  assert.ok((await chips()).text.includes('c2.block-21: 1 proposal'));
  assert.equal((await team()).proposals.at(-1),'me c2.block-21 waiting');
  assert.equal((await team()).ops,1,'proposing leaves the draft as it is');
  await typeTitle(3,'Knowing what you know');
  assert.ok((await chips()).text.includes('c2.block-21: 1 proposal + Changed since proposed'));
  assert.deepEqual([(await chips()).onWording,(await chips()).onEachOther],[0,0]);
  await inner().click('[data-lab-team] [data-proposals][data-mine]');await page.waitForSelector('#lab-proposals[open]');
  assert.deepEqual(await columns(),['On the page now [] changed 0','Your proposal [Withdraw] changed 1','Your draft [Update my proposal] changed 1']);
  await page.click('#lab-proposals [data-propose]');
  assert.deepEqual(await columns(),['On the page now [] changed 0','Your proposal [Withdraw] changed 1']);
  assert.match(await page.textContent('#lab-proposals .lab-team-col:nth-child(2)'),/Knowing what you know/);
  await page.click('#lab-proposals [data-withdraw]');
  assert.deepEqual(await columns(),['On the page now [] changed 0','Your draft [Propose this draft] changed 1']);
  await page.click('#lab-proposals [data-propose]');await closeProposals();
  assert.deepEqual((await team()).proposals.slice(-2),['me c2.block-21 withdrawn','me c2.block-21 waiting']);

  // 4. The Team tab: who is here, my draft, what waits, the role, and a moment played without a reload.
  await openTeam();
  let side=await page.textContent('#lab-side');
  for(const text of ['Viewing as','Who is here','Mila · sample colleague','Your draft','Proposed · waiting for a decision','Waiting for a decision','Perception','Clear Instruction'])assert.ok(side.includes(text),text);
  assert.ok(await page.evaluate(()=>{const head=document.querySelector('.lab-side-head').getBoundingClientRect(),tabs=document.querySelector('.lab-side-head .lab-tabs').getBoundingClientRect(),close=document.querySelector('.lab-side-head .lab-close').getBoundingClientRect();return tabs.right<=close.left&&close.right<=head.right;}),'four tabs and the close button fit');
  await shot('lab-together-team');
  await page.click('#lab-side [data-role="admin"]');assert.equal((await team()).role,'admin');
  const before=await page.evaluate(()=>window.AIWiseLab.state.model.node.ownerDocument.defaultView.performance.timeOrigin);
  await page.click('#lab-side [data-play]');
  now=await team();
  assert.equal(now.proposals.at(-1),'noor c2.block-11 waiting');assert.equal(now.presence.mila,'c2.block-24');
  assert.equal(await page.evaluate(()=>window.AIWiseLab.state.model.node.ownerDocument.defaultView.performance.timeOrigin),before,'the page was not read again');
  assert.match(await page.textContent('#lab-side .lab-team-news'),/Noor proposed a change/);
  assert.equal(await page.isDisabled('#lab-side [data-play]'),true);
  await closeSide();
  assert.ok((await chips()).text.includes('c2.block-24: Mila'));

  // 5. The Map: who is where, where proposals wait, and deciding from it. An administrator applies one; the other is closed.
  await page.click('#lab-map-open');await page.waitForSelector('#lab-map[open]');
  assert.equal(await page.$$eval('#lab-map li',items=>items.length),13,'the list of places is as it was');
  assert.deepEqual(await page.$$eval('#lab-map section:nth-child(2) .lab-map-marks',marks=>marks.map(mark=>mark.closest('button').dataset.section+': '+[...mark.children].map(chip=>chip.textContent).join(' + '))),['section-1: 1 proposal','section-2: Mila + 3 proposals']);
  assert.deepEqual(await page.$$eval('#lab-map .lab-map-waiting button b',rows=>rows.map(row=>row.textContent)),['Perception','Clear Instruction','Metacognition','What this means for output']);
  await shot('lab-together-map');
  await page.click('#lab-map [data-proposals="c2|c2.block-19"]');await page.waitForSelector('#lab-proposals[open]');
  assert.equal(await page.evaluate(()=>document.querySelector('#lab-map').open),false,'two panes are not laid one over the other');
  assert.deepEqual(await columns(),['On the page now [] changed 0','Mila’s proposal [Apply this one, Dismiss] changed 1','Jonas’s proposal [Apply this one, Dismiss] changed 2']);
  await shot('lab-together-decide');
  await page.click('#lab-proposals .lab-team-col:nth-child(2) [data-apply]');
  await ready('c2');await page.waitForFunction(()=>document.querySelectorAll('#lab-proposals .lab-team-col').length===1);
  assert.match(await inner().evaluate(()=>document.querySelector('.fn-card-body').textContent),/experience it as one coherent whole/);
  assert.match(await page.textContent('#lab-proposals'),/Mila’s proposal was applied; Jonas’s proposal was not chosen/);
  now=await team();
  assert.deepEqual(now.proposals.slice(0,2),['mila c2.block-19 applied','jonas c2.block-19 not chosen']);
  assert.deepEqual([now.settled,now.ops,now.changes],[1,1,1],'what was applied is not part of my draft');
  await closeProposals();
  await page.waitForSelector('#lab-map[open]');
  assert.deepEqual(await page.$$eval('#lab-map .lab-map-waiting button b',rows=>rows.map(row=>row.textContent)),['Clear Instruction','Metacognition','What this means for output']);

  // 6. My own proposal applied: it is the page's wording now and no longer my draft; Undo does not cross the decision.
  await page.click('#lab-map [data-proposals="c2|c2.block-21"]');await page.waitForSelector('#lab-proposals[open]');
  await page.click('#lab-proposals [data-apply]');
  await ready('c2');await page.waitForFunction(()=>document.querySelectorAll('#lab-proposals .lab-team-col').length===1);
  now=await team();
  assert.deepEqual([now.settled,now.ops,now.changes],[2,0,0]);
  assert.equal(await inner().evaluate(()=>document.querySelector('.fn-card:nth-child(3) .fn-card-title').textContent.trim()),'Knowing what you know');
  assert.equal(await page.isDisabled('#lab-undo'),true);
  await page.click('#lab-proposals [data-dismiss]').catch(()=>{});
  await closeProposals();await page.waitForSelector('#lab-map[open]');

  // 7. A block on another page is gone to from the Map and its proposals are shown there. Dismissing closes one.
  await page.click('#lab-map [data-proposals="c3|c3.block-9"]');
  await ready('c3');await page.waitForFunction(()=>document.querySelectorAll('#lab-proposals .lab-team-col').length===2);
  assert.deepEqual(await columns(),['On the page now [] changed 0','Noor’s proposal [Apply this one, Dismiss] changed 1']);
  await page.click('#lab-proposals [data-dismiss]');
  assert.match(await page.textContent('#lab-proposals'),/Noor’s proposal was dismissed/);
  await closeProposals();await page.waitForSelector('#lab-map[open]');await page.click('#lab-map [data-close]');await gone('#lab-map');
  marks=await chips();assert.deepEqual([marks.onWording,marks.onEachOther],[0,0]);
  assert.ok(marks.text.includes('c3.block-30: Jonas'));

  // 8. What was applied stays when the page is read again, and when everything of mine is undone.
  await page.evaluate(()=>window.AIWiseLab.go({chapter:'c2',section:'section-2'}));await ready('c2');
  await typeTitle(4,'Social understanding');
  await page.evaluate(()=>window.AIWiseLab.undoAll());await ready('c2');
  assert.deepEqual(await inner().evaluate(()=>[...document.querySelectorAll('.comparison-col:first-child .fn-card-title')].map(title=>title.textContent.trim())),['Perception','Emotional processing','Knowing what you know','Social cognition']);
  assert.match(await inner().evaluate(()=>document.querySelector('.fn-card-body').textContent),/experience it as one coherent whole/);

  // 9. Dutch has its own proposals, made from the Dutch wording.
  await page.click('#lab-course-trigger');await page.click('#lab-course-menu [data-value$="|nl"]');
  await page.waitForFunction(()=>window.AIWiseLab.state.language==='nl'&&window.AIWiseLab.state.model?.chapter==='c2');
  now=await team();
  assert.deepEqual(now.proposals.slice(0,2),['mila c2.block-19 waiting','jonas c2.block-19 waiting']);
  assert.equal(now.settled,2,'what was applied in English is kept, and not shown in Dutch');
  assert.doesNotMatch(await inner().evaluate(()=>document.querySelector('.fn-card-body').textContent),/coherent whole/);

  // 10. A narrow screen: the proposals stand one under another and nothing scrolls sideways.
  const phone=await browser.newContext({viewport:{width:390,height:844}});
  await phone.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
  const small=await phone.newPage();small.on('pageerror',error=>errors.push(error.message));
  await small.goto(origin+'/lab/group-view.html?page=c2&mode=edit&role=admin');await small.waitForFunction(()=>window.AIWiseLab?.state.model?.chapter==='c2');
  await small.evaluate(()=>window.AIWiseLab.together.open('c2','c2.block-19'));await small.waitForSelector('#lab-proposals[open]');
  assert.deepEqual(await small.evaluate(()=>{const dialog=document.querySelector('#lab-proposals'),box=dialog.getBoundingClientRect(),cols=[...dialog.querySelectorAll('.lab-team-col')].map(col=>col.getBoundingClientRect());return [box.left>=0&&box.right<=innerWidth,cols.every(col=>col.left>=box.left&&col.right<=box.right),cols.every((col,i)=>!i||col.top>=cols[i-1].bottom),document.documentElement.scrollWidth<=innerWidth];}),[true,true,true,true]);
  if(shots){await small.waitForTimeout(500);await small.screenshot({path:path.join(shots,'lab-together-phone.png')});}
  await small.click('#lab-proposals [data-close]');
  await small.click('#lab-side-open');await small.click('#lab-side [data-tab="team"]');
  assert.equal(await small.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.querySelector('.lab-side-head .lab-tabs').getBoundingClientRect().right<=document.querySelector('.lab-side-head .lab-close').getBoundingClientRect().left),true);
  if(shots){await small.waitForTimeout(500);await small.screenshot({path:path.join(shots,'lab-together-phone-team.png')});}

  assert.deepEqual(errors,[]);
  console.log('lab together browser check passed');
 }finally{await browser.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
