// All saved versions go through the installed page RPC with two authenticated
// sessions. Use fresh local storage per route, including shared chapter forms.
const assert=require('node:assert/strict');
const {routes,plan}=require('./editor-targets.browser.cjs');
const {layout,mutatePage,deleteOne,formHistory}=require('./editor-structure.browser.cjs');
const rpc='workspace_page_versions';

function adapter(route){
 const page=!!route.page;
 const dialog=page?'#layout-dialog':'#chapter-options',open=page?'#layout-open':'[data-chapter-open]';
 const url='/workspace/'+(page?'editor.html?launch=1&mode=edit&':'field-editor.html?')+new URLSearchParams(route);
 const ready=async p=>{
  if(page)await p.waitForFunction(r=>{
   const s=window.AIWiseLab?.state;
   return s?.model?.chapter===r.page&&s.course===r.course&&s.language===r.lang&&s.mode==='edit'&&
    document.body.hasAttribute('data-recovery-ready')&&document.querySelector('#layout-open:enabled')&&!document.querySelector('#lab-frame').hasAttribute('data-loading');
  },route);
  else{
   await p.waitForSelector('.cs-editor[open] .cs-block-actions',{state:'attached'});
   assert.equal(await p.inputValue('[data-cs-language]'),route.lang);
  }
 };
 const size=async p=>Number((await p.textContent('[data-cs-count]')).split('/')[1]);
 async function edit(p,i){
  if(page){
   const n=await p.evaluate(()=>AIWiseLab.hub.items().length);
   const {counts,id}=await p.evaluate(mutatePage,{...plan(route,n,3),team:true});
   assert.ok(counts.groups&&counts.copy&&counts.section);
   if(i===0)await p.evaluate(deleteOne,id);
   else await p.evaluate(()=>AIWiseWorkspaceRecovery.flush());
   return p.evaluate(layout);
  }
  const n=await size(p);
  assert.ok(n>0&&n<=500);
  const {stats,expected}=await p.evaluate(formHistory,{...plan(route,n,6+i),mapLabel:route.chapter==='map'?'Map '+i:null});
  assert.ok(stats.forms>0,'No field changes');
  return expected;
 }
 async function check(p,expected,phase){
  if(page)assert.deepEqual(await p.evaluate(layout),expected,phase);
  else{
   assert.equal(await size(p),expected.length);
   await p.evaluate(formHistory,{...plan(route,expected.length,5),saved:expected});
  }
 }
 async function submit(p,i){
  if(page)await p.click('#pad-versions');
  await p.click(open);
  const name=dialog+(page?' [data-name]':' form:not([inert]) input');
  const save=dialog+(page?' [data-save]:enabled':' form:not([inert]) [data-share]:enabled');
  // Opening the list makes the form inert until the version read finishes.
  await p.waitForSelector(save);
  await p.fill(name,'Race '+i);
  assert.equal(await p.inputValue(name),'Race '+i);
  await p.click(save);
 }
 async function status(p,conflict){
  const message=conflict?'Another version was saved':page?'Page variation saved':'Saved as a new page variation';
  await p.waitForSelector(dialog+' :is([role=status],[role=alert]):has-text("'+message+'")');
 }
 async function crossLoad(p,id,expected){
  await p.click(dialog+' [data-close]');
  if(page)await p.click('#pad-versions');
  await p.click(open);
  const selector=dialog+(page?' [data-load="'+id+'"]':' [data-action=load][data-id="'+id+'"]');
  await p.click(selector);
  if(page)await p.click(selector+'[data-confirm]');
  await p.waitForSelector(dialog,{state:'hidden'});await ready(p);
  await check(p,expected,'team replay');
  if(!page)assert.ok(await p.evaluate(()=>AIWiseFieldHost.save()));
  await p.reload();await ready(p);
  await check(p,expected,'team recovery');
 }
 return {url,ready,edit,check,submit,status,crossLoad};
}
module.exports=async function teamRoutes({ids,call,race,winner,pairOfProfiles}){
 // EN and NL use distinct page heads. Only one pair at a time uses the
 // PostgreSQL start barrier, so its exact waiter count stays meaningful.
 let gate=Promise.resolve();
 const inventory=routes(),failed=[];
 async function run(route){
  const ctx={chapter:route.page||route.chapter,locale:route.lang};
  const load=i=>call(ids[i],{...ctx,action:'load'},rpc);
  const ui=adapter(route);
  const profiles=pairOfProfiles(ui.url,ui.ready);
  const {requests}=profiles;
  try{
   const pages=await Promise.all(ids.map(profiles.profile));
   const expected=await Promise.all(pages.map(ui.edit));
   assert.notDeepEqual(expected[0],expected[1],'identical edits');
   const before=await load(0);
   await Promise.all(pages.map(ui.submit));
   for(let n=0;n<150&&requests.length<2;n++)await new Promise(r=>setTimeout(r,20));
   if(requests.length!==2)console.error('TEAM STATUS',await Promise.all(pages.map(p=>p.locator('dialog[open]').allInnerTexts().then(a=>a.join(' ').slice(0,320)))));
   assert.equal(requests.length,2);
   const pair=ids.map((_,i)=>requests.find(x=>x.i===i).r);
   for(const r of pair){
    assert.equal(r.version,before.version);
    assert.equal(r.chapter,ctx.chapter);assert.equal(r.locale,ctx.locale);
   }
   const started=gate.then(()=>race(pair.map((r,i)=>()=>call(ids[i],r,rpc,true))));
   gate=started.catch(()=>{});
   const results=await started;
   if(results.every(x=>x.status==='rejected'))console.error('TEAM REJECT',ctx,JSON.stringify(pair[0].ops)?.slice(0,900));
   const win=winner(results,/Another version was saved/),lose=1-win;
   profiles.release(results);
   const other=pages[lose];
   await Promise.all(pages.map((p,i)=>ui.status(p,i===lose)));
   const fresh=await load(lose);
   assert.equal(fresh.version,before.version+1);
   assert.equal(fresh.options[0].id,pair[win].request_id);
   await ui.check(other,expected[lose],'rejected local draft');
   await other.reload();await ui.ready(other);
   await ui.check(other,expected[lose],'rejected draft recovery');
   await ui.submit(other,lose);await ui.status(other,false);
   assert.equal(requests.length,3);
   const retry=requests[2].r;
   assert.equal(retry.version,fresh.version);
   assert.deepEqual(retry.ops,pair[lose].ops);
   assert.deepEqual(retry.fields,pair[lose].fields);
   pair[lose]=retry;
   const duplicate=await call(ids[lose],retry,rpc);
   assert.equal(duplicate.version,before.version+2);
   const final=await load(win);
   assert.equal(final.star,before.star);
   assert.deepEqual(final.options.map(o=>o.id),[retry.request_id,pair[win].request_id,...before.options.map(o=>o.id)]);
   await Promise.all(pages.map(async(p,i)=>{
    const r=pair[1-i],scope=route.scope||route.course.split('.')[0];
    const saved=await call(ids[i],{...ctx,action:'get',scope,option_id:r.request_id},rpc);
    assert.equal(final.options.find(o=>o.id===r.request_id).mine,1-i===win);
    assert.deepEqual(saved.ops,r.ops||[]);
    if(!route.page){
     const {slots,base,maps}=r.fields[scope];
     assert.deepEqual(saved.fields[scope].slots,slots);
     assert.deepEqual(saved.fields[scope].base,base);
     assert.deepEqual(saved.fields[scope].maps,maps);
    }
    await ui.crossLoad(p,r.request_id,expected[1-i]);
   }));
   assert.deepEqual(profiles.errors,[]);
  }finally{await profiles.close();}
 }
 async function worker(lang){
  for(const r of inventory.filter(r=>r.lang===lang)){
   const label=[r.course,r.lang,r.page||r.chapter,r.scope||'page'].join('/');
   try{await run(r);console.log('TEAM PASS',label);}
   catch(e){
    failed.push(label);
    console.error('TEAM FAIL',label,e.stack.slice(0,700));
    if(failed.length>=10)break;
   }
  }
 }
 await Promise.all(['en','nl'].map(worker));
 assert.deepEqual(failed,[]);
 console.log('TEAM TOTAL',inventory.length,'races',inventory.length*2,'saved versions');
};
