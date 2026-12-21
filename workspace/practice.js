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
        lab.session.restore(structuredClone(version.sample));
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
  by('show-edits').onclick=()=>{
    open('Practice edits','All changes since you opened or reset this sample.');
    summary();
  };
  by('ai-fill').textContent='Reset practice';
  by('ai-fill').title='Discard all practice versions';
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
    if(!state.model)return;
    const doc=state.model.node.ownerDocument;
    for(const type of ['click','auxclick'])doc.addEventListener(type,e=>{
      if(e.target.closest('a'))e.preventDefault();
    },true);
  });
  addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
})();
