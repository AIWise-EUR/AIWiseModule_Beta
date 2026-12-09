/* Real-browser check of the lab prototype (lab/group-view.html), stage 1 of docs/lab-build-plan.md.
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
  const inner=()=>page.frames().find(frame=>/\/common\/aiwise-c\d-final\.html/.test(frame.url()));
  const ready=async(chapter,bachelor)=>{await page.waitForFunction(([c,b])=>{const lab=window.AIWiseLab;return lab?.state.model?.chapter===c&&(!b||lab.bachelor().id===b);},[chapter,bachelor]);await page.waitForTimeout(400);};
  const state=()=>page.evaluate(()=>{const s=window.AIWiseLab.state;return {chapter:s.chapter,mode:s.mode,section:s.section,selected:s.selected,editing:s.editing,bookmarks:s.bookmarks.length,edits:s.edits.size,course:s.course};});
  const shot=async name=>{if(shots){await page.waitForTimeout(500);await page.screenshot({path:path.join(shots,name+'.png')});}};
  const marks=()=>inner().evaluate(()=>[...document.querySelectorAll('[data-lab-frame]')].map(mark=>mark.getAttribute('data-lab-frame')+':'+mark.getAttribute('data-lab-tone')));
  const windowOpen=()=>inner().evaluate(()=>!document.querySelector('[data-lab-popup]').hidden);
  const inWindow=(fn,arg)=>inner().evaluate(([source,value])=>new Function('box','value','return ('+source+')(box,value)')(document.querySelector('[data-lab-popup]').shadowRoot.querySelector('.box'),value),[fn.toString(),arg]);
  // The lab's own controls must not sit on one another, and the lab must not scroll sideways.
  const layout=()=>page.evaluate(()=>{
   const boxes=[...document.querySelectorAll('.lab-bar>*,.lab-toc button,.lab-tools>*,.lab-tools button')].filter(node=>node.getClientRects().length&&!node.matches('.lab-part')).map(node=>({name:node.className||node.id||node.textContent.slice(0,20),r:node.getBoundingClientRect()}));
   const hits=[];
   for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){const a=boxes[i].r,b=boxes[j].r;if(a.right-b.left>1&&b.right-a.left>1&&a.bottom-b.top>1&&b.bottom-a.top>1)hits.push(boxes[i].name+' × '+boxes[j].name);}
   return {hits,sideways:document.documentElement.scrollWidth>document.documentElement.clientWidth+1};
  });

  // 1. Reading: the page is left as it is.
  await page.goto(origin+'/lab/group-view.html');await ready('c1');
  assert.equal(await page.getAttribute('#lab-mode','aria-checked'),'false');
  assert.equal(await page.isHidden('.lab-tools'),true);
  assert.deepEqual(await inner().evaluate(()=>({edit:document.documentElement.hasAttribute('data-lab-edit'),tabbed:document.querySelectorAll('[data-lab-item][tabindex]').length})),{edit:false,tabbed:0});
  await inner().click('[data-lab-item]');await inner().dblclick('[data-lab-item]');
  assert.deepEqual([(await state()).selected,await windowOpen(),await marks()],[null,false,[]]);
  assert.deepEqual(await layout(),{hits:[],sideways:false});
  await shot('lab-1-read');

  // 2. The contents bar names all three pages and their sections, and goes to them.
  await page.waitForFunction(()=>document.querySelectorAll('.lab-chapter li').length===10);
  const toc=await page.evaluate(()=>[...document.querySelectorAll('.lab-chapter')].map(chapter=>({title:chapter.firstElementChild.textContent,sections:chapter.querySelectorAll('li').length,current:chapter.hasAttribute('data-current')})));
  assert.equal(toc.length,3);assert.deepEqual(toc.map(chapter=>chapter.current),[true,false,false]);
  assert.ok(toc.every(chapter=>/^C[123]/.test(chapter.title)),JSON.stringify(toc));
  assert.deepEqual(toc.map(chapter=>chapter.sections),[3,3,4],'every section of every page is listed before the page is opened');
  await page.click('.lab-chapter:nth-child(2) li:nth-child(2) button');await ready('c2');
  assert.equal((await state()).section,'section-2');
  // On the page already shown the page scrolls there in its own way.
  await page.click('.lab-chapter:nth-child(2) li:nth-child(3) button');await page.waitForFunction(()=>window.AIWiseLab.state.section==='section-3');
  await page.click('.lab-chapter:nth-child(2) li:nth-child(2) button');await page.waitForFunction(()=>window.AIWiseLab.state.section==='section-2');await page.waitForTimeout(900);
  assert.equal(await page.getAttribute('.lab-chapter:nth-child(2) li:nth-child(2) button','aria-current'),'location');
  assert.ok(await inner().evaluate(()=>{const top=document.querySelector('#section-2').getBoundingClientRect().top;return top>=0&&top<innerHeight/3;}),'the section is at the top of the view');

  // 3. Edit mode: the tools come in, a part is chosen with a click and opened with a double-click.
  await page.click('#lab-mode');
  assert.equal(await page.getAttribute('#lab-mode','aria-checked'),'true');assert.equal(await page.isVisible('.lab-tools'),true);
  await inner().hover('.fn-card-title');assert.deepEqual(await marks(),['hover:common']);
  await inner().click('.fn-card-title');
  assert.deepEqual(await marks(),['item:common']);
  assert.match(await page.textContent('.lab-part'),/^Title\s*Common$/);
  // The keyboard does the same: Enter on a part opens the window, Escape closes it and lets go of the part.
  await inner().focus('.fn-card-title');await page.keyboard.press('Enter');assert.equal(await windowOpen(),true);
  await page.keyboard.press('Escape');assert.deepEqual([await windowOpen(),(await state()).selected],[false,null]);
  await inner().dblclick('.fn-card-title');assert.equal(await windowOpen(),true);
  const before=await inner().textContent('.fn-card-title');
  await inWindow((box,value)=>{const field=box.querySelector('textarea');field.value=value;field.dispatchEvent(new Event('input',{bubbles:true}));},'Perception, reworded');
  assert.equal((await inner().textContent('.fn-card-title')).trim(),'Perception, reworded');
  assert.equal((await state()).edits,1);
  assert.deepEqual(await layout(),{hits:[],sideways:false});
  await shot('lab-2-edit');
  await page.click('.lab-tools [data-bookmark]');
  assert.equal(await page.getAttribute('.lab-tools [data-bookmark]','aria-pressed'),'true');
  // A part of a page that is not a wording field of the pilot group can be chosen too.
  await inner().click('#section-1 h3');assert.match(await page.textContent('.lab-part'),/^Section title\s*Common$/);
  assert.equal(await windowOpen(),false);

  // 4. The side area: the priority view lists the bookmark and returns to it from another page.
  await page.click('#lab-side-open');assert.equal(await page.isVisible('#lab-side'),true);
  assert.match(await page.textContent('.lab-places'),/Title: Perception, reworded/);
  await page.click('.lab-chapter:nth-child(1)>button');await ready('c1');
  await page.click('.lab-place');await ready('c2');
  assert.match(await page.textContent('.lab-part'),/^Title\s*Common$/);
  assert.equal((await inner().textContent('.fn-card-title')).trim(),'Perception, reworded','what was typed comes back with the page');
  await page.click('#lab-side [data-tab=tools]');
  assert.match(await page.textContent('.lab-places'),/Perception, reworded/);
  assert.deepEqual(await layout(),{hits:[],sideways:false});
  await shot('lab-3-side');

  // 5. Common or bachelor: a part that differs by bachelor asks which bachelor before it can be typed.
  await page.click('.lab-chapter:nth-child(3) li:nth-child(1) button');await ready('c3');
  await page.check('#lab-side [data-audience]');
  const tinted=(await marks()).filter(mark=>mark==='audience:bachelor').length;
  assert.ok(tinted>=5,'bachelor parts are marked: '+tinted);
  await shot('lab-4-bachelor-marks');
  await inner().dblclick('.technique-pane.active [data-slot]');
  assert.match(await page.textContent('.lab-part'),/^Example\s*Differs by bachelor · showing Psychology$/);
  assert.deepEqual(await inWindow(box=>({fields:box.querySelectorAll('textarea').length,choices:[...box.querySelectorAll('[data-bachelor]')].map(button=>button.textContent)})),{fields:0,choices:['Psychology · shown now','Pedagogical Sciences','DPAS']});
  await shot('lab-5-choose-bachelor');
  await inWindow(box=>box.querySelector('[data-bachelor="pedagogical-sciences"]').click());await ready('c3','pedagogical-sciences');
  assert.equal(await windowOpen(),true);
  assert.deepEqual(await inWindow(box=>({fields:box.querySelectorAll('textarea').length,who:box.querySelector('.who').textContent,tag:box.querySelector('.tag').textContent})),{fields:2,who:'Editing for Pedagogical Sciences. Change bachelor',tag:'Pedagogical Sciences'});
  assert.equal(await page.inputValue('#lab-course'),'pedagogical-sciences.inleiding');
  await inWindow((box,value)=>{const field=box.querySelectorAll('textarea')[1];field.value=value;field.dispatchEvent(new Event('input',{bubbles:true}));},'A better prompt for pedagogy');
  assert.match(await inner().textContent('.technique-pane.active [data-slot] .ex-good'),/A better prompt for pedagogy/);
  await shot('lab-6-bachelor-edit');
  // Once chosen, the next bachelor part opens on the bachelor in use.
  await inWindow(box=>box.querySelector('[data-close]').click());
  await inner().dblclick('.critique-slide.active [data-slot], [data-slot="c3.critique.read"]');
  assert.equal(await inWindow(box=>box.querySelectorAll('[data-bachelor]').length),0);
  await inWindow(box=>box.querySelector('[data-close]').click());

  // 6. What was typed is held for the visit, listed, and put back by Undo all.
  assert.equal((await state()).edits,2);
  assert.match(await page.textContent('.lab-places'),/Pedagogical Sciences/);
  await page.click('#lab-side [data-undo]');await ready('c3','pedagogical-sciences');
  assert.equal((await state()).edits,0);
  assert.doesNotMatch(await inner().textContent('.technique-pane.active [data-slot]'),/A better prompt for pedagogy/);

  // 7. The map: where you are, and a way there.
  await page.click('#lab-map-open');
  assert.equal(await page.locator('#lab-map em').count(),1);
  await shot('lab-7-map');
  await page.click('#lab-map section:nth-child(2) li:nth-child(4) button');await ready('c2');
  assert.deepEqual([await page.evaluate(()=>document.querySelector('#lab-map').open),(await state()).section],[false,'section-3']);

  // 8. Back to reading: nothing stays chosen and the page is left alone again.
  await inner().click('#section-3 h3');assert.notEqual((await state()).selected,null);
  await page.click('#lab-mode');
  assert.deepEqual([(await state()).selected,await page.isHidden('.lab-tools'),await inner().evaluate(()=>document.querySelectorAll('[data-lab-item][tabindex]').length)],[null,true,0]);
  assert.equal(before.trim(),'Perception');
  // A reader may follow the page's own links. The lab follows and keeps the course fixed.
  await inner().click('#coreNavDesktop a[href*="aiwise-c3-final"]');await ready('c3','pedagogical-sciences');
  assert.match(inner().url(),/aiwise-c3-final\.html\?.*fixed=1/);assert.match(inner().url(),/lang=en/);
  assert.equal(await page.getAttribute('.lab-chapter:nth-child(3)','data-current'),'');
  // A page outside C1 to C3 is said to be so, and the contents bar brings the reader back.
  await inner().click('.side-nav a:has-text("Back to Home")');await page.waitForFunction(()=>document.querySelector('.lab-status').classList.contains('is-warning'));
  assert.match(await page.textContent('.lab-status'),/outside C1 to C3/);
  await page.click('.lab-chapter:nth-child(1) li:nth-child(1) button');await ready('c1','pedagogical-sciences');
  assert.equal((await state()).section,'section-1');

  // 9. An address written for the earlier two-group view lands on that group with edit mode on.
  await page.goto(origin+'/lab/group-view.html?pilot=c3-techniques&course=dpas-skills');await ready('c3','dpas');
  assert.equal((await state()).mode,'edit');
  assert.ok(await inner().evaluate(()=>{const r=document.querySelector('.technique-panel').getBoundingClientRect();return r.top<innerHeight&&r.bottom>0;}));

  // 10. A phone: the contents scroll sideways in one row and the side area covers the page.
  await page.setViewportSize({width:390,height:844});await page.goto(origin+'/lab/group-view.html?page=c2&mode=edit');await ready('c2');
  await inner().click('.fn-card-title');
  assert.deepEqual(await layout(),{hits:[],sideways:false});
  await shot('lab-8-phone');
  await page.click('#lab-side-open');
  assert.ok(await page.evaluate(()=>{const side=document.querySelector('#lab-side').getBoundingClientRect(),main=document.querySelector('.lab-main').getBoundingClientRect();return Math.abs(side.width-main.width)<1;}));
  await shot('lab-9-phone-side');

  assert.deepEqual(errors,[]);
  console.log('PASS lab view: reading, contents, edit mode, side area, bachelor choice, map, earlier address, phone.');
 }finally{await browser.close();server.close();}
})().catch(error=>{console.error(error);process.exit(1);});
