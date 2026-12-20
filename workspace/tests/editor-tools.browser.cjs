/* Real-browser check of the editor's toolbar, Tools list, notices and text types.
   Serves the repository from a local port and blocks every other address, so the team is never connected.
   PLAYWRIGHT_MODULE=/path/to/playwright CHROMIUM_PATH=/path/to/chrome node this-file */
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
  for(const width of [1440,1100,390]){
   const context=await browser.newContext({viewport:{width,height:900}});
   await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
   const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
   await page.goto(origin+'/workspace/editor.html?page=c2&lang=en&mode=edit&launch=1&course=psychology.aws1');
   await page.waitForFunction(()=>window.AIWiseLab?.state.model?.chapter==='c2'&&document.querySelector('#recovery-status').dataset.state==='saved');
   const inner=()=>page.frames().find(frame=>/aiwise-c2-final/.test(frame.url())),frame=page.frameLocator('#lab-frame');

   // 1. The state says that the team is not connected, in words and with another mark; the review link appears all the same.
   await page.waitForFunction(()=>document.querySelector('#status-open').dataset.mark==='warn');
   assert.equal(await page.textContent('#status-label'),'Saved locally · Team not connected');
   assert.match(await page.locator('#status-open').evaluate(node=>getComputedStyle(node,'::before').content),/!/);
   await page.locator('#review-link').waitFor();
   assert.match(await page.innerText('#review-link'),/^(Retry review access|Final review)$/);

   // 2. The Versions menu is separate from recovery and reflects selection.
   await page.click('#recovery-menu-open');
   assert.equal(await page.locator('#wording-open,#tools-versions,#tools-chapter').count(),0);
   assert.equal(await page.locator('#recovery-menu [role=group] strong').first().innerText(),'Recovery');
   assert.ok(await page.isVisible('#pad-versions'));
   await page.keyboard.press('Escape');
   await frame.locator('.fn-card-title').first().click();
   await page.click('#pad-versions');
   assert.ok(await page.isVisible('#layout-open'));
   assert.ok(await page.isEnabled('#pad-text'));
   await page.keyboard.press('Escape');
   assert.ok(await page.locator('.pad-strip').evaluate(el=>el.scrollHeight<=el.clientHeight+1));
   const row=await page.$$eval('.lab-tools button',buttons=>buttons.map(b=>{const r=b.getBoundingClientRect();return {top:r.top,left:r.left,right:r.right,cut:b.scrollWidth>b.clientWidth};}));
   assert.equal(row.length,3);
   row.forEach((b,i)=>{assert.ok(!b.cut);if(i)assert.ok(b.top===row[0].top&&b.left>=row[i-1].right);});

   // 3. A card offers its own types only, in one order, and its title row keeps its shape.
   const title=()=>frame.locator('.fn-card-title').first().evaluate(node=>{const s=getComputedStyle(node);return {display:s.display,padding:s.padding,size:s.fontSize};});
   const before=await title();
   await frame.locator('.fn-card-title').first().dblclick();
   const popup=frame.locator('[data-lab-popup]'),pickers=popup.locator('[data-text-type]');
   for(const picker of await pickers.all())assert.deepEqual(await picker.locator('option').allTextContents(),['Title','Body']);
   assert.ok(await popup.locator('[data-type-local]').first().isHidden());
   await pickers.first().selectOption('body');
   const after=await title();
   assert.equal(after.display,before.display);assert.equal(after.padding,before.padding);assert.notEqual(after.size,before.size);
   assert.ok(await popup.locator('[data-type-local]').first().isVisible());
   assert.equal(await popup.locator('[data-save]').innerText(),'Done');

   // 4. A notice covers neither the window nor the controls, at any width.
   await page.evaluate(()=>{const team=document.querySelector('#wording-status');team.textContent='';team.textContent='Select an existing text item. Added items and locally changed formatting or scope are not shared yet.';});
   await page.locator('#editor-notice').waitFor();await page.waitForTimeout(700);
   const hits=await page.evaluate(()=>{
    const a=document.querySelector('#editor-notice').getBoundingClientRect(),f=document.querySelector('#lab-frame').getBoundingClientRect(),b=AIWiseLab.state.box.getBoundingClientRect();
    const meets=(r,x=0,y=0)=>a.left<r.right+x&&a.right>r.left+x&&a.top<r.bottom+y&&a.bottom>r.top+y;
    return [meets(b,f.left,f.top),...['.workspace-recovery','.lab-bar','.lab-tools'].map(s=>meets(document.querySelector(s).getBoundingClientRect()))];
   });
   assert.deepEqual(hits,[false,false,false,false],'notice at '+width);
   await popup.locator('[data-save]').click();
   assert.equal(await page.evaluate(()=>AIWiseLab.state.editing),false);

   // 5. Text that stands free in a section still has the full list.
   if(width===1440){
    await inner().evaluate(()=>{const lab=parent.AIWiseLab,item=lab.state.model.all.find(i=>i.component==='section-body'&&i.live?.length);lab.hub.select(item.index,true);});
    const free=await pickers.first().locator('option').allTextContents();
    assert.deepEqual(free.slice(0,3),['Section title','Sub-heading','Title']);assert.ok(free.includes('Body'));
   }
   assert.deepEqual(errors,[]);
   await context.close();
  }
  console.log('PASS editor toolbar, Tools list, notices and text types');
 }finally{await browser.close();server.close();}
})().catch(error=>{console.error(error);process.exit(1);});
