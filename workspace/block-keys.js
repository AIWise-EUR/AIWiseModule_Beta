/* One editor window, one server lease. No lease token is written to browser recovery. */
(() => {
 'use strict';
 const panel=document.getElementById('block-key');
 if(!panel)return;
 const q=s=>panel.querySelector(s);
 const lab=()=>window.AIWiseLab;
 let current=null, closing=Promise.resolve(), installed=false;
 const local=()=>!installed;
 const opFor=item=>lab().state.ops.find(op=>op.chapter===lab().state.chapter && op.type==='words' &&
   op.who===lab().hub.whoOf(item) && op.targets.includes(item.id));
 const recovered=item=>!!(current?.lease && opFor(item) && !current.typed.has(opFor(item)));
 const writable=()=>local() || !!(current?.lease && current.until>Date.now());
 function paint(){
  const c=current, box=lab()?.state.box;
  panel.hidden=!c;
  if(!c)return;
  const ok=writable() && !c.uncertain, left=Math.ceil((c.until-Date.now())/1000);
  q('span').textContent=c.notice || (ok ? (left<=300?'Are you there?':'Editing this block') :
    c.holder ? 'Read only · '+c.holder+' is editing' : 'Checking editing access…');
  const seconds=left>300?left-300:left;
  q('time').textContent=ok && (!c.hidden || left<=300) ? Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0') : '';
  q('[data-clock]').hidden=!ok;
  q('[data-revoke]').hidden=!(!ok && c.admin && c.generation);
  q('[data-retry]').hidden=ok || !!c.busy;
  q('[data-continue]').textContent=left<=300?'I’m here':'Reset timer';
  q('[data-hide]').textContent=c.hidden?'Show timer':'Hide timer';
  if(box && lab().state.editing){
   let pending=false;
   box.querySelectorAll('textarea').forEach(field=>{
    const item=lab().hub.items()[field.dataset.item];
    const recover=item && recovered(item);
    pending ||= !!recover;
    field.readOnly=!ok || !!recover;
   });
   const styles=box.querySelector('[data-styles]');
   if(styles)styles.inert=!ok || pending;
   if(pending && ok)q('span').textContent='Recovered wording · select each changed part and open Team wording options.';
  }
  window.AIWiseWording?.syncAccess?.();
 }
 function release(c){
  if(!c?.lease)return Promise.resolve();
  const lease=c.lease;c.lease=null;
  return window.AIWiseWording.rpc({...c.key,action:'release',lease}).catch(()=>{});
 }
 function close(){
  const c=current;current=null;panel.hidden=true;
  if(c?.lease)closing=release(c);
 }
 async function update(action,extra={}){
  const c=current;if(!c || c.busy)return;
  c.busy=true;paint();
  try{
   await closing;
   if(c!==current)return;
   const result=await window.AIWiseWording.rpc({...c.key,action,lease:c.lease,...extra});
   if(c!==current){if(result.mine && action==='acquire')await release({...c,lease:result.lease});return;}
   c.uncertain=false;
   const lost=c.lease && !result.mine;
   if(result.mine && !c.lease && action!=='acquire')return;
   if(action==='revoke'){c.notice='Key returned. Choose Edit to acquire it.';c.generation=null;c.holder=null;return;}
   if(!result.mine || result.lease!==c.lease)c.typed=new WeakSet();
   c.lease=result.mine?result.lease:null;
   c.admin=result.admin;c.generation=result.generation;c.holder=result.holder;
   c.until=Date.now()+(Number(result.warning_seconds)+300)*1000;
   if(lost)c.lost=true;
   if(result.mine)c.lost=false;
   c.notice=c.lost?'Editing access ended. Your unsaved wording is kept in this browser.':
    !result.held?'Available · choose Edit to continue.':'';
   if(result.mine && action==='acquire' && lab().state.editing){
    paint();lab().state.box.querySelector('[data-current] textarea')?.focus({preventScroll:true});
   }
  }catch(error){
   if(c!==current)return;
   c.notice='Read only · '+error.message;
   if(c.lease)c.lost=true;
   c.uncertain=true;
  }finally{
   c.busy=false;
   if(c===current)paint();
  }
 }
 function enter(item){
  if(!installed || !item || (item.added && lab().hub.wholeOf(item).added)){close();return;}
  const block=lab().hub.wholeOf(item).id;
  if(current?.key.block===block){paint();return;}
  close();
  const source=lab().hub.partsOf(lab().hub.wholeOf(item)).find(part=>!part.added) || item;
  current={key:{block,item_key:source.id,chapter:lab().state.chapter,locale:lab().state.language},typed:new WeakSet(),until:0,last:Date.now()};
  update('acquire');
 }
 function activity(){
  const c=current;
  if(!c?.lease || !writable())return;
  c.active=true;
  if(c.until-Date.now()<=300000)update('touch');
 }
 panel.onclick=e=>{
  const b=e.target.closest('button');if(!b || !current)return;
  if(b.hasAttribute('data-revoke'))update('revoke',{generation:current.generation});
  if(b.hasAttribute('data-retry'))update(current.lease?'status':'acquire');
  if(b.hasAttribute('data-snooze'))update('snooze',{minutes:Number(q('select').value)});
  if(b.hasAttribute('data-continue'))update('cancel');
  if(b.hasAttribute('data-hide')){current.hidden=!current.hidden;paint();}
 };
 for(let m=30;m<=360;m+=30)q('select').add(new Option(m/60+' h',String(m)));
 setInterval(()=>{
  const c=current;if(!c)return;
  if(c.lease && Date.now()>=c.until){c.lease=null;c.lost=true;c.notice='Time expired. Reopen to recover your wording.';}
  if(!c.busy && Date.now()-c.last>=15000){
   c.last=Date.now();const touch=c.active && c.lease;c.active=false;
   update(touch?'touch':'status');
  }
  paint();
 },1000);
 addEventListener('pagehide',close);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden && current)update('status');});
 document.addEventListener('DOMContentLoaded',()=>{
  const a=lab();if(!a)return;
  a.on('loading',close);
  for(const event of ['mode','select'])a.on(event,()=>{if(!a.state.editing && !document.querySelector('#wording-dialog').open)close();});
  a.on('page',()=>{
   const box=a.state.box;if(!box)return;
   for(const type of ['pointerdown','keydown','input'])box.addEventListener(type,activity,true);
  });
 });
 window.AIWiseKeys={
  configure(on){installed=on;if(!on)close();},
  enter,close,paint,activity,recovered,
  canType(item){return !installed || item?.added || (writable() && !current?.uncertain && !recovered(item));},
  typed(item){const op=opFor(item);if(op && current)current.typed.add(op);},
  access(item){
   if(!installed)return {};
   if(!writable() || current.uncertain || current.key.block!==lab().hub.wholeOf(item).id)return null;
   return {block:current.key.block,lease:current.lease};
  },
  discard(item){lab().hub.record('words',lab().hub.whoOf(item),[{id:item.id}],null);},
  get installed(){return installed;}
 };
})();
