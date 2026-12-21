// No team client, authentication, recovery or persistence. All snapshots belong to this document.
(() => {
  'use strict';
  const lab=window.AIWiseLab, {state,hub}=lab;
  const by=id=>document.getElementById(id);
  const dialog=by('practice-dialog'), entries=by('entries'), status=by('status-open');
  const versions=[];
  function open(title,note){
    by('heading').textContent=title;
    by('note').textContent=note;
    entries.replaceChildren();
    if(!dialog.open)dialog.showModal();
  }
  function row(text,action){
    const el=document.createElement(action?'button':'p');
    el.textContent=text;
    if(action)el.onclick=action;
    entries.append(el);
    return el;
  }
  function primary(title,action){row(title,action).className='primary'}
  by('dismiss').onclick=()=>dialog.close();
  by('lab-course').disabled=true;
  by('lab-course').title='One sample course';
  by('lab-map-open').onclick=()=>{
    if(!state.model)return;
    open('Sample lesson','Jump to a section in this practice page.');
    for(const section of state.model.sections)row(section.title,()=>{
      dialog.close();
      section.node.scrollIntoView();
    });
  };
  function summary(){
    for(const change of lab.changes())row(change.what.join(', ')+' · '+change.place.label);
    if(!lab.changes().length)row('No changes yet. Double-click a title to begin.');
  }
  function save(){
    open('Simulate team save','This version stays in this tab only. No teammates will see it.');
    summary();
    primary('Save practice version',()=>{
      const text=new Map(hub.items().map(item=>[item.id,item.node.textContent]));
      versions.unshift({sample:lab.session.capture(),text,number:versions.length+1});
      status.textContent='Practice saved';
      dialog.close();
    });
  }
  by('save').onclick=save;
  function history(item){
    open(item?'Selected text':'Page layout',item?'Compare this part with practice saves.':'Restore a practice save, including its text and layout. This replaces your current sample edits.');
    if(item)row('Now · '+item.node.textContent);
    for(const version of versions){
      const label='Version '+version.number;
      if(item)row(label+' · '+(version.text.get(item.id)??'Not in this version'));
      else row('Restore '+label,()=>{
        dialog.close();
        hub.close(false);
        lab.session.restore(structuredClone(version.sample),true);
        hub.reload();
        status.textContent='Restored '+label;
      });
    }
    if(!versions.length)row('No practice saves yet.');
    primary('Team save',save);
  }
  // The shared pad asks this adapter for text comparison. Never load wording-options.js here.
  window.AIWiseWording={reason:()=>'',apply:()=>{},open:()=>history(hub.picked())};
  by('layout-open').disabled=false;
  by('layout-open').onclick=()=>history();
  // Show edits is a switch here too: it outlines what changed in this sample, on the page.
  const toggle=by('show-edits'), frame=by('lab-frame'), layer=document.createElement('div');
  layer.className='versions';
  layer.hidden=true;
  document.body.append(layer);
  let showing=false, marks=new Map(), tick;
  function draw(){
    layer.replaceChildren();
    marks=new Map();
    if(!showing||!state.model)return;
    for(const change of lab.changes()){
      const item=hub.items().find(each=>each.id===change.place.item);
      if(!item)continue;
      const node=change.what.includes('added')?item.node.closest('[data-lab-added]')||item.node
        :change.what.includes('moved')?lab.actions.unitOf(item.node)||item.node:item.node;
      if(!marks.has(node)){
        const mark=document.createElement('div');
        mark.className='version-mark';
        mark.append(Object.assign(document.createElement('span'),{className:'version-badge'}));
        marks.set(node,mark);
        layer.append(mark);
      }
      const badge=marks.get(node).firstChild;
      badge.textContent=[...new Set([...badge.textContent.split(', ').filter(Boolean),...change.what])].join(', ');
    }
    if(!marks.size)layer.append(Object.assign(document.createElement('span'),{className:'version-note',textContent:'No edits yet'}));
  }
  // The frame scrolls on its own, so the outlines follow it frame by frame.
  function follow(){
    tick=requestAnimationFrame(follow);
    layer.hidden=!!state.editing||!state.model;
    if(layer.hidden)return;
    const rect=frame.getBoundingClientRect();
    Object.assign(layer.style,{left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',height:rect.height+'px'});
    for(const [node,mark] of marks){
      const r=node.getBoundingClientRect();
      mark.hidden=!node.isConnected||!r.width||r.bottom<0||r.top>rect.height;
      if(!mark.hidden)Object.assign(mark.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});
    }
  }
  function show(on){
    showing=on&&state.mode==='edit';
    toggle.setAttribute('aria-checked',String(showing));
    cancelAnimationFrame(tick);
    layer.hidden=true;
    draw();
    if(showing)follow();
  }
  toggle.onclick=()=>show(!showing);
  toggle.title='Outline what you changed in this sample';
  lab.on('mode',()=>{if(state.mode!=='edit')show(false)});
  for(const event of ['edits','structure'])lab.on(event,draw);
  by('ai-fill').onclick=()=>by('reset').click();
  by('review').onclick=()=>{
    open('Final review','Review the current sample. Approval is simulated and publishes nothing.');
    summary();
    if(lab.changes().length)primary('Simulate approval',()=>{
      open('Practice complete','Nothing was published. Continue editing or exit to discard the sample.');
      primary('Continue editing',()=>dialog.close());
    });
  };
  function discard(exit){
    open(exit?'Exit practice?':'Reset practice?','All sample edits and practice versions will be discarded. Your project stays unchanged.');
    primary(exit?'Exit practice':'Reset sample',()=>{
      if(!exit)return location.reload();
      // The app normally opens in a new tab. Direct visits may disallow window.close().
      window.close();
      location.replace('practice-ended.html');
    });
    row('Cancel',()=>dialog.close());
  }
  by('reset').onclick=()=>discard(false);
  by('exit').onclick=()=>discard(true);
  lab.on('edits',()=>{status.textContent='Practice edits'});
  lab.on('page',()=>{
    draw();
    if(!state.model)return;
    const doc=state.model.node.ownerDocument;
    for(const type of ['click','auxclick'])doc.addEventListener(type,e=>{
      if(e.target.closest('a'))e.preventDefault();
    },true);
  });
  addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
})();
