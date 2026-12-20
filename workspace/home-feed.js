/* Home feed: wording the team saved in the editor, newest first. Reads only; nothing is written.
   Each entry shows the item as it stands after the save, inside the styles of its own module page. */
(() => {
 'use strict';
 const host=document.getElementById('home-feed');
 const PAGE=8, CHAPTERS={home:'Home',c1:'C1',c2:'C2',c3:'C3'};
 const edge=(was,value)=>was.match(/^\s*/)[0]+value+was.match(/\s*$/)[0];

 // Word-level comparison. Tokens are words, runs of white space and single other characters,
 // the split kpdecker/jsdiff uses for diffWords; the texts are short, so a plain table is enough.
 const tokens=text=>String(text).match(/[\p{L}\p{N}_]+|\s+|[^\p{L}\p{N}_\s]/gu)||[];
 function compare(before,after){
  const a=tokens(before), b=tokens(after);
  if(!a.length || a.length*b.length>250000) return after?[[after,true]]:[];
  const rows=Array.from({length:a.length+1},()=>new Uint16Array(b.length+1));
  for(let i=a.length-1;i>=0;i--) for(let j=b.length-1;j>=0;j--)
   rows[i][j]=a[i]===b[j]?rows[i+1][j+1]+1:Math.max(rows[i+1][j],rows[i][j+1]);
  const kept=new Array(b.length).fill(false);
  for(let i=0,j=0;i<a.length && j<b.length;) {
   if(a[i]===b[j]) {kept[j]=true;i++;j++;}
   else if(rows[i+1][j]>=rows[i][j+1]) i++; else j++;
  }
  // White space between two changed words belongs to the change; at its edges it does not.
  for(let j=1;j<b.length-1;j++) if(kept[j] && !b[j].trim() && !kept[j-1] && !kept[j+1]) kept[j]=false;
  const out=[];
  b.forEach((token,j)=>{
   const changed=!kept[j], last=out[out.length-1];
   if(last && last[1]===changed) last[0]+=token; else out.push([token,changed]);
  });
  return out;
 }
 // Fills a node with the new wording, the changed words marked.
 function fill(doc,node,before,after){
  node.replaceChildren();
  for(const [text,changed] of compare(before,after)) {
   const lines=text.split('\n');
   lines.forEach((line,i)=>{
    if(i) node.append(doc.createElement('br'));
    if(!line) return;
    if(changed && line.trim()) {const mark=doc.createElement('mark');mark.textContent=line;node.append(mark);}
    else node.append(line);
   });
  }
 }

 const zone='Europe/Amsterdam';
 const calendar=new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'});
 const day=date=>calendar.format(date);
 const yesterday=now=>new Date(Date.parse(day(now)+'T00:00:00Z')-86400000).toISOString().slice(0,10);
 function when(value,now=new Date()){
  const date=new Date(value);
  if(Number.isNaN(date.getTime())) return '';
  const time=new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit'}).format(date);
  if(day(date)===day(now)) return 'Today '+time;
  if(day(date)===yesterday(now)) return 'Yesterday '+time;
  return new Intl.DateTimeFormat('en-GB',{timeZone:zone,day:'numeric',month:'short',...(day(date).slice(0,4)===day(now).slice(0,4)?{}:{year:'numeric'})}).format(date)+' '+time;
 }

 // The pages to ask for. C1 and Home hold shared wording only; Home has no Dutch copy yet.
 function requests(bachelors){
  const out=[{chapter:'home',locale:'en',scope:'common'}];
  for(const locale of ['en','nl']) {
   out.push({chapter:'c1',locale,scope:'common'});
   for(const chapter of ['c2','c3']) for(const scope of bachelors.length?bachelors:['common']) out.push({chapter,locale,scope});
  }
  return out;
 }
 // One entry per saved variation. Shared wording comes back with every bachelor's page and is kept once.
 function entries(pages,people=[]){
  const names=new Map(people.map(person=>[person.id,person.name])), seen=new Set(), out=[];
  for(const {request,rows} of pages) for(const row of rows||[]) for(const option of row.options||[]) {
   if(seen.has(option.id) || !Array.isArray(option.words)) continue;
   seen.add(option.id);
   out.push({id:option.id,chapter:request.chapter,locale:request.locale,scope:row.scope,key:row.item_key,words:option.words,
    actor:option.actor||'',by:names.get(option.actor)||'Team member',at:option.saved_at,starred:row.star===option.id});
  }
  return out.sort((a,b)=>(Date.parse(b.at)||0)-(Date.parse(a.at)||0));
 }
 /* What Claude and Codex changed in this Workspace, from the Log both keep in docs/course-structure.md:
    "- **2026-12-17** (Codex) One or two sentences." Links and pointers to other records are dropped. */
 const AGENTS=['Claude','Codex'];
 function notes(markdown){
  const out=[];let open=null;
  for(const line of String(markdown).split('\n')) {
   const head=line.match(/^- \*{0,2}(\d{4}-\d{2}-\d{2})\*{0,2} \((Claude|Codex)[^)]*\)\s*(.*)$/);
   if(head) out.push(open={by:head[2],day:head[1],text:head[3],order:out.length});
   else if(open && /^\s+\S/.test(line)) open.text+=' '+line.trim();
   else open=null;
  }
  for(const note of out) note.text=note.text.replace(/\[([^\]]*)\]\([^)]*\)/g,'$1').replace(/`/g,'').replace(/\s+/g,' ')
   .replace(/(^|\s)\(?See [^.]*\.\)?(?=\s|$)/g,'$1').replace(/\s+/g,' ').trim();
  // Kept brief: the first sentence, and the second while the two stay short.
  for(const note of out) {
   const [first='',second='']=note.text.match(/.+?[.!?](?=\s|$)/g)||[note.text];
   note.text=(first+(second && (first+second).length<=220?second:'')).trim();
  }
  return out.filter(note=>note.text).sort((a,b)=>a.day<b.day?1:a.day>b.day?-1:b.order-a.order);
 }
 function dayLabel(value,now=new Date()){
  if(value===day(now)) return 'Today';
  if(value===yesterday(now)) return 'Yesterday';
  const date=new Date(value+'T12:00:00Z');
  return new Intl.DateTimeFormat('en-GB',{timeZone:'UTC',day:'numeric',month:'short',...(value.slice(0,4)===day(now).slice(0,4)?{}:{year:'numeric'})}).format(date);
 }
 // Include every active member, even before their first save.
 function choices(list,people=[]){
  const members=new Map(people.map(person=>[person.id,person.name||'Team member']));
  for(const entry of list) if(entry.actor && !members.has(entry.actor)) members.set(entry.actor,entry.by);
  return {members:[...members].map(([id,name])=>({id,name})).sort((a,b)=>a.name.localeCompare(b.name)),agents:[...AGENTS]};
 }
 // Group after filtering and before pagination so one date never splits across cards.
 function daily(notes){
  const groups=new Map();
  for(const note of notes){
   if(!groups.has(note.day))groups.set(note.day,{day:note.day,items:[]});
   groups.get(note.day).items.push(note);
  }
  return [...groups.values()];
 }
 // Saves and notes in one list, newest day first. A note carries a day and no time, so it follows that day's saves.
 function mix(saves,notes){
  const rows=[...saves.map((entry,i)=>({entry,on:day(new Date(entry.at)),rank:0,i})),...notes.map((entry,i)=>({entry,on:entry.day,rank:1,i}))];
  return rows.sort((a,b)=>a.on<b.on?1:a.on>b.on?-1:a.rank-b.rank||a.i-b.i).map(row=>row.entry);
 }
 const registry=()=>window.AIWiseCourseRegistry;
 const courseOf=entry=>registry().previewCourse(entry.scope);
 const place=entry=>[CHAPTERS[entry.chapter]||entry.chapter,entry.scope==='common'?'All bachelors':registry().scopeName(entry.scope),window.AIWiseLanguage.name(entry.locale)].join(' · ');
 const link=entry=>'editor.html?'+new URLSearchParams({mode:'edit',launch:'1',page:entry.chapter,course:courseOf(entry),lang:entry.locale,item:entry.key});

 /* A module page, read once: loaded out of sight, described by the editor's own model, then let go.
    Two pages are read at a time; one that fails is forgotten, so the next visit tries again. */
 const sources=new Map(), lanes=[Promise.resolve(),Promise.resolve()];
 let turn=0;
 function source(chapter,locale,course){
  const key=[chapter,locale,course].join('|');
  if(!sources.has(key)) {
   const lane=turn++%lanes.length, page=lanes[lane].then(()=>read(chapter,locale,course));
   lanes[lane]=page.catch(()=>{sources.delete(key);});
   sources.set(key,page);
  }
  return sources.get(key);
 }
 async function read(chapter,locale,course){
  const G=window.AIWiseLabGroups, frame=document.createElement('iframe');
  frame.className='feed-source';frame.setAttribute('aria-hidden','true');frame.tabIndex=-1;frame.inert=true;
  try {
   await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('timeout')),20000);
    frame.onload=()=>{clearTimeout(timer);resolve();};
    frame.src='../common/'+G.PAGES[chapter].file+'?'+new URLSearchParams({course,fixed:'1',lang:locale});
    document.body.append(frame);
   });
   const win=frame.contentWindow, live=frame.contentDocument;
   if(!win.AIWiseCommonContent) throw Error('no catalogue');
   await Promise.race([Promise.allSettled([win.AIWiseCommonReady,win.AIWiseCourseReady]),new Promise((_,reject)=>setTimeout(()=>reject(Error('timeout')),20000))]);
   if(live.getElementById('aiwise-course-unavailable')) throw Error('course unavailable');
   await new Promise(resolve=>setTimeout(resolve,150));
   // The catalogue tidies text nodes, so it reads a copy, as the editor does.
   const copy=live.cloneNode(true), model=G.page(copy,win.AIWiseCommonContent.catalog(copy,chapter),chapter), items=new Map();
   const blocks=model.pieces.filter(piece=>piece.role==='Block');
   for(const piece of model.pieces) for(const item of piece.items) {
    const whole=piece.role==='Block'?piece.node:blocks.find(block=>block.node.contains(item.node))?.node||item.node;
    const entry={scope:piece.scope,node:item.node,whole};
    if(piece.renderer==='prompt-example') {
     const data=item.slot.split('.').reduce((value,part)=>value?.[part],win.AIWISE_COURSE);
     entry.example=['bad','good'].map(name=>String(data?.[name]??''));
    } else {
     const texts=piece.renderer==='text'?words(item.node):item.texts||[];
     if(piece.renderer==='text' && texts.length!==1) continue;
     entry.texts=texts;
    }
    items.set(piece.scope+'|'+(item.slot||item.path+'#'+item.keys[0]),entry);
   }
   const body=win.getComputedStyle(live.body);
   for(const sheet of live.querySelectorAll('link[rel~="stylesheet"][href]'))
    if(![...document.styleSheets].some(known=>known.href===sheet.href)) {
     const font=document.createElement('link');font.rel='stylesheet';font.href=sheet.href;document.head.append(font);
    }
   return {items,base:live.baseURI,css:[...live.querySelectorAll('style')].map(style=>style.textContent).join('\n').replace(/:root\b/g,':host'),
    font:['font-family','font-size','line-height','color','background-color'].map(name=>name+':'+body.getPropertyValue(name)).join(';')};
  } finally {frame.remove();}
 }
 const words=node=>{const out=[], walker=node.ownerDocument.createTreeWalker(node,4);while(walker.nextNode())if(walker.currentNode.nodeValue.trim())out.push(walker.currentNode);return out;};
 const pathTo=(root,node)=>{const path=[];for(let at=node;at!==root;at=at.parentNode)path.unshift([...at.parentNode.childNodes].indexOf(at));return path;};
 const follow=(root,path)=>path.reduce((node,index)=>node.childNodes[index],root);
 // An ancestor keeps its background, so light text on a dark section stays readable.
 const SHELL='margin:0!important;padding:0!important;border:0!important;border-radius:0!important;box-shadow:none!important;position:relative!important;inset:auto!important;'+
  'min-height:0!important;max-height:none!important;height:auto!important;width:auto!important;max-width:none!important;transform:none!important;opacity:1!important;overflow:visible!important;';

 // The item's whole block with the saved wording in place. Returns the wording it replaced, or null when the page no longer has the item.
 function draw(box,page,entry){
  const item=page.items.get((entry.scope==='common'?'common':'bachelor')+'|'+entry.key);
  if(!item) return null;
  const before=item.example||item.texts.map(text=>text.nodeValue.trim());
  if(before.length!==entry.words.length) return null;
  const block=document.importNode(item.whole,true), doc=document;
  if(item.example) {
   const target=follow(block,pathTo(item.whole,item.node));
   const rows=['bad','good'].map(name=>target.querySelector('.ex-'+name));
   target.replaceChildren();
   ['bad','good'].forEach((name,i)=>{
    const wording=entry.words[i];
    if(wording===before[i] && rows[i]) {target.append(rows[i]);return;}
    if(!wording) return;
    const line=doc.createElement('div'), text=doc.createElement('span');
    line.className='ex-'+name;line.append(name==='bad'?'✗ ':'✓ ');
    fill(doc,text,before[i],wording);line.append(text);target.append(line);
   });
  } else {
   const targets=item.texts.map(text=>follow(block,pathTo(item.whole,text)));
   targets.forEach((text,i)=>{
    if(before[i]===entry.words[i]) return;
    const span=doc.createElement('span');
    fill(doc,span,edge(text.nodeValue,before[i]),edge(text.nodeValue,entry.words[i]));
    text.replaceWith(span);
   });
  }
  block.querySelectorAll('script').forEach(node=>node.remove());
  for(const name of ['src','href','poster']) block.querySelectorAll('['+name+']').forEach(node=>{
   const value=node.getAttribute(name);
   if(value && !/^(#|data:|[a-z]+:)/i.test(value)) node.setAttribute(name,new URL(value,page.base).href);
  });
  block.querySelectorAll('video,audio').forEach(node=>{node.removeAttribute('autoplay');node.preload='none';});
  if(block.matches('.technique-pane,.critique-slide')) block.classList.add('active');
  block.style.cssText+=';margin:0!important;opacity:1!important;transform:none!important';
  // Empty copies of the block's ancestors keep the page's own selectors matching.
  let inner=block, nearest=null;
  for(let up=item.whole.parentElement;up && up.tagName!=='BODY' && up.tagName!=='HTML';up=up.parentElement) {
   const shell=document.importNode(up,false);
   shell.removeAttribute('id');shell.removeAttribute('hidden');
   shell.style.cssText=SHELL+(/^(TABLE|TBODY|THEAD|TR|UL|OL|DL)$/.test(up.tagName)?'':'display:block!important;');
   shell.append(inner);inner=shell;nearest=nearest||shell;
  }
  const root=box.shadowRoot||box.attachShadow({mode:'open'}), style=doc.createElement('style'), wrap=doc.createElement('div');
  style.textContent=page.css+'\n:host{all:initial;display:block}\n.feed-page{background-color:#fff;'+page.font+';position:relative;overflow:hidden;overflow-wrap:break-word}'+
   '\n.feed-page *{animation:none!important;transition:none!important}\n.feed-page mark{background:#f6e7b8;color:#221f33;border-radius:3px;padding:1px 2px}';
  wrap.className='feed-page';wrap.inert=true;wrap.append(inner);
  (nearest||wrap).style.setProperty('padding','18px 20px','important');
  root.replaceChildren(style,wrap);
  if(wrap.getBoundingClientRect().height<8) {root.replaceChildren();return null;}
  // A block that cannot get as narrow as the card is shown smaller, never clipped at the side.
  if(wrap.scrollWidth>wrap.clientWidth+1) wrap.style.zoom=Math.max(.6,wrap.clientWidth/wrap.scrollWidth);
  // A long block is cut; the changed words stay in view.
  const frame=box.parentElement, mark=wrap.querySelector('mark');
  const over=box.offsetHeight-frame.clientHeight;
  const lift=mark && over>1?Math.min(over,Math.max(0,mark.getBoundingClientRect().top-box.getBoundingClientRect().top-120)):0;
  box.style.marginTop=-lift+'px';
  frame.classList.toggle('cut',over-lift>1);frame.classList.toggle('lifted',lift>0);
  return before;
 }

 const api={compare,when,requests,entries,notes,dayLabel,choices,daily,mix};
 if(!host) {window.AIWiseHomeFeed=Object.freeze(api);return;}

 // Which members are left out is for this visit; whether the assistants are mixed in is kept in this browser.
 const filter=document.getElementById('home-feed-filter'), opener=filter?.querySelector('.feed-filter-open'), panel=filter?.querySelector('.feed-filter-panel');
 const KEPT='aiwise_home_feed_agents_v1';
 const off=new Set(), agents=new Set(AGENTS);
 try {
  const kept=JSON.parse(localStorage.getItem(KEPT));
  if(Array.isArray(kept)){agents.clear();for(const name of kept)if(AGENTS.includes(name))agents.add(name);}
 } catch {}
 let owner=null, people=[], list=[], view=[], shown=0, epoch=0, pass=0, log=null;
 const watch='IntersectionObserver' in window ? new IntersectionObserver(seen=>{
  for(const hit of seen) if(hit.isIntersecting) {
   watch.unobserve(hit.target);
   if(hit.target.hasAttribute('data-feed-more')) more(); else picture(hit.target);
  }
 },{rootMargin:'600px 0px'}) : null;
 function say(text,again=null){
  host.replaceChildren();
  const note=document.createElement('p');note.className='feed-note';note.setAttribute('role','status');note.textContent=text;host.append(note);
  if(again) {const retry=document.createElement('button');retry.type='button';retry.className='button';retry.textContent='Retry';retry.onclick=again;note.append(' ',retry);}
 }
 async function picture(card){
  const entry=card.feedEntry, mine=epoch;
  try {
   const page=await source(entry.chapter,entry.locale,courseOf(entry));
   if(mine!==epoch || !card.isConnected) return;
   const before=draw(card.querySelector('.feed-box'),page,entry);
   if(!before) return;
   card.querySelector('.feed-plain').remove();
   const was=before.filter((text,i)=>text!==entry.words[i]).join(' ').replace(/\s+/g,' ').trim();
   if(was) {const line=document.createElement('p'), old=document.createElement('s');line.className='feed-was';old.textContent=was;line.append(old);card.append(line);}
  } catch {/* The plain wording already shown stays. */}
 }
 function more(){
  host.querySelector('[data-feed-more]')?.remove();
  for(const entry of view.slice(shown,shown+PAGE)) {
   const card=document.createElement(entry.day?'article':'a'), meta=document.createElement('div');
   const by=document.createElement('strong'),where=document.createElement('span'),time=document.createElement('time');
   card.className='feed-entry';meta.className='feed-meta';
   meta.append(by,where,time);card.append(meta);
   if(entry.day){
    card.classList.add('feed-ai');
    by.textContent='AI updates';
    where.textContent=entry.items.length===1?'1 update':entry.items.length+' updates';
    time.dateTime=entry.day;time.textContent=dayLabel(entry.day);
    const updates=document.createElement('ul');
    for(const note of entry.items){
     const item=document.createElement('li'),author=document.createElement('strong');
     author.textContent=note.by;
     item.append(author,' ',note.text);updates.append(item);
    }
    card.append(updates);host.append(card);continue;
   }
   by.textContent=entry.by;where.textContent=place(entry);
   time.dateTime=entry.at;time.textContent=when(entry.at);
   const frame=document.createElement('div'),plain=document.createElement('p'),box=document.createElement('div');
   frame.className='feed-frame';plain.className='feed-plain';box.className='feed-box';
   plain.textContent=entry.words.filter(Boolean).join('\n');
   card.href=link(entry);card.feedEntry=entry;
   frame.append(box,plain);card.append(frame);host.append(card);
   if(watch)watch.observe(card);else picture(card);
  }
  shown=Math.min(view.length,shown+PAGE);
  if(shown<view.length) {
   const next=document.createElement('div');next.setAttribute('data-feed-more','');host.append(next);
   if(watch) watch.observe(next); else more();
  }
 }
 function fold(open){
  if(!panel) return;
  panel.hidden=!open;opener.setAttribute('aria-expanded',String(open));
 }
 // The filter is built when the saves are read; ticking a box only draws the feed again.
 function build(){
  if(!filter) return;
  const {members,agents:names}=choices(list,people);
  if(list.some(entry=>!entry.actor))members.push({id:'',name:'Team member'});
  for(const id of [...off])if(!members.some(member=>member.id===id))off.delete(id);
  panel.replaceChildren();
  const ticks=[];
  function checkbox(box,name,on){
   const line=document.createElement('label'),tick=document.createElement('input');
   tick.type='checkbox';tick.checked=on;
   line.append(tick,name);box.append(line);return tick;
  }
  const all=checkbox(panel,'All',false);
  function group(label,rows){
   if(!rows.length)return;
   const box=document.createElement('div');box.setAttribute('role','group');box.setAttribute('aria-label',label);
   for(const row of rows){
    const tick=checkbox(box,row.name,row.checked);
    ticks.push({tick,set:row.set});
    tick.onchange=()=>{row.set(tick.checked);refresh();};
   }
   panel.append(box);
  }
  function sync(){
   const count=ticks.filter(row=>row.tick.checked).length;
   all.checked=count===ticks.length;
   all.indeterminate=count>0&&!all.checked;
   opener.classList.toggle('on',!all.checked);
  }
  function refresh(){
   sync();
   try{localStorage.setItem(KEPT,JSON.stringify([...agents]));}catch{}
   show();
  }
  group('Team members',members.map(m=>({name:m.name,checked:!off.has(m.id),set:on=>on?off.delete(m.id):off.add(m.id)})));
  group('AI updates',names.map(name=>({name,checked:agents.has(name),set:on=>on?agents.add(name):agents.delete(name)})));
  all.onchange=()=>{
   for(const {tick,set} of ticks){tick.checked=all.checked;set(all.checked);}
   refresh();
  };
  filter.hidden=false;sync();
 }
 if(filter) {
  opener.onclick=()=>fold(panel.hidden);
  document.addEventListener('click',event=>{if(!panel.hidden && !filter.contains(event.target)) fold(false);});
  filter.addEventListener('keydown',event=>{if(event.key==='Escape' && !panel.hidden) {fold(false);opener.focus();}});
 }
 // Read the Log once per home refresh if AI updates are selected.
 const readLog=()=>log||(log=fetch(new URL('../docs/course-structure.md',document.baseURI),{cache:'no-cache'})
  .then(response=>{if(!response.ok)throw Error();return response.text();}).then(notes).catch(error=>{log=null;throw error;}));
 async function show(){
  const mine=++pass, saves=list.filter(entry=>!off.has(entry.actor));
  let added=[], failed=false;
  if(agents.size) {
   if(!log) say('Loading…');
   try {added=(await readLog()).filter(note=>agents.has(note.by));} catch {failed=true;}
   if(mine!==pass) return;
  }
  view=mix(saves,daily(added));shown=0;host.replaceChildren();
  if(!view.length && !failed) {say('No saved changes yet.');return;}
  if(failed) {
   say('The AI updates could not be loaded.',show);
   host.firstChild.classList.add('feed-note-above');
  }
  if(view.length) more();
 }
 async function load(){
  const mine=++epoch;
  if(!owner) {pass++;host.replaceChildren();if(filter){filter.hidden=true;fold(false);}return;}
  log=null;
  if(!list.length) say('Loading…');
  let failed=false;
  try {
   await registry().ready;
   const client=await window.AIWiseBackend.getClient();
   const call=(name,args)=>client.rpc(name,args).then(({data,error})=>{if(error)throw error;return data;});
   const asked=requests(registry().bachelors().map(bachelor=>bachelor.id));
   const [directory,...pages]=await Promise.allSettled([call('workspace_beta_people'),...asked.map(request=>call('workspace_wording',{p_request:{...request,action:'page'}}))]);
   if(mine!==epoch) return;
   if(directory.status==='fulfilled'&&Array.isArray(directory.value))people=directory.value;
   if(pages.every(page=>page.status==='rejected')) throw Error();
   list=entries(pages.map((page,i)=>({request:asked[i],rows:page.status==='fulfilled'?page.value:[]})),people);
  } catch {
   if(mine!==epoch) return;
   list=[];failed=true;
  }
  build();
  // The assistants' notes do not depend on the team's saves, so they still show when the saves could not be read.
  if(failed && !agents.size) {pass++;say('Team changes could not be loaded.',load);return;}
  show();
 }
 // Read when the home screen is showing: on arrival, for another account, and again after a minute away.
 // Reviewers (role "member") have no home screen, so nothing is read for them.
 const home=document.getElementById('home');
 let loadedAt=0;
 function ensure(){
  const auth=window.AIWiseAuth.snapshot(), next=auth.status==='member' && auth.role!=='member'?auth.user?.id:null;
  if(next!==owner) {owner=next;loadedAt=0;epoch++;pass++;list=[];people=[];off.clear();panel?.replaceChildren();host.replaceChildren();if(filter){filter.hidden=true;fold(false);}}
  const area=(location.hash.slice(1)||'home').split('/')[0];
  if(!owner || home.hidden || !['home','updates'].includes(area) || Date.now()-loadedAt<60000) return;
  loadedAt=Date.now();load();
 }
 window.AIWiseAuth.subscribe(()=>setTimeout(ensure));
 new MutationObserver(ensure).observe(home,{attributes:true,attributeFilter:['hidden']});
 window.AIWiseHomeFeed=Object.freeze({...api,reload:load});
})();
