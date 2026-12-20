// Compare saved team versions outside the editable DOM. Only a star writes to the team.
(() => {
  'use strict';
  const lab=window.AIWiseLab, wording=window.AIWiseWording, layouts=window.AIWiseLayouts;
  const toggle=document.querySelector('#show-edits'), frame=document.querySelector('#lab-frame');
  if (!lab || !wording?.cards || !layouts?.compare) { toggle.hidden=true; return; }
  const {state,hub}=lab;
  const element=(tag,cls,text)=>{
    const node=document.createElement(tag);
    node.className=cls;
    if (text!==undefined) node.textContent=text;
    return node;
  };
  function button(cls,text,label,action) {
    const b=element('button',cls,text);
    b.type='button';
    b.title=label;
    b.setAttribute('aria-label',label);
    b.onclick=action;
    return b;
  }
  const layer=element('div','versions');
  document.body.append(layer);
  let enabled=false, generation=0, tick, opened, boxes=[], comparing=false, waiting=false, saving=false;
  const original={id:null,name:'Original'};
  const controls='.lab-banner, #lab-dock > :not(#edit-options,.pad-strip), .pad-strip > :not(#edit-options), #pad-versions, #pad-more, #layout-open, #ai-fill, .lab-side, .lab-actions';
  let locked=[];
  function lockPage(lock) {
    if (lock) {
      boxes.forEach(({mark})=>mark.hidden=true);
      locked=[...document.querySelectorAll(controls)].filter(n=>!n.inert);
      locked.forEach(n=>n.inert=true);
    } else {
      locked.forEach(n=>n.inert=false);
      locked=[];
    }
  }
  function clear() {
    generation++;
    cancelAnimationFrame(tick);
    layer.replaceChildren();
    boxes=[];
    opened=null;
  }
  function close(refresh=false) {
    if (!opened) return;
    const {panel,anchor}=opened;
    opened=null;
    panel.remove();
    anchor.hidden=false;
    anchor.focus({preventScroll:true});
    if (comparing) {
      comparing=false;
      lockPage(false);
      layouts.compare(null,refresh);
    } else if (refresh) hub.reload();
  }
  function switchOn(on) {
    enabled=on;
    toggle.setAttribute('aria-checked',String(on));
    if (!on) { close(); clear(); }
    else start();
  }
  toggle.onclick=()=>switchOn(!enabled);
  lab.on('mode',()=>{if (state.mode!=='edit') switchOn(false);});
  lab.on('loading',()=>{
    if (!comparing) clear();
    else { waiting=true; opened.paint(); }
  });
  lab.on('page',()=>{
    if (comparing) {
      waiting=false;
      if (state.model) frame.contentDocument.body.inert=true;
      opened.paint();
      return;
    }
    if (enabled) start();
  });
  for (const id of ['layout-dialog','wording-dialog']) {
    document.getElementById(id).addEventListener('close',()=>{
      if (enabled && !comparing && state.model) start();
    });
  }
  function start() {
    clear();
    if (!state.model || frame.hasAttribute('data-loading')) return;
    const epoch=generation;
    for (const entry of wording.cards(state.model)) {
      const {item,row,source}=entry;
      const mark=element('div','version-mark');
      const anchor=button('version-badge',(row.star?'★ ':'◫ ')+row.options.length,
        'Compare wording · '+source.join(' ').slice(0,70),()=>open({anchor,mark,entry,row,options:[{...original,words:source},...row.options]}));
      mark.append(anchor);
      layer.append(mark);
      boxes.push({mark,item});
    }
    const context={chapter:state.chapter,locale:state.language};
    const note=element('span','version-note','Checking variations…');
    note.setAttribute('role','status');
    layer.append(note);
    window.AIWiseChapterOptions.request({...context,action:'load'}).then(row=>{
      if (epoch!==generation) return;
      const options=(row.options||[]).filter(layouts.matches);
      if (!options.length) {
        note.textContent=row.options?.length?'Earlier source · see Versions · Page layout':boxes.length?'':'No page variations yet';
        return;
      }
      const anchor=button('version-badge version-page','Page layout · '+options.length+'  ›','Compare layouts for this whole page',
        ()=>open({anchor,context,row,options:[original,...options]}));
      note.replaceWith(anchor);
    }).catch(err=>{if (epoch===generation) note.textContent=err.message;});
    position();
  }
  // The frame scrolls independently. Keep controls outside its text and recovery model.
  function position() {
    tick=requestAnimationFrame(position);
    layer.hidden=!!state.editing || (!comparing && !state.model);
    if (layer.hidden) return;
    if (comparing && waiting && !document.body.hasAttribute('data-recovery-ready')) {
      lockPage(false);
      comparing=waiting=false;
      toggle.disabled=false;
      switchOn(false);
      return;
    }
    const rect=frame.getBoundingClientRect();
    Object.assign(layer.style,{left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',height:rect.height+'px'});
    if (comparing) return;
    const bounds=boxes.map(({item})=>item.node.getBoundingClientRect());
    for (const [i,{mark,item}] of boxes.entries()) {
      const r=bounds[i];
      mark.hidden= !r.width || !r.height || r.bottom<0 || r.top>rect.height || item.node.checkVisibility?.({visibilityProperty:true})===false;
      if (mark.hidden) continue;
      Object.assign(mark.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});
    }
    placeCard(rect);
  }
  function placeCard(rect) {
    if (opened?.mark) {
      const {panel,mark}=opened;
      if (mark.hidden) { close(); return; }
      const x=Math.max(6,Math.min(mark.offsetLeft,rect.width-panel.offsetWidth-6));
      const y=Math.max(6,Math.min(mark.offsetTop,rect.height-panel.offsetHeight-6));
      Object.assign(panel.style,{left:x+'px',top:y+'px'});
    }
  }
  function open(card) {
    if (comparing || saving || state.editing) return;
    close();
    opened=card;
    const {anchor,entry,options,row}=card;
    anchor.hidden=true;
    const panel=card.panel=element('section','version-card'+(entry?'':' whole-page'));
    panel.setAttribute('aria-label',entry?'Versions · Selected text':'Versions · Page layout');
    if (entry) panel.style.width=Math.max(310,card.mark.offsetWidth)+'px';
    const bar=element('div','version-bar'), title=element('strong',''), body=element('div','version-copy');
    const hint=element('div','version-hint');
    hint.setAttribute('role','status');
    title.setAttribute('aria-live','polite');
    const prev=button('','‹','Previous variation',()=>step(-1)), next=button('','›','Next variation',()=>step(1));
    const star=button('version-star','','Select for team',choose);
    const exit=button('','×','Close comparison',()=>close());
    bar.append(prev,title,next,star,exit);
    panel.append(bar,body,hint);
    layer.append(panel);
    let index=Math.max(0,options.findIndex(o=>o.id===row.star)), startX;
    function step(direction) {
      if (waiting || saving) return;
      index=(index+direction+options.length)%options.length;
      show(direction);
    }
    function show(direction) {
      if (!entry) {
        if (!comparing) { comparing=true; lockPage(true); }
        waiting=true;
        layouts.compare(options[index]);
      }
      card.paint();
      if (entry) placeCard(frame.getBoundingClientRect());
      if (direction && !matchMedia('(prefers-reduced-motion: reduce)').matches)
        (entry?body:title).animate([{opacity:0,transform:'translateX('+direction*28+'px)'},{opacity:1,transform:'none'}],{duration:310,easing:'ease-out'});
    }
    card.paint=()=>{
      const option=options[index], chosen=option.id===(row.star||null);
      const invalid=!entry && !waiting && !layouts.comparisonReady();
      title.textContent=(option.name || 'Wording '+index)+' · '+(index+1)+'/'+options.length;
      body.replaceChildren();
      if (entry) {
        const values=entry.item.base?.values || [];
        option.words.forEach((word,i)=>{
          const node=element(entry.item.live?.[i]?.parentElement?.closest('b,strong')?'strong':'span','',word);
          if (i && (entry.item.example || /\s$/.test(values[i-1]) || /^\s/.test(values[i]))) body.append(' ');
          body.append(node);
        });
      }
      star.textContent=chosen?'★':'☆';
      star.title=chosen?'Selected for team':entry?'Select this wording for the team':'Select layout and chapter fields for the whole page';
      star.setAttribute('aria-label',star.title);
      star.setAttribute('aria-pressed',String(chosen));
      star.disabled=chosen || waiting || saving || invalid;
      prev.disabled=next.disabled=waiting || saving;
      exit.disabled=waiting || saving;
      toggle.disabled=waiting || saving;
      hint.textContent=waiting?'Loading page…':invalid?'Cannot preview this variation. Try another.':saving?'Saving…':
        entry?'★ Text variation shown to the team':'★ Whole page · layout and chapter fields across courses';
    };
    async function choose() {
      if (star.disabled || opened!==card || !enabled || !state.model || state.editing || !document.body.hasAttribute('data-recovery-ready')) return;
      saving=true;
      card.paint();
      const change={action:'star',option_id:options[index].id,star_version:row.star_version,request_id:crypto.randomUUID()};
      try {
        if (entry) await wording.rpc({...entry.ident,...change,version:row.version});
        else await window.AIWiseChapterOptions.request({...card.context,...change});
        if (opened===card) close(true);
      } catch (err) {
        if (opened===card) {
          prev.disabled=next.disabled=star.disabled=true;
          hint.textContent=err.message+' Close and refresh team preview.';
        }
      } finally {
        saving=false;
        toggle.disabled=false;
        if (opened===card) exit.disabled=false;
      }
    }
    panel.onkeydown=e=>{
      if (e.key==='ArrowLeft' || e.key==='ArrowRight') { e.preventDefault(); step(e.key==='ArrowLeft'?-1:1); }
      if (e.key==='Escape' && !exit.disabled) close();
    };
    panel.onpointerdown=e=>{
      if (e.target.closest('button')) return;
      panel.setPointerCapture(e.pointerId);
      startX=e.clientX;
    };
    panel.onpointerup=e=>{
      if (startX!==undefined && Math.abs(e.clientX-startX)>36) step(e.clientX<startX?1:-1);
      startX=undefined;
    };
    panel.onpointercancel=()=>{startX=undefined;};
    panel.tabIndex=-1;
    panel.focus({preventScroll:true});
    show(0);
  }
})();
