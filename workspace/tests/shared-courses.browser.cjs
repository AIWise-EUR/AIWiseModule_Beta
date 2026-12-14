/* Real Workspace UI, two isolated accounts; simulated server writes only. */
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict'), http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '../..');
const initialRegistry = JSON.parse(fs.readFileSync(path.join(root, 'common/courses/registry.json')));
let registry = structuredClone(initialRegistry), mode = '', writes = 0, sha = 'a'.repeat(40);
const auth = `window.AIWiseAuth={snapshot:()=>({status:'member',role:'admin',user:{id:window.testAccount||'test-admin',email:'test@example.invalid',name:'Test admin',displayName:'Test admin'}}),subscribe(fn){fn(this.snapshot());return ()=>{};},refresh:async()=>{}};`;
const backend = `window.AIWiseBackend={getClient:async()=>({from:()=>chain(),rpc:()=>chain(),functions:{invoke:async(name,options)=>{const r=await fetch('/__test_registry',{method:'POST',body:JSON.stringify(options.body)});return r.ok?{data:await r.json(),error:null}:{data:null,error:{context:r}};}}})};function chain(){return new Proxy({then:resolve=>Promise.resolve({data:[],error:null}).then(resolve)},{get:(target,key)=>key==='then'?target.then:()=>chain()});}`;
const server = http.createServer(async (req, res) => {
  let p = new URL(req.url, 'http://localhost').pathname;
  if (p === '/__test_registry') {
    let text = ''; for await (const chunk of req) text += chunk;
    const body = JSON.parse(text); res.setHeader('Content-Type', 'application/json');
    if (mode === 'missing') { res.writeHead(404).end(JSON.stringify({code:'NOT_FOUND'}));return; }
    if (body.action !== 'load') {
      if (mode === 'conflict') { res.writeHead(409).end(JSON.stringify({code:'registry_conflict'}));return; }
      assert.equal(body.expected_sha, sha);
      if(body.action==='provision'){
        assert.equal(body.course.bachelor,body.course.id);
        assert.equal(body.source,body.mode==='copy'?'psychology':'general');
        registry.bachelors.push({id:body.course.id,name:body.title,content:'course-specific/registered/demo.json',aliases:[]});
      }
      const existing = registry.courses.find(c=>c.bachelor===body.course.bachelor&&c.id===body.course.id);
      if (existing) Object.assign(existing, body.course); else registry.courses.push(body.course);
      sha = 'b'.repeat(40); writes++;
    }
    res.end(JSON.stringify({ok:true,capability:'workspace-courses-v1',examples:true,sha,commit:body.action==='load'?null:'c'.repeat(40),registry}));return;
  }
  if (p === '/workspace/tutorials.js') {res.setHeader('Content-Type','text/javascript');res.end('window.AIWiseGuides={show:()=>{},mount:()=>{}};');return;}
  if (p === '/workspace/auth.js' || p === '/workspace/supabase-connection.js') {res.setHeader('Content-Type','text/javascript');res.end(p.endsWith('/auth.js')?auth:backend);return;}
  if (p.endsWith('/')) p += 'index.html';
  const file = path.resolve(root, '.'+p);if (!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  try {res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json'})[path.extname(file)]||'application/octet-stream');res.end(fs.readFileSync(file));} catch {res.writeHead(404).end();}
});
(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port, browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true});
  try {
    let account = 0; async function context() {const c=await browser.newContext({viewport:{width:1280,height:1000},reducedMotion:'reduce'});await c.addInitScript(id=>window.testAccount=id,'test-admin-'+(++account));await c.route('**/*',r=>{const u=new URL(r.request().url());return u.origin===origin?r.continue():u.hostname==='cvcvdiohckwgpgoxibia.supabase.co'&&['/rest/v1/workspace_beta_content','/rest/v1/workspace_content_sources'].includes(u.pathname)?r.fulfill({status:200,contentType:'application/json',body:'[]'}):r.abort();});return c;}
    const first=await context(), page=await first.newPage(), errors=[];page.on('pageerror',e=>errors.push(e.message));
    const original=JSON.stringify({schema:1,courses:[{id:'test-skills',short_name:'Skills',full_name:'Test Skills'}]});
    await first.addInitScript(value=>localStorage.setItem('aiwise_workspace_courses_v1',value),original);
    await page.goto(origin+'/workspace/#courses/test-skills/edit');
    await page.waitForFunction(()=>document.getElementById('course-save') && !document.getElementById('course-save').disabled);
    assert.equal(await page.locator('#course-bachelor').inputValue(),'');
    await page.locator('#course-save').click();await page.waitForFunction(()=>document.getElementById('course-bachelor').getAttribute('aria-invalid')==='true');
    await page.locator('#course-bachelor').selectOption('psychology');
    await page.locator('#course-id').fill('DPAS_skills');await page.locator('#course-save').click();
    assert.match(await page.locator('#course-message').innerText(),/lowercase letters/);
    assert.equal(await page.locator('#course-short').inputValue(),'Skills');
    await page.locator('#course-id').fill('test-skills');mode='conflict';await page.locator('#course-save').click();
    await page.waitForFunction(()=>document.getElementById('course-message').textContent.includes('shared list changed'));
    assert.equal(await page.locator('#course-name').inputValue(),'Test Skills');assert.equal(writes,0);
    mode='';await page.locator('#course-refresh').click();await page.waitForFunction(()=>!document.getElementById('course-save').disabled);await page.locator('#course-save').click();
    await page.getByRole('heading',{name:'Course registered with team'}).waitFor();assert.equal(writes,1);
    assert.equal(await page.evaluate(()=>localStorage.getItem('aiwise_workspace_courses_v1')),original);
    assert.equal(await page.evaluate(()=>AIWiseCourses.list().filter(c=>c.slug==='test-skills'||c.id==='test-skills').length),1);
    assert.equal(await page.getByRole('link',{name:'Open editor',exact:true}).getAttribute('href'),'editor.html?mode=edit&launch=1&page=c2&course=psychology.test-skills');
    await page.screenshot({path:'/tmp/aiwise-shared-course-success.png',fullPage:true});
    await page.evaluate(()=>location.hash='#studio');
    await page.locator('#studio-courses').getByRole('link',{name:'Test Skills',exact:true}).waitFor();
    // A separate browser/account has no legacy local storage and starts with the old static registry.
    const second=await context(), other=await second.newPage();
    await other.goto(origin+'/workspace/#studio');
    await other.locator('#studio-courses').getByRole('link',{name:'Test Skills',exact:true}).waitFor();
    assert.equal(await other.evaluate(()=>localStorage.getItem('aiwise_workspace_courses_v1')),null);
    await other.locator('#studio-courses').getByRole('link',{name:'Test Skills',exact:true}).click();
    await other.waitForFunction(()=>location.hash==='#studio/psychology');
    assert.ok((await other.locator('#room').innerText()).includes('Psychology'));
    if(registry.bachelors.some(b=>b.id==='dpas')) {
      await other.evaluate(()=>location.hash='#studio/dpas');
      await other.waitForFunction(()=>document.querySelector('[data-cs-edit]') && !document.querySelector('[data-cs-edit]').disabled,null,{timeout:10000}).catch(async e=>{console.error(await other.locator('#room').innerText());throw e;});
      assert.ok((await other.locator('#room').innerText()).includes('DPAS'));
      const thought=await other.locator('#room iframe').first().evaluate(frame=>frame.contentDocument.querySelector('.layer-thinking p')?.textContent);
      assert.equal(thought,'','DPAS must open its own blank examples');
    }
    await page.evaluate(()=>location.hash='#courses/psychology.test-skills/edit');
    await page.waitForFunction(()=>document.getElementById('course-save') && !document.getElementById('course-save').disabled);
    assert.equal(await page.locator('#course-name').inputValue(),'Test Skills');assert.equal(await page.locator('#course-id').inputValue(),'test-skills');assert.equal(await page.locator('#course-bachelor').isDisabled(),true);
    await page.locator('#course-name').fill('Updated test skills');await page.locator('#course-save').click();await page.getByRole('heading',{name:'Shared names saved'}).waitFor();assert.equal(writes,2);
    for(const option of ['independent','copy']) {
      await page.evaluate(copy=>location.hash=copy?'#courses/new/bachelor':'#courses/new',option==='copy');
      await page.waitForSelector('#course-save:enabled');
      if(option==='copy')assert.equal(await page.inputValue('#course-bachelor'),'+new');
      else await page.selectOption('#course-bachelor','+new');
      await page.fill('#example-title','  ');
      await page.click('#course-save');
      await page.waitForSelector('#example-title[aria-invalid=true]');
      await page.fill('#example-title','psychology');
      await page.click('#course-save');
      assert.match(await page.innerText('#course-message'),/already exists/);
      await page.selectOption('#example-mode',option);
      assert.equal(await page.isVisible('#example-source'),option==='copy');
      if(option==='copy')await page.selectOption('#copy-bachelor','psychology');
      await page.fill('#example-title','Example '+option);
      await page.click('#course-refresh');
      await page.waitForSelector('#course-save:enabled');
      assert.equal(await page.inputValue('#example-title'),'Example '+option);
      await page.fill('#course-id','demo-'+option);
      await page.fill('#course-name','Demo '+option);
      await page.fill('#course-short','Demo');
      await page.click('#course-save');
      await page.getByRole('heading',{name:'Bachelor and course registered'}).waitFor();
      assert.match(await page.getByRole('link',{name:'Open editor',exact:true}).getAttribute('href'),new RegExp('demo-'+option+'[.]demo-'+option));
      await page.evaluate(()=>location.hash='#courses');
      await page.waitForSelector('.course-add');
    }
    mode='missing';await page.evaluate(()=>location.hash='#courses/new');
    await page.waitForFunction(()=>document.getElementById('course-message')?.textContent.includes('deploy workspace-courses'));
    assert.equal(await page.locator('#course-save').isDisabled(),true);
    await page.locator('#course-name').fill('Keep this input');await page.locator('#course-refresh').click();
    await page.waitForFunction(()=>!document.getElementById('course-refresh').disabled);assert.equal(await page.locator('#course-name').inputValue(),'Keep this input');
    assert.equal(writes,4);assert.deepEqual(errors,[]);
    console.log('PASS shared courses: validation, conflict, legacy preservation, two-account Studio discovery, name editing, missing deployment');
  } finally {await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
