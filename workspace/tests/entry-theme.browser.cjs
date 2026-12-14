/* Local sidebar and sign-in regression. Use separate fake accounts, no live requests. */
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..');
const server=http.createServer((req,res)=>{
 let p=new URL(req.url,'http://localhost').pathname;if(p.endsWith('/'))p+='index.html';
 const file=path.join(root,p);if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
 try{res.setHeader('Content-Type',({'.png':'image/png','.svg':'image/svg+xml','.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json'})[path.extname(file)]||'application/octet-stream');res.end(fs.readFileSync(file));}catch{res.writeHead(404).end();}
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true});
 try{
 const errors=[];
 for(const role of ['guest','admin','member']){
  const page=await browser.newPage({viewport:{width:1280,height:920},reducedMotion:'reduce'});
  page.setDefaultTimeout(5000);
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  await page.route('**/*',route=>{
   const u=new URL(route.request().url());
   if(u.origin!==origin)return route.abort();
   if(u.pathname==='/workspace/auth.js')return route.fulfill({contentType:'text/javascript',body:`
    const state='${role}'==='guest'?{status:'signed-out',user:null,message:'Sign in with your AI-Wise workspace account.'}:
     {status:'member',role:'${role}',user:{id:'fixture',displayName:'Alex'}};
    localStorage.setItem('aiwise_guides_v1:guest:guest:login','seen');
    for(const id of ['welcome','welcome-member','home','profiler','courses','beta'])localStorage.setItem('aiwise_guides_v1:fixture:${role}:'+id,'seen');
    window.AIWiseAuth={snapshot:()=>state,subscribe:fn=>fn(state),refresh:async()=>{},
     signIn:async()=>{throw Error('Check your credentials.')},signUp:async()=>({confirmationRequired:true})};
   `});
   return route.continue();
  });
  const shot=async name=>{if(process.env.ENTRY_SHOTS)await page.screenshot({path:process.env.ENTRY_SHOTS+'/'+name+'.png'})};
  await page.goto(origin+'/workspace/');
  if(role==='guest'){
   await page.waitForSelector('.workspace-access [data-account]');
   await shot('entry');
   await page.click('[data-account]');
   await page.waitForSelector('#aw-account-dialog[open]');
   await shot('signin');
   await page.fill('#aw-auth-email','test@example.test');
   await page.fill('#aw-auth-password','test-only');
   await page.click('#aw-signin');
   await page.waitForSelector('#aw-account-error:not(:empty)');
   assert.equal(await page.inputValue('#aw-auth-password'),'');
   await page.keyboard.press('Escape');
   await page.setViewportSize({width:320,height:640});
   await page.click('[data-register]');
   await page.waitForSelector('#aw-signup-name');
   await shot('signup');
   assert.ok(await page.evaluate(()=>document.querySelector('#aw-account-dialog').scrollWidth<=document.querySelector('#aw-account-dialog').clientWidth));
   await page.fill('#aw-signup-name','Test user');
   await page.fill('#aw-auth-password','test-only');
   await page.fill('#aw-auth-confirm','test-only');
   await page.click('#aw-signin');
   await page.waitForSelector('#aw-account-notice:not([hidden])');
   await page.keyboard.press('Escape');
   await page.goto(origin+'/workspace/?account=signin');
   await page.waitForSelector('#aw-account-dialog[open]');
   assert.ok(await page.isHidden('#aw-confirm-field'));
  }else{
   await page.waitForSelector('html[data-workspace-access="'+role+'"]');
   await page.click('.sidebar-rail button');
   const editor='[data-area-row="editor"]';
   if(role==='member'){
    assert.ok(await page.isHidden(editor));
    assert.ok(await page.isVisible('[data-area-row="beta"]'));
    assert.ok(await page.isHidden('.sidebar-admin'));
   }else{
    await page.focus(editor+' a');
    await page.keyboard.press('ArrowRight');
    await page.waitForSelector('.sidebar-panel a');
    assert.equal(await page.locator('.sidebar-panel a').count(),3);
    assert.equal(await page.locator('.sidebar-panel a').last().getAttribute('href'),'editor.html?mode=edit&launch=1&page=c3');
    await shot('sidebar');
    await page.keyboard.press('Escape');
    await page.setViewportSize({width:360,height:760});
    await page.click('.sidebar-rail button');
    await page.click(editor+' .sidebar-expand');
    await page.waitForSelector(editor+' [data-sub]');
    await shot('sidebar-mobile');
    assert.ok(await page.evaluate(()=>document.querySelector('.sidebar-main').scrollWidth<=document.querySelector('.sidebar-main').clientWidth));
    await page.goto(origin+'/workspace/course-profiler/');
    await page.click('.sidebar-rail button');
    await page.waitForSelector('.workspace-sidebar [data-area="home"]');
    assert.equal(await page.locator('.workspace-sidebar [data-area="profiler"]').count(),0);
   }
  }
  await page.close();
 }
 assert.deepEqual(errors,[]);
 console.log('PASS sign-in, retry, signup, callback, sidebar navigation, member access, mobile and profiler');
 } finally {await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1)});
