// Called only by editor-concurrency.browser.cjs inside its disposable PostgreSQL cluster.
const assert=require('node:assert/strict');
const rpc='workspace_page_versions',ctx={chapter:'c2',locale:'en'};
const ready=p=>p.waitForFunction(()=>window.AIWiseLab?.state.model?.chapter==='c2'&&
 document.body.hasAttribute('data-recovery-ready')&&document.querySelector('#layout-open:enabled')&&
 !document.querySelector('#lab-frame').hasAttribute('data-loading'));
const cards=p=>p.frameLocator('#lab-frame').locator('.fn-card').evaluateAll(nodes=>nodes.map(n=>[
 n.querySelector('.fn-card-title').textContent.trim(),n.querySelector('.fn-card-body').textContent.trim(),n.dataset.labOff||''
]));
async function edit(p,steps){
 const expected=await cards(p);
 for(const [act,index,title] of steps){
  await p.evaluate(({act,index,title})=>{
   const lab=AIWiseLab,doc=document.querySelector('#lab-frame').contentDocument;
   const selected=doc.querySelectorAll('.fn-card-title')[index];
   lab.hub.select(Number(selected.dataset.labItem));
   if(!lab.actions.open)document.querySelector('.lab-tools [data-actions]').click();
   const button=document.querySelector('#lab-actions [data-level="unit"][data-act="'+act+'"]');
   if(!button||button.disabled)throw Error('Missing '+act);
   button.click();
   if(act==='copy'){
    const box=lab.state.box,field=box.querySelector('[data-current] textarea');
    field.value=title;field.dispatchEvent(new Event('input',{bubbles:true}));
    box.querySelector('[data-close]').click();
    document.querySelector('#popup-confirm [data-keep]').click();
   }
  },{act,index,title});
  if(act==='copy')expected.splice(index+1,0,[title,'Body','']);
  if(act==='delete'){
   await p.click('#lab-confirm-delete [value="delete"]');
   await p.waitForFunction(()=>AIWiseLab.state.ops.some(op=>op.how==='deleted'));
   expected[index][2]='deleted';
  }
  if(act==='later'||act==='earlier'){
   const j=index+(act==='later'?1:-1);
   [expected[index],expected[j]]=[expected[j],expected[index]];
  }
  await p.evaluate(()=>{
   if(AIWiseLab.actions.open)document.querySelector('#lab-actions [data-close]').click();
   AIWiseWorkspaceRecovery.flush();
  });
  assert.deepEqual(await cards(p),expected,act+' preview');
 }
 return expected;
}
module.exports=async function layoutRaces({browser,origin,ids,call,race,winner,sql}){
 const cases=[
  ['same insertion point',[['copy',0,'Alice card']],[['copy',0,'Bob card']]],
  ['delete versus move',[['delete',1]],[['later',1]]],
  ['separate columns',[['later',0]],[['delete',5]]],
  ['mixed changes',[['copy',0,'Alice mixed'],['later',1],['delete',0]],
   [['copy',1,'Bob mixed'],['earlier',2],['delete',3]]]
 ];
 const load=i=>call(ids[i],{...ctx,action:'load'},rpc);
 const history=[];
 for(const [label,...steps] of cases){
  console.log('STRUCTURE RACE',label);
  const errors=[],requests=[],contexts=[];
  let hold=true;
  const replies=ids.map(()=>Promise.withResolvers());
  const profile=async(user,i)=>{
   const context=await browser.newContext({viewport:{width:1440,height:960}});
   contexts.push(context);
   await context.exposeFunction('testRPC',async(name,r)=>{
    if(![rpc,'workspace_wording','workspace_wording_closing'].includes(name))return {data:{}};
    if(name===rpc&&r.action==='save'){
     requests.push({i,r});
     if(hold)return replies[i].promise;
    }
    try{return {data:await call(user,r,name)};}
    catch(e){return {error:{message:e.message}};}
   });
   await context.route('**/*',r=>{
    const u=new URL(r.request().url());
    if(u.pathname.startsWith('/rest/v1/'))return r.fulfill({json:[]});
    if(u.origin!==origin||r.request().method()!=='GET')return r.abort();
    if(u.pathname==='/workspace/supabase-connection.js')return r.fulfill({contentType:'application/javascript',body:
     'window.AIWiseBackend={getClient:async()=>({rpc:(name,args)=>Object.assign(testRPC(name,args.p||args.p_request),{abortSignal(){return this}})})};'});
    return r.continue();
   });
   const page=await context.newPage();
   page.setDefaultTimeout(10000);
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto(origin+'/workspace/editor.html?course=psychology.aws1&page=c2&lang=en&launch=1&mode=edit');
   await ready(page);
   return page;
  };
  const submit=async(p,i)=>{
   await p.click('#layout-open');
   await p.fill('#layout-dialog [data-name]',label+' '+i);
   await p.click('#layout-dialog [data-save]:enabled');
  };
  try{
   const pages=await Promise.all(ids.map(profile));
   const expected=await Promise.all(pages.map((p,i)=>edit(p,steps[i])));
   await Promise.all(pages.map(submit));
   for(let n=0;n<150&&requests.length<2;n++)await new Promise(r=>setTimeout(r,20));
   assert.equal(requests.length,2);
   const pair=ids.map((_,i)=>requests.find(x=>x.i===i).r);
   for(const r of pair)assert.equal(r.version,history.length);
   const results=await race(pair.map((r,i)=>()=>call(ids[i],r,rpc,true)));
   const win=winner(results,/Another version was saved/),lose=1-win;
   hold=false;
   results.forEach((r,i)=>replies[i].resolve(r.status==='fulfilled'?{data:r.value}:{error:{message:r.reason.message}}));
   const other=pages[lose];
   await pages[win].waitForSelector('#layout-dialog [data-star]');
   await other.waitForSelector('#layout-dialog [role="alert"]');
   assert.match(await other.innerText('#layout-dialog'),/Another version was saved/);
   const fresh=await load(lose);
   assert.equal(fresh.version,history.length+1);
   assert.equal(fresh.options.length,fresh.version);
   assert.equal(fresh.options[0].id,pair[win].request_id);
   assert.equal(fresh.star,null);
   assert.deepEqual(await cards(other),expected[lose]);
   await other.reload();await ready(other);
   assert.deepEqual(await cards(other),expected[lose],'rejected draft lost on reload');
   await submit(other,lose);
   await other.waitForSelector('#layout-dialog [role="status"]:has-text("Page variation saved")');
   assert.equal(requests.length,3);
   const retry=requests[2].r;
   assert.equal(retry.version,fresh.version);
   assert.deepEqual(retry.ops,pair[lose].ops);
   history.push(pair[win],retry);
   const final=await load(win);
   assert.equal(final.star,null);
   assert.deepEqual(final.options.map(o=>o.id),history.map(r=>r.request_id).reverse());
   // Re-send the committed request as if its original response had been lost.
   const duplicate=await call(ids[lose],retry,rpc);
   assert.equal(duplicate.version,history.length);
   await Promise.all(pages.map(async(p,i)=>{
    const r=i===win?pair[i]:retry;
    const saved=await call(ids[1-i],{...ctx,action:'get',scope:'psychology',option_id:r.request_id},rpc);
    assert.deepEqual(saved.ops,r.ops);
    assert.equal(final.options.find(o=>o.id===r.request_id).mine,i===win);
    // Each user must be able to open the other user's saved page.
    await p.click('#layout-dialog [data-close]');
    await p.click('#layout-open');
    const loadOther='#layout-dialog [data-load="'+(i===win?retry:pair[win]).request_id+'"]';
    await p.click(loadOther);await p.click(loadOther+'[data-confirm]');
    await p.waitForSelector('#layout-dialog',{state:'hidden'});await ready(p);
    assert.deepEqual(await cards(p),expected[1-i],'team layout replay');
    await p.reload();await ready(p);
    assert.deepEqual(await cards(p),expected[1-i],'team layout recovery');
   }));
   assert.deepEqual(errors,[]);
   console.log('PASS layout race',label,'conflict shown, reload, retry, duplicate and cross-load',final.version);
  }finally{
   for(const reply of replies)reply.resolve({error:{message:'test stopped'}});
   await Promise.all(contexts.map(c=>c.close()));
  }
 }
 const stored=JSON.parse(await sql("select json_agg(e.payload->'ops' order by v.revision) from aiwise_private.page_versions v join aiwise_private.arrangement_events e on e.id=v.layout_id where v.chapter='c2' and v.locale='en'"));
 assert.deepEqual(stored,history.map(r=>r.ops));
 const stars=ids.map((_,i)=>({...ctx,action:'star',star_version:0,option_id:history[i].request_id,request_id:crypto.randomUUID()}));
 const chosen=winner(await race(stars.map((r,i)=>()=>call(ids[i],r,rpc,true))),/moved the star/);
 const result=await load(1-chosen);
 assert.equal(result.star,stars[chosen].option_id);
 assert.equal(result.star_version,1);
 assert.equal(result.options.length,history.length);
 console.log('PASS layout history intact, one concurrent team preview choice, versions',history.length);
};
