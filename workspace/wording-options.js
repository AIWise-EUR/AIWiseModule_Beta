/* Explicit team saves; browser recovery is never uploaded automatically. */
(() => {
 'use strict';
 const api = {}, esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let lab, dialog, status, opened, busy=false, generation=0;
 const eligible = item => item && !item.added && !item.marked && !item.differs && (item.example?.length || item.live?.length);
 const original = item => item.example ? item.example.map(f=>f.value) : (item.base?.values || item.values || []).map(s=>s.trim());
 async function identity(state,item) {
  const bytes=new TextEncoder().encode(JSON.stringify([item.id,item.base?.keys,original(item)]));
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
  return {chapter:state.chapter,locale:state.language,scope:item.scope==='bachelor'?state.course.split('.')[0]:'common',item_key:item.id,base_hash:hash};
 }
 async function rpc(request) {
  if (!window.AIWiseBackend) throw Error('Team connection is unavailable. Reload this page.');
  const client=await window.AIWiseBackend.getClient();
  const abort=new AbortController(), timer=setTimeout(()=>abort.abort(),12000);
  try {
   const {data,error}=await client.rpc('workspace_wording',{p_request:request}).abortSignal(abort.signal);
   if(error) {
    if(['PGRST202','42883'].includes(error.code)) throw Error('Team wording setup is not installed yet. Browser recovery remains available.');
    if(error.code==='42501'||error.status===401) throw Error('Sign in through Workspace home with an active team account, then refresh.');
    throw Error(error.message || 'Team save could not be confirmed. Refresh variations before trying again.');
   }
   return data;
  } finally {clearTimeout(timer);}
 }
 api.rpc=rpc;
 const keys=window.AIWiseKeys;
 api.syncAccess=()=>{
  if(!opened || !dialog?.open || busy || !opened.snapshot)return;
  const writable=!keys || !!keys.access(opened.item);
  const recovery=keys?.recovered(opened.item);
  dialog.querySelector('[data-new]').disabled=!writable;
  dialog.querySelectorAll('[data-overwrite]').forEach(b=>b.hidden=!writable || recovery);
  dialog.querySelector('[data-discard]').hidden=!recovery || !!opened.batch;
  dialog.querySelector('[data-access]').textContent=!writable?(opened.batch?'Editing access is required to save. Your browser copy is unchanged.':'Read only. You can still change the star.'):
   recovery?(opened.batch?'Recovered wording can only be saved as a new variation.':'Recovered wording. Save as a new unstarred variation or discard your local change.'):'';
 };
 function message(text,state='') {if(status) {status.dataset.state=state;status.textContent=text;}}
 // Called before local operations replay. Local unsaved wording wins over the team star.
 const byModel=new WeakMap();
 api.cards=model=>byModel.get(model)||[];
 let closed='';
 api.apply=async(state,model,blocks)=>{
  closed='';
  const epoch=++generation, ch=state.chapter, loc=state.language, sc=state.course.split('.')[0];
  state.settled=state.settled.filter(op=>!op.sharedWording);
  const preview=window.AIWiseChapterOptions?.preview(state,model,blocks).catch(()=>[]);
  try {
   const flags=await rpc({action:'capabilities'});
   if(epoch!==generation)return;
   if(flags?.keys===1 && !keys)throw Error('Reload the editor to enable editing keys.');
   keys?.configure(flags?.keys===1);
   // The home page joined later: an earlier installer does not know it, and its Dutch has no approved copy yet.
   closed=ch!=='home'?'':flags?.home!==1?'The home page is not installed on the server yet. Changes stay in this browser.':
    loc==='nl'?'The Dutch home page cannot be shared yet. Edit the English home page.':'';
   if(closed)throw Error(closed);
   const rows=await rpc({action:'page',chapter:ch,locale:loc,scope:sc});
   if(epoch!==generation || state.chapter!==ch || state.language!==loc) return;
   const additions=[], cards=[]; let stale=0;
   for(const item of model.items) {
    if(!eligible(item)) continue;
    const ident=await identity(state,item), row=rows.find(r=>r.item_key===ident.item_key&&r.scope===ident.scope);
    if(!row) continue;
    if(row.base_hash!==ident.base_hash) {stale++;continue;}
    if(row.options.length) cards.push({item,ident,row,source:original(item)});
    const chosen=row.options.find(o=>o.id===row.star);
    if(chosen && chosen.words.length===original(item).length) additions.push({type:'words',chapter:ch,language:loc,who:ident.scope==='common'?'':ident.scope,targets:[item.id],words:chosen.words,sharedWording:true});
   }
   if(epoch!==generation) return;
   byModel.set(model,cards);
   state.settled.push(...additions);
   message(stale?'Some source text changed; those text variations need review.':'Team wording loaded. Local changes take priority; use Refresh team preview to check newer saves.');
  } catch(error) {if(epoch===generation)message(error.message,closed?'':'error');}
  await preview;
 };
 function validContext(ctx) {return ctx && lab.state.model===ctx.model && lab.state.chapter===ctx.identity.chapter && lab.state.language===ctx.identity.locale;}
 api.eligible=eligible;
 // Why the chosen part has no text variations, or '' when it has.
 api.reason=()=>{
  if(closed && lab.state.chapter==='home') return closed;
  if(!lab.hub.picked()) return 'Select a text on the page first.';
  return eligible(lab.hub.picked())?'':'This part has none: it was added, marked or changed for one bachelor in this browser.';
 };
 api.open=()=>open();
 api.saveParts=items=>open({items,index:0,block:lab.hub.wholeOf(lab.hub.picked())});
 async function open(batch=null) {
  if(busy || document.getElementById('lab-frame').hasAttribute('data-loading') || !document.body.hasAttribute('data-recovery-ready')) return;
  const item=batch ? batch.items[batch.index] : lab.hub.picked();
  if(closed && lab.state.chapter==='home') {message(closed);return;}
  if(!eligible(item)) {message('Select an existing text item. Added items and locally changed formatting or scope are not shared yet.');return;}
  const model=lab.state.model, ident=await identity(lab.state,item);
  if(model!==lab.state.model || (batch && (!lab.state.editing || batch.block!==lab.hub.wholeOf(lab.hub.picked())))) return;
  keys?.enter(item);
  opened={item,model,batch,identity:ident,words:[...(item.words || lab.hub.originalWords(item))],snapshot:null};
  dialog.innerHTML='<h2>Text variations</h2><p>Save the selected item’s wording for the team. New variations start without a star. Shared saves are separate from local Undo and are not published.</p><p data-info role="status">Loading…</p><p data-access role="status"></p><p data-local></p><button data-discard hidden>Discard local wording</button><div data-options></div><div class="wording-buttons"><button data-refresh>Refresh variations</button><button data-new disabled>Save current wording as new variation</button><button data-close>Close</button></div>';
  dialog.querySelector('[data-local]').textContent='Current wording · '+opened.words.join(' ');
  if(batch){
   dialog.querySelector('h2').textContent='Save '+item.kind.name+' · '+(batch.index+1)+' of '+batch.items.length;
   dialog.querySelector('h2 + p').textContent='Save a new variation or overwrite one below. The star stays unchanged. Formatting stays in this browser.';
   dialog.querySelector('[data-new]').textContent='Save as new variation';
   dialog.querySelector('[data-close]').textContent=batch.index?'Keep remaining edits locally':'Back to editing';
  }
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
  await refresh(opened);
 }
 function draw(ctx) {
  const rows=ctx.snapshot.options;
  dialog.querySelector('[data-info]').textContent='Loaded '+rows.length+(rows.length===1?' variation. ':' variations. ')+(ctx.identity.scope==='common'?'Common: shared across bachelors in this language.':'For this bachelor and language.')+' Your current wording stays in browser recovery until you save it here.';
  dialog.querySelector('[data-options]').innerHTML='<section><strong>Source wording</strong><button data-star="" '+(!ctx.snapshot.star?'disabled':'')+'>'+(!ctx.snapshot.star?'★ Shown':'☆ Show source')+'</button></section>'+rows.map(o=>'<section><strong>Variation · revision '+o.revision+'</strong><p>'+o.words.map(esc).join('<br>')+'</p><button data-star="'+esc(o.id)+'" '+(ctx.snapshot.star===o.id?'disabled':'')+'>'+(ctx.snapshot.star===o.id?'★ Shown':'☆ Show this option')+'</button><button data-overwrite="'+esc(o.id)+'">Replace with current wording</button></section>').join('');
  if(ctx.batch){
   dialog.querySelector('[data-info]').textContent=(ctx.batch.index ? ctx.batch.index+' saved. ' : '')+
    (ctx.identity.scope==='common'?'All bachelors':'Current bachelor')+' · '+ctx.identity.locale.toUpperCase()+' · '+rows.length+(rows.length===1?' existing variation':' existing variations');
   dialog.querySelector('[data-options] section').remove();
   dialog.querySelectorAll('[data-star]').forEach(button=>button.hidden=true);
   dialog.querySelectorAll('[data-overwrite]').forEach(button=>{
    button.textContent='Overwrite this variation';
    if(ctx.snapshot.star===button.dataset.overwrite)button.closest('section').querySelector('strong').prepend('★ ');
   });
  }
  dialog.querySelector('[data-new]').disabled=true;
 }
 async function refresh(ctx) {
  if(busy || !validContext(ctx)) return;
  busy=true;
  try {ctx.snapshot=await rpc({...ctx.identity,action:'load'});if(opened===ctx && dialog.open) draw(ctx);}
  catch(error){if(opened===ctx)dialog.querySelector('[data-info]').textContent=error.message;}
  finally{busy=false;api.syncAccess();}
 }
 async function write(action,id) {
  const ctx=opened;
  if(busy||!ctx?.snapshot||!validContext(ctx)||!document.body.hasAttribute('data-recovery-ready'))return;
  if(ctx.batch && action!=='save')return;
  const access=action==='save' && keys ? keys.access(ctx.item) : {};
  if(!access || (action==='save' && id && keys?.recovered(ctx.item)))return;
  busy=true;
  dialog.querySelectorAll('button').forEach(b=>b.disabled=true);
  const request={...ctx.identity,...access,action,option_id:id||null,version:ctx.snapshot.version,...(action==='star'?{star_version:ctx.snapshot.star_version}:{}),request_id:crypto.randomUUID(),...(action==='save'?{words:ctx.words}:{})};
  try {
   ctx.snapshot=await rpc(request);
   if(action==='save' && ctx.batch && validContext(ctx) && opened===ctx){
    keys.discard(ctx.item);
    ctx.changed=true;
    if(++ctx.batch.index < ctx.batch.items.length){
     busy=false;
     await open(ctx.batch);
    }else{
     message('Saved to the team. The star is unchanged.');
     dialog.close();
    }
    return;
   }
   if(action==='save' && keys?.installed && validContext(ctx)){
    const wasRecovery=keys.recovered(ctx.item);
    keys.discard(ctx.item);
    if(wasRecovery){ctx.changed=true;dialog.close();return;}
   }
   if(opened===ctx && dialog.open) {draw(ctx);dialog.querySelector('[data-info]').textContent='Saved to the team. Previous revisions are retained. Close to refresh the page; local wording changes still take priority.';ctx.changed=true;}
  } catch(error) {
   if(opened===ctx){ctx.snapshot=null;dialog.querySelector('[data-info]').textContent=error.message+' Your local wording is kept. Refresh variations to confirm the server state before retrying.';}
  } finally {
   busy=false;dialog.querySelectorAll('[data-close],[data-refresh]').forEach(b=>b.disabled=false);api.syncAccess();
  }
 }
 api.start=()=>{
  lab=window.AIWiseLab; if(!lab)return;
  status=document.getElementById('wording-status');dialog=document.getElementById('wording-dialog');
  if(!dialog)return;
  document.getElementById('wording-open').onclick=()=>open();
  document.getElementById('wording-reload').onclick=()=>{if(!busy)lab.hub.reload();};
  dialog.addEventListener('cancel',event=>{if(busy)event.preventDefault();});
  let receipt='';
  lab.on('page',()=>{
   if(receipt){message(receipt+' '+status.textContent);receipt='';}
  });
  dialog.addEventListener('close',()=>{
   const batch=opened?.batch, changed=opened?.changed || batch?.index;
   if(batch?.index){
    receipt='Saved '+batch.index+' of '+batch.items.length+' to the team. The star is unchanged.';
    window.AIWiseWorkspaceRecovery?.flush?.();
   }
   opened=null;
   if(!lab.state.editing)keys?.close();
   if(changed)lab.hub.reload();
  });
  dialog.onclick=event=>{
   const button=event.target.closest('button');if(!button||busy)return;
   if(button.hasAttribute('data-close'))dialog.close();
   else if(button.hasAttribute('data-refresh'))refresh(opened);
   else if(button.hasAttribute('data-discard') && keys?.recovered(opened.item)){keys.discard(opened.item);opened.changed=true;dialog.close();}
   else if(button.hasAttribute('data-new'))write('save',null);
   else if(button.hasAttribute('data-star'))write('star',button.dataset.star);
   else if(button.hasAttribute('data-overwrite'))write('save',button.dataset.overwrite);
  };
  lab.on('loading',()=>{generation++;if(dialog.open&&!busy)dialog.close();});
 };
 window.AIWiseWording=Object.freeze(api);
 document.addEventListener('DOMContentLoaded',api.start,{once:true});
})();
