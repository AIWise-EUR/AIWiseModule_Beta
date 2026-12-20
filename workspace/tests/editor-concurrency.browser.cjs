// Run with checks/run-editor-concurrency.sh. Each RPC uses its own server session.
const assert=require('node:assert/strict');
const {execFile,spawn}=require('node:child_process');
const exec=require('node:util').promisify(execFile);
const {once}=require('node:events');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'../..');
const ids=[crypto.randomUUID(),crypto.randomUUID()];
const flags=['-XqAt','-v','ON_ERROR_STOP=1'];
// Keep large field payloads out of the command-line arguments.
const sql=async query=>{
 const result=exec('psql',flags,{timeout:18000,maxBuffer:16*1024*1024});
 result.child.stdin.end(query+'\n');
 return (await result).stdout.trim();
};
const chapter='workspace_chapter_options';
async function call(user,r,name='workspace_wording',sync=false){
 assert.ok(ids.includes(user)&&['workspace_wording',chapter,'workspace_page_versions','workspace_wording_closing'].includes(name));
 const json=Buffer.from(JSON.stringify(r)).toString('base64');
 try{
  const out=await sql(`begin;
   ${sync?"set local application_name='editor-racer'; select pg_advisory_xact_lock_shared(963472);":""}
   set local role authenticated; set local request.jwt.claim.sub='${user}';
   select public.${name}(convert_from(decode('${json}','base64'),'UTF8')::jsonb); commit;`);
  return JSON.parse(out);
 }catch(e){throw Error(e.stderr?.split('\n')[0]||'Database call failed');}
}
// Both transactions must actually be waiting inside PostgreSQL before release.
async function race(tasks){
 const gate=spawn('psql',flags);
 const done=once(gate,'exit');
 gate.stdin.write("select pg_advisory_lock(963472); select 'ready';\n");
 try{
  await once(gate.stdout,'data');
  const result=Promise.allSettled(tasks.map(fn=>fn()));
  for(let n=0;;n++){
   const waiting=await sql("select count(*) from pg_stat_activity where application_name='editor-racer' and wait_event='advisory'");
   if(Number(waiting)===tasks.length)break;
   if(n===70)throw Error('Missing concurrent database session');
   await new Promise(resolve=>setTimeout(resolve,15));
  }
  gate.stdin.end();
  return await result;
 }finally{if(!gate.stdin.writableEnded)gate.stdin.end();await done;}
}
function winner(results,reason){
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1,JSON.stringify(results.map(r=>r.reason?.message)));
 assert.match(results.find(r=>r.status==='rejected').reason.message,reason);
 return results.findIndex(r=>r.status==='fulfilled');
}
async function collisions(){
 const block='c1.block-1';
 const item={chapter:'c1',locale:'en',scope:'common',block,item_key:block+'#Text 1',base_hash:'a'.repeat(64)};
 for(let i=0;i<10;i++){
  const claims=await race(ids.map(id=>()=>call(id,{...item,action:'acquire'},undefined,true)));
  assert.ok(claims.every(r=>r.status==='fulfilled'&&r.value.held));
  assert.equal(claims.filter(r=>r.value.mine).length,1);
  const actor=claims.findIndex(r=>r.value.mine);
  assert.equal(claims[1-actor].value.lease,null);
  await call(ids[actor],{...item,action:'release',lease:claims[actor].value.lease});
 }
 console.log('PASS ten simultaneous key claims, one holder each');
 const lease=(await call(ids[0],{...item,action:'acquire'})).lease;
 const save={...item,action:'save',version:0,lease,words:['Original'],request_id:crypto.randomUUID()};
 const replies=await race([0,1].map(()=>()=>call(ids[0],save,undefined,true)));
 assert.ok(replies.every(r=>r.status==='fulfilled'));
 assert.deepEqual(replies[0].value,replies[1].value);
 const option_id=replies[0].value.options[0].id;
 const options=await call(ids[0],{...save,version:1,words:['Alternative'],request_id:crypto.randomUUID()});
 assert.equal(options.options.length,2);
 const stars=ids.map((id,i)=>({...item,action:'star',version:2,star_version:0,option_id:options.options[i].id,request_id:crypto.randomUUID()}));
 const star=winner(await race(ids.map((id,i)=>()=>call(id,stars[i],undefined,true))),/moved the star/);
 const revisions=ids.map((_,i)=>({...save,option_id,version:2,words:['Revision '+i],request_id:crypto.randomUUID()}));
 const accepted=winner(await race(revisions.map(r=>()=>call(ids[0],r,undefined,true))),/Someone changed/);
 const final=await call(ids[1],{...item,action:'load'});
 assert.equal(final.star,stars[star].option_id);
 assert.equal(final.version,3);
 assert.deepEqual(final.options.find(o=>o.id===option_id).words,revisions[accepted].words);
 assert.deepEqual(JSON.parse(await sql(`select json_agg(words order by revision) from aiwise_private.wording_revisions where option_id='${option_id}'`)),[save.words,revisions[accepted].words]);
 console.log('PASS duplicate request, conflicting stars and stale revisions, immutable history');
 const load={chapter:'map',scope:'common',locale:'en',action:'load'};
 const base=JSON.parse(await sql("select slots from workspace_content_sources where course='common' and chapter='map' and locale='en'"));
 const {basis}=await call(ids[0],load,chapter);
 const requests=ids.map((_,i)=>{
  const slots=structuredClone(base),part=Object.values(slots)[0];
  part[Object.keys(part)[0]]='Label '+i;
  return {...load,basis,action:'save',version:0,name:'Map '+i,slots,base,maps:{},request_id:crypto.randomUUID()};
 });
 const first=winner(await race(ids.map((id,i)=>()=>call(id,requests[i],chapter,true))),/Team options changed/);
 const other=1-first, fresh=await call(ids[other],load,chapter);
 assert.equal(fresh.version,1);
 const both=await call(ids[other],{...requests[other],basis:fresh.basis,version:fresh.version,request_id:crypto.randomUUID()},chapter);
 assert.equal(both.version,2);
 assert.deepEqual(both.options.map(o=>o.name).sort(),['Map 0','Map 1']);
 console.log('PASS simultaneous map saves, stale write rejected and both alternatives retained after refresh');
}
async function independent(){
 for(const bilingual of [false,true]){
  const requests=ids.map((_,i)=>{
   const block='c1.block-'+(bilingual?4:2+i);
   return {chapter:'c1',locale:bilingual&&i?'nl':'en',scope:'common',block,item_key:block+'#Text 1',base_hash:'b'.repeat(64)};
  });
  const leases=await Promise.all(requests.map((r,i)=>call(ids[i],{...r,action:'acquire'})));
  assert.ok(leases.every(l=>l.mine));
  const writes=await race(requests.map((r,i)=>()=>call(ids[i],{...r,action:'save',lease:leases[i].lease,version:0,request_id:crypto.randomUUID(),words:['Draft '+i]},undefined,true)));
  for(const [i,r] of requests.entries()){
   assert.equal(writes[i].status,'fulfilled');
   const read=await call(ids[1-i],{...r,action:'load'});
   assert.equal(read.version,1);
   assert.deepEqual(read.options.map(o=>[o.actor,o.words]),[[ids[i],['Draft '+i]]]);
  }
 }
 console.log('PASS parallel edits to separate blocks and EN/NL versions, cross-read authors and text');
}
const server=http.createServer((req,res)=>{
 const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();
 const mime={'.html':'text/html','.js':'application/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml'};
 res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');
 fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
});
async function handoff(){
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
 const errors=[],sent=[];
 let resume,paused=false;
 const hold=new Promise(resolve=>resume=resolve);
 const ready=p=>p.waitForFunction(()=>window.AIWiseKeys?.installed&&document.body.hasAttribute('data-recovery-ready')&&window.AIWiseLab?.state.model&&!document.querySelector('#lab-frame').hasAttribute('data-loading'));
 const frame=p=>p.frameLocator('#lab-frame');
 const title=p=>frame(p).locator('.fn-card-title').first();
 const input=p=>frame(p).locator('[data-current] textarea').first();
 const writable=p=>p.waitForFunction(()=>window.AIWiseLab.state.box?.querySelector('[data-current] textarea')?.readOnly===false);
 const newButton='#wording-dialog [data-new]';
 const recovered=p=>p.evaluate(()=>localStorage.getItem('aiwise_workspace_editor_recovery_v1'));
 async function profile(user){
  const context=await browser.newContext({viewport:{width:1440,height:960}});
  await context.exposeFunction('localWording',async r=>{
   try{
    if(r.action==='save'){
     sent.push({user,r});
     if(user===ids[0]&&!paused){paused=true;await hold;}
    }
    return {data:await call(user,r)};
   }catch(e){return {error:{message:e.message}};}
  });
  await context.route('**/*',r=>{
   const u=new URL(r.request().url());
   if(u.pathname.startsWith('/rest/v1/'))return r.fulfill({json:[]});
   if(u.origin!==origin)return r.abort();
   if(u.pathname==='/workspace/supabase-connection.js')return r.fulfill({contentType:'application/javascript',body:`
    window.AIWiseBackend={getClient:async()=>({rpc:(name,args)=>{
     const pending=name==='workspace_wording'?window.localWording(args.p_request):Promise.resolve({data:{}});
     return Object.assign(pending,{abortSignal:()=>pending});
    }})};`});
   return r.continue();
  });
  const p=await context.newPage();p.setDefaultTimeout(12000);
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(origin+'/workspace/editor.html?page=c2&mode=edit');await ready(p);return p;
 }
 async function save(p){
  await frame(p).locator('.save-row [data-save]').click();
  await p.click(newButton+':enabled');
 }
 try{
  const [a,b]=await Promise.all(ids.map(profile));
  await title(a).dblclick();await writable(a);
  await input(a).fill('A local draft');
  await a.waitForFunction(()=>AIWiseWorkspaceRecovery.localStatus()==='Saved locally'&&localStorage.getItem('aiwise_workspace_editor_recovery_v1').includes('A local draft'));
  await title(b).dblclick();
  await b.waitForFunction(()=>document.querySelector('#block-key span').textContent.includes('is editing'));
  assert.equal(await input(b).isEditable(),false);
  console.log('PASS two isolated editor profiles: second is read only, first draft persisted');
  await save(a);
  for(let i=0;!paused&&i<100;i++)await new Promise(r=>setTimeout(r,20));
  assert.ok(paused);
  const original=sent[0].r;
  // Simulate a lapse of the lease while A's request is still in transit.
  assert.equal(await sql("update aiwise_private.block_keys set warning=now()-interval '6 minutes' where locale='en' and block like 'c2.%' returning block"),original.block);
  await b.click('#block-key [data-retry]');await writable(b);
  await input(b).fill('B team revision');await save(b);
  await b.waitForFunction(()=>document.querySelector('#wording-status').textContent.includes('Saved 1 of 1'));
  resume();
  await a.waitForFunction(()=>document.querySelector('#wording-dialog [data-info]').textContent.includes('Editing key lost'));
  assert.ok(await a.isDisabled(newButton));
  assert.match(await recovered(a),/A local draft/);
  const read=actor=>call(actor,{...original,action:'load',lease:undefined});
  const after=await read(ids[0]);
  assert.equal(after.version,1);
  assert.deepEqual(after.options.map(o=>[o.actor,o.words]),[[ids[1],['B team revision']]]);
  console.log('PASS delayed A request rejected after B takeover, no overwrite, local draft retained');
  await a.reload();await ready(a);
  assert.equal(await title(a).textContent(),'A local draft');
  await title(a).dblclick();
  await a.waitForFunction(()=>document.querySelector('#block-key span').textContent.includes('Recovered wording'));
  await a.click('#pad-versions');await a.click('#pad-text');
  await a.waitForSelector(newButton+':enabled');
  assert.equal(await a.locator('#wording-dialog [data-overwrite]:visible').count(),0);
  assert.match(await a.locator('#wording-dialog [data-options]').innerText(),/B team revision/);
  await a.click(newButton);await a.waitForSelector('#wording-dialog',{state:'hidden'});await ready(a);
  const result=await read(ids[1]);
  assert.equal(result.version,2);assert.equal(result.star,null);
  assert.deepEqual(result.options.map(o=>[o.actor,o.words]),[[ids[1],['B team revision']],[ids[0],['A local draft']]]);
  assert.equal(sent.length,3);
  assert.deepEqual(errors,[]);
  console.log('PASS after reload, A recovered as a separate variation; B unchanged and no auto-star');
  await Promise.all([a.context().close(),b.context().close()]);
  // This installer retires the chapter RPC used by the earlier map race.
  await exec('psql',[...flags,'-f',path.join(root,'supabase/PAGE_VERSIONS_SETUP.sql')]);
  await require('./layout-races.cjs')({browser,origin,ids,call,race,winner,sql});
 }finally{resume();await browser.close();server.close();}
}
(async()=>{
 assert.match(process.env.PGHOST||'',/^\/tmp\/aiwise-edit\.[a-zA-Z0-9]+$/);
 assert.equal(await sql('show data_directory'),process.env.PGHOST+'/db');
 for(const id of ids)await sql(`insert into auth.users(id,email_confirmed_at) values('${id}',now());
  insert into workspace_members(user_id,role,active) values('${id}','member',true)`);
 await collisions();await independent();await handoff();
})().catch(e=>{console.error(e);process.exit(1);});
