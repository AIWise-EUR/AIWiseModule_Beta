// Sweep the shipped pages in disposable Chromium contexts. Loopback only, no
// application credentials or remote writes. Every marker identifies one field.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const registry=require('../../common/courses/registry.json');
const schema=require('../../pipelines/orientation-schema.json');
const root=path.resolve(__dirname,'../..');
let origin;
const types={'.js':'application/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png'};
const auth=`window.AIWiseAuth={snapshot:()=>({status:'member',role:'admin',user:{id:'fixture',displayName:'Test'}}),subscribe(f){f(this.snapshot());return ()=>{};}};`;
const backend=`
const chain=(data=[])=>new Proxy({then:r=>Promise.resolve({data,error:null}).then(r)},
 {get:(t,k)=>k==='then'?t.then:()=>chain(data)});
window.AIWiseBackend={getClient:async()=>({
 from:t=>chain(t==='workspace_content_sources'?[{}]:[]),
 rpc:(name,a)=>chain(name==='workspace_wording'?(a.p_request.action==='capabilities'?{keys:0,home:1}:[]):
 name==='workspace_studio_capabilities'?{blocks:1,sat_phases:1,example_boxes:1,bidirectional_layout:1}:
 name==='workspace_wording_closing'?{admin:true}:name==='workspace_role'?'admin':[])
})};`;
function seeds(scope){
 if(scope==='common')return ['c1','c2','c3','map'].map(chapter=>({course:scope,chapter,locale:'nl',slots:schema[chapter].slots}));
 const row=registry.bachelors.find(b=>b.id===scope);
 if(!row)return [];
 const data=require(path.join(root,row.content));
 return ['c2','c3'].map(chapter=>{
  const html=fs.readFileSync(path.join(root,'common','aiwise-'+chapter+'-final.html'),'utf8');
  const slots=Object.fromEntries([...html.matchAll(/data-slot="([^"]+)"/g)].map(([,key])=>[key,key.split('.').reduce((v,k)=>v?.[k],data)]).filter(([,v])=>v!==undefined));
  return {course:scope,chapter,locale:'nl',slots};
 });
}
async function route(r){
 const u=new URL(r.request().url());
 if(u.pathname.startsWith('/rest/v1/'))return r.fulfill({json:u.pathname.endsWith('/workspace_content_sources')&&u.searchParams.get('locale')==='eq.nl'?seeds(u.searchParams.get('course')?.slice(3)):[]});
 if(u.origin!==origin||r.request().method()!=='GET'||r.request().headers()['service-worker']==='script')return r.abort();
 return r.continue();
}
const server=require('node:http').createServer((req,res)=>{
 const p=decodeURIComponent(new URL(req.url,origin).pathname),file=path.resolve(root,'.'+p);
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();
 res.setHeader('Content-Type',types[path.extname(p)]||'application/octet-stream');
 if(p==='/workspace/auth.js')return res.end(auth);
 if(p==='/workspace/supabase-connection.js')return res.end(backend);
 if(/\.(mp4|webm|mov|mp3)$/i.test(file))return res.writeHead(204).end();
 fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
});
// Dispatch the same events for collapsed, offscreen and visible parts. Pointer
// hit testing is covered separately by the six interaction suites.
function wording({phase,base}){
 const {state:s,hub:h}=window.AIWiseLab, items=h.items(), errors=[], rows=[];
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const read=i=>i.example?i.example.map(f=>i.node.querySelector('.ex-'+f.key)?.textContent||''):i.live?.map(n=>n.nodeValue);
 const direct=new Set(['c2.examples','c2.sat_example','c3.amd_example','c3.template_compare.md','c3.template_compare.xml','c3.full_example']);
 const seen=new Set();
 for(const i of items){
  if(direct.has(i.slot))continue;
  const id=i.id;
  if(!i.live?.length&&!i.example?.length){errors.push([id,'no bound text']);continue;}
  if(seen.has(id))errors.push([id,'duplicate']);
  seen.add(id);
  rows.push({id,before:read(i),words:h.originalWords(i),index:i.index});
 }
 if(phase==='list')return {rows,errors};
 if(!same(base.map(x=>x.id),rows.map(x=>x.id)))throw Error('Target inventory changed');
 for(const [n,b] of base.entries()){
  const item=items[b.index], markers=b.words.map((_,j)=>'QA'+n+'x'+j+'Z');
  try{
   if(!same(read(item),phase==='restore'?b.changed:b.before))throw Error('unexpected content before '+phase);
   if(phase==='check')continue;
   item.node.dispatchEvent(new MouseEvent('dblclick',{bubbles:true,cancelable:true}));
   if(!s.editing||h.picked()!==item)throw Error('double click did not select target');
   const now=()=>s.box.querySelector('[data-current]');
   if(item.node.hasAttribute('data-lab-blank') && phase==='edit' && item.node.ownerDocument.defaultView.getComputedStyle(item.node,'::before').content!=='"Add text"')throw Error('no empty text prompt');
   now()?.querySelector('[data-bachelor="'+s.course.split('.')[0]+'"]')?.click();
   if(phase==='restore'){
    const reset=s.box.querySelector('[data-reset]');
    if(!reset||reset.hidden)throw Error('no reset');
    reset.click();
   }else{
    const fields=[...now().querySelectorAll('textarea,[data-paragraph]')];
    if(!fields.length)throw Error('no input');
    for(const f of fields){
     if(f.readOnly||f.disabled||f.getAttribute('contenteditable')==='false')throw Error('locked');
     if(f.hasAttribute('data-paragraph')){
      if(f.children.length!==markers.length)throw Error('run count');
      [...f.children].forEach((el,j)=>{el.textContent=markers[j];});
     }else f.value=markers[Number(f.dataset.word)];
     f.dispatchEvent(new Event('input',{bubbles:true}));
    }
    b.changed=read(item);
    if(!same(item.words,markers)||markers.some((v,j)=>!b.changed[j].includes(v)))throw Error('preview or input mismatch');
   }
   s.box.querySelector('[data-close]').click();
   if(document.querySelector('#popup-confirm').open)document.querySelector('#popup-confirm [data-keep]').click();
   if(s.editing)throw Error('could not keep locally');
   if(phase==='restore'&&!same(read(item),b.before))throw Error('reset mismatch');
  }catch(e){
   errors.push([b.id,e.message]);if(s.editing)h.close();
  }
 }
 window.AIWiseWorkspaceRecovery.flush();
 if(phase==='restore'&&s.ops.some(op=>op.type==='words'))errors.push(['draft','leftover edits']);
 return {rows:base,errors};
}
async function runWords(page,params){
 await page.goto(origin+'/workspace/editor.html?mode=edit&launch=1&'+new URLSearchParams(params));
 const ready=()=>page.waitForFunction(p=>{
  const s=window.AIWiseLab?.state;
  return s?.model?.chapter===p.page&&s.course===p.course&&s.language===p.lang&&s.mode==='edit'&&document.body.hasAttribute('data-recovery-ready')&&!document.querySelector('#lab-frame').hasAttribute('data-loading');
 },params);
 await ready();
 const {rows,errors}=await page.evaluate(wording,{phase:'list'});
 assert.ok(rows.length,'No text');
 const edited=await page.evaluate(wording,{phase:'edit',base:rows});
 errors.push(...edited.errors);
 await page.reload();await ready();
 const restored=await page.evaluate(wording,{phase:'restore',base:edited.rows});
 errors.push(...restored.errors);
 await page.reload();await ready();
 const check=await page.evaluate(wording,{phase:'check',base:rows});
 errors.push(...check.errors);
 return {targets:rows.length,fields:rows.reduce((v,r)=>v+r.words.length,0),errors};
}
// Traverse the field form using its displayed item counter, including hidden
// label groups, individual examples, and the map. Never submit a variation.
async function formPass({phase,base}){
 const q=sel=>document.querySelector(sel);
 const prev=q('[data-cs-prev]'), next=q('[data-cs-next]');
 for(let i=0;!prev.disabled&&i<500;i++)prev.click();
 const rows=[],errors=[];
 const total=Number(q('[data-cs-count]').textContent.split('/')[1]);
 if(!total||total>500)throw Error('bad form count');
 for(let n=0;n<total;n++){
  if(!q('[data-cs-count]').textContent.endsWith(' '+(n+1)+' / '+total))throw Error('navigation at '+n+' '+q('[data-cs-count]').textContent);
  const fields=[...document.querySelectorAll('.cs-fields :is(input,textarea,select)')].filter(f=>f.name||(!f.disabled&&f.hasAttribute('aria-label')));
  if(!fields.length)errors.push([n,'empty item']);
  for(const f of fields){
   const id=n+'/'+(f.name||f.getAttribute('aria-label')), i=rows.length;
   const old=phase==='edit'?f.value:base[i]?.old;
   const marker=phase==='edit'?(f.tagName==='SELECT'?[...f.options].find(o=>o.value&&o.value!==old)?.value:'QA'+i+'Z'):base[i]?.marker;
   if(!marker||f.disabled||f.readOnly)errors.push([id,'no editable value']);
   if(phase!=='edit'&&(id!==base[i]?.id||f.value!==(phase==='restore'?marker:old)))errors.push([id,'mismatch '+phase]);
   rows.push({id,old,marker});
   if(phase!=='check'){
    f.value=phase==='edit'?marker:old;
    f.dispatchEvent(new Event('input',{bubbles:true}));
   }
  }
  if(n+1<total)next.click();
 }
 if(base&&base.length!==rows.length)errors.push(['form','changed field count']);
 if(phase!=='check'&&!await window.AIWiseFieldHost.save())errors.push(['form','failed to save']);
 return {rows,errors,total};
}
async function runFields(page,p){
 await page.goto(origin+'/workspace/field-editor.html?'+new URLSearchParams(p));
 const ready=async()=>{
  await page.waitForFunction(()=>document.querySelector('.cs-editor[open] .cs-fields [name]')||/not |unavailable|failed/i.test(document.querySelector('.cs-status')?.textContent||''),null,{timeout:6000});
  assert.equal(await page.inputValue('[data-cs-language]'),p.lang);
 };
 await ready();
 const {rows,errors,total}=await page.evaluate(formPass,{phase:'edit'});
 assert.ok(rows.length);
 for(const phase of ['restore','check']){
  await page.reload();await ready();
  const result=await page.evaluate(formPass,{phase,base:rows});
  errors.push(...result.errors);
 }
 return {targets:total,fields:rows.length,errors};
}
async function start(){
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 origin='http://127.0.0.1:'+server.address().port;
 return origin;
}
module.exports={start,route,server};
if(require.main===module)(async()=>{
 await start();
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
 const queue=[], failures=[];
 for(const c of registry.courses)for(const lang of ['en','nl']){
  const course=c.bachelor+'.'+c.id;
  for(const page of ['home','c1','c2','c3'])queue.push({course,lang,page});
  for(const chapter of ['c1','c2','c3','map'])queue.push({course,lang,chapter,scope:'common'});
  for(const chapter of ['c2','c3'])queue.push({course,lang,chapter,scope:c.bachelor});
 }
 const count=queue.length;
 async function worker(){
  while(queue.length){
   const p=queue.shift(), label=[p.course,p.lang,p.page||p.chapter,p.scope||'words'].join('/');
   const context=await browser.newContext({reducedMotion:'reduce',viewport:{width:1440,height:960}});
   const errors=[];
   const timer=setTimeout(()=>{console.error('Stalled',label);process.exit(1);},90000);
   try{
    await context.route('**/*',route);
    const page=await context.newPage();
    page.setDefaultTimeout(10000);
    page.on('pageerror',e=>errors.push(['page',e.message.slice(0,90)]));
    page.on('dialog',d=>{errors.push(['dialog',d.type()]);d.dismiss();});
    const result=await (p.page?runWords:runFields)(page,p);
    errors.push(...result.errors);
    console.log('SWEEP',label,result.targets,result.fields,errors.length,JSON.stringify(errors.slice(0,12)));
   }catch(e){errors.push(['exception',e.message]);console.log('SWEEP',label,0,0,1,e.message.slice(0,160),e.stack.split('\n')[1]);}
   finally{await context.close();clearTimeout(timer);}
   if(errors.length)failures.push(label);
  }
 }
 try{await Promise.all([worker(),worker()]);}finally{await browser.close();}
 console.log('Editor sweep:',count-failures.length,'of',count,'passed.');
 assert.equal(failures.length,0);
})().catch(e=>{console.error(e);process.exit(1);}).finally(()=>server.close());
