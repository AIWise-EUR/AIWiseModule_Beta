/* Local browser and simulated RPC only. Real permissions/CAS are covered by wording_options.cjs. */
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..');
const server=http.createServer((req,res)=>{const f=path.join(root,new URL(req.url,'http://localhost').pathname);if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory())return res.writeHead(404).end();res.setHeader('Content-Type',({'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json'})[path.extname(f)]||'text/plain');res.end(fs.readFileSync(f));});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
 try {
 const context=await browser.newContext({viewport:{width:1440,height:1000}});
 await context.route('**/*',async route=>{
  const u=new URL(route.request().url());if(u.origin!==origin)return route.abort();
  if(u.pathname==='/workspace/supabase-connection.js')return route.fulfill({contentType:'text/javascript',body:`
   window.__requests=[];window.__rows=[];
   window.AIWiseBackend={getClient:async()=>({rpc:(name,args)=>({abortSignal:async()=>{
    const r=args.p_request;window.__requests.push(r);
    if(window.__failure)return {error:window.__failure};
    const key=r.chapter+'|'+r.locale+'|'+r.scope+'|'+r.item_key;
    let row=window.__rows.find(x=>x.key===key);
    if(r.action==='capabilities')return {data:{keys:window.__keys?1:0}};
    if(['acquire','touch','snooze','status','release','cancel','revoke'].includes(r.action)){
     if(r.action==='release')return {data:{released:true}};
     if(window.__other)return {data:{held:true,mine:false,holder:'Other editor',admin:true,generation:'other'}};
     return {data:{held:true,mine:true,lease:'mine',warning_seconds:r.minutes?r.minutes*60:1800}};
    }
    if(r.action==='page')return {data:window.__rows.filter(x=>x.chapter===r.chapter&&x.locale===r.locale&&(x.scope==='common'||x.scope===r.scope))};
    if(r.action==='load')return {data:structuredClone(row||{version:0,star:null,options:[]})};
    if(!row){row={...r,key,version:0,star:null,options:[]};window.__rows.push(row);}
    if(r.version!==row.version)return {error:{code:'40001',message:'Someone changed this item. Refresh options before saving.'}};
    if(r.action==='save'){let o=row.options.find(o=>o.id===r.option_id);if(!o){o={id:crypto.randomUUID(),revision:0};row.options.push(o);}o.revision++;o.words=r.words;}
    if(r.action==='star')row.star=r.option_id;
    row.version++;return {data:structuredClone(row)};
   }})})};`});
  return route.continue();
 });
 const page=await context.newPage(),errors=[];page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin+'/workspace/editor.html');
 await page.waitForFunction(()=>document.body.hasAttribute('data-recovery-ready'));
 await page.evaluate(()=>AIWiseLab.go({chapter:'c2'}));
 await page.waitForFunction(()=>AIWiseLab.state.chapter==='c2'&&AIWiseLab.state.model&&!document.querySelector('#lab-frame').hasAttribute('data-loading'));
 await page.evaluate(()=>{AIWiseLab.setMode('edit');const i=AIWiseLab.hub.items().find(i=>i.live?.length&&!i.added);AIWiseLab.hub.select(i.index);i.words=AIWiseLab.hub.originalWords(i).map((w,n)=>n?' '+w:'Shared team wording');AIWiseLab.hub.record('words',AIWiseLab.hub.whoOf(i),[{id:i.id}],{words:i.words});});
 console.log('Opening options');await page.click('#wording-open');await page.waitForSelector('[data-new]:enabled');
 await page.click('[data-new]');await page.waitForFunction(()=>document.querySelector('[data-info]').textContent.startsWith('Saved'));
 assert.equal(await page.evaluate(()=>__rows[0].star),null);
 assert.equal(await page.evaluate(()=>__rows[0].options[0].words[0]),'Shared team wording');
 await page.click('[data-star]:not([data-star=""]):enabled');
 await page.waitForFunction(()=>__rows[0].star!==null);
 await page.evaluate(()=>{window.__oldModel=AIWiseLab.state.model;AIWiseLab.state.ops=[];});
 console.log('Closing options');await page.click('[data-close]');await page.waitForFunction(()=>AIWiseLab.state.model&&AIWiseLab.state.model!==window.__oldModel&&!document.querySelector('#lab-frame').hasAttribute('data-loading'));
 assert.equal(await page.evaluate(()=>AIWiseLab.hub.picked().words[0]),'Shared team wording','star replays from team storage without local ops');
 console.log('Opening options');await page.click('#wording-open');await page.waitForSelector('[data-overwrite]');
 await page.click('[data-overwrite]');await page.waitForFunction(()=>__rows[0].options[0].revision===2);
 await page.evaluate(()=>window.__failure={code:'40001',message:'Someone changed this item.'});
 await page.click('[data-new]');await page.waitForFunction(()=>document.querySelector('[data-info]').textContent.includes('Your local wording is kept'));
 assert.equal(await page.locator('[data-new]').isDisabled(),true);
 await page.evaluate(()=>{window.__oldModel=AIWiseLab.state.model;});
 console.log('Closing options');await page.click('[data-close]');
 await page.waitForFunction(()=>AIWiseLab.state.model && AIWiseLab.state.model!==window.__oldModel && !document.querySelector('#lab-frame').hasAttribute('data-loading'));
 await page.evaluate(()=>window.__failure={code:'PGRST202'});
 console.log('Opening options');await page.click('#wording-open');await page.waitForFunction(()=>document.querySelector('[data-info]').textContent.includes('not installed'));
 assert.equal(await page.locator('[data-new]').isDisabled(),true);
 await page.click('[data-close]');
 await page.evaluate(()=>{window.__failure=null;window.__keys=true;window.__other=true;AIWiseLab.hub.reload();});
 await page.waitForFunction(()=>AIWiseKeys.installed && !document.querySelector('#lab-frame').hasAttribute('data-loading'));
 await page.evaluate(()=>{const a=AIWiseLab;const item=a.hub.items().find(i=>i.live?.length);a.hub.select(item.index,true);});
 await page.waitForFunction(()=>document.querySelector('#block-key span').textContent.includes('Other editor'));
 assert.ok(await page.evaluate(()=>AIWiseLab.state.box.querySelector('textarea').readOnly));
 await page.click('#wording-open');await page.waitForSelector('[data-access]:visible');
 assert.ok(await page.isDisabled('[data-new]'));assert.ok(await page.isEnabled('[data-star=""]'));
 await page.click('[data-close]');
 await page.evaluate(()=>{window.__other=false;});
 await page.click('#block-key [data-retry]');
 await page.waitForFunction(()=>!AIWiseLab.state.box.querySelector('[data-current] textarea').readOnly);
 await page.selectOption('#block-key select','360');await page.click('#block-key [data-snooze]');
 await page.waitForFunction(()=>__requests.some(r=>r.action==='snooze'&&r.minutes===360));
 await page.evaluate(()=>{const f=AIWiseLab.state.box.querySelector('[data-current] textarea');f.value='Local after loss';f.dispatchEvent(new Event('input',{bubbles:true}));window.__other=true;document.dispatchEvent(new Event('visibilitychange'));});
 await page.waitForFunction(()=>document.querySelector('#block-key span').textContent.includes('access ended'));
 await page.evaluate(()=>{window.__other=false;});
 await page.click('#block-key [data-retry]');
 await page.waitForFunction(()=>document.querySelector('#block-key span').textContent.includes('Recovered'));
 await page.click('#wording-open');await page.waitForSelector('[data-discard]:visible');
 assert.equal(await page.locator('[data-overwrite]:visible').count(),0);
 await page.click('[data-new]');await page.waitForFunction(()=>__rows[0].options.length===2);
 assert.equal(await page.evaluate(()=>__rows[0].options[1].words[0]),'Local after loss');
 assert.ok(await page.evaluate(()=>__requests.filter(r=>r.action==='save').at(-1).lease==='mine'));
 assert.deepEqual(errors,[]);
 // Test the popup in a fresh browser recovery session, using the same fake server.
 await page.goto('about:blank');
 await page.addInitScript(()=>{if(window===top)localStorage.removeItem('aiwise_workspace_editor_recovery_v1');});
 await page.addInitScript(()=>{window.__keys=true;});
 await page.goto(origin+'/workspace/editor.html?page=c2&mode=edit');
 const ready=()=>page.waitForFunction(()=>AIWiseLab.state.model&&!document.querySelector('#lab-frame').hasAttribute('data-loading')&&document.body.hasAttribute('data-recovery-ready'));
 await ready();
 const selectCard=async()=>{
  await page.evaluate(()=>{const l=AIWiseLab,i=l.hub.items().find(i=>i.node.matches('.fn-card-title'));l.hub.select(i.index,true);});
  await page.waitForFunction(()=>!AIWiseLab.state.box.querySelector('[data-current] textarea').readOnly);
 };
 const click=selector=>page.evaluate(s=>AIWiseLab.state.box.querySelector(s).click(),selector);
 const type=(value,index=0)=>page.evaluate(({value,index})=>{
  const f=AIWiseLab.state.box.querySelectorAll('textarea')[index];f.focus();f.value=value;f.dispatchEvent(new Event('input',{bubbles:true}));
 },{value,index});
 const waitChange=async fn=>{
  await page.evaluate(()=>window.__previous=AIWiseLab.state.model);
  await fn();
  await page.waitForFunction(()=>AIWiseLab.state.model&&AIWiseLab.state.model!==window.__previous);
  await ready();
 };
 await selectCard();
 await type('Cancelled title');
 await page.waitForFunction(()=>AIWiseLab.state.box.querySelector('.save-row span').textContent==='Saved locally');
 if(process.env.POPUP_SHOTS)await page.screenshot({path:process.env.POPUP_SHOTS+'/editor-popup.png'});
 await click('[data-close]');
 await page.waitForSelector('#popup-confirm[open]');
 await page.click('#popup-confirm [data-stay]');
 await waitChange(()=>click('[data-cancel]'));
 assert.equal(await page.evaluate(()=>AIWiseLab.state.ops.length),0);
 assert.ok(await page.isDisabled('#lab-undo'));
 await selectCard();await type('Team title');await type('Team body',1);
 await page.keyboard.press('Escape');
 await page.click('#popup-confirm [data-share]');
 await page.waitForSelector('#wording-dialog [data-new]:enabled');
 assert.equal(await page.locator('#wording-dialog [data-star]:visible').count(),0);
 await page.click('#wording-dialog [data-new]');
 await page.waitForFunction(()=>document.querySelector('#wording-dialog h2').textContent.endsWith('2 of 2'));
 await page.waitForSelector('#wording-dialog [data-new]:enabled');
 await waitChange(()=>page.click('#wording-dialog [data-new]'));
 assert.match(await page.textContent('#wording-status'),/Saved 2 of 2/);
 assert.deepEqual(await page.evaluate(()=>__rows.map(r=>[r.options[0].words[0],r.star])),[['Team title',null],['Team body',null]]);
 await selectCard();await type('Team revision');await click('[data-save]');
 await page.waitForSelector('#wording-dialog [data-overwrite]:visible');
 await page.evaluate(()=>{window.__failure={code:'40001',message:'Conflict'};});
 await page.click('#wording-dialog [data-overwrite]');
 await page.waitForFunction(()=>document.querySelector('#wording-dialog [data-info]').textContent.includes('Conflict'));
 assert.equal(await page.evaluate(()=>AIWiseLab.state.ops.find(op=>op.type==='words').words[0]),'Team revision');
 await page.evaluate(()=>{window.__failure=null;});
 await page.click('#wording-dialog [data-refresh]');
 await page.waitForSelector('#wording-dialog [data-overwrite]:visible');
 await waitChange(()=>page.click('#wording-dialog [data-overwrite]'));
 assert.equal(await page.evaluate(()=>__rows[0].options[0].revision),2);
 assert.equal(await page.evaluate(()=>__rows[0].options[0].words[0]),'Team revision');
 await selectCard();
 await type('Discard this');
 await click('[data-close]');
 await waitChange(()=>page.click('#popup-confirm [data-revert]'));
 assert.equal(await page.evaluate(()=>AIWiseLab.state.ops.length),0);
 await selectCard();await click('[data-close]');
 assert.ok(await page.isHidden('#popup-confirm'));
 assert.deepEqual(errors,[]);
 console.log('PASS wording browser: explicit new/overwrite/star, no auto-star, refreshed server state, conflict recovery, missing SQL gates, no page errors.');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exit(1)});
