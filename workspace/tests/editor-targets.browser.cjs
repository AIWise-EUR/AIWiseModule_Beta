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
// Use a route-specific sequence so the order of the two workers never
// changes a reproduction. Shuffle without replacement to cover every item.
const seed=Number(process.env.EDITOR_SEED||20261218);
assert.ok(Number.isInteger(seed)&&seed>0&&seed<=0xffffffff);
function plan(params,total,round){
 let state=seed;
 for(const c of JSON.stringify(params)+round)state=Math.imul(state^c.charCodeAt(0),16777619);
 const pick=n=>{
  state=(Math.imul(state,1664525)+1013904223)>>>0;
  return Math.floor(state/4294967296*n);
 };
 const order=Array.from({length:total},(_,i)=>i);
 // Forms use Previous/Next. Shuffle in short runs to bound the number
 // of clicks while still revisiting items in both directions.
 const width=params.page?total:6;
 for(let start=0;start<total;start+=width){
  for(let i=Math.min(start+width,total)-1;i>start;i--){
   const j=start+pick(i-start+1);
   [order[i],order[j]]=[order[j],order[i]];
  }
 }
 assert.equal(new Set(order).size,total);
 return {phase:'rewrite',order,tags:order.map(()=>round+pick(65536).toString(36))};
}
function wording({phase,base,order,tags}){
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
 for(const n of order||base.keys()){
  const b=base[n], item=items[b.index];
  const markers=b.words.map((_,j)=>'QA'+n+'x'+j+'Z'+(tags?.[n]||''));
  try{
   if(!same(read(item),phase==='restore'||phase==='rewrite'?b.changed:b.before))throw Error('unexpected content before '+phase);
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
 let edited=await page.evaluate(wording,{phase:'edit',base:rows});
 errors.push(...edited.errors);
 for(const round of [1,2]){
  await page.reload();await ready();
  edited=await page.evaluate(wording,{...plan(params,rows.length,round),base:edited.rows});
  errors.push(...edited.errors.map(e=>['round '+round,...e]));
 }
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
async function formPass({phase,base,order,tags}){
 const q=sel=>document.querySelector(sel);
 const prev=q('[data-cs-prev]'), next=q('[data-cs-next]');
 for(let i=0;!prev.disabled&&i<500;i++)prev.click();
 const rows=[],errors=[];
 const total=Number(q('[data-cs-count]').textContent.split('/')[1]);
 if(!total||total>500)throw Error('bad form count');
 const ids=Array.from({length:total},(_,i)=>i);
 const groups=ids.map(()=>[]);
 if(base)for(const row of base)groups[row.n].push(row);
 if(order&&order.length!==total)throw Error('changed item count');
 let pos=0;
 for(const n of order||ids){
  while(pos<n){next.click();pos++;}
  while(pos>n){prev.click();pos--;}
  if(!q('[data-cs-count]').textContent.endsWith(' '+(n+1)+' / '+total))throw Error('navigation at '+n+' '+q('[data-cs-count]').textContent);
  const fields=[...document.querySelectorAll('.cs-fields :is(input,textarea,select)')].filter(f=>f.name||(!f.disabled&&f.hasAttribute('aria-label')));
  if(!fields.length)errors.push([n,'empty item']);
  if(base&&fields.length!==groups[n].length)throw Error('changed field count at '+n);
  for(const [j,f] of fields.entries()){
   const id=n+'/'+(f.name||f.getAttribute('aria-label')), prior=groups[n][j];
   const old=prior?prior.old:f.value;
   if(base&&(id!==prior.id||f.value!==(phase==='check'?old:prior.marker)))errors.push([id,j,'mismatch '+phase]);
   let marker=prior?.marker;
   if(phase==='edit'||phase==='rewrite'){
    if(f.tagName==='SELECT'){
     const choices=[...f.options].filter(o=>!o.disabled&&o.value&&o.value!==f.value);
     marker=choices[(tags?parseInt(tags[n],36):0)%choices.length]?.value;
    }else marker='QA'+n+'x'+j+'Z'+(tags?.[n]||'');
   }
   if(!marker||f.disabled||f.readOnly)errors.push([id,j,'no editable value']);
   rows.push({id,n,old,marker});
   if(phase!=='check'){
    const expected=phase==='restore'?old:marker;
    f.value=expected;
    f.dispatchEvent(new Event('input',{bubbles:true}));
    if(f.value!==expected)errors.push([id,j,'input mismatch']);
   }
  }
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
 let base=rows;
 for(const round of [1,2,'restore','check']){
  await page.reload();await ready();
  const pass=typeof round==='number'?plan(p,total,round):{phase:round};
  const result=await page.evaluate(formPass,{...pass,base});
  assert.equal(result.total,total);
  errors.push(...result.errors.map(e=>[round,...e]));
  base=result.rows;
 }
 return {targets:total,fields:rows.length,errors};
}
async function start(){
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 origin='http://127.0.0.1:'+server.address().port;
 return origin;
}
function routes(){
 const queue=[];
 for(const c of registry.courses)for(const lang of ['en','nl']){
  const course=c.bachelor+'.'+c.id;
  for(const page of ['home','c1','c2','c3'])queue.push({course,lang,page});
  for(const chapter of ['c1','c2','c3','map'])queue.push({course,lang,chapter,scope:'common'});
  for(const chapter of ['c2','c3'])queue.push({course,lang,chapter,scope:c.bachelor});
 }
 return queue;
}
module.exports={start,route,server,routes,plan,seed};
if(require.main===module)(async()=>{
 await start();
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
 const queue=routes(), failures=[];
 const count=queue.length;
 let targets=0,fields=0;
 console.log('Random sweep seed',seed);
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
    targets+=result.targets;
    fields+=result.fields;
    console.log('SWEEP',label,result.targets,result.fields,errors.length,JSON.stringify(errors.slice(0,12)));
   }catch(e){errors.push(['exception',e.message]);console.log('SWEEP',label,0,0,1,e.message.slice(0,160),e.stack.split('\n')[1]);}
   finally{await context.close();clearTimeout(timer);}
   if(errors.length)failures.push(label);
  }
 }
 try{await Promise.all([worker(),worker()]);}finally{await browser.close();}
 console.log('Editor sweep:',count-failures.length,'of',count,'passed.');
 assert.equal(failures.length,0);
 console.log('Random sweep passed:',count,'routes',targets,'items',fields,'fields',fields*2,'rewrites');
})().catch(e=>{console.error(e);process.exit(1);}).finally(()=>server.close());
