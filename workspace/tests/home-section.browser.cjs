/* Local browser only. A new section on the home page is made, not copied (owner, 2026-12-16):
   the home page has no two sections alike, and wording typed into a copy of the page end
   was an 11px line nobody could read. */
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..');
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
  const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));page.setDefaultTimeout(15000);
  const inner=()=>page.frames().find(frame=>/\/common\/lobby\.html/.test(frame.url()));
  const open=async()=>{
   await page.goto(origin+'/lab/group-view.html?page=home&course=psychology');
   await page.waitForFunction(()=>window.AIWiseLab?.state.model?.chapter==='home');await page.waitForTimeout(600);
   if(await page.getAttribute('#lab-mode','aria-pressed')!=='true')await page.click('#lab-mode');
  };
  const addAfter=async selector=>{
   await inner().click(selector);
   if(await page.getAttribute('.lab-tools [data-actions]','aria-expanded')!=='true')await page.click('.lab-tools [data-actions]');
   await page.click('#lab-actions [data-act="section"][data-level="section"]');
   await inner().waitForSelector('section[data-lab-added]');
   // The window opens on the new title: type into it and close.
   await inner().evaluate(()=>{const popup=document.querySelector('[data-lab-popup]'),box=popup&&!popup.hidden&&popup.shadowRoot.querySelector('.box'),field=box?.querySelector('[data-current] textarea');
    if(field){field.value='Contact the team';field.dispatchEvent(new Event('input',{bubbles:true}));box.querySelector('[data-close]')?.click();}});
   await page.waitForTimeout(500);
   return inner().evaluate(()=>{const section=document.querySelector('section[data-lab-added]'),parts=[...section.children];
    return {parts:parts.map(node=>node.tagName.toLowerCase()+':'+node.textContent),before:section.previousElementSibling.className,after:section.nextElementSibling?.className||'',
     sizes:parts.map(node=>parseFloat(getComputedStyle(node).fontSize)),tall:parts.every(node=>node.getBoundingClientRect().height>15),
     solid:parts.every(node=>/^rgb\(/.test(getComputedStyle(node).color)),ends:document.querySelectorAll('.last-updated').length,videos:document.querySelectorAll('video').length,cards:document.querySelectorAll('.card').length};});
  };
  const shape={parts:['h3:Contact the team','p:Body'],sizes:[20,15],tall:true,solid:true,ends:1,videos:1,cards:3};

  // 1. Asked for after the page end, it goes before it: the footer stays last.
  await open();
  assert.deepEqual(await addAfter('.last-updated'),{...shape,before:'section guide-video-section',after:'section page-end'});
  // It is listed in the Map as a section of the home page.
  await page.click('#lab-map-open');
  assert.ok((await page.$$eval('#lab-map section:nth-child(1) li span',names=>names.map(name=>name.textContent))).includes('New section'));

  // 2. After the cards, it follows them, and no card is copied.
  await open();
  assert.deepEqual(await addAfter('.card-accent .card-title'),{...shape,before:'section content',after:'section guide-video-section'});

  // Change either field in the Workspace popup without retyping the text.
  await page.route('**/workspace/supabase-connection.js*',route=>route.fulfill({contentType:'text/javascript',body:
   "window.AIWiseBackend={getClient:async()=>({rpc:(name,{p_request:r})=>({abortSignal:async()=>({data:name!=='workspace_wording'?{}:r.action==='capabilities'?{keys:0,home:1}:[]})})})};"}));
  await page.goto(origin+'/workspace/editor.html?page=home&course=general.orientation&lang=en&mode=edit&launch=1');
  const ready=()=>page.waitForFunction(()=>document.body.hasAttribute('data-recovery-ready')&&AIWiseLab.state.model&&!document.querySelector('#lab-frame').hasAttribute('data-loading'));
  await ready();
  const frame=page.frameLocator('#lab-frame'), popup=frame.locator('[data-lab-popup]');
  await frame.locator('.card-title:visible').first().click();
  await page.click("#pad-add");
  await page.click("#lab-actions [data-target=section]");
  await page.click('#lab-actions [data-act="section"][data-level="section"]');
  const pickers=popup.locator('[data-text-type]'),section=frame.locator('section[data-lab-added]');
  await pickers.first().selectOption('body');
  await pickers.nth(1).selectOption('section-title');
  const sizes=()=>section.evaluate(n=>Array.from(n.children,c=>getComputedStyle(c).fontSize));
  assert.deepEqual(await sizes(),['15px','20px']);
  assert.equal(await popup.locator('[data-save]').innerText(),'Done');
  await popup.locator('[data-save]').click();
  await page.reload();
  await ready();
  await section.waitFor();
  assert.deepEqual(await sizes(),['15px','20px']);
  await section.locator('h3').dblclick();
  const input=popup.locator('textarea').first();
  await input.fill('Keep this paragraph');
  await pickers.first().selectOption('note');
  assert.equal(await input.inputValue(),'Keep this paragraph');
  await popup.locator('[data-cancel]').click();
  await ready();
  assert.deepEqual(await sizes(),['15px','20px']);
  assert.equal(await section.locator('h3').textContent(),'Section title');
  assert.deepEqual(errors,[]);
  console.log('PASS home section: a made title and paragraph, readable, page end last, nothing copied, listed in the Map.');
 }finally{await browser.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
