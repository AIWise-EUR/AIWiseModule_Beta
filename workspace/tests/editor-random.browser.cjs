// Stateful, reproducible browser tests. Only the initial card list comes from
// the application. All subsequent expectations come from the commands below.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {start,route,server}=require('./editor-targets.browser.cjs');
const {courses}=require('../../common/courses/registry.json');
const assert=require('node:assert/strict');
const seed=Number(process.env.EDITOR_SEED||20261218);
assert.ok(Number.isInteger(seed)&&seed>0&&seed+courses.length-1<=0xffffffff);
function generator(n){
 return limit=>{
  n^=n<<13;n^=n>>>17;n^=n<<5;
  return Math.floor((n>>>0)/4294967296*limit);
 };
}
const templates=['Café – naïef','줄바꿈\nTweede regel','<b>plain</b> & "quotes"','📝 αβγ','e\u0301','Long word '.repeat(80)];
const actions=['edit','edit','edit','body','body','cancel','discard','copy','copy','delete','cancelDelete','move','move','hide','undo','redo','language','language','navigate','reload'];
async function exercise(browser,origin,course,index){
 const random=generator(seed+index),context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
 const errors=[],trace=[],counts={},visits={};
 let language=index%2?'nl':'en';
 try{
  await context.route('**/*',route);
  const page=await context.newPage();
  page.setDefaultTimeout(10000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('dialog',d=>{errors.push('Unexpected '+d.type());d.dismiss();});
  const ready=async(chapter='c2')=>page.waitForFunction(([course,language,chapter])=>{
   const s=window.AIWiseLab?.state;
   return s?.model?.chapter===chapter&&s.course===course&&s.language===language&&s.mode==='edit'&&
    document.body.hasAttribute('data-recovery-ready')&&!document.querySelector('#lab-frame').hasAttribute('data-loading');
  },[course,language,chapter]);
  const snapshot=()=>page.evaluate(()=>{
   const doc=document.querySelector('#lab-frame').contentDocument;
   return [...doc.querySelectorAll('.comparison-col-body')].map(col=>
    [...col.querySelectorAll(':scope > .fn-card:not([data-lab-off="deleted"])')].map(card=>({
     title:card.querySelector('.fn-card-title').textContent.trim(),
     body:card.querySelector('.fn-card-body').textContent.trim(),
     hidden:card.dataset.labOff==='hidden'
    })));
  });
  const verify=async()=>{
   await ready();
   const actual=await snapshot();
   if(!visits[language]){
    assert.deepEqual(actual.map(c=>c.length),[4,4,2]);
    visits[language]={cards:actual,past:[],future:[]};
   }
   const v=visits[language];
   assert.deepEqual(actual,v.cards);
   assert.deepEqual(await page.evaluate(()=>['undo','redo'].map(k=>!document.querySelector('#lab-'+k).disabled)),[!!v.past.length,!!v.future.length]);
   assert.deepEqual(errors,[]);
  };
  const changeLanguage=async()=>{
   language=language==='en'?'nl':'en';
   await page.selectOption('#lab-course',{value:course+(language==='nl'?'|nl':'')},{force:true});
   await verify();
  };
  const reload=async()=>{
   await page.reload();
   for(const v of Object.values(visits)){v.past=[];v.future=[];}
   await verify();
  };
  await page.goto(origin+'/workspace/editor.html?'+new URLSearchParams({course,lang:language,page:'c2',mode:'edit',launch:'1'}));
  await verify();await changeLanguage();await changeLanguage();
  for(let round=0;round<4;round++){
   const bag=actions.filter(a=>a!=='redo');
   let pendingRedo=false;
   while(bag.length||pendingRedo){
    const v=visits[language];
    let action=pendingRedo?'redo':bag.splice(random(bag.length),1)[0];
    pendingRedo=action==='undo'&&v.past.length>0;
    if(action==='undo'&&!pendingRedo){action='edit';bag.push('body');}
    const col=random(v.cards.length),row=v.cards[col];
    if(action==='delete'&&row.length<=2)action='copy';
    const at=random(row.length),card=row[at];
    const direction=at===0?1:at===row.length-1?-1:random(2)?1:-1;
    const field=action==='body'||(['cancel','discard'].includes(action)&&random(2))?'body':'title';
    const value=templates[random(templates.length)]+' #'+(trace.length+1);
    trace.push([language,action,col,at,direction,field]);
    counts[action]=(counts[action]||0)+1;
    if(action==='language'){await changeLanguage();continue;}
    if(action==='reload'){await reload();continue;}
    if(action==='navigate'){
     const target=['home','c1','c3'][random(3)];
     for(const chapter of [target,'c2']){
      await page.evaluate(chapter=>AIWiseLab.go({chapter}),chapter);await ready(chapter);
     }
    }else if(action==='undo'||action==='redo'){
     const [from,to]=action==='undo'?[v.past,v.future]:[v.future,v.past];
     to.push(v.cards);v.cards=from.pop();
     await page.evaluate(a=>document.querySelector('#lab-'+a).click(),action);
    }else{
     const before=structuredClone(v.cards);
     await page.evaluate(async({action,col,at,field,value,direction})=>{
      const q=s=>document.querySelector(s),lab=AIWiseLab,s=lab.state;
      const click=el=>{if(!el||el.disabled)throw Error('Action unavailable: '+action);el.click();};
      const doc=q('#lab-frame').contentDocument;
      const card=doc.querySelectorAll('.comparison-col-body')[col].querySelectorAll(':scope > .fn-card:not([data-lab-off="deleted"])')[at];
      const title=card.querySelector('.fn-card-title');
      const text=['edit','body','cancel','discard'].includes(action);
      if(text){
       title.dispatchEvent(new MouseEvent('dblclick',{bubbles:true,cancelable:true}));
       const box=s.box, f=box.querySelectorAll('textarea')[field==='title'?0:1];
       if(!s.editing||!f||f.readOnly)throw Error('No writable '+field);
       f.focus();f.value=value;f.dispatchEvent(new Event('input',{bubbles:true}));
       if(card.querySelector('.fn-card-'+field).textContent.trim()!==value)throw Error('Wrong live preview');
       if(action==='cancel')click(box.querySelector('[data-cancel]'));
       else{
        click(box.querySelector('[data-close]'));
        if(!q('#popup-confirm').open)throw Error('Missing save choice');
        click(q(action==='discard'?'#popup-confirm [data-revert]':'#popup-confirm [data-keep]'));
       }
       return;
      }
      lab.hub.select(Number(title.dataset.labItem));
      if(!lab.actions.open)click(q('.lab-tools [data-actions]'));
      const name=action==='move'?(direction>0?'later':'earlier'):action==='cancelDelete'?'delete':action;
      click(q('#lab-actions [data-level="unit"][data-act="'+name+'"]'));
      if(name==='delete'){
       const dialog=q('#lab-confirm-delete');
       if(!dialog.open)throw Error('Missing delete confirmation');
       const closed=new Promise(resolve=>dialog.addEventListener('close',resolve,{once:true}));
       click(dialog.querySelector(action==='delete'?'[value="delete"]':'[value="cancel"]'));
       await closed;
      }
      if(action==='copy')click(s.box.querySelector('[data-close]'));
      if(lab.actions.open)click(q('#lab-actions [data-close]'));
     },{action,col,at,field,value,direction});
     if(['edit','body'].includes(action))card[field]=value;
     if(action==='copy')row.splice(at+1,0,{title:'Title',body:'Body',hidden:false});
     if(action==='delete')row.splice(at,1);
     if(action==='hide')card.hidden=!card.hidden;
     if(action==='move')[row[at],row[at+direction]]=[row[at+direction],row[at]];
     if(!['cancel','cancelDelete','discard'].includes(action)){v.past.push(before);v.future=[];}
    }
    await verify();
   }
  }
  await reload();await changeLanguage();await reload();
  console.log('RANDOM PASS',course,seed+index,trace.length,JSON.stringify(counts));
  return counts;
 }catch(e){
  console.error('RANDOM FAIL',course,seed+index,'step',trace.length,JSON.stringify(trace.slice(-8)),e.stack.slice(0,1400));
  throw e;
 }finally{await context.close();}
}
(async()=>{
 const origin=await start(),browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
 const totals={},failed=[];
 try{
  for(const [index,c] of courses.entries()){
   const course=c.bachelor+'.'+c.id;
   try{
    const counts=await exercise(browser,origin,course,index);
    for(const [k,n] of Object.entries(counts))totals[k]=(totals[k]||0)+n;
   }catch{failed.push(course);}
  }
  console.log('RANDOM TOTAL',JSON.stringify(totals));
  assert.deepEqual(failed,[]);
  assert.equal(Object.values(totals).reduce((a,b)=>a+b,0),courses.length*80);
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1);});
