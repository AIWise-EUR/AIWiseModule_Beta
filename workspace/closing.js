(() => {
 'use strict';
 const $=id=>document.getElementById(id), dialog=$('prepare-choices') || document.querySelector('dialog');
 const flow=window.AIWiseReleaseReview;
 const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const area=()=>({scope:$('scope').value,locale:$('locale').value});
 let unified=false, client, registry, overlay=false, admin=false, review, archive=[], mode='fast', index=0, busy=false, entries=[];
 const tell=(message,error=false)=>{$('message').textContent=message;$('message').classList.toggle('error',error);};
 async function rpc(p,wording=false){
  const {data,error}=await client.rpc(wording?'workspace_wording':'workspace_wording_closing',wording?{p_request:p}:{p});
  if(error)throw Error(error.code==='PGRST202'?'Closing setup is not installed yet.':error.code==='42501'?'Sign in through Workspace home with team access.':error.message);
  return data;
 }
 async function run(task){
  if(busy)return;busy=true;
  document.querySelector('main').inert=true;
  try{await task();}catch(e){tell(e.message,true);window.scrollTo(0,0);}
  finally{busy=false;document.querySelector('main').inert=false;}
 }
 function reset(isArchive){
  flow?.reset();
  $('filters').hidden=isArchive;$('pending').hidden=$('controls').hidden=$('frames').hidden=true;
  $('layout').className='';$('frames').replaceChildren();$('list').replaceChildren();
  $('title').textContent=isArchive?'Publication archive':'Release overview';
  $('archive').setAttribute('aria-pressed',isArchive);$('review').setAttribute('aria-pressed',!isArchive);
  entries=[];index=0;review=null;
 }
 async function source(ch,sc,loc){
  const course=registry.courses.find(c=>c.bachelor===sc);
  if(!course)throw Error('This bachelor has no course in the registry.');
  const frame=document.createElement('iframe');frame.title=ch.toUpperCase()+' publication preview';frame.dataset.chapter=ch;
  const loaded=new Promise((resolve,reject)=>{frame.onload=resolve;frame.onerror=()=>reject(Error('Source page unavailable'));});
  frame.src='../common/'+(AIWiseLabGroups.PAGES[ch]?.file||'aiwise-'+ch+'-final.html')+'?fixed=1&course='+encodeURIComponent(sc+'.'+course.id)+'&lang='+loc;
  $('frames').append(frame);await loaded;
  const win=frame.contentWindow,doc=frame.contentDocument;
  await Promise.all([win.AIWiseCommonReady,win.AIWiseCourseReady]);
  const model=AIWiseLabGroups.page(doc,win.AIWiseCommonContent.catalog(doc,ch),ch);
  const map=new Map();
  for(const piece of model.pieces)for(const item of piece.items){
   const id=item.slot || item.path+'#'+item.keys[0];
   const fields=item.slot?(piece.renderer==='prompt-example'?['bad','good']:['']):item.keys;
   const node=item.node;
   const block=piece.path || model.pieces.find(p=>p.path && p.node.contains(node))?.path || item.slot;
   map.set(id,{fields,node,frame,block,render(values){
    if(item.slot){
     if(fields.length===1)node.textContent=values[0];
     else fields.forEach((f,i)=>{const el=node.querySelector('.ex-'+f);if(el)el.textContent=values[i];});
    }else item.texts.forEach((n,i)=>{n.nodeValue=item.values[i].match(/^\s*/)[0]+values[i].trim()+item.values[i].match(/\s*$/)[0];});
   }});
  }
  return map;
 }
 function values(rows,it,fields){
  const row=rows.find(x=>x.course===it.scope && x.chapter===it.chapter && x.locale===it.locale);
  const slot=row?.slots[it.item_key.split('#')[0]];
  const result=fields.map(key=>key?slot?.[key]:slot);
  return result.every(v=>typeof v==='string')?result:null;
 }
 const same=(a,b)=>JSON.stringify(a?.map(v=>v.trim()))===JSON.stringify(b?.map(v=>v.trim()));
 const text=words=>words?.join('\n')??'Not on this version';
 async function entry(it,map,base,live){
  const view=map.get(it.item_key);
  if(!view)throw Error('Item missing from current module · '+it.item_key);
  const fields=view.fields,beta=values(base,it,fields),student=values(live,it,fields);
  if(!beta || beta.length!==it.options[0]?.words.length)throw Error('Source fields changed · '+it.item_key);
  const keys=it.scope==='common'?fields:fields.length===1?['Text']:[];
  const bytes=new TextEncoder().encode(JSON.stringify([it.item_key,keys,beta.map(s=>fields[0]==='bad'?s:s.trim())]));
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
  const options=[{id:'base',label:'Current Beta',words:beta},...(student?[{id:'live',label:'Student site',words:student}]:[]),
   ...it.options.map((o,i)=>({...o,label:(it.star===o.id?'★ ':'')+'Option '+(i+1)+' · revision '+o.revision}))];
  return {it,view,fields,student,hash,options,choice:it.star||'base',stale:hash!==it.base_hash};
 }
 const picked=e=>e.options.find(o=>o.id===e.choice);
 const changed=e=>e.stale || !same(picked(e).words,e.student);
 const label=e=>e.it.chapter.toUpperCase()+' · '+(e.it.scope==='common'?'All bachelors':e.it.scope)+' · '+text(e.options[0].words).slice(0,70);
 function card(e){
  return '<article><h2>'+esc(label(e))+'</h2>'+(e.stale?'<p>Source changed. Reconcile this item before publication.</p>':'')+
   (!e.student?'<p>No matching student text.</p>':'')+e.options.map(o=>'<label><input type="radio" name="item-'+e.it.id+'" data-item="'+e.it.id+'" value="'+esc(o.id)+'" '+(o.id===e.choice?'checked':'')+'> <strong>'+esc(o.label)+'</strong><p>'+esc(text(o.words))+'</p></label>').join('')+'</article>';
 }
 function draw(){
  const diff=entries.filter(changed),full=mode==='full';
  const visible=mode==='all'?entries:diff;
  for(const id of ['fast','all','full'])$(id).setAttribute('aria-pressed',id===mode);
  $('prev').hidden=$('next').hidden=!full;
  $('prev').disabled=$('next').disabled=!diff.length;
  $('layout').className=full?'split':'';$('frames').hidden=!full || !diff.length;
  index=Math.max(0,Math.min(index,diff.length-1));
  const focus=diff[index];
  $('counter').textContent=(full && focus?(index+1)+' / ':'')+diff.length+' changed';
  $('stage').disabled=!overlay || !!review.pending || !entries.length || entries.some(e=>e.stale);
  $('list').innerHTML=(full && focus?[focus]:visible).map(card).join('') || '<article>No changed wording here. Choose All options to review unstarred alternatives.</article>';
  for(const e of entries){
   e.view.render(picked(e).words);
   e.view.node.style.outline=changed(e)?'3px solid #bd862f':'';
   e.view.node.style.outlineOffset='4px';
  }
  if(full && focus){
   for(const frame of $('frames').children)frame.hidden=frame!==focus.view.frame;
   const n=focus.view.node;
   for(const group of n.ownerDocument.querySelectorAll('[aria-controls]')){
    const target=n.ownerDocument.getElementById(group.getAttribute('aria-controls'));
    if(target?.contains(n) && !n.getClientRects().length && group.tagName==='BUTTON')group.click();
   }
   for(let p=n;p;p=p.parentElement){if(p.tagName==='DETAILS')p.open=true;if(p.hidden)p.hidden=false;}
   const win=focus.view.frame.contentWindow;
   win.scrollTo({top:win.scrollY+n.getBoundingClientRect().top-win.innerHeight/3,behavior:'smooth'});
  }
 }
 async function load(){
  const old=review,prior=entries;reset(false);tell('Checking saved options and student wording…');
  const args=area();review=await rpc({...args,action:'review'});
  review.area=args.scope;
  review.unified=unified && !review.pending;
  if(review.pending){
   const scopeName=registry.bachelors.find(b=>b.id===review.pending_scope)?.name || review.pending_scope;
   $('pending').hidden=false;
   $('pending').innerHTML='<h2>Awaiting final approval · '+esc(scopeName)+' · '+esc(review.pending_locale.toUpperCase())+'</h2>'+
    (review.pending_stale?'<p>Team edits or Beta content changed. Cancel the prepared choices and review again.</p>':flow?'':'<a class="primary" href="./#beta/current?publish=1">Review and publish to students →</a>')+
    '<button id="cancel">Cancel prepared choices</button><details><summary>Prepared choices</summary><pre></pre></details>';
   $('pending').querySelector('pre').textContent=review.pending_summary;
   $('cancel').onclick=()=>run(async()=>{await rpc({...area(),action:'cancel',pending:review.pending});await load();});
  }
  await flow?.show(client,registry,review,args,overlay);
  if(review.unified)return tell('Submit starred changes from the editor. Only approved requests enter final review.');
  // After staging the editable list would show the current stars, even when
  // the administrator picked a different option. Only show the frozen copy.
  if (review.pending) {
   tell('Preview shows the prepared version. Cancel the prepared choices to change the wording.');
   return;
  }
  const maps={};
  await Promise.all([...new Set(review.items.map(i=>i.chapter))].map(async ch=>{maps[ch]=await source(ch,args.scope,args.locale);}));
  entries=await Promise.all(review.items.map(it=>entry({...it,locale:args.locale},maps[it.chapter],review.base,review.live)));
  const updated=entries.filter(e=>!prior.some(p=>p.it.id===e.it.id && p.it.version===e.it.version && p.it.star_version===e.it.star_version));
  if(old && prior.length && old.area===args.scope && prior[0].it.locale===args.locale){
   for(const e of entries){const p=prior.find(x=>x.it.id===e.it.id && x.it.version===e.it.version && x.it.star_version===e.it.star_version);if(p && e.options.some(o=>o.id===p.choice))e.choice=p.choice;}
   if(old.fingerprint!==review.fingerprint){
    mode='all';
    tell('Review refreshed. Check the latest Beta content and wording before continuing. '+updated.map(label).join(' · '));
   }else tell('Review refreshed. Your current wording choices are unchanged.');
  }else tell('Common changes apply to all bachelors in this language. Stars are the initial choices. Local drafts are excluded.');
  $('controls').hidden=false;draw();
  if(!overlay)tell('Closing setup needs attention. Check Setup status before preparing a release.',true);
 }
 $('list').onchange=event=>{
  const input=event.target,e=entries.find(e=>String(e.it.id)===input.dataset.item);
  if(e){e.choice=input.value;draw();}
 };
 for(const id of ['fast','all','full'])$(id).onclick=()=>{mode=id;index=0;draw();};
 for(const [id,step] of [['prev',-1],['next',1]])$(id).onclick=()=>{const count=entries.filter(changed).length;index=(index+step+count)%count;draw();};
 $('stage').onclick=()=>run(async()=>{
  const fresh=await rpc({...area(),action:'review'});
  if(fresh.fingerprint!==review.fingerprint){await load();return;}
  $('summary').innerHTML=entries.map(e=>'<p><strong>'+esc(label(e))+' · '+esc(picked(e).label)+'</strong>\n'+esc(text(picked(e).words))+'</p>').join('');
  dialog.showModal();
 });
 $('back').onclick=()=>dialog.close();
 $('confirm').onclick=()=>run(async()=>{
  dialog.close();
  const choices=Object.fromEntries(entries.map(e=>[e.it.id,{choice:e.choice,fields:e.fields}]));
  await rpc({...area(),action:'stage',choices,fingerprint:review.fingerprint});
  review=null;
  await load();
 });
 async function showArchive(){
  reset(true);tell('Loading published choices…');archive=await rpc({action:'archive'});
  tell(archive.length?'Restoring creates a new unstarred option. Published copies stay unchanged.':'No wording closings have been approved yet.');
  $('list').innerHTML=archive.map((v,n)=>'<details><summary>V'+esc(v.version)+' · '+esc(v.scope)+' · '+esc(v.locale)+' · '+esc(new Date(v.date).toLocaleDateString())+' · '+esc(v.deployment==='success'?'Live':v.status+' / '+v.deployment)+'</summary>'+
   '<p>'+esc(v.summary)+'</p>'+v.items.map((it,i)=>'<article><h2>'+esc(it.item_key)+' · '+esc(it.scope)+'</h2><small>Chosen · '+esc(({base:'Current Beta',live:'Student site'})[v.choices[it.id].choice] || 'Option '+(1+it.options.findIndex(o=>o.id===v.choices[it.id].choice)))+'</small>'+
    it.options.map((o,j)=>'<p><strong>'+(v.choices[it.id].choice===o.id?'Published choice · ':'')+'Option '+(j+1)+' · revision '+o.revision+'</strong>\n'+esc(text(o.words))+'</p>'+
     (admin?'<button data-restore="'+n+','+i+','+j+'">Restore as new option</button>':'')).join('')+'</article>').join('')+'</details>').join('');
 }
 $('list').onclick=e=>{
  const ref=e.target.dataset.restore;if(!ref)return;
  run(async()=>{
   const [n,i,j]=ref.split(',').map(Number),v=archive[n],it=v.items[i],option=it.options[j];
   const info=await rpc({action:'review',scope:v.scope,locale:v.locale});
   $('frames').replaceChildren();
   const map=await source(it.chapter,v.scope,v.locale);
   const item=await entry({...it,locale:v.locale},map,info.base,info.live);
   if(JSON.stringify(item.fields)!==JSON.stringify(v.choices[it.id].fields))throw Error('Fields changed. Restore requires review.');

   const block=it.scope==='common'?it.item_key.split('#')[0]:item.view.block;
   const key={chapter:it.chapter,scope:it.scope,locale:v.locale,item_key:it.item_key,block,base_hash:item.hash};
   const lock=await rpc({...key,action:'acquire'},true);
   if(!lock.mine)throw Error('This block is being edited. Try again when it is free.');
   try{
    const row=await rpc({...key,action:'load'},true);
    await rpc({action:'restore',archive:v.id,item:it.id,option:option.id,locale:v.locale,base_hash:item.hash,lease:lock.lease,version:row.version,request_id:crypto.randomUUID()});
    tell('Restored as a new unstarred option. Refresh team preview in the editor.');e.target.disabled=true;
   }finally{await rpc({...key,action:'release',lease:lock.lease},true);}
  });
 };
 // Refresh after returning from an approval or a chapter form without losing
 // unchanged wording selections. Avoid disrupting a confirmation in progress.
 const returned=()=>{
  if(admin && review && !busy && !document.hidden && !document.querySelector('dialog[open]'))run(load);
 };
 document.addEventListener('visibilitychange',returned);
 $('field-dialog')?.addEventListener('close',returned);
 $('archive').onclick=()=>run(showArchive);
 for(const id of ['reload','review'])$(id).onclick=()=>run(load);
 for(const id of ['scope','locale'])$(id).onchange=()=>run(load);
 run(async()=>{
  client=await AIWiseBackend.getClient();
  const status=await rpc({action:'status'});admin=status.admin;
  if(admin){
   try {unified=(await client.rpc('workspace_editor_review',{p:{action:'status'}})).data?.editor_review===1;}
   catch { /* Older installations keep their existing review flow. */ }
  }
  overlay=status.overlay===true;
  registry=await (await fetch('../common/courses/registry.json')).json();
  for(const b of registry.bachelors)$('scope').add(new Option(b.name,b.id));
  flow?.initialize(registry);
  $('review').hidden=!admin;
  if(admin)await load();else await showArchive();
 });
})();
