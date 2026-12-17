(() => {
  'use strict';
  const publishedUrl = 'https://aiwise-eur.github.io/AI-Wise/';
  const areas = {
    profiler: {name: 'Course Profiler', icon: 'profiler-building', note: 'Teacher workspace for course information and educational intent.', action: 'Open teacher tool'},
    courses: {name: 'Courses', icon: 'courses-notes', note: 'Register courses and manage their basic information across the workspace.', action: 'Manage courses'},
    manager: {name: 'Course Profiler Manager', icon: 'profiler-building', note: 'Development team workspace for reviewing teacher profiles and preparing course packages.', action: 'Enter Manager'},
    studio: {name: 'Course examples', icon: 'studio-building', note: 'Shape the Course Specific content within AI Orientation.', action: 'Enter Course examples'},
    common: {name: 'Shared content', icon: 'studio-building', note: 'Shape AI-Wise Common content shared across courses.', action: 'Enter Shared content'},
    history: {name: 'Review history', icon: 'studio-building', note: 'Inspect previous decisions.', action: 'Open history'},
    beta: {name: 'AI-Wise Preview', icon: 'beta-screen', note: 'Explore Common and Course Specific working versions.', action: 'Enter Preview'},
    published: {name: 'AI-Wise Published', icon: 'published-product', note: 'Open the live AI-Wise module used by students.', action: 'Open student site'}
  };
  const activityPages = [
    ['Exploring a topic','exploring-topic.html'], ['Formulating a research question','research-question.html'],
    ['Searching for literature','searching-literature.html'], ['Organizing literature','organizing-literature.html'],
    ['Creating a draft structure','draft-outline.html'], ['Writing sections','writing-sections.html'], ['Finalizing a paper','finalizing-paper.html']
  ];
  // The update notice in index.html takes itself down after its last day, by the reader's own clock.
  const updateNotice = document.querySelector('[data-update-notice]');
  if (updateNotice && new Date() > new Date(updateNotice.dataset.until + 'T23:59:59')) updateNotice.hidden = true;
  const home = document.getElementById('home');
  const room = document.getElementById('room');
  document.querySelector('.skip').addEventListener('click', event => {
    event.preventDefault();
    document.getElementById('main').focus();
  });
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const badge = text => `<span class="badge">${escape(text)}</span>`;
  const card = (title, text, href, label = 'Open', tag = '') => `<a class="card link" href="${href}">${tag ? badge(tag) : ''}<h3>${escape(title)}</h3><p>${escape(text)}</p><span class="arrow">${escape(label)} ${href.startsWith('https://')?'↗':'→'}</span></a>`;
  const empty = (title,text) => `<div class="empty-state"><h2>${escape(title)}</h2>${text ? `<p>${escape(text)}</p>` : ''}</div>`;
  const button = (title,href,primary=false) => `<a class="button${primary?' primary':''}" href="${href}">${escape(title)}</a>`;
  let pendingFetch;
  let currentPrompt = '';
  let renderedHash = location.hash;

  // The home greeting names the signed-in person once accounts carry a display name; until then it stays a plain Hello.
  const greeting = document.getElementById('home-greeting');
  window.AIWiseAuth?.subscribe(auth => { const name = auth.user?.name?.trim(); greeting.textContent = name ? `Hello, ${name}` : 'Hello'; });

  // Explanations sit behind the ⓘ button beside the title; the page itself shows only what can be acted on.
  const hint = (...texts) => texts.filter(Boolean).map(text => `<p>${escape(text)}</p>`).join('');
  const lead = text => `<p class="room-lead">${escape(text)}</p>`;
  function shell(area,title,help,body,records=true) {
    const parent = areas[area];
    room.innerHTML = `<div class="room-heading"><div class="room-title"><h1 id="room-title" tabindex="-1">${escape(title)}</h1>${help ? `<div class="room-help"><button type="button" class="help-toggle" aria-label="About this page" aria-expanded="false" aria-controls="room-help-note">i</button><div class="help-note" id="room-help-note" role="note" hidden>${help}</div></div>` : ''}</div>${records&&parent?button('Records Office','#records/'+area):''}</div>${body}`;
    window.AIWiseMotion.enter(room);
  }
  function setHelp(open, focus = false) {
    const note = room.querySelector('.help-note'), toggle = room.querySelector('.help-toggle');
    if (!note || !toggle) return;
    toggle.setAttribute('aria-expanded', String(open));
    if (open) window.AIWiseMotion.show(note); else window.AIWiseMotion.hide(note);
    if (focus) toggle.focus({preventScroll: true});
  }
  document.addEventListener('click', event => {
    const toggle = event.target.closest('.help-toggle');
    if (toggle && room.contains(toggle)) { setHelp(toggle.getAttribute('aria-expanded') !== 'true'); return; }
    if (!event.target.closest('.help-note')) setHelp(false);
  });
  room.addEventListener('keydown', event => {
    const note = room.querySelector('.help-note');
    if (event.key === 'Escape' && note && !note.hidden) setHelp(false, true);
  });
  function renderProfiler(part) {
    if (!part || part === 'profile') {
      window.location.replace('course-profiler/');
      return;
    }
    if (part === 'prompts') {
      shell('manager','Academic Writing Skills I · Preset Prompts',hint('Read the prompts currently used by the Academic Writing Skills I Beta activities.','This is a read-only view. Editing and package submission are not available in this prototype.'),'<div class="prompt-view"><label for="prompt-select">Choose a prompt</label><select id="prompt-select"></select><div class="toolbar"><button class="button" id="copy-prompt" type="button">Copy prompt</button><button class="button" id="download-prompt" type="button">Download prompt</button></div><p class="live-message" id="prompt-message" role="status"></p><pre id="prompt-text" tabindex="0" aria-label="Selected preset prompt"></pre></div>');
      setupPrompts(); return;
    }
    if (part === 'activities') {
      shell('manager','Academic Writing Skills I · AI Activities',hint('Inspect the current activity pages and their prompts before designing the next version.','Activity configuration editing and submission are not connected yet.'),`<div class="item-list">${activityPages.map(([name,file])=>`<a class="item-link" href="../course-specific/aws1/${file}"><span>${name}</span><small>Open Beta page ↗</small></a>`).join('')}</div>`); return;
    }
    renderNotFound();
  }
  function renderManager(part) {
    if (part === 'prompts' || part === 'activities') { renderProfiler(part); return; }
    if (part) { renderNotFound(); return; }
    shell('manager','Course Profiler Manager',hint(areas.manager.note,'The teacher uses Course Profiler to express course goals and context. The development team reviews and refines that output here. Review history shows previous decisions.','Profile intake and package preparation are not connected yet. Shared teacher submissions, managed versions, and package assembly will be added after their workflow is defined.'),
      '<div class="toolbar">'+button('Open Course Profiler','course-profiler/',true)+'</div>'+
      '<div class="cards">'+
      card('Teacher course profile','Open the existing course design tool. Profiles currently stay in this browser.','course-profiler/','Open Course Profiler','Teacher tool')+
      card('Academic Writing Skills I · Preset Prompts','Inspect the current course and activity prompts.','#manager/prompts','Read prompts','Available')+
      card('Academic Writing Skills I · AI Activities','Inspect the current activity pages and prompt connections.','#manager/activities','View activities','Available')+
      '</div><h2 class="section-label">Courses</h2><div class="cards">'+window.AIWiseCourses.cards('manager')+'</div>'+
      '<div class="toolbar">'+button('View package requests in Review history','#history/profiler')+'</div>');
  }
  function setupPrompts() {
    const source = window.AIWISE_PRESETS;
    const select = document.getElementById('prompt-select');
    if (!source) { document.getElementById('prompt-text').textContent='Prompts could not be loaded. Please reload this page.'; document.getElementById('copy-prompt').disabled=true; document.getElementById('download-prompt').disabled=true; return; }
    const titles = {exploring:'Exploring a topic',searching:'Searching for literature',organizing:'Organizing literature',outline:'Creating a draft structure',writing:'Writing sections',finalizing:'Finalizing a paper'};
    const entries = [['Course Preset',source.course]];
    for (const [key,value] of Object.entries(source.activities)) {
      if (typeof value==='string') entries.push([titles[key]||key,value]);
      else for (const [sub,text] of Object.entries(value)) if(typeof text==='string') entries.push([`${titles[key]||key} · ${{grammarCheck:'Grammar check',terminologyOptions:'Terminology options'}[sub]||sub}`,text]);
    }
    entries.forEach(([label],index)=>select.add(new Option(label,String(index))));
    const show = () => { currentPrompt=entries[Number(select.value)][1]; document.getElementById('prompt-text').textContent=currentPrompt; document.getElementById('prompt-message').textContent=''; };
    select.addEventListener('change',show); show();
    document.getElementById('copy-prompt').addEventListener('click',async()=>{
      const message=document.getElementById('prompt-message');
      try { await navigator.clipboard.writeText(currentPrompt); message.textContent='Prompt copied.'; }
      catch { message.textContent='Clipboard access is unavailable. Select and copy the prompt text below.'; }
    });
    document.getElementById('download-prompt').addEventListener('click',()=>{
      const url=URL.createObjectURL(new Blob([currentPrompt],{type:'text/plain;charset=utf-8'}));
      const a=document.createElement('a'); a.href=url; a.download=entries[Number(select.value)][0].toLowerCase().replace(/[^a-z0-9]+/g,'-')+'.txt';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),1000);
    });
  }
  // Historical links must never write a draft or silently open another bachelor.
  function openChapter(area,part) {
    if(!part){location.replace('editor.html?mode=edit');return;}
    const common=area==='common', parts=part.split('/');
    const registry=window.AIWiseCourseRegistry;
    const scope=common?'common':registry.scope(parts.shift());
    const [chapter=common?'c1':'c2',item='0',label,...extra]=parts;
    const heading=common && chapter==='c2' && item==='labels' && ['thinking','typing','processing'].includes(label);
    const slots={c2:['c2.examples','c2.sat_example'],c3:['c3.template_compare.md','c3.template_compare.xml','c3.amd_example','c3.full_example']};
    const slot=!common && slots[chapter]?.includes?.(item);
    const numeric=/^\d+$/.test(item)&&Number.isSafeInteger(Number(item));
    if(!scope || !(common?['c1','c2','c3','map']:['c2','c3']).includes(chapter) ||
       extra.length || (label!==undefined&&!heading) || !(numeric||slot||heading))return renderNotFound();
    const lang=window.AIWiseLanguage.current();
    const url=new URL('editor.html',location.href);
    const recover=new URL(location.href).searchParams.get('recover')==='1';
    if(recover || chapter==='map'){
      url.searchParams.set('draftScope',scope);
      url.searchParams.set('draftChapter',chapter);
      if(common)url.searchParams.set('course',registry.previewCourse('common'));
    }
    url.searchParams.set('mode','edit');
    url.searchParams.set('launch','1');
    url.searchParams.set('page',chapter==='map'?'c1':chapter);
    url.searchParams.set('lang',lang);
    if(!common){
      const course=registry.coursesOf(scope)[0];
      if(!course)return renderNotFound();
      url.searchParams.set('course',course.id);
    }
    if(slot)url.searchParams.set('slot',item);
    location.replace(url.href);
  }
  function renderBeta(part) { window.AIWiseBetaSpace.render(shell,part); }
  function renderHistory(part) {
    if(!window.AIWiseReviewHistory || !window.AIWiseReviewRecords) {
      shell(null,'Review history','',lead('Reload Workspace to load review history.'),false);
      return;
    }
    window.AIWiseReviewHistory.render(part, shell);
  }
  function renderPublished() {
    window.location.replace(publishedUrl);
  }
  function renderRecords(area) {
    if(!areas[area]) {renderNotFound();return;}
    shell(area,'Records Office',hint(areas[area].name+' · Internal history','Saved checkpoints, previous versions, review notes, and restoration history will be available here. No history is being recorded by this navigation prototype.'),empty('Version records not connected','')+'<div class="toolbar">'+button('Return to '+areas[area].name,'#'+area)+'</div>',false);
  }
  function renderNotFound() {shell(null,'Area not found','',lead('That workspace address is not available.')+button('Back to workspace','#home'),false);}
  function route(focus=true, accessChanged=false) {
    if (!accessChanged && (!window.AIWiseBetaSpace.canLeave() || !window.AIWiseTeam.canLeave() || !window.AIWiseCourses.canLeave() || !window.AIWiseBetaReview.canLeave())) { history.replaceState(null, '', location.pathname + location.search + renderedHash); return; }
    window.AIWiseBetaSpace.dispose();
    window.AIWiseTeam.dispose();
    window.AIWiseSetupStatus?.dispose();
    window.AIWiseReviewHistory?.dispose();
    window.AIWiseCourses.dispose();
    window.AIWiseBetaReview.dispose();
    room.classList.remove('workspace-access-page');
    const access=window.AIWiseAuth.snapshot();
    if(access.status!=='member' || !['admin','member'].includes(access.role)) {
      home.hidden=true;room.hidden=false;window.AIWiseOverview.setHome(false);
      room.classList.add('workspace-access-page');
      room.innerHTML=`<section class="workspace-access" aria-labelledby="room-title">
        <div class="access-art"><img src="editor-art.svg" alt="" width="300" height="190"></div>
        <div class="access-content">
          <h1 id="room-title" tabindex="-1">AI-Wise Workspace</h1>
          <p class="workspace-access-intro">${access.user ? escape(access.message) : 'Sign in to edit and review course content with your team.'}</p>
          <button class="button primary" type="button" data-account aria-haspopup="dialog">${access.user?'Open account':'Sign in'}<span aria-hidden="true">→</span></button>
          ${access.user?'':'<button class="button" type="button" data-register aria-haspopup="dialog">Create account</button>'}
          <img class="workspace-access-logo" src="../common/assets/erasmus-logo.png" alt="Erasmus University Rotterdam">
        </div>
      </section>`;
      room.querySelector('[data-account]').onclick=()=>window.AIWiseAccount.open('signin');
      const register=room.querySelector('[data-register]');
      if(register)register.onclick=()=>window.AIWiseAccount.open('signup');
      document.title='AI-Wise Workspace';return;
    }
    if(access.role==='member' && !['home','beta'].includes((location.hash.slice(1)||'home').split('/')[0]))
      history.replaceState(null,'',location.pathname+location.search+'#home');
    renderedHash = location.hash;
    pendingFetch?.abort(); pendingFetch=null;
    const [area='home', ...segments]=(location.hash.slice(1)||'home').split('/');
    const part=segments.join('/');
    const activeArea = area === 'updates' ? 'home' : area === 'records' ? part : area === 'profiler' && ['prompts','activities'].includes(part) ? 'manager' : area;
    document.querySelectorAll('[data-area]').forEach(link => {
      if (link.dataset.area === activeArea) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    window.AIWiseSidebar.markCurrent();
    const isUpdates = area === 'updates';
    const reviewer=access.role==='member';
    const isHome=!reviewer && (area==='home' || isUpdates);home.hidden=!isHome;room.hidden=isHome;
    if (isUpdates) { history.replaceState(null, '', location.pathname + location.search + '#home'); renderedHash = '#home'; window.AIWiseSidebar.markCurrent(); }
    window.AIWiseOverview.setHome(isHome);
    if(area==='beta') {document.title='AI-Wise Preview · Review';renderBeta(part);}
    else if(reviewer) {
      shell(null,'AI-Wise Preview','',`<div class="beta-welcome"><img src="editor-art.svg" width="300" height="190" alt=""><h2>Preview and share feedback</h2><p>Explore the module, highlight content and leave comments for the team.</p>${button('Open Beta review','#beta',true)}</div>`,false);
      document.title='AI-Wise Preview';
    }
    else if(isHome) { document.title='AI-Wise Workspace'; window.AIWiseMotion.enter(home); }
    else {
      if(area==='team')window.AIWiseTeam.render(shell);
      else if(area==='setup')window.AIWiseSetupStatus?.render(shell); // absent on a page cached before this screen existed
      else if(area==='profiler')renderProfiler(part);
      else if(area==='manager')renderManager(part);
      else if(area==='studio'||area==='common')openChapter(area,part);
      else if(area==='courses')window.AIWiseCourses.render(part, shell);
      else if(area==='history'||area==='tower')renderHistory(part);
      else if(area==='published')renderPublished();
      else if(area==='records')renderRecords(part);
      else renderNotFound();
      document.title=(document.getElementById('room-title')?.textContent||'Workspace')+' · AI-Wise';
    }
    if(focus && area!=='beta'){document.getElementById(isHome?'main':'room-title')?.focus({preventScroll:true});window.scrollTo(0,0);}
    if (isUpdates) window.AIWiseOverview.open();
    if(focus && (area==='history'||area==='tower') && part && !part.includes('/')) document.querySelector('.ct-queue')?.scrollIntoView({block:'start'});
  }
  let ready=false, accessKey='';
  window.AIWiseAuth.subscribe(auth=>{
    const role=auth.status==='member'&&['admin','member'].includes(auth.role)?auth.role:auth.status==='checking'?'checking':'none';
    document.documentElement.dataset.workspaceAccess=role;
    if(auth.status==='checking')return;
    const key=auth.status+':'+(auth.user?.id||'')+':'+(auth.role||'');
    if(key===accessKey)return;accessKey=key;
    window.AIWiseSidebar.close(false);
    if(ready)route(false,true);
  });
  window.AIWiseCourses.ready.then(() => { ready=true;window.addEventListener('hashchange',()=>route());route(false,true); });
  // Native fragment scrolling must not hide the header on direct #home links.
  window.addEventListener('load', () => requestAnimationFrame(() => window.scrollTo(0, 0)));
})();
