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
      done('save');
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
        done('restore');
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
    if(showing){follow();done('show')}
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
      done('review');
      open('Tutorial complete','Nothing was published. Continue editing or exit to discard the sample.');
      primary('Continue editing',()=>dialog.close());
    });
  };
  function discard(exit){
    open(exit?'Exit tutorial?':'Reset tutorial?','All sample edits and practice versions will be discarded. Your project stays unchanged.');
    primary(exit?'Exit tutorial':'Reset sample',()=>{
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
  /* The guide. For each thing the editor does: what to press, what comes of it, and a try
     on the sample (owner, 2026-12-21). A ring marks the next thing to press. Nothing is stored. */
  const guide=by('practice-guide'), reopen=by('practice-guide-open'), ring=document.createElement('div');
  ring.className='practice-ring';
  ring.hidden=true;
  document.body.append(ring);
  const inFrame=selector=>frame.contentDocument?.querySelector(selector);
  const seen=el=>el?.getBoundingClientRect().width?el:null;
  const expanded=selector=>document.querySelector(selector)?.getAttribute('aria-expanded')==='true';
  const act=name=>seen(document.querySelector('.lab-actions [data-act="'+name+'"][data-level="unit"]:enabled'));
  const card=()=>inFrame('.fn-card:not([data-lab-off]):not([data-lab-off] *)');
  const sampleTitle=()=>card()?.querySelector('.fn-card-title')||inFrame('h2[data-lab-item]');
  const manage=name=>!hub.picked()?card():expanded('.lab-tools [data-actions]')?act(name):seen(document.querySelector('.lab-tools [data-actions]'));
  const box=(text,kind='')=>'<span class="pg-box '+kind+'">'+text+'</span>';
  const line=(...boxes)=>'<span class="pg-row">'+boxes.join('')+'</span>';
  const steps=[
    {key:'words',title:'Change the wording',how:['Press “Try it on the sample” or double-click the highlighted title.','Type a new title, such as “Ask first”.','Press Esc or × to close.'],
      target:()=>state.editing?null:sampleTitle(),
      example:[line(box('Start with a question','is-wide')),line(box('Ask first','is-wide is-new'))]},
    {key:'undo',title:'Undo a change',how:['Press ↶ in the controls.','↷ brings the change back.'],
      target:()=>by('lab-undo'),
      example:[line(box('Ask first','is-wide')),line(box('Start with a question','is-wide is-new'))]},
    {key:'add',title:'Add a card',how:['Select a card.','Press Add.','Press “Add another card after it”.'],
      target:()=>!hub.picked()?card():expanded('#pad-add')?act('copy'):by('pad-add'),
      example:[line(box('1'),box('2'),box('3')),line(box('1'),box('2'),box('3'),box('New','is-new'))]},
    {key:'move',title:'Move a card',how:['Select a card.','Press Card in the controls.','Press “Move later” or “Move earlier”.'],
      target:()=>manage('later')||manage('earlier'),
      example:[line(box('1'),box('2'),box('3')),line(box('2'),box('1','is-new'),box('3'))]},
    {key:'off',title:'Hide or delete a card',how:['Select a card.','Press Card in the controls.','Press “Hide”. “Delete” asks first.'],
      target:()=>manage('hide'),
      example:[line(box('1'),box('2'),box('3')),line(box('1'),box('2','is-off'),box('3'))]},
    {key:'show',title:'See what you changed',how:['Press Show edits.','Press it again to switch it off.'],
      target:()=>toggle,
      example:[line(box('Ask first<i>reworded</i>','is-wide is-marked'))]},
    {key:'save',title:'Save a version for the team',how:['Press Team save.','Press “Save practice version”.'],
      target:()=>by('save'),
      example:[line(box('Practice saved','is-status'))]},
    {key:'restore',title:'Go back to a saved version',how:['Press Versions.','Press Page layout.','Press “Restore Version 1”. Save a version first if there is none.'],
      target:()=>seen(by('layout-open'))||by('pad-versions'),
      example:[line(box('Restored Version 1','is-status'))]},
    {key:'review',title:'Send for final review',how:['Press Final review.','Press “Simulate approval”.'],
      target:()=>by('review'),
      example:[line(box('Tutorial complete','is-status'))]}
  ];
  const finished=new Set();
  let at=0, guiding=true;
  const stepHint=()=>state.editing&&steps[at].key==='words'?'Type in the selected field.':'';
  function mark(){
    const ok=finished.has(steps[at].key), last=at===steps.length-1;
    const start=guide.querySelector('#pg-try');
    const ready=!!state.model&&!frame.hasAttribute('data-loading');
    if(start){
      start.disabled=!ready;
      start.textContent=!ready?'Loading sample…':'Try it on the sample';
      guide.querySelector('.pg-example').disabled=start.disabled;
    }
    guide.querySelector('.pg-state').textContent=ok?(last?'Done. That was the last one.':'Done.'):
      stepHint();
    guide.querySelector('.pg-state').classList.toggle('is-done',ok);
    guide.querySelector('#pg-next').classList.toggle('primary',ok&&!last);
  }
  function paint(){
    const step=steps[at];
    guide.hidden=!guiding;
    reopen.hidden=guiding;
    const example=step.example.map((html,i)=>'<span class="pg-caption">'+(step.example.length>1?i?'After':'Before':'Result')+'</span>'+html).join('');
    guide.innerHTML='<button type="button" id="pg-hide" aria-label="Hide guide">×</button>'
      +'<p class="pg-count">'+(at+1)+' of '+steps.length+'</p><h2>'+step.title+'</h2>'
      +'<ol>'+step.how.map(text=>'<li>'+text+'</li>').join('')+'</ol>'
      +'<button type="button" id="pg-try" class="primary">Try it on the sample</button>'
      +'<button type="button" class="pg-example" aria-label="Try: '+step.title+'">'+example+'</button>'
      +'<p class="pg-state" role="status"></p>'
      +'<div class="pg-nav"><button type="button" id="pg-back"'+(at?'':' disabled')+'>Back</button>'
      +'<button type="button" id="pg-next"'+(at<steps.length-1?'':' disabled')+'>Next</button></div>';
    mark();
  }
  // A step counts when it is done while it is the one shown.
  function done(key){
    if(steps[at].key!==key||finished.has(key))return;
    finished.add(key);
    mark();
  }
  // Open the same real input as a double-click. Keep focus in the user's
  // click handler so a touch keyboard can open without a second tap.
  function hint(text){
    guide.querySelector('.pg-state').textContent=text;
  }
  function tryTitle(){
    const node=sampleTitle();
    const item=hub.items().find(part=>part.node===node);
    if(!item)return hint('Reset the sample to bring the titles back.');
    node.scrollIntoView({block:'center',behavior:'instant'});
    if(!state.editing||hub.picked()!==item)hub.select(item.index,true);
    const input=state.box.querySelector('[data-current] textarea');
    input?.focus({preventScroll:true});
    input?.select();
  }
  // Both entry points use the existing editor commands. Destructive actions
  // and team simulations always stop at the menu or confirmation.
  function tryStep(){
    if(!state.model||frame.hasAttribute('data-loading'))return;
    const key=steps[at].key;
    if(lab.actions.open)lab.actions.toggle(false);
    if(state.mode!=='edit')lab.setMode('edit');
    if(key==='words')return tryTitle();
    if(state.editing)hub.close(false);
    if(key==='undo'){
      if(by('lab-undo').disabled)return hint('Make a change first. Go back to edit a title.');
      return by('lab-undo').click();
    }
    if(key==='restore')return history();
    if(key==='save'||key==='review')return by(key).click();
    if(key==='show')return toggle.click();
    const current=hub.picked()?.node.closest('.fn-card');
    const target=current&&!current.closest('[data-lab-off]')?current:card();
    const item=target&&hub.items().find(part=>target.contains(part.node)&&part.node.getBoundingClientRect().width);
    if(!item)return hint('No visible cards. Undo the last change or reset the sample.');
    target.scrollIntoView({block:'center',behavior:'instant'});
    hub.select(item.index);
    const opener=key==='add'?by('pad-add'):document.querySelector('.lab-tools [data-actions]');
    opener?.click();
    const unit=document.querySelector('#lab-actions [data-target="unit"]');
    if(!unit)return hint('You need two cards. Undo the last change or reset the sample.');
    unit.click();
    const action=key==='add'?act('copy'):key==='off'?act('hide'):act('later')||act('earlier');
    if(action)action.focus({preventScroll:true});
    else hint('Undo the last change or reset the sample to try again.');
  }
  for(const event of ['loading','page','select'])lab.on(event,mark);
  guide.onclick=e=>{
    const id=e.target.closest('button')?.id;
    if(id==='pg-try'||e.target.closest('button.pg-example')){tryStep();return}
    if(id==='pg-hide'){guiding=false;paint();reopen.focus()}
    else if(id==='pg-back'||id==='pg-next'){if(lab.actions.open)lab.actions.toggle(false);at+=id==='pg-next'?1:-1;paint();guide.querySelector('#'+id).focus()}
  };
  reopen.onclick=()=>{guiding=true;paint();guide.querySelector('#pg-hide').focus()};
  by('lab-undo').addEventListener('click',()=>done('undo'));
  // What was just done is read from the list of operations: one more of a type, or the same one typed again.
  let before={};
  lab.on('edits',()=>{
    const now={};
    for(const type of ['words','add','move','off'])now[type]=state.ops.filter(op=>op.type===type);
    for(const type in now)if(now[type].length>=(before[type]||[]).length&&JSON.stringify(now[type])!==JSON.stringify(before[type]||[]))done(type);
    before=structuredClone(now);
  });
  let pointed;
  (function point(){
    requestAnimationFrame(point);
    const step=steps[at], el=guiding&&state.model&&!dialog.open&&!finished.has(step.key)?step.target():null;
    // A new thing to press is brought into view once: a card further down, a button the controls have scrolled away.
    if(el!==pointed){
      pointed=el;
      el?.scrollIntoView({block:el.ownerDocument===document?'nearest':'center',inline:'nearest',behavior:'instant'});
    }
    const r=el?.getBoundingClientRect(), inside=el&&el.ownerDocument!==document, f=inside?frame.getBoundingClientRect():{left:0,top:0};
    const covered=r?.width&&!inside&&!el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
    ring.hidden=!r?.width||covered||(inside&&(r.bottom<0||r.top>f.height));
    if(!ring.hidden)Object.assign(ring.style,{left:f.left+r.left+'px',top:f.top+r.top+'px',width:r.width+'px',height:r.height+'px'});
  })();
  paint();
  addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
})();
