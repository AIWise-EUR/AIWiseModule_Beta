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
  const chooseCourse=async value=>{await page.click('#lab-course-trigger');await page.click('#lab-course-menu [data-value="'+value+'"]');};
  const inner=()=>page.frames().find(frame=>/\/common\/(aiwise-c\d-final|lobby)\.html/.test(frame.url()));
  // A pane fades out before it is taken away, so its going is waited for.
  const gone=selector=>page.waitForSelector(selector,{state:'hidden',timeout:3000}).then(()=>true,()=>false);
  const goTo=(chapter,section='')=>page.evaluate(([chapter,section])=>window.AIWiseLab.go({chapter,section}),[chapter,section]);
  const ready=async(chapter,bachelor)=>{await page.waitForFunction(([c,b])=>{const lab=window.AIWiseLab;return lab?.state.model?.chapter===c&&(!b||lab.bachelor().id===b);},[chapter,bachelor]);await page.waitForTimeout(400);};
  const state=()=>page.evaluate(()=>{const s=window.AIWiseLab.state;return {chapter:s.chapter,mode:s.mode,section:s.section,selected:s.selected,editing:s.editing,bookmarks:s.bookmarks.length,edits:window.AIWiseLab.changes().length,course:s.course};});
  const shot=async name=>{if(shots){await page.waitForTimeout(500);await page.screenshot({path:path.join(shots,name+'.png')});}};
  const marks=()=>inner().evaluate(()=>[...document.querySelectorAll('[data-lab-frame]')].map(mark=>mark.getAttribute('data-lab-frame')+':'+mark.getAttribute('data-lab-tone')));
  const windowOpen=()=>inner().evaluate(()=>!document.querySelector('[data-lab-popup]').hidden);
  const inWindow=(fn,arg)=>inner().evaluate(([source,value])=>new Function('box','value','return ('+source+')(box,value)')(document.querySelector('[data-lab-popup]').shadowRoot.querySelector('.box'),value),[fn.toString(),arg]);
  // The lab's own controls must not sit on one another, and the lab must not scroll sideways.
  const layout=()=>page.evaluate(()=>{
   const boxes=[...document.querySelectorAll('.lab-bar>*,.lab-acts>*,.lab-hint')].filter(node=>node.getClientRects().length).map(node=>({name:node.className||node.id||node.textContent.slice(0,20),r:node.getBoundingClientRect()}));
   const hits=[];
   for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){const a=boxes[i].r,b=boxes[j].r;if(a.right-b.left>1&&b.right-a.left>1&&a.bottom-b.top>1&&b.bottom-a.top>1)hits.push(boxes[i].name+' × '+boxes[j].name);}
   return {hits,sideways:document.documentElement.scrollWidth>document.documentElement.clientWidth+1};
  });

  // 1. Reading: the page is left as it is.
  await page.goto(origin+'/lab/group-view.html');await ready('c1');
  assert.equal(await page.getAttribute('#lab-mode','aria-checked'),'false');
  assert.equal(await gone('.lab-tools'),true);
  assert.deepEqual(await inner().evaluate(()=>({edit:document.documentElement.hasAttribute('data-lab-edit'),tabbed:document.querySelectorAll('[data-lab-item][tabindex]').length})),{edit:false,tabbed:0});
  await inner().click('[data-lab-item]');await inner().dblclick('[data-lab-item]');
  assert.deepEqual([(await state()).selected,await windowOpen(),await marks()],[null,false,[]]);
  assert.deepEqual(await layout(),{hits:[],sideways:false});
  await shot('lab-1-read');
  const courseMenuFits=()=>page.evaluate(()=>{const r=document.querySelector('#lab-course-menu').getBoundingClientRect();return r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight;});
  await page.click('#lab-course-trigger');
  assert.ok(await courseMenuFits());
  assert.equal(await page.getAttribute('#lab-course-menu [aria-selected=true]','data-value'),await page.inputValue('#lab-course'));
  await page.hover('#lab-course-menu [role=option]:nth-of-type(2)');
  await shot('lab-course-menu-flat');
  await page.keyboard.press('End');
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.value),'dpas.dpas-skills|nl');
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'lab-course-trigger');
  await page.click('#lab-course-trigger');await page.click('#lab-course-trigger');
  assert.equal(await gone('#lab-course-menu'),true,'the trigger also closes the list');
  await page.click('#lab-course-trigger');await page.click('.lab-banner');
  assert.equal(await gone('#lab-course-menu'),true,'outside click dismisses the list');

  // 2. No bar of contents above the page (owner, 2026-12-10): the page's own list is the way around, and the Map names all three pages and their sections at once.
  assert.equal(await page.locator('.lab-contents,.lab-toc').count(),0);
  await page.click('#lab-map-open');
  await page.waitForFunction(()=>document.querySelectorAll('#lab-map li').length===15);
  const toc=await page.evaluate(()=>[...document.querySelectorAll('#lab-map section')].map(chapter=>({title:chapter.querySelector('h3').textContent,sections:chapter.querySelectorAll('li').length-1,current:!!chapter.querySelector('em')})));
  // Home, the first page of the module, comes before the chapters.
  assert.equal(toc.length,4);assert.deepEqual(toc.map(chapter=>chapter.current),[false,true,false,false]);
  assert.ok(toc.every(chapter=>/^(Home|C[123])/.test(chapter.title)),JSON.stringify(toc));
  assert.deepEqual(toc.map(chapter=>chapter.sections),[1,3,3,4],'every section of every page is listed before the page is opened');
  await page.click('#lab-map section:nth-child(3) li:nth-child(3) button');await ready('c2');
  assert.equal((await state()).section,'section-2');
  // On the page already shown the page's own list goes there in its own way, and the lab knows where that is.
  await inner().click('#coreNavDesktop a[href="#section-3"]');await page.waitForFunction(()=>window.AIWiseLab.state.section==='section-3');
  await inner().click('#coreNavDesktop a[href="#section-2"]');await page.waitForFunction(()=>window.AIWiseLab.state.section==='section-2');await page.waitForTimeout(900);
  await page.click('#lab-map-open');
  assert.equal(await page.textContent('#lab-map section:nth-child(3) li:nth-child(3) em'),'You are here');
  await page.click('#lab-map [data-close]');
  assert.ok(await inner().evaluate(()=>{const top=document.querySelector('#section-2').getBoundingClientRect().top;return top>=0&&top<innerHeight/3;}),'the section is at the top of the view');

  // 3. Edit mode: the tools come in, a part is chosen with a click and opened with a double-click.
  await page.click('#lab-mode');
  assert.equal(await page.getAttribute('#lab-mode','aria-checked'),'true');assert.equal(await page.isVisible('.lab-tools'),true);
  // Choosing a part must not move the page: a double-click is two clicks in the same place.
  const frameTop=()=>page.evaluate(()=>Math.round(document.querySelector('#lab-frame').getBoundingClientRect().top));
  const still=await frameTop();
  // The controls float over the page: they take no room from it, in either mode.
  const box=selector=>page.evaluate(s=>{const r=document.querySelector(s).getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height};},selector);
  assert.equal(still,Math.round((await box('.lab-banner')).bottom),'the page starts right under the banner');
  await page.waitForTimeout(700); // the tools fade in, and the pane grows round them
  const home=await box('#lab-dock');
  assert.ok(Math.abs((home.left+home.right)/2-720)<1&&Math.abs(900-home.bottom-12)<1,'the controls start at the foot of the screen, in the middle');
  await inner().hover('.fn-card-title');assert.deepEqual(await marks(),['hover:common']);
  await inner().click('.fn-card-title');
  // The chosen part is marked, and more faintly the whole card it belongs to.
  assert.deepEqual(await marks(),['whole:common','item:common']);
  await page.waitForTimeout(900); // the card opens on the click; the marks follow it
  assert.ok(await inner().evaluate(()=>{const whole=document.querySelector('[data-lab-frame=whole]').getBoundingClientRect(),card=document.querySelector('.fn-card').getBoundingClientRect();return Math.abs(whole.left-card.left)<1&&Math.abs(whole.width-card.width)<1&&Math.abs(whole.height-card.height)<1;}),'the whole mark covers the card');
  assert.match(await page.getAttribute('.lab-tools','aria-label'),/^Selected part: Title, Common$/);
  assert.equal(await frameTop(),still,'the page stays where it was when a part is chosen');
  assert.deepEqual(await box('#lab-dock'),home,'the controls keep their size and place when a part is chosen');
  // Lying flat the pane is no longer than its first row needs, and everything in it is inside it.
  const within=()=>page.evaluate(()=>{const pane=document.querySelector('#lab-dock').getBoundingClientRect();return [...document.querySelectorAll('.lab-bar>*,.lab-tools *')].filter(node=>node.getClientRects().length).every(node=>{const r=node.getBoundingClientRect();return r.left>=pane.left&&r.right<=pane.right+1&&r.top>=pane.top&&r.bottom<=pane.bottom+1;});});
  // The course menu shows the whole name of its course: the name, drawn in the menu's own type, fits between its paddings.
  const menuFits=()=>page.evaluate(()=>{const menu=document.querySelector('#lab-course-trigger'),look=getComputedStyle(menu),copy=document.body.appendChild(document.createElement('span'));copy.textContent=menu.textContent;copy.style.cssText='position:absolute;visibility:hidden;white-space:pre;font:'+look.font;const need=copy.getBoundingClientRect().width;copy.remove();const room=menu.getBoundingClientRect().width-parseFloat(look.paddingLeft)-parseFloat(look.paddingRight);return need>0&&room>=need;});
  assert.equal(await menuFits(),true,'the centered course menu shows the whole name');
  const aligned=()=>page.evaluate(()=>{const rect=s=>document.querySelector(s).getBoundingClientRect(),bar=rect('.lab-bar'),acts=rect('.lab-acts');const close=(a,b)=>Math.abs(a-b)<1;const buttons=[...document.querySelectorAll('.lab-acts button')].map(n=>n.getBoundingClientRect());const vertical=document.querySelector('#lab-dock').classList.contains('is-upright');return close(bar.left,acts.left)&&close(bar.right,acts.right)&&buttons.every(r=>close(r.width,buttons[0].width)&&close(r.height,28))&&(!vertical||[...document.querySelectorAll('.lab-bar>button,.lab-course-controls,.lab-acts button')].every(n=>{const r=n.getBoundingClientRect();return close(r.left,bar.left)&&close(r.right,bar.right);}));});
  assert.ok(await aligned(),'flat rows share their edges and action buttons have equal widths');
  assert.ok(home.width<=560&&home.height<=150,'the flat pane including history controls is short and low: '+home.width+'×'+home.height);assert.equal(await within(),true,'every control is inside the flat pane');
  assert.ok(await page.evaluate(()=>{const menu=document.querySelector('#lab-course-trigger').getBoundingClientRect(),undo=document.querySelector('#lab-undo').getBoundingClientRect(),redo=document.querySelector('#lab-redo').getBoundingClientRect(),look=getComputedStyle(document.querySelector('#lab-course-trigger'));return undo.left>=menu.right&&redo.left>=undo.right&&Math.abs(undo.top-menu.top)<1&&Math.abs(redo.top-menu.top)<1&&look.textAlignLast==='center'&&look.paddingLeft===look.paddingRight;}),'both history icons sit beside the centered course menu in the top row');
  await shot('lab-controls-flat-history');
  // 3b. They can be moved, by dragging the grip or with the arrow keys on it, and are free while held. Let go, they rest at the nearest edge: flat at the top or the bottom, upright at a side, 12px from it.
  const settled=async()=>{await page.waitForFunction(()=>!document.querySelector('#lab-dock').getAnimations({subtree:true}).length);return box('#lab-dock');};
  const roof=await page.evaluate(()=>document.querySelector('.lab-banner').getBoundingClientRect().bottom);
  const grip=await box('#lab-grip'),hand=[grip.left+grip.width/2,grip.top+grip.height/2];
  const hold=async(x,y)=>{await settled();const now=await box('#lab-grip');await page.mouse.move(now.left+now.width/2,now.top+now.height/2);await page.mouse.down();await page.mouse.move(x,y,{steps:4});return box('#lab-dock');};
  const drop=async()=>{await page.mouse.up();return settled();};
  const drag=async(x,y)=>{await hold(x,y);return drop();};
  const held0=await hold(hand[0],80);
  assert.ok(Math.abs(held0.left-home.left)<1&&Math.abs(held0.top-(home.top+80-hand[1]))<1,'the controls follow the pointer while they are held');
  const up=await drop();
  assert.ok(Math.abs(up.left-home.left)<1&&Math.abs(up.top-(roof+12))<1,'let go nearer the top, the controls rest under the banner');
  const mid=await drag(hand[0],600);assert.ok(Math.abs(mid.bottom-(900-12))<1,'let go nearer the bottom, they rest at the bottom');
  await drag(hand[0],80);
  assert.equal(await frameTop(),still,'moving the controls does not move the page');
  // The window keeps clear of the controls, above them or below.
  const clear=()=>page.evaluate(()=>{const pane=document.querySelector('#lab-dock').getBoundingClientRect(),frame=document.querySelector('#lab-frame'),at=frame.getBoundingClientRect(),w=frame.contentDocument.querySelector('[data-lab-popup]').getBoundingClientRect();return w.height>200&&w.top>=0&&at.top+w.bottom<=innerHeight&&(at.top+w.bottom<=pane.top||at.top+w.top>=pane.bottom||at.left+w.right<=pane.left||at.left+w.left>=pane.right);});
  await inner().focus('.fn-card-title');await page.keyboard.press('Enter');assert.equal(await windowOpen(),true);
  assert.equal(await clear(),true,'the window opens below the controls when they are at the top');
  await page.keyboard.press('Escape');
  await page.focus('#lab-grip');await page.keyboard.press('ArrowRight');await page.keyboard.press('ArrowDown');
  const stepped=await settled();assert.deepEqual([Math.round(stepped.left-up.left),Math.round(stepped.bottom)],[16,900-12],'an arrow key along the edge moves the controls along it; one away from the edge sends them to the edge opposite');
  await page.keyboard.press('ArrowDown');assert.deepEqual(await settled(),stepped,'on against its edge a flat pane stays');
  await page.keyboard.press('ArrowUp');assert.ok(Math.abs((await settled()).top-(roof+12))<1,'and back to the top');
  const far=await hold(5000,-500);
  assert.ok(Math.abs(far.right-(1440-8))<1&&Math.abs(far.top-8)<1,'the controls cannot be dragged off the screen');
  const cornered=await drop();assert.ok(Math.abs(cornered.right-(1440-8))<1&&Math.abs(cornered.top-(roof+12))<1,'let go in a corner, the flat pane rests at the top');
  await page.click('#lab-mode');await page.waitForTimeout(700);
  const small=await box('#lab-dock');assert.ok(small.height<home.height&&small.width<=home.width&&Math.abs(small.right-(1440-8))<1,'without the tools the controls are smaller and stay by the edge they were put at');
  await page.click('#lab-mode');await page.waitForTimeout(700);
  await page.dblclick('#lab-grip');assert.deepEqual(await box('#lab-dock'),home,'a double-click on the grip puts the controls back');
  // 3c. By a side of the screen the pane stands upright. A side is where the left or right edge is nearer than the top or bottom; the grip is the point judged.
  const upright=()=>page.evaluate(()=>document.querySelector('#lab-dock').classList.contains('is-upright'));
  const moving=()=>page.evaluate(()=>document.querySelector('#lab-dock').getAnimations({subtree:true}).filter(a=>!(a instanceof CSSTransition)).length);
  await drag(720,300);assert.equal(await upright(),false,'in the middle of the screen the pane lies flat');
  await drag(300,280);assert.equal(await upright(),false,'nearer the top than the left, it lies flat');
  await hold(1300,450);assert.equal(await upright(),true,'nearer the right than the top or bottom, it stands upright');
  // The turn is drawn: the pane, its glass and each control are on their way, and they arrive.
  assert.ok(await moving()>=6,'the pane, its glass and its controls slide when it turns');
  await page.waitForFunction(()=>!document.querySelector('#lab-dock').getAnimations({subtree:true}).length);const held=await box('#lab-grip');
  const stood=await drop();
  assert.ok(Math.abs(stood.right-(1440-12))<1,'let go, the upright pane rests at the right edge');
  assert.ok(stood.height>stood.width&&stood.right<=1440-8+1&&stood.top>=8&&stood.bottom<=900-8+1,'upright, the pane is inside the screen');
  assert.ok(stood.height<=330,'upright, the pane is low: '+stood.height);
  assert.ok(await page.evaluate(()=>{const tops=[...document.querySelectorAll('.lab-bar>:not(.lab-status),.lab-acts>*')].filter(node=>node.getClientRects().length).map(node=>Math.round(node.getBoundingClientRect().top));return new Set(tops).size===tops.length;}),'upright, there is one control to a row');
  assert.ok(Math.abs(held.left+held.width/2-1300)<2&&Math.abs(held.top+held.height/2-450)<2,'the grip is where the pointer put it');
  assert.equal(await within(),true,'every control is inside the upright pane');
  assert.deepEqual(await layout(),{hits:[],sideways:false});
  await inner().click('.fn-card-title');
  assert.deepEqual(await box('#lab-dock'),stood,'upright too, the pane keeps its size and place when a part is chosen');
  assert.ok(await aligned(),'upright controls all share the same left and right edges');
  await shot('lab-controls-upright');
  await page.click('#lab-course-trigger');assert.ok(await courseMenuFits());await shot('lab-course-menu-upright');await page.keyboard.press('Escape');
  await page.click('.lab-tools [data-actions]');await page.waitForTimeout(400);
  assert.deepEqual(await page.evaluate(()=>{const panel=document.querySelector('#lab-actions').getBoundingClientRect(),pane=document.querySelector('#lab-dock').getBoundingClientRect();return {inside:panel.left>=0&&panel.right<=innerWidth&&panel.top>=0&&panel.bottom<=innerHeight,beside:Math.abs(panel.right-(pane.left-6))<1};}),{inside:true,beside:true},'the panel stands beside the upright pane');
  // 3e. Upright, the Map is not a dialog over the page: its titles are shown in a small pane beside the controls, which grows out of the Map button and goes back into it.
  const island=()=>page.evaluate(()=>{const map=document.querySelector('#lab-map'),m=map.getBoundingClientRect(),pane=document.querySelector('#lab-dock').getBoundingClientRect();return {open:map.open,beside:map.classList.contains('is-beside'),modal:map.matches(':modal'),titles:map.querySelectorAll('li').length,here:map.querySelector('em')?.textContent||'',inside:m.left>=0&&m.top>=0&&m.right<=innerWidth&&m.bottom<=innerHeight,next:Math.abs(m.right-(pane.left-8))<1,narrow:m.width<=300,expanded:document.querySelector('#lab-map-open').getAttribute('aria-expanded')};});
  const still2=()=>page.waitForFunction(()=>!document.querySelector('#lab-map').getAnimations({subtree:true}).length);
  await page.click('#lab-map-open');
  assert.ok(await page.evaluate(()=>document.querySelector('#lab-map').getAnimations().length>0),'the island is drawn growing out of the Map button');
  await still2();
  assert.deepEqual(await island(),{open:true,beside:true,modal:false,titles:15,here:'You are here',inside:true,next:true,narrow:true,expanded:'true'},'upright, the map opens as a small pane beside the controls');
  assert.equal(await gone('#lab-actions'),true,'the panel makes way for it');
  // The Map button closes it again; so does Escape; so does a click in the page.
  await page.click('#lab-map-open');await gone('#lab-map');assert.equal((await island()).open,false);
  await page.click('#lab-map-open');await still2();await page.keyboard.press('Escape');await gone('#lab-map');assert.deepEqual([(await island()).open,await page.evaluate(()=>document.activeElement.id)],[false,'lab-map-open']);
  await page.click('#lab-map-open');await still2();await inner().click('h2.section-title, #section-2 h2, #section-2 h3');assert.equal(await gone('#lab-map'),true,'a click in the page closes the island');
  // A title takes you there and closes it.
  await page.click('#lab-map-open');await still2();await page.click('#lab-map section:nth-child(3) li:nth-child(4) button');await page.waitForFunction(()=>window.AIWiseLab.state.section==='section-3');
  assert.equal(await gone('#lab-map'),true,'choosing a title closes the island');
  await page.click('#lab-map-open');await still2();await page.click('#lab-map section:nth-child(3) li:nth-child(3) button');await page.waitForFunction(()=>window.AIWiseLab.state.section==='section-2');await gone('#lab-map');
  // Moved while it is open, the island goes along; laid flat, it goes at once.
  await page.click('#lab-map-open');await still2();await drag(1300,520);await settled();
  assert.deepEqual((({open,beside,inside,next})=>({open,beside,inside,next}))(await island()),{open:true,beside:true,inside:true,next:true},'the island follows the upright pane');
  await drag(1300,100);
  assert.deepEqual([(await island()).open,await upright()],[false,false],'the island closes when the controls are laid flat');
  await settled();await drag(1300,450);await settled();await inner().click('.fn-card-title');
  // It does not turn back on the line itself, only 24px past it.
  await drag(1300,130);assert.equal(await upright(),true,'just over the line it stays upright');
  await drag(1300,100);assert.equal(await upright(),false,'well over the line it lies flat again');await settled();
  // Upright in the way of the window, the window opens beside it.
  await drag(420,450);assert.equal(await upright(),true);await settled();
  await inner().focus('.fn-card-title');await page.keyboard.press('Enter');assert.equal(await windowOpen(),true);
  assert.equal(await clear(),true,'the window opens beside the controls when they stand upright in its way');
  await page.keyboard.press('Escape');
  // The keys turn it too, and the double-click lays it flat at the foot again.
  await drag(720,300);await settled();await page.focus('#lab-grip');
  // Along the top edge to the corner and on: there it turns onto the left edge.
  for(let i=0;i<60&&!(await upright());i++)await page.keyboard.press('ArrowLeft');
  assert.equal(await upright(),true,'the arrow keys carry the pane along its edge to the corner, where it turns onto the side');
  const turned=await settled();assert.ok(Math.abs(turned.left-12)<1,'and rests at that side');
  // Away from its side, it goes to the side opposite.
  await page.keyboard.press('ArrowRight');assert.ok(Math.abs((await settled()).right-(1440-12))<1&&await upright(),'an arrow key away from its side sends the upright pane to the other side');
  await page.dblclick('#lab-grip');assert.equal(await upright(),false);assert.deepEqual(await settled(),home,'a double-click lays the pane flat at the foot of the screen again');
  // 3d. Put away: an upright pane pushed out over its side slides off the screen and leaves a tab at the edge.
  const away=()=>page.evaluate(()=>{const pane=document.querySelector('#lab-dock'),tab=document.querySelector('#lab-tab'),t=tab.getBoundingClientRect();return {away:pane.classList.contains('is-away'),inert:pane.inert,seen:getComputedStyle(pane).visibility==='visible',tab:tab.hidden?null:tab.dataset.side,atEdge:tab.hidden?null:tab.dataset.side==='left'?t.left===0:t.right===innerWidth,known:!!window.AIWiseLab.hub.dock()};});
  await drag(1300,450);await settled();
  // Pushed a little way out, it comes back inside.
  await drag(1370,450);const back=await settled();
  assert.deepEqual([(await away()).away,Math.round(back.right)],[false,1440-12],'a small push over the edge does not put the pane away');
  // Pushed well out, it goes; the page is not moved by it.
  await drag(1436,450);await settled();await gone('#lab-dock');
  assert.deepEqual(await away(),{away:true,inert:true,seen:false,tab:'right',atEdge:true,known:false},'pushed out over the right side the pane is put away and a tab is left');
  assert.equal(await frameTop(),still);
  // Away, parts can still be chosen and edited; the pane stays away.
  await inner().click('.fn-card-title');await inner().focus('.fn-card-title');await page.keyboard.press('Enter');assert.equal(await windowOpen(),true);
  await page.keyboard.press('Escape');assert.equal((await away()).away,true,'the pane stays away while parts are edited');
  // The tab moves along the edge, and the pane comes out where the tab is.
  const tabAt=await box('#lab-tab');
  await page.mouse.move(tabAt.left+15,tabAt.top+38);await page.mouse.down();await page.mouse.move(tabAt.left+15,tabAt.top+38-200,{steps:4});await page.mouse.up();
  const tabNow=await box('#lab-tab');assert.deepEqual([Math.round(tabNow.top-tabAt.top),(await away()).away],[-200,true],'the tab is dragged along the edge without bringing the pane out');
  await page.waitForTimeout(50);await page.click('#lab-tab');const out=await settled();
  assert.deepEqual(await away(),{away:false,inert:false,seen:true,tab:null,atEdge:null,known:true},'the tab brings the pane back');
  assert.ok(await gone('#lab-tab')&&Math.abs(out.right-(1440-12))<1&&Math.abs(out.top-(tabNow.top-16))<1&&await upright(),'it comes out upright by the edge, level with the tab');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'lab-grip');
  // The keys: pushing on against the side puts it away and the tab takes the focus; Enter on the tab brings it back.
  for(let i=0;i<12&&!(await away()).away;i++)await page.keyboard.press('ArrowRight');
  assert.deepEqual([(await away()).away,await page.evaluate(()=>document.activeElement.id)],[true,'lab-tab'],'the arrow keys put the pane away');
  await settled();await page.keyboard.press('Enter');await settled();
  assert.deepEqual([(await away()).away,await page.evaluate(()=>document.activeElement.id)],[false,'lab-grip'],'Enter on the tab brings it back');
  // The left side does the same, and a pull inwards on the tab brings the pane out.
  await drag(100,450);await settled();await drag(4,450);await settled();
  assert.deepEqual([(await away()).tab,(await away()).atEdge],['left',true],'on the left the tab is at the left edge');
  const leftTab=await box('#lab-tab');
  await page.mouse.move(leftTab.left+15,leftTab.top+38);await page.mouse.down();await page.mouse.move(leftTab.left+80,leftTab.top+38,{steps:4});await page.mouse.up();
  assert.equal((await away()).away,false,'pulled inwards, the tab brings the pane out');await settled();
  // The panel goes with the pane.
  await inner().click('.fn-card-title');await page.click('.lab-tools [data-actions]');await page.waitForTimeout(300);
  await drag(4,450);await settled();
  assert.deepEqual([(await away()).away,await gone('#lab-actions')],[true,true],'the panel closes when the pane is put away');
  await page.click('#lab-tab');await settled();
  await page.dblclick('#lab-grip');assert.deepEqual(await settled(),home);
  await inner().focus('.fn-card-title');await page.keyboard.press('Escape');
  await inner().click('.fn-card-title');
  // The keyboard does the same: Enter on a part opens the window, Escape closes it and lets go of the part.
  await inner().focus('.fn-card-title');await page.keyboard.press('Enter');assert.equal(await windowOpen(),true);
  assert.equal(await clear(),true,'the window opens above the controls when they are at the foot');
  await page.keyboard.press('Escape');assert.deepEqual([await windowOpen(),(await state()).selected],[false,null]);
  await inner().dblclick('.fn-card-title');assert.equal(await windowOpen(),true);
  const before=await inner().textContent('.fn-card-title');
  // The window holds the whole card: its title and its text, and starts with the cursor in the part that was opened.
  assert.deepEqual(await inWindow(box=>({name:box.querySelector('.kind').textContent,parts:[...box.querySelectorAll('.part .label')].map(label=>label.textContent),current:box.querySelector('.part[data-current] .label').textContent,focus:box.getRootNode().activeElement===box.querySelector('.part[data-current] textarea')})),
   {name:'Perception',parts:['Title','Body'],current:'Title',focus:true});
  await inWindow((box,value)=>{const field=box.querySelector('[data-current] textarea');field.value=value;field.dispatchEvent(new Event('input',{bubbles:true}));},'Perception, reworded');
  // Moving the cursor to another part of the card makes that part the chosen one: the page, the bar and the styles follow, and what was typed stays.
  await inWindow(box=>box.querySelectorAll('.part')[1].querySelector('textarea').focus());
  assert.match(await page.getAttribute('.lab-tools','aria-label'),/^Selected part: Body, Common$/);
  assert.deepEqual(await inWindow(box=>[box.querySelector('.part[data-current] .label').textContent,box.querySelector('#lab-look').textContent,box.querySelector('textarea').value]),['Body','Style of the body','Perception, reworded']);
  assert.equal(await inner().evaluate(()=>{const mark=document.querySelector('[data-lab-frame=item]').getBoundingClientRect(),body=document.querySelector('.fn-card-body').getBoundingClientRect();return Math.abs(mark.top-body.top)<2;}),true,'the mark on the page follows the cursor');
  await inWindow(box=>box.querySelector('.part textarea').focus());
  // The styles belong to the part the cursor is in: Tab goes from that part to its styles, and from the styles on to the next part.
  const focused=()=>inWindow(box=>{const el=box.getRootNode().activeElement;return (el.dataset.scope||el.dataset.look||(el.hasAttribute('data-reset')?'reset':el.closest('.part')?.querySelector('.label').textContent))+' / '+box.querySelector('.part[data-current] .label').textContent;});
  await page.keyboard.press('Tab');assert.equal(await focused(),'one / Title');
  await page.keyboard.press('Shift+Tab');assert.equal(await focused(),'Title / Title');
  await inWindow(box=>[...box.querySelectorAll('[data-styles] button:not([hidden])')].at(-1).focus());
  await page.keyboard.press('Tab');assert.equal(await focused(),'Body / Body');
  await page.keyboard.press('Shift+Tab');assert.equal(await focused(),'reset / Title');
  await inWindow(box=>box.querySelector('.part textarea').focus());
  assert.equal((await inner().textContent('.fn-card-title')).trim(),'Perception, reworded');
  assert.equal((await state()).edits,1);
  assert.deepEqual(await layout(),{hits:[],sideways:false});
  await shot('lab-2-edit');
  await page.click('.lab-tools [data-bookmark]');
  assert.equal(await page.getAttribute('.lab-tools [data-bookmark]','aria-pressed'),'true');
  // A part of a page that is not a wording field of the pilot group can be chosen too.
  // Sent to the heading itself: where the window stands depends on the browser's fonts, and in Codex's run it stood over the heading (stage 2 review).
  await inner().dispatchEvent('#section-1 h3','click');assert.match(await page.getAttribute('.lab-tools','aria-label'),/^Selected part: Section title, Common$/);
  assert.equal(await windowOpen(),false);

  // 4. The side menu: the priority view lists the bookmark and returns to it from another page.
  await page.click('#lab-side-open');assert.equal(await page.isVisible('#lab-side'),true);
  assert.match(await page.textContent('.lab-places'),/Title: Perception, reworded/);
  await goTo('c1');await ready('c1');
  await page.click('.lab-place');await ready('c2');
  assert.match(await page.getAttribute('.lab-tools','aria-label'),/^Selected part: Title, Common$/);
  assert.equal((await inner().textContent('.fn-card-title')).trim(),'Perception, reworded','what was typed comes back with the page');
  await page.click('#lab-side [data-tab=tools]');
  // From one tab to another the contents come in with the lab's fade; the same tab again draws nothing.
  const fresh=()=>page.evaluate(()=>document.querySelector('.lab-side-body').getAnimations().map(a=>a.animationName).join());
  assert.equal(await fresh(),'lab-fresh','the contents of another tab fade in');
  await page.waitForFunction(()=>!document.querySelector('.lab-side-body').getAnimations().length);
  await page.click('#lab-side [data-tab=tools]');assert.equal(await fresh(),'','the same tab again is not drawn anew');
  assert.match(await page.textContent('.lab-places'),/Perception, reworded/);
  assert.deepEqual(await layout(),{hits:[],sideways:false});
  await shot('lab-3-side');

  // 5. Common or bachelor: a part that differs by bachelor asks which bachelor before it can be typed.
  await goTo('c3','section-1');await ready('c3');
  await page.check('#lab-side [data-audience]');
  const tinted=(await marks()).filter(mark=>mark==='audience:bachelor').length;
  assert.ok(tinted>=5,'bachelor parts are marked: '+tinted);
  await shot('lab-4-bachelor-marks');
  await inner().dblclick('.technique-pane.active [data-slot]');
  assert.match(await page.getAttribute('.lab-tools','aria-label'),/^Selected part: Example, Differs by bachelor · showing Psychology$/);
  // The whole panel is open: its Common parts can be typed at once; the part that differs asks for the bachelor first. The window starts at that part.
  assert.deepEqual(await inWindow(box=>{const now=box.querySelector('.part[data-current]'),head=box.querySelector('.head').getBoundingClientRect(),top=now.getBoundingClientRect().top;return {parts:[...box.querySelectorAll('.part .label')].map(label=>label.firstChild.textContent.trim()),tags:[...box.querySelectorAll('.head .tag')].map(tag=>tag.textContent),common:box.querySelectorAll('.part:not([data-current]) textarea').length>0,fields:now.querySelectorAll('textarea').length,choices:[...now.querySelectorAll('[data-bachelor]')].map(button=>button.textContent),starts:top>=head.bottom-1&&top<box.getBoundingClientRect().bottom-60};}),
   {parts:['Concept','Title','Body','Caution','Example','Evidence'],tags:['Common','1 differs by bachelor'],common:true,fields:0,choices:['Psychology · shown now','Pedagogical Sciences','DPAS'],starts:true});
  await shot('lab-5-choose-bachelor');
  await inWindow(box=>box.querySelector('[data-bachelor="pedagogical-sciences"]').click());await ready('c3','pedagogical-sciences');
  assert.equal(await windowOpen(),true);
  assert.deepEqual(await inWindow(box=>{const now=box.querySelector('.part[data-current]');return {fields:now.querySelectorAll('textarea').length,who:now.querySelector('.who').textContent,tag:now.querySelector('.tag').textContent};}),{fields:2,who:'Editing for Pedagogical Sciences. Change bachelor',tag:'Pedagogical Sciences'});
  assert.equal(await page.inputValue('#lab-course'),'pedagogical-sciences.inleiding');
  await inWindow((box,value)=>{const field=box.querySelectorAll('[data-current] textarea')[1];field.value=value;field.dispatchEvent(new Event('input',{bubbles:true}));},'A better prompt for pedagogy');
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
  await page.click('#lab-map section:nth-child(3) li:nth-child(4) button');await ready('c2');
  assert.deepEqual([await page.evaluate(()=>document.querySelector('#lab-map').open),(await state()).section],[false,'section-3']);

  // 8. Back to reading: nothing stays chosen and the page is left alone again.
  await inner().click('#section-3 h3');assert.notEqual((await state()).selected,null);
  await page.click('#lab-mode');
  assert.deepEqual([(await state()).selected,await gone('.lab-tools'),await inner().evaluate(()=>document.querySelectorAll('[data-lab-item][tabindex]').length)],[null,true,0]);
  assert.equal(before.trim(),'Perception');
  // A reader may follow the page's own links. The lab follows and keeps the course fixed.
  await inner().click('#coreNavDesktop a[href*="aiwise-c3-final"]');await ready('c3','pedagogical-sciences');
  assert.match(inner().url(),/aiwise-c3-final\.html\?.*fixed=1/);assert.match(inner().url(),/lang=en/);
  assert.equal(await page.evaluate(()=>window.AIWiseLab.state.chapter),'c3');
  // The module's first page is one of the pages since 2026-12-13: the lab follows there too, and the Map brings the reader back.
  await inner().click('.side-nav a:has-text("Back to Home")');await ready('home','pedagogical-sciences');
  assert.match(inner().url(),/lobby\.html\?.*fixed=1/);
  assert.equal(await page.evaluate(()=>document.querySelector('.lab-status').classList.contains('is-warning')),false);
  // A page outside Home and C1 to C3 is said to be so.
  await inner().evaluate(()=>{location.assign('../course-specific/aws1/sub-lobby.html');}).catch(()=>{});
  await page.waitForFunction(()=>document.querySelector('.lab-status').classList.contains('is-warning'));
  assert.match(await page.textContent('.lab-status'),/outside Home and C1 to C3.*Map/);
  await page.click('#lab-map-open');await page.click('#lab-map section:nth-child(2) li:nth-child(2) button');await ready('c1','pedagogical-sciences');
  assert.equal((await state()).section,'section-1');

  // 9. An address written for the earlier two-group view lands on that group with edit mode on.
  await page.goto(origin+'/lab/group-view.html?pilot=c3-techniques&course=dpas-skills');await ready('c3','dpas');
  assert.equal((await state()).mode,'edit');
  assert.ok(await inner().evaluate(()=>{const r=document.querySelector('.technique-panel').getBoundingClientRect();return r.top<innerHeight&&r.bottom>0;}));

  // 10. A phone: the contents scroll sideways in one row and the side menu covers the page.
  await page.setViewportSize({width:390,height:844});await page.goto(origin+'/lab/group-view.html?page=c2&mode=edit');await ready('c2');
  const phoneTop=await frameTop();
  assert.deepEqual(await page.evaluate(()=>[getComputedStyle(document.querySelector('#lab-dock')).position,document.querySelector('#lab-grip').getClientRects().length,document.querySelector('#lab-frame').getBoundingClientRect().top>=document.querySelector('.lab-bar').getBoundingClientRect().bottom-1]),['static',0,true],'on a phone the controls are a bar above the page, not a floating pane');
  assert.equal(await page.isHidden('#lab-tab'),true);
  await inner().click('.fn-card-title');
  assert.equal(await frameTop(),phoneTop,'on a phone too, choosing a part does not move the page');
  assert.deepEqual(await layout(),{hits:[],sideways:false});
  await shot('lab-8-phone');
  await page.click('#lab-course-trigger');assert.ok(await courseMenuFits());await shot('lab-course-menu-phone');await page.keyboard.press('Escape');
  await inner().dblclick('.fn-card-body');assert.equal(await windowOpen(),true,'a double-click opens the window on a phone-width screen');
  await page.keyboard.press('Escape');
  await page.click('#lab-side-open');await page.waitForFunction(()=>!document.querySelector('#lab-side').getAnimations().length);
  assert.ok(await page.evaluate(()=>{const side=document.querySelector('#lab-side').getBoundingClientRect(),main=document.querySelector('.lab-main').getBoundingClientRect();return Math.abs(side.width-main.width)<1;}));
  await shot('lab-9-phone-side');

  // 11. Scope selection cannot undo independent work; only a style click applies it.
  await page.setViewportSize({width:1440,height:900});
  await page.goto(origin+'/lab/group-view.html?page=c2&mode=edit');await ready('c2');
  const titles=()=>inner().locator('.fn-card-title');
  const fontAt=at=>titles().nth(at).evaluate(node=>node.style.fontSize);
  await titles().nth(0).dblclick();
  await inWindow(box=>box.querySelector('[data-look="emphasis"]').click());
  const emphasized=await fontAt(0);assert.ok(emphasized);
  await inWindow(box=>box.querySelector('[data-close]').click());
  assert.equal(await titles().nth(0).evaluate(node=>node===document.activeElement),true,'Close returns focus to the edited part');
  await titles().nth(1).dblclick();
  await inWindow(box=>box.querySelector('[data-scope="one"]').click());
  assert.equal(await fontAt(0),emphasized,'reselecting one preserves another part’s independent style');
  assert.equal((await state()).edits,1);
  await inWindow(box=>box.querySelector('[data-scope="all"]').click());
  assert.equal(await fontAt(1),'','selecting all does not apply a style');
  assert.equal((await state()).edits,1,'scope choice is not a content edit');
  await inWindow(box=>box.querySelector('[data-scope="one"]').click());
  assert.equal(await fontAt(0),emphasized,'all → one preserves independent work');
  await inWindow(box=>box.querySelector('[data-scope="all"]').click());
  await inWindow(box=>box.querySelector('[data-look="emphasis"]').click());
  assert.equal(await fontAt(1),emphasized);assert.equal(await fontAt(2),emphasized);
  await inWindow((box,value)=>{const field=box.querySelector('[data-current] textarea');field.value=value;field.dispatchEvent(new Event('input',{bubbles:true}));},'Changed second title');
  await inWindow(box=>box.querySelector('[data-reset]').click());
  assert.equal(await fontAt(1),'','local reset restores only the selected part');
  assert.doesNotMatch(await titles().nth(1).textContent(),/Changed second title/);
  assert.equal(await fontAt(0),emphasized);assert.equal(await fontAt(2),emphasized);
  await page.keyboard.press('Escape');
  assert.equal(await titles().nth(1).evaluate(node=>node===document.activeElement),true,'Escape returns focus to the edited part');
  assert.equal(await windowOpen(),false);
  // The reset and remaining peer styles also survive leaving and returning.
  await goTo('c1');await ready('c1');
  await goTo('c2');await ready('c2');
  assert.equal(await fontAt(1),'');assert.equal(await fontAt(0),emphasized);assert.equal(await fontAt(2),emphasized);
  // 12. Audience preference survives read mode, but its marks must not.
  await page.evaluate(()=>window.AIWiseLab.showAudience(true));
  assert.ok((await marks()).some(mark=>mark==='audience:bachelor'));
  await page.click('#lab-mode');
  assert.deepEqual(await marks(),[],'reading mode hides all author marks');
  await page.click('#lab-mode');
  assert.ok((await marks()).some(mark=>mark==='audience:bachelor'),'edit mode restores the audience preference');
  // 13. The switch for those marks says when it cannot show them, and the bar says where the chosen part is.
  await page.click('#lab-side-open');await page.click('#lab-side [data-tab=tools]');
  assert.equal(await page.isDisabled('#lab-side [data-audience]'),false);
  await page.click('#lab-mode');
  assert.equal(await page.isDisabled('#lab-side [data-audience]'),true);
  assert.match(await page.textContent('#lab-side .lab-check+.lab-side-note'),/Marks are shown while Edit mode is on/);
  await page.click('#lab-mode');
  assert.equal(await page.isDisabled('#lab-side [data-audience]'),false);
  // The count of blocks is upkeep information: with the tools, not in the bar.
  assert.equal(await page.textContent('.lab-status'),'');
  assert.match(await page.textContent('#lab-side [data-check]'),/^\d+( of \d+)? blocks match the recorded structure\.$/);
  // The menu lies over the left of the page: what is under it cannot be clicked until it is closed.
  assert.equal(await page.evaluate(()=>{const side=document.querySelector('#lab-side').getBoundingClientRect(),frame=document.querySelector('#lab-frame').getBoundingClientRect();return Math.abs(frame.width-innerWidth)<1&&side.left===12&&side.width===320&&getComputedStyle(document.querySelector('#lab-side')).position==='absolute';}),true,'the side menu lies over the page and does not make it narrower');
  assert.equal(await page.textContent('#lab-side-open'),'Side menu');
  await page.click('#lab-side [data-close]');await gone('#lab-side');
  await titles().nth(3).click();
  // The pane no longer shows what is chosen, who sees it or where it is (owner, 2026-12-10): the page marks it. The tools still carry it as their name.
  assert.match(await page.getAttribute('.lab-tools','aria-label'),/^Selected part: Title, Common$/);assert.equal(await page.locator('.lab-where,.lab-part,.lab-tag').count(),0);
  // How far a style goes is asked above the styles, since it decides where the next style goes.
  await titles().nth(3).dblclick();
  assert.deepEqual(await inWindow(box=>[...box.querySelectorAll('.label')].map(label=>label.textContent)),['Title','Body','Apply to','Style of the title','Selected words']);
  await shot('lab-10-where-and-scope');
  // Escape closes the window from the lab's own controls as well.
  await page.focus('#lab-map-open');await page.keyboard.press('Escape');
  assert.equal(await windowOpen(),false);

  assert.deepEqual(errors,[]);
  console.log('PASS lab view: reading, contents, edit mode, side menu, bachelor choice, map, earlier address, phone.');
 }finally{await browser.close();server.close();}
})().catch(error=>{console.error(error);process.exit(1);});
