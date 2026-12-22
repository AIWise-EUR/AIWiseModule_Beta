// Reproduce typing into two fields of the same card, without calling editor APIs.
const assert=require('node:assert/strict');
const {start,server}=require('./editor-targets.browser.cjs');
const engine=process.argv[2]||'chromium';
const driver=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
(async()=>{
 const origin=await start();
 const browser=await driver.launch({executablePath:engine==='chromium'?process.env.CHROMIUM_PATH:undefined});
 try{
  const page=await browser.newPage({viewport:{width:1404,height:820}});
  page.setDefaultTimeout(8000);
  const errors=[],requests=[];
  page.on('pageerror',e=>{console.log(e.message);errors.push(e.message)});
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,160))});
  await page.route('**/*',route=>{
   const req=route.request(), url=new URL(req.url());
   if(req.method()==='GET'&&url.origin===origin&&/\.(css|js|html)$/.test(url.pathname))return route.continue();
   requests.push(url.pathname);return route.abort();
  });
  await page.goto(origin+'/workspace/practice.html');
  await page.click('#pg-try');
  const read=()=>page.evaluate(()=>{
   const doc=document.querySelector('#lab-frame').contentDocument;
   const card=doc.querySelector('.fn-card');
   const popup=doc.querySelector('[data-lab-popup]');
   return {title:card.querySelector('.fn-card-title').innerText,body:card.querySelector('.fn-card-body').innerText,
     fields:[...popup.shadowRoot.querySelectorAll('textarea')].map(t=>t.value),open:!popup.hidden,
     done:!!document.querySelector('.pg-state.is-done')};
  });
  const pointer=async selector=>{
   const coords=await page.evaluate(async selector=>{
    const frame=document.querySelector('#lab-frame'),r=frame.getBoundingClientRect();
    const host=frame.contentDocument.querySelector('[data-lab-popup]');
    const el=host.shadowRoot.querySelector(selector);
    await Promise.allSettled([...host.getAnimations(),...host.shadowRoot.querySelector('.box').getAnimations()].map(a=>a.finished));
    el.scrollIntoView({block:'nearest'});
    const b=el.getBoundingClientRect();
    return [r.left+b.left+b.width/2,r.top+b.top+b.height/2];
   },selector);
   await page.mouse.click(...coords);
  };
  await page.keyboard.type('sample');
  console.log('After title',await read());
  await pointer('.part:last-of-type textarea');
  await page.keyboard.press(process.platform==='darwin'?'Meta+a':'Control+a');
  await page.keyboard.type('sample');
  const live=await read();console.log('During editing',live);
  await pointer('[data-close]');
  const after=await read();console.log('After close',after);
  for(const data of [live,after]){
   assert.equal(data.title,'sample');
   assert.equal(data.body,'sample');
   assert.ok(data.done);
  }
  assert.ok(live.open&&!after.open);
  assert.deepEqual(errors,[]);
  await page.click('#lab-undo');
  await page.waitForFunction(()=>!document.querySelector('#lab-frame').hasAttribute('data-loading'));
  const undone=await read();
  assert.equal(undone.title,'sample');
  assert.equal(undone.body,'Write down what you want to learn before asking for suggestions.');
  const title=page.frameLocator('#lab-frame').locator('.fn-card-title').first();
  await title.dblclick();
  assert.ok((await read()).open);
  await page.keyboard.press('Escape');
  assert.equal((await read()).open,false);
  assert.deepEqual(requests,[]);assert.deepEqual(errors,[]);
  console.log('PASS '+engine+' practice title and body update live and survive closing');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close());
