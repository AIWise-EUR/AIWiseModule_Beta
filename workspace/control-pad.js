// Workspace-only enhancement. Keep the lab and cached editor pages on their existing controls.
(() => {
  'use strict';
  const q = s => document.querySelector(s), dock = q('#lab-dock');
  if (!dock || getComputedStyle(dock).getPropertyValue('--pad-ready').trim() !== '1') return;
  // Lucide 1.8.0. See docs/third-party.md for provenance and licenses.
  const icons = {
  "Type": "<path d=\"M12 4v16\"/><path d=\"M4 7V5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v2\"/><path d=\"M9 20h6\"/>",
  "Plus": "<path d=\"M5 12h14\"/><path d=\"M12 5v14\"/>",
  "Layers": "<path d=\"M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z\"/><path d=\"M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12\"/><path d=\"M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17\"/>",
  "Ellipsis": "<circle cx=\"12\" cy=\"12\" r=\"1\"/><circle cx=\"19\" cy=\"12\" r=\"1\"/><circle cx=\"5\" cy=\"12\" r=\"1\"/>",
  "PanelTopClose": "<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\"/><path d=\"M3 9h18\"/><path d=\"m9 16 3-3 3 3\"/>",
  "PanelTopOpen": "<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\"/><path d=\"M3 9h18\"/><path d=\"m15 14-3 3-3-3\"/>",
  "Map": "<path d=\"M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z\"/><path d=\"M15 5.764v15\"/><path d=\"M9 3.236v15\"/>",
  "PanelLeft": "<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\"/><path d=\"M9 3v18\"/>",
  "Undo2": "<path d=\"M9 14 4 9l5-5\"/><path d=\"M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11\"/>",
  "Redo2": "<path d=\"m15 14 5-5-5-5\"/><path d=\"M20 9H9.5A5.5 5.5 0 0 0 4 14.5A5.5 5.5 0 0 0 9.5 20H13\"/>",
  "Eye": "<path d=\"M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>",
  "LayoutGrid": "<rect width=\"7\" height=\"7\" x=\"3\" y=\"3\" rx=\"1\"/><rect width=\"7\" height=\"7\" x=\"14\" y=\"3\" rx=\"1\"/><rect width=\"7\" height=\"7\" x=\"14\" y=\"14\" rx=\"1\"/><rect width=\"7\" height=\"7\" x=\"3\" y=\"14\" rx=\"1\"/>",
  "Pencil": "<path d=\"M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z\"/><path d=\"m15 5 4 4\"/>",
  "PanelsTopLeft": "<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\"/><path d=\"M3 9h18\"/><path d=\"M9 21V9\"/>",
  "Bookmark": "<path d=\"M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z\"/>"
};
  const icon = key => '<svg width="18" height="18" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + icons[key] + '</svg>';
  const make = (id,label,key,text='') => {
    const button = document.createElement('button');
    button.type='button'; button.id=id; button.title=label;
    button.setAttribute('aria-label',label); button.innerHTML=icon(key)+text;
    return button;
  };
  const word = make('pad-text','Selected text','Type','Selected text');
  const add = make('pad-add','Add after selection','Plus','Add');
  const versions = make('pad-versions','Versions','Layers','Versions');
  const more = make('pad-more','More','Ellipsis');
  const pin = make('pad-pin','Dock in top bar','PanelTopClose');
  const header=q('.lab-banner'), strip=document.createElement('div');
  const lab=()=>window.AIWiseLab;
  let mode='manage', scope='unit', lastItem;
  function menu(trigger,id,buttons){
    const pop=document.createElement('div');
    pop.id=id; pop.className='editor-pop pad-menu'; pop.popover='auto';
    trigger.setAttribute('popovertarget',id);
    pop.append(...buttons); document.body.append(pop);
    const position=()=>{
      if(!pop.matches(':popover-open'))return;
      const r=trigger.getBoundingClientRect(), w=pop.offsetWidth, h=pop.offsetHeight;
      const edge=dock.classList.contains('is-upright');
      const left=edge?(r.left<innerWidth/2?r.right+12:r.left-w-12):(r.left+r.right-w)/2;
      const top=edge?r.top:r.top>innerHeight/2?r.top-h-12:r.bottom+12;
      pop.style.left=Math.max(8,Math.min(innerWidth-w-8,left))+'px';
      pop.style.top=Math.max(8,Math.min(innerHeight-h-8,top))+'px';
    };
    pop.addEventListener('beforetoggle',e=>{if(e.newState==='open'){
      if(lab()?.actions?.open)lab().actions.toggle(false);
      if(trigger===versions)syncWord(lab().hub.picked(),window.AIWiseWording?.reason());
      requestAnimationFrame(position);
    }});
    pop.addEventListener('toggle',position);
    pop.addEventListener('click',e=>{if(e.target.closest('button'))pop.hidePopover()},true);
    strip.addEventListener('scroll',position);
    addEventListener('resize',position);
  }
  function mount(toggle,reflow){
    dock.classList.add('pad');
    // Save messages and role-dependent review links can resize without a window resize.
    const refreshGap=()=>{if(dock.classList.contains('attached'))reflow()};
    const headerSize=new ResizeObserver(refreshGap);
    for(const node of q('#editor-tools').children)headerSize.observe(node);
    const contents=new ResizeObserver(()=>{if(!dock.classList.contains('is-upright'))reflow()});
    for(const node of [q('.lab-bar'),q('.lab-tools'),q('#block-key')])contents.observe(node);
    q('#editor-tools').addEventListener('scroll',refreshGap);
    q('#lab-mode').title='Switch between reading and editing';
    strip.className='pad-strip';
    strip.append(q('.lab-bar'),q('.lab-tools'),q('#edit-options'),q('#block-key'));
    dock.append(strip,pin);
    for(const [id,key,label] of [['map-open','Map','Map'],['side-open','PanelLeft','Side menu'],['undo','Undo2','Undo'],['redo','Redo2','Redo']]){
      const button=q('#lab-'+id);
      button.innerHTML=icon(key);button.title=label;button.setAttribute('aria-label',label);
    }
    const grip=q('#lab-grip');
    grip.title='Drag to an edge or double-click to dock or undock';
    grip.setAttribute('aria-label',grip.title+'. Use arrow keys to move.');
    const opts=q('#edit-options'), layout=q('#layout-open');
    const show=q('#show-edits');
    show.innerHTML=icon('Eye')+'Show edits';
    show.title='Compare saved versions on the page';
    layout.innerHTML=icon('LayoutGrid')+'Page layout';
    layout.title='Compare the page structure, labels and examples';
    opts.prepend(versions);opts.append(more);
    menu(versions,'pad-choices',[word,layout]);
    menu(more,'pad-extras',[q('#ai-fill')]);
    word.onclick=()=>lab().hub.picked() && window.AIWiseWording?.open();

    pin.onclick=toggle;
    strip.addEventListener('wheel',e=>{
      if(!dock.classList.contains('is-upright') && !e.ctrlKey && !e.deltaX && strip.scrollWidth>strip.clientWidth){
        strip.scrollLeft+=e.deltaY;e.preventDefault();
      }
    },{passive:false});
    const key=q('#block-key');
    let urgent=false;
    new MutationObserver(()=>{
      const expanded=!key.hidden && !key.hasAttribute('data-small');
      if(expanded && !urgent)key.scrollIntoView({block:'nearest',inline:'nearest'});
      urgent=expanded;
    }).observe(key,{attributes:true,attributeFilter:['hidden','data-warning','data-small']});
    dock.addEventListener('click',e=>{
      if(!e.target.closest('[data-actions],#pad-add') && lab()?.actions?.open)lab().actions.toggle(false);
    },true);
    add.onclick=()=>{
      const a=lab().actions, opening=!a.open || mode!=='add';
      mode='add';a.toggle(opening);
    };
    dock.addEventListener('click',e=>{
      if(!e.target.closest('[data-actions]') || mode!=='add')return;
      if(lab().actions.open)lab().actions.toggle(false);
      mode='manage';
    },true);
  }
  function syncWord(item,reason){
    word.disabled=!item || !window.AIWiseWording || !!reason;
    word.title=reason || (item?'Compare and save this wording':'Select existing text first');
  }
  function controls(tools,item,reason){
    syncWord(item,reason);
    if(!item){lastItem=null;return}
    const acts=tools.querySelector('.lab-acts');
    if(!acts)return;
    const edit=acts.querySelector('[data-edit]'), manage=acts.querySelector('[data-actions]');
    if(!manage)return;
    edit.innerHTML=icon('Pencil')+'Edit';edit.title='Edit selected part';
    manage.before(add);
    const at=lab()?.actions?.levels(item);
    if(item!==lastItem){scope=at?.unit?'unit':'part';lastItem=item}
    refreshTarget(at);
  }
  const title=at=>at?.name?at.name[0].toUpperCase()+at.name.slice(1):'Group';
  function refreshTarget(at){
    const manage=q('.lab-tools [data-actions]');
    if(!manage)return;
    const label=scope==='unit'?title(at):scope==='part'?'Part':'Section';
    manage.innerHTML=icon('PanelsTopLeft');
    manage.append(document.createTextNode(label));
    manage.title='Manage '+label.toLowerCase();
    add.setAttribute('aria-expanded',String(mode==='add' && !!lab()?.actions?.open));
    manage.setAttribute('aria-expanded',String(mode==='manage' && !!lab()?.actions?.open));
  }
  function panel(root,at){
    if(!dock.classList.contains('pad'))return;
    if(!at){add.setAttribute('aria-expanded','false');return}
    const sections=[...root.querySelectorAll('section')];
    const levels=['part',at.unit?'unit':null,at.section?'section':null];
    if(!levels.includes(scope))scope='part';
    refreshTarget(at);
    root.querySelector('h2').textContent=mode==='add'?'Add after selection':'Manage selection';
    root.querySelector('.lab-actions-note')?.remove();
    const tabs=document.createElement('div');tabs.className='pad-targets';
    root.querySelector('.lab-actions-head').after(tabs);
    sections.forEach((section,i)=>{
      const level=levels[i];
      if(!level){section.hidden=true;return}
      const tab=document.createElement('button');
      tab.type='button';tab.dataset.target=level;
      tab.textContent=['Part',title(at),'Section'][i];
      tabs.append(tab);
      const children=[...section.children];
      for(const el of children){
        if(el.tagName==='H3')continue;
        const insert=el.matches('.lab-actions-sub')||el.querySelector('[data-act="part"],[data-act="copy"],[data-act="section"]');
        el.hidden=!!insert!==(mode==='add');
      }
      tab.onclick=()=>{scope=level;sync();refreshTarget(at)};
    });
    function sync(){
      for(const tab of tabs.children)tab.setAttribute('aria-pressed',String(tab.dataset.target===scope));
      sections.forEach((s,i)=>s.hidden=levels[i]!==scope);
    }
    sync();
  }
  function joined(on){
    header.classList.toggle('pad-header',on);
    dock.classList.toggle('attached',on);
    pin.innerHTML=icon(on?'PanelTopOpen':'PanelTopClose');
    pin.title=on?'Undock from top bar':'Dock in top bar';
    pin.setAttribute('aria-label',pin.title);
    for(const pop of document.querySelectorAll('.pad-menu:popover-open'))pop.hidePopover();
  }
  // Keep the reading controls stationary. Balance the extra tools around them,
  // leaving overflow inside the strip when the header is too narrow.
  function balance(limit){
    const gap=parseFloat(getComputedStyle(strip).columnGap);
    const span=node=>node.offsetWidth ? node.offsetWidth+gap : 0;
    const history=span(q('.lab-history'));
    const bar=q('.lab-bar');
    const core=bar.offsetWidth-history+span(pin)+
      2*(parseFloat(getComputedStyle(dock).paddingLeft)+parseFloat(getComputedStyle(strip).paddingLeft));
    const room=Math.max(0,(limit-core)/2);
    const choices=[versions,q('#show-edits'),more];
    const total=history+span(q('.lab-tools'))+span(q('#block-key'))+choices.reduce((n,b)=>n+span(b),0);
    let before=0;
    for(const b of choices){
      const width=span(b);
      const leading=width>0 && before+width<=room && before+width/2<=total/2;
      b.classList.toggle('pad-leading',leading);
      if(leading)before+=width;
    }
    const after=total-before;
    const side=Math.min(room,Math.max(before,after));
    bar.style.setProperty('--lead',Math.max(0,side-before)+'px');
    strip.style.setProperty('--tail',Math.max(0,side-after)+'px');
  }
  function anchor(pinned,upright,docking){
    const start=Math.ceil(q('#recovery-menu-open').getBoundingClientRect().right)+10;
    const end=Math.floor(q('#status-open').getBoundingClientRect().left)-10;
    const available=Math.min(innerWidth-2*start,2*end-innerWidth);
    const inline=pinned && !header.classList.contains('folded') && available>=360;
    header.classList.toggle('pad-inline',inline);
    dock.classList.toggle('in-gap',inline);
    if(upright){
      dock.style.removeProperty('max-width');
      // Keep the top of a short reading rail stationary as edit tools appear.
      const top=Math.min(docking?.top ?? 8,Math.max(8,innerHeight-280));
      dock.style.maxHeight=Math.max(0,innerHeight-top-8)+'px';
      return null;
    }
    dock.style.removeProperty('max-height');
    const limit=Math.max(0,inline?available:innerWidth-16);
    dock.style.maxWidth=limit+'px';
    balance(limit);
    const left=(!pinned && docking?.left!==undefined) ? docking.left : (innerWidth-dock.offsetWidth)/2;
    if(!pinned)return {left};
    const r=header.getBoundingClientRect();
    return {left,top:inline?r.top+(r.height-dock.offsetHeight)/2:r.bottom};
  }
  // Overlay controls stay out of the course DOM used for text matching.
  const marks=new WeakMap();
  function bookmarks(win,items,target,remove,visible){
    const api=lab(), doc=win.document;
    if(!api)return;
    if(!marks.has(doc))marks.set(doc,new Map());
    const nodes=marks.get(doc), keep=new Set();
    if(api.state.mode==='edit'&&!api.state.editing){
      const saved=new Set(api.state.bookmarks.filter(m=>m.chapter===api.state.chapter && m.item).map(m=>m.item));
      const list=saved.size?items.filter(i=>saved.has(i.id)||i===target):target?[target]:[];
      for(const item of list){
        const place=api.hub.placeOf(item),on=api.bookmarked(place);
        if(!on && item!==target)continue;
        const active=item===target&&!remove.hidden,rect=active?remove.getBoundingClientRect():visible(item.node,win);
        if(!rect||rect.bottom<0||rect.top>win.innerHeight)continue;
        let button=nodes.get(item);
        if(!button){
          button=make('','Bookmark','Bookmark');button.dataset.labBookmark='';
          button.style.cssText=remove.style.cssText+';display:grid;place-items:center;background:white;color:#205d59;border-color:#bdd5d1';
          button.onclick=()=>api.bookmark(api.hub.placeOf(item));
          doc.body.append(button);nodes.set(item,button);
        }
        keep.add(item);
        button.setAttribute('aria-pressed',String(on));
        button.title=(on?'Remove bookmark':'Bookmark')+' · '+place.label;
        button.setAttribute('aria-label',button.title);
        button.firstChild.style.fill=on?'currentColor':'none';
        const size=remove.offsetWidth||button.offsetWidth;
        button.style.width=button.style.height=size+'px';
        button.style.left=win.scrollX+Math.max(2,Math.min(win.innerWidth-size-2,active?rect.left-size-4:rect.right-size/2))+'px';
        button.style.top=win.scrollY+Math.max(2,active?rect.top:rect.top-size/2)+'px';
      }
    }
    for(const [item,node] of nodes)if(!keep.has(item)){node.remove();nodes.delete(item)}
  }
  window.AIWisePad={mount,controls,panel,joined,anchor,bookmarks,header,strip};
})();
