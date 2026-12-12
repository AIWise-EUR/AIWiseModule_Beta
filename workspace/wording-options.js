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
    throw Error(error.message || 'Team save could not be confirmed. Refresh options before trying again.');
   }
   return data;
  } finally {clearTimeout(timer);}
 }
 function message(text) {if(status) status.textContent=text;}
 // Called before local operations replay. Local unsaved wording wins over the team star.
 api.apply=async(state,model)=>{
  const epoch=++generation, ch=state.chapter, loc=state.language, sc=state.course.split('.')[0];
  state.settled=state.settled.filter(op=>!op.sharedWording);
  try {
   const rows=await rpc({action:'page',chapter:ch,locale:loc,scope:sc});
   if(epoch!==generation || state.chapter!==ch || state.language!==loc) return;
   const additions=[]; let stale=0;
   for(const item of model.items) {
    if(!eligible(item)) continue;
    const ident=await identity(state,item), row=rows.find(r=>r.item_key===ident.item_key&&r.scope===ident.scope);
    if(!row) continue;
    if(row.base_hash!==ident.base_hash) {stale++;continue;}
    const chosen=row.options.find(o=>o.id===row.star);
    if(chosen && chosen.words.length===original(item).length) additions.push({type:'words',chapter:ch,language:loc,who:ident.scope==='common'?'':ident.scope,targets:[item.id],words:chosen.words,sharedWording:true});
   }
   if(epoch!==generation) return;
   state.settled.push(...additions);
   message(stale?'Some source text changed; those team options need reconciliation.':'Team wording loaded. Local changes take priority; use Refresh team wording to check newer saves.');
  } catch(error) {message(error.message);}
 };
 function validContext(ctx) {return ctx && lab.state.model===ctx.model && lab.state.chapter===ctx.identity.chapter && lab.state.language===ctx.identity.locale;}
 async function open() {
  if(busy || document.getElementById('lab-frame').hasAttribute('data-loading') || !document.body.hasAttribute('data-recovery-ready')) return;
  const item=lab.hub.picked();
  if(!eligible(item)) {message('Select an existing text item. Added items and locally changed formatting or scope are not shared yet.');return;}
  const model=lab.state.model, ident=await identity(lab.state,item);
  if(model!==lab.state.model) return;
  opened={item,model,identity:ident,words:[...(item.words || lab.hub.originalWords(item))],snapshot:null};
  dialog.innerHTML='<h2>Team wording options</h2><p>Save the selected item’s wording for the team. New options start without a star. Shared saves are separate from local Undo and are not published.</p><p data-info role="status">Loading…</p><div data-options></div><div class="wording-buttons"><button data-refresh>Refresh options</button><button data-new disabled>Save current wording as new option</button><button data-close>Close</button></div>';
  dialog.showModal(); await refresh(opened);
 }
 function draw(ctx) {
  const rows=ctx.snapshot.options;
  dialog.querySelector('[data-info]').textContent='Loaded '+rows.length+' option(s). '+(ctx.identity.scope==='common'?'Common: shared across bachelors in this language.':'For this bachelor and language.')+' Your current wording stays in browser recovery until you save it here.';
  dialog.querySelector('[data-options]').innerHTML='<section><strong>Source wording</strong><button data-star="" '+(!ctx.snapshot.star?'disabled':'')+'>'+(!ctx.snapshot.star?'★ Shown':'☆ Show source')+'</button></section>'+rows.map(o=>'<section><strong>Option · revision '+o.revision+'</strong><p>'+o.words.map(esc).join('<br>')+'</p><button data-star="'+esc(o.id)+'" '+(ctx.snapshot.star===o.id?'disabled':'')+'>'+(ctx.snapshot.star===o.id?'★ Shown':'☆ Show this option')+'</button><button data-overwrite="'+esc(o.id)+'">Replace with current wording</button></section>').join('');
  dialog.querySelector('[data-new]').disabled=false;
 }
 async function refresh(ctx) {
  if(busy || !validContext(ctx)) return;
  busy=true;
  try {ctx.snapshot=await rpc({...ctx.identity,action:'load'});if(opened===ctx && dialog.open) draw(ctx);}
  catch(error){if(opened===ctx)dialog.querySelector('[data-info]').textContent=error.message;}
  finally{busy=false;}
 }
 async function write(action,id) {
  const ctx=opened;
  if(busy||!ctx?.snapshot||!validContext(ctx)||!document.body.hasAttribute('data-recovery-ready'))return;
  busy=true;
  dialog.querySelectorAll('button').forEach(b=>b.disabled=true);
  const request={...ctx.identity,action,option_id:id||null,version:ctx.snapshot.version,request_id:crypto.randomUUID(),...(action==='save'?{words:ctx.words}:{})};
  try {
   ctx.snapshot=await rpc(request);
   if(opened===ctx && dialog.open) {draw(ctx);dialog.querySelector('[data-info]').textContent='Saved to the team. Previous revisions are retained. Close to refresh the page; local wording changes still take priority.';ctx.changed=true;}
  } catch(error) {
   if(opened===ctx){ctx.snapshot=null;dialog.querySelector('[data-info]').textContent=error.message+' Your local wording is kept. Refresh options to confirm the server state before retrying.';}
  } finally {
   busy=false;dialog.querySelectorAll('[data-close],[data-refresh]').forEach(b=>b.disabled=false);
  }
 }
 api.start=()=>{
  lab=window.AIWiseLab; if(!lab)return;
  status=document.getElementById('wording-status');dialog=document.getElementById('wording-dialog');
  if(!dialog)return;
  document.getElementById('wording-open').onclick=open;
  document.getElementById('wording-reload').onclick=()=>{if(!busy)lab.hub.reload();};
  dialog.addEventListener('cancel',event=>{if(busy)event.preventDefault();});
  dialog.addEventListener('close',()=>{const changed=opened?.changed;opened=null;if(changed)lab.hub.reload();});
  dialog.onclick=event=>{
   const button=event.target.closest('button');if(!button||busy)return;
   if(button.hasAttribute('data-close'))dialog.close();
   else if(button.hasAttribute('data-refresh'))refresh(opened);
   else if(button.hasAttribute('data-new'))write('save',null);
   else if(button.hasAttribute('data-star'))write('star',button.dataset.star);
   else if(button.hasAttribute('data-overwrite'))write('save',button.dataset.overwrite);
  };
  lab.on('loading',()=>{generation++;if(dialog.open&&!busy)dialog.close();});
 };
 window.AIWiseWording=Object.freeze(api);
 document.addEventListener('DOMContentLoaded',api.start,{once:true});
})();
