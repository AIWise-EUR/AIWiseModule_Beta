// Disposable browser drafts, using the same inventory and network boundary as the wording sweep.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');
const {start,route,server,routes,plan,seed}=require('./editor-targets.browser.cjs');

function layout(){
 const items=AIWiseLab.hub.items();
 return items.slice().sort((a,b)=>a.node.compareDocumentPosition(b.node)&4?-1:1).map(i=>[
  i.id,i.node.closest('[data-lab-added]')?.dataset.labAdded||'',
  i.node.closest('[data-lab-off]')?.dataset.labOff||'',i.live?.map(n=>n.nodeValue)
 ]);
}
async function mutatePage({order,tags,team=false}){
 const {hub,actions,state}=AIWiseLab,q=s=>document.querySelector(s);
 const items=hub.items().slice(),counts={parts:0,groups:0};
 const check=(ok,msg)=>{if(!ok)throw Error(msg);};
 const select=i=>{
  hub.select(i.index);
  if(!actions.open)q('.lab-tools [data-actions]').click();
  check(hub.picked()===i,'selection '+i.id);
 };
 const hit=(level,name)=>{
  const button=q('#lab-actions [data-level="'+level+'"][data-act="'+name+'"]');
  check(button&&!button.disabled,'unavailable '+level+' '+name);
  button.click();
  counts[name]=(counts[name]||0)+1;
 };
 const groups=[],seen=new Map();
 for(const n of order){
  const item=items[n];
  if(!team){
   select(item);
   // Reversible probes leave the original inventory intact for the mixed history.
   hit('part','hide');
   check(item.node.dataset.labOff==='hidden','hide '+item.id);
   hit('part','hide');
   check(!item.node.hasAttribute('data-lab-off'),'show '+item.id);
   counts.parts++;
  }
  const {unit,section}=actions.levels(item);
  for(const [level,node] of [['unit',unit],['section',section]]){
   if(!node||level==='section'&&!node.matches('.section'))continue;
   const key=node.tagName+'.'+(node.classList[0]||'');
   const parent=node.parentElement;
   if(!seen.has(parent))seen.set(parent,new Set());
   if(seen.get(parent).has(key))continue;
   seen.get(parent).add(key);
   const row=[...parent.children].filter(el=>el.tagName+'.'+(el.classList[0]||'')===key);
   if(row.length>1)groups.push({item,node,level,key,n});
  }
 }
 for(const {item,node,level,key,n} of groups){
  // A prior tab move also reordered its linked panes.
  const row=[...node.parentElement.children].filter(el=>el.tagName+'.'+(el.classList[0]||'')===key);
  select(item);
  const i=row.indexOf(node),later=i===0||i<row.length-1&&parseInt(tags[n],36)%2===1;
  const other=row[i+(later?1:-1)];
  hit(level,later?'later':'earlier');
  check((later?node.previousElementSibling:node.nextElementSibling)===other,'move '+item.id);
  counts.groups++;
  await Promise.resolve();
 }
 const add=(item,level,name)=>{
  select(item);
  const from=actions.levels(item)[level],before=hub.items().length;
  hit(level,name);
  const newNode=from.matches('.page-end')?from.previousElementSibling:from.nextElementSibling;
  check(newNode?.hasAttribute('data-lab-added')&&hub.items().length>before,'insert '+item.id);
  if(state.editing)hub.close(false);
 };
 const unit=groups.find(g=>g.level==='unit');
 const section=items[order.find(n=>actions.levels(items[n]).section?.matches('.section'))??order[0]];
 const inserts=[()=>add(section,'section','section')];
 if(unit)inserts.push(()=>add(unit.item,'unit','copy'));
 if(parseInt(tags[0],36)%2)inserts.reverse();
 for(const insert of inserts){insert();await Promise.resolve();}
 if(actions.open)q('#lab-actions [data-close]').click();
 return {counts,id:(unit?.item||items[order[0]]).id};
}
async function deleteOne(id){
 const {hub,actions}=AIWiseLab,item=hub.items().find(i=>i.id===id);
 hub.select(item.index);
 if(!actions.open)document.querySelector('.lab-tools [data-actions]').click();
 const {same,unit}=actions.levels(item),level=unit&&!same?'unit':'part';
 const dialog=document.querySelector('#lab-confirm-delete');
 document.querySelector('#lab-actions [data-level="'+level+'"][data-act="delete"]').click();
 if(!dialog.open)throw Error('no delete confirmation');
 const closed=new Promise(r=>dialog.addEventListener('close',r,{once:true}));
 dialog.querySelector('[value="delete"]').click();
 await closed;
 if((unit||item.node).dataset.labOff!=='deleted')throw Error('delete '+id);
 AIWiseWorkspaceRecovery.flush();
}
async function pageHistory(page,p){
 const ready=()=>page.waitForFunction(p=>{
  const s=window.AIWiseLab?.state;
  return s?.model?.chapter===p.page&&s.course===p.course&&s.language===p.lang&&s.mode==='edit'&&
   document.body.hasAttribute('data-recovery-ready')&&!document.querySelector('#lab-frame').hasAttribute('data-loading');
 },p);
 await ready();
 const size=await page.evaluate(()=>AIWiseLab.hub.items().length);
 assert.ok(size);
 const {counts,id}=await page.evaluate(mutatePage,plan(p,size,3));
 const before=await page.evaluate(layout);
 await page.evaluate(deleteOne,id);
 const after=await page.evaluate(layout);
 assert.notDeepEqual(after,before);
 for(const [key,expected] of [['undo',before],['redo',after]]){
  await page.evaluate(key=>{
   const b=document.querySelector('#lab-'+key);
   if(b.disabled)throw Error(key+' disabled');
   b.click();
  },key);
  await ready();
  const actual=await page.evaluate(layout);
  const diff=actual.findIndex((x,i)=>JSON.stringify(x)!==JSON.stringify(expected[i]));
  if(diff!==-1||actual.length!==expected.length){
   const brief=a=>a.slice(Math.max(0,diff-1),diff+3).map(x=>x.slice(0,3));
   throw Error(key+' at '+diff+' '+JSON.stringify([brief(actual),brief(expected)])+' '+JSON.stringify([actual[diff],expected[diff]]).slice(0,300));
  }
 }
 await page.evaluate(()=>AIWiseWorkspaceRecovery.flush());
 await page.reload();await ready();
 assert.deepEqual(await page.evaluate(layout),after,'page recovery mismatch');
 return {...counts,delete:1,undo:1,redo:1};
}

async function formHistory({order,tags,saved,mapLabel}){
 const q=s=>document.querySelector(s),panel=()=>q('.cs-block-actions');
 const button=(name,root=panel())=>[...root.querySelectorAll('button')].find(b=>b.textContent===name);
 const stats={forms:0,fixed:0},expected=[],count=()=>Number(q('[data-cs-count]').textContent.split('/')[1]);
 let pos=Number(q('[data-cs-count]').textContent.split('/')[0].split('·').pop())-1;
 const boxes=()=>[...panel().querySelectorAll(':scope > fieldset')];
 const titles=()=>boxes().map(b=>b.querySelector('textarea').value);
 const phases=()=>[...document.querySelectorAll('.cs-sat-box > legend')].map(n=>n.textContent);
 const snapshot=()=>({titles:titles(),phases:phases(),fields:[...document.querySelectorAll('.cs-fields [name]')].map(f=>[f.name,f.value])});
 for(const n of order){
  const check=(ok,msg)=>{if(!ok)throw Error('item '+n+' '+msg);};
  const equal=(a,b,msg)=>check(JSON.stringify(a)===JSON.stringify(b),msg);
  const click=(name,root)=>{
   const b=button(name,root);
   check(b&&!b.disabled,'missing '+name);
   b.click();stats[name]=(stats[name]||0)+1;
  };
  while(pos<n){q('[data-cs-next]').click();pos++;}
  while(pos>n){q('[data-cs-prev]').click();pos--;}
  check(q('[data-cs-count]').textContent.endsWith(' '+(n+1)+' / '+order.length),'navigation');
  check(panel(),'missing layout tools');
  if(saved){equal(snapshot(),saved[n],'recovery');continue;}
  if(mapLabel){
   const field=q('.cs-fields [name]');
   field.value=mapLabel+' '+n;
   field.dispatchEvent(new Event('input',{bubbles:true}));
   check(field.value===mapLabel+' '+n,'map input');
   expected[n]=snapshot();stats.forms++;continue;
  }
  const flip=parseInt(tags[n],36)%2;
  const initial=snapshot();
  let changed=false;
  if(button('Add same card')){
   click(flip?'Duplicate card':'Add same card');
   check(count()===order.length+1,'card insertion');
   click('Undo');equal(snapshot(),initial,'undo card');
   click('Redo');check(count()===order.length+1,'redo card');
   click('Move down');
   const title=q('.cs-fields [name="title"]');
   equal(title.value,flip?initial.fields.find(([name])=>name==='title')[1]:'New example','card order');
   title.value='Card'+tags[n];title.dispatchEvent(new Event('input',{bubbles:true}));
   click('Remove card');
   check(count()===order.length,'restore card count');
   equal(snapshot(),initial,'remove card');
   click('Undo');equal(q('.cs-fields [name="title"]').value,'Card'+tags[n],'undo removal');
   click('Redo');equal(snapshot(),initial,'redo removal');
   changed=true;
  }
  if(q('.cs-sat-box')){
   const kind=flip?'Self–AI':'Self–Team',last=phases().length+1;
   click('Add '+kind+' box',q('.cs-fields'));
   equal(phases(),[...initial.phases,'Box '+last+' · '+kind],'phase insertion');
   click('Delete box',[...document.querySelectorAll('.cs-sat-box')].at(-1));
   equal(snapshot(),initial,'phase deletion');
   click('Undo');check(phases().length===last,'undo phase');
   click('Redo');equal(snapshot(),initial,'redo phase');
   changed=true;
  }
  if(button('Add text box')){
   const label='QA'+n+tags[n];
   click('Add text box');equal(titles(),['New text box'],'add');
   click('Duplicate',boxes()[0]);equal(titles(),['New text box','New text box'],'duplicate');
   const field=boxes()[flip].querySelector('textarea');
   field.value=label;field.dispatchEvent(new Event('input',{bubbles:true}));
   const row=flip?['New text box',label]:[label,'New text box'];
   equal(titles(),row,'rename');
   click(flip?'Move up':'Move down',boxes()[flip]);
   row.reverse();equal(titles(),row,'move');
   const remove=row.indexOf('New text box');
   click('Remove box',boxes()[remove]);equal(titles(),[label],'remove');
   click('Undo');equal(titles(),row,'undo remove');
   click('Redo');equal(titles(),[label],'redo remove');
   changed=true;
  }
  stats[changed?'forms':'fixed']++;
  expected[n]=snapshot();
 }
 if(!saved&&stats.forms&&!await AIWiseFieldHost.save())throw Error('field save failed');
 return {stats,expected};
}
async function fields(page,p){
 const ready=async()=>{
  await page.waitForSelector('.cs-editor[open] .cs-block-actions',{state:'attached'});
  assert.equal(await page.inputValue('[data-cs-language]'),p.lang);
 };
 await ready();
 const size=Number((await page.textContent('[data-cs-count]')).split('/')[1]);
 assert.ok(size>0&&size<=500);
 const {stats,expected}=await page.evaluate(formHistory,plan(p,size,4));
 await page.reload();await ready();
 await page.evaluate(formHistory,{...plan(p,size,5),saved:expected});
 return stats;
}
module.exports={layout,mutatePage,deleteOne,formHistory};
if(require.main===module)(async()=>{
 const origin=await start(),browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
 const queue=routes(),total=queue.length,failed=[],totals={};
 console.log('Structure seed',seed);
 async function worker(){
  while(queue.length){
   const p=queue.shift(),label=[p.course,p.lang,p.page||p.chapter,p.scope||'words'].join('/');
   const context=await browser.newContext({viewport:{width:1440,height:960},reducedMotion:'reduce'});
   const errors=[];
   try{
    await context.route('**/*',route);
    const page=await context.newPage();
    page.setDefaultTimeout(10000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('dialog',d=>{errors.push('unexpected '+d.type());d.dismiss();});
    await page.goto(origin+'/workspace/'+(p.page?'editor.html?mode=edit&launch=1&':'field-editor.html?')+new URLSearchParams(p));
    const result=await (p.page?pageHistory:fields)(page,p);
    assert.deepEqual(errors,[]);
    for(const [key,n] of Object.entries(result))totals[key]=(totals[key]||0)+n;
    console.log('STRUCT PASS',label,JSON.stringify(result));
   }catch(e){
    console.error('STRUCT FAIL',label,seed,errors.slice(0,2),e.stack.slice(0,1200));
    failed.push(label);
   }finally{await context.close();}
  }
 }
 try{await Promise.all([worker(),worker()]);}finally{await browser.close();}
 console.log('STRUCT TOTAL',total-failed.length,total,JSON.stringify(totals));
 assert.deepEqual(failed,[]);
 for(const k of ['parts','section','copy','groups','delete','forms','Move up','Move down','Delete box'])assert.ok(totals[k],k);
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
