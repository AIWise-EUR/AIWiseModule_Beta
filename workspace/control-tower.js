(() => {
  'use strict';
  const KEY = 'aiwise_control_tower_v1';
  const PERSON = 'aiwise_control_tower_person_v1';
  const routes = {
    profiler: { from: 'Course Profiler Manager', to: 'Beta', type: 'submission', lane: 'profiler' },
    studio: { from: 'Content Studio', to: 'Beta', type: 'submission', lane: 'studio' },
    common: { from: 'Common Studio', to: 'Beta', type: 'submission', lane: 'common' },
    'rev-profiler': { from: 'Beta', to: 'Course Profiler Manager', type: 'revision', lane: 'profiler' },
    'rev-studio': { from: 'Beta', to: 'Content Studio', type: 'revision', lane: 'studio' },
    'rev-common': { from: 'Beta', to: 'Common Studio', type: 'revision', lane: 'common' },
    release: { from: 'Beta', to: 'Published', type: 'release', lane: 'release' }
  };
  const types = { submission: 'Submission', revision: 'Revision request', release: 'Release request' };
  const statuses = { draft: 'Draft', pending: 'Pending', revision: 'Revision requested', approved: 'Approved', rejected: 'Rejected' };
  const extras = {
    submission: [['changes', 'Changes from the previous version', 'For a first submission, describe what is being introduced.']],
    revision: [['location', 'Affected location', 'Identify the page, section, or marked area. Link relevant Beta comments in References.']],
    release: [['assembly', 'Release assembly', 'List every included Common and Course Specific item with its exact version or commit.'], ['review', 'Review result and remaining issues', 'Summarize the checks and feedback. State whether any issues remain.']]
  };
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const label = id => routes[id].from + ' → ' + routes[id].to;
  const href = id => '#tower/request/' + id;
  const now = () => new Date().toISOString();
  const date = value => value ? new Date(value).toLocaleString(undefined, { dateStyle:'medium', timeStyle:'short' }) : 'Not submitted';
  let shell, db, person = '', problem = '', dirty = false, cleanup = [], mapView = 'map', flow = 'submission', renderVersion = 0;
  const personKey = () => person.trim().toLocaleLowerCase();
  // Requests saved before the bachelor structure name their scope "aws1" or "ped".
  const studioScope = id => window.AIWiseCourseRegistry.scope(id) || id;
  // Signed-in members are named by their verified account; the local profile is only a fallback.
  const accountName = () => window.AIWiseAuth.snapshot().user?.displayName || '';
  const badge = (text, style = '') => `<span class="ct-tag ${style}">${esc(text)}</span>`;
  const link = (text, url, primary = false) => `<a class="button${primary ? ' primary' : ''}" href="${url}">${esc(text)}</a>`;
  const note = text => `<p class="notice">${esc(text)}</p>`;
  const legacyContent = r => !r.shared && ['studio','common'].includes(r.route);
  const statusLabel = r => legacyContent(r) ? 'Resubmit as a team request' : r.shared && r.status === 'pending' ? 'Awaiting approval' : r.shared && r.status === 'approved' ? (r.approvalResult?.no_op?'Already in Beta':'Applied to Beta') : statuses[r.status];
  function studioLink(r) {
    const copy = r.commonSnapshot || r.contentSnapshot;
    const common = r.route === 'common';
    const route = common ? '#common' : '#studio';
    if (!copy) return route;
    return '?lang=' + (copy.locale === 'nl' ? 'nl' : 'en') + route + (common ? '/' + copy.chapter : '/' + copy.course + '/' + copy.chapter);
  }
  function resubmitGuide(r) {
    return '<p><strong>Resubmit as a team request</strong></p><p>This older request is saved only in this browser. Its previous approval does not apply content to Beta.</p><ol><li>Keep a copy of the submitted content shown here before replacing or discarding any Studio draft.</li><li>Open Studio, check your edits against the latest content, and use <strong>Send to Control Tower</strong>.</li><li>Open the new request with the <strong>Team</strong> badge and approve it.</li></ol>' + link(r.route === 'common' ? 'Open Common Studio' : 'Open Content Studio', studioLink(r), true);
  }
  function betaLink(r) {
    const copy = r.contentSnapshot;
    const page = (copy.chapter === 'map' ? 'common/aiwise-c1-anatomy-2d.html' : copy.chapter === 'home' ? 'common/lobby.html' : 'common/aiwise-' + copy.chapter + '-final.html') + '?course=' + window.AIWiseCourseRegistry.previewCourse(copy.course) + (copy.locale === 'nl' ? '&lang=nl' : '');
    const params = new URLSearchParams({page});
    const changed = Object.keys(copy.slots || {}).find(key => JSON.stringify(copy.slots[key]) !== JSON.stringify(copy.baseSlots?.[key]));
    if (changed) { params.set('item', changed); params.set('scope', copy.course); }
    return '#beta/current?' + params;
  }
  function validSnapshot(s) {
    return s && s.schema === 1 && /^[a-z][a-z0-9-]{0,39}$/.test(s.course || '') && s.course !== 'common' && ['c2','c3'].includes(s.chapter) &&
      Number.isFinite(Date.parse(s.savedAt)) && s.slots && typeof s.slots === 'object' && !Array.isArray(s.slots) &&
      s.baseSlots && typeof s.baseSlots === 'object' && !Array.isArray(s.baseSlots) &&
      Object.keys(s.slots).length > 0 && Object.keys(s.slots).every(path => path.startsWith(s.chapter + '.') && Object.hasOwn(s.baseSlots, path));
  }
  function validCommonSnapshot(s) {
    if(s?.slots?._studio&&window.AIWiseStudioBlocks){if(!window.AIWiseStudioBlocks.valid(s.slots._studio,s.slots))return false;return validCommonSnapshot({...s,slots:window.AIWiseStudioBlocks.clean(s.slots),baseSlots:window.AIWiseStudioBlocks.clean(s.baseSlots)});}
    return s && s.schema === 1 && s.scope === 'common' && ['c1','c2','c3','map'].includes(s.chapter) &&
      Number.isFinite(Date.parse(s.savedAt)) && s.slots && s.baseSlots &&
      !Array.isArray(s.slots) && !Array.isArray(s.baseSlots) &&
      Object.keys(s.slots).length > 0 && Object.keys(s.slots).length === Object.keys(s.baseSlots).length &&
      Object.keys(s.slots).every(path => (path.startsWith(s.chapter + '.block-') || path.startsWith(s.chapter + '.extra-')) && Object.hasOwn(s.baseSlots, path) &&
        s.slots[path] && s.baseSlots[path] && typeof s.slots[path] === 'object' && typeof s.baseSlots[path] === 'object' &&
        !Array.isArray(s.slots[path]) && !Array.isArray(s.baseSlots[path]) &&
        Object.keys(s.slots[path]).length === Object.keys(s.baseSlots[path]).length &&
        Object.keys(s.slots[path]).every(key => Object.hasOwn(s.baseSlots[path], key) && typeof s.slots[path][key] === 'string' && typeof s.baseSlots[path][key] === 'string'));
  }
  function read() {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { schema:1, requests:[] };
    let data;
    try { data = JSON.parse(raw); } catch { throw Error('Stored requests could not be read. Existing data has been left untouched.'); }
    if (data.schema !== 1 || !Array.isArray(data.requests) || data.requests.some(r => !/^[a-f0-9-]{36}$/.test(r.id) || !Object.hasOwn(routes,r.route) || r.type !== routes[r.route].type || !Object.hasOwn(statuses,r.status) || !Array.isArray(r.events) || !r.seenBy || !r.author || !Number.isInteger(r.rev) || (r.contentSnapshot && !validSnapshot(r.contentSnapshot)) || (r.commonSnapshot && !validCommonSnapshot(r.commonSnapshot)))) throw Error('Stored requests could not be read. Existing data has been left untouched.');
    return data;
  }
  function write(operation) {
    if (problem) throw Error(problem);
    const latest = read();
    operation(latest);
    localStorage.setItem(KEY, JSON.stringify(latest));
    db = latest;
  }
  function update(id, expected, operation) {
    write(data => {
      const request = data.requests.find(r => r.id === id);
      if (!request || request.rev !== expected) throw Error('This request changed in another view. Reload it before saving your changes.');
      operation(request, data);
      request.rev++;
    });
  }
  function fail(error, target = 'ct-message') {
    const element = document.getElementById(target);
    if (element) { element.textContent = error.message || String(error); element.focus(); }
  }
  function requirePerson() {
    if (!person.trim()) throw Error('Set your name in the local profile above before saving or reviewing a request.');
  }
  function event(request, action, reason = '') { request.events.push({ at:now(), by:person, action, reason }); }
  function unread(r) { if(r.shared)return false; return r.status !== 'draft' && person && !Object.hasOwn(r.seenBy, personKey()); }
  function counts(route) {
    if (problem) return { pending:'—', fresh:'—', urgent:'—' };
    const rows = db.requests.filter(r => r.route === route && r.status === 'pending');
    return { pending:rows.length, fresh:person ? rows.filter(unread).length : '—', urgent:rows.filter(r => r.priority === 'urgent').length };
  }
  function countHtml(route) {
    const n = counts(route);
    return `<span class="ct-counts"><span><b>${n.pending}</b> Pending</span><span><b>${n.fresh}</b> New</span><span class="${Number(n.urgent) ? 'ct-urgent' : ''}"><b>${n.urgent}</b> Urgent</span></span>`;
  }
  function chrome(body) {
    return `<div class="toolbar"><span>${esc(window.AIWiseSharedStudio.snapshot().error || (window.AIWiseSharedStudio.snapshot().loaded ? "Team submissions connected · " + window.AIWiseSharedStudio.snapshot().role : "Sign in to view team submissions."))}</span><button class="button" id="ct-refresh-shared" type="button">Refresh requests</button></div>${accountName() ? '' : `<div class="ct-local"><form id="ct-person-form"><label for="ct-person">Your name · local profile</label><div><input id="ct-person" maxlength="80" value="${esc(person)}" placeholder="Enter your name" required><button class="button" type="submit">Set name</button></div></form></div>`}<p id="ct-message" class="ct-message" role="alert" tabindex="-1">${esc(problem)}</p>${body}`;
  }
  // Page explanations live in the heading's help note; the request context stays as a short lead line.
  const pageHelp = {'Control Tower': 'Follow requests between workspaces, review the exact request, and record a decision.'};
  const localHelp = '<p>Team submissions are shared with active members. Administrators can approve and apply Content Studio and Common Studio chapters to Beta. Existing browser-local requests remain separate and cannot publish content. Those older prototype requests record your account name; a local profile name is asked for only when the account has none.</p>';
  function show(title, context, body) {
    shell('tower', title, (pageHelp[title] ? `<p>${esc(pageHelp[title])}</p>` : '') + localHelp, (context ? `<p class="room-lead">${esc(context)}</p>` : '') + chrome(body), false);
    document.getElementById('ct-refresh-shared').onclick = () => { if(!dirty || confirm('Discard unsaved review text and refresh?')) refresh(); };
    document.getElementById('ct-person-form')?.addEventListener('submit', e => {
      e.preventDefault();
      if (dirty) { fail(Error('Save this draft before changing your local profile.')); return; }
      try {
        const name = document.getElementById('ct-person').value.trim();
        if (!name) throw Error('Enter your name.');
        localStorage.setItem(PERSON, name); person = name; refresh();
      } catch (error) { fail(error); }
    });
  }
  function refresh() { return render(location.hash.slice('#tower'.length).replace(/^\//, ''), shell); }
  function selectedRoutes() { return flow === 'revision' ? ['rev-profiler','rev-studio','rev-common'] : ['profiler','studio','common','release']; }
  function mapMarkup(selected) {
    const lanes = { profiler:{path:'M215 100 C345 100 365 295 490 295',x:28,y:17}, studio:{path:'M215 300 H490',x:29,y:46}, common:{path:'M215 500 C345 500 365 305 490 305',x:28,y:74}, release:{path:'M835 300 H1050',x:75,y:46} };
    const roads = selectedRoutes().map(id => {
      const lane = lanes[routes[id].lane], n = counts(id), active = Number(n.pending) > 0;
      return `<a href="#tower/${id}" data-road="${id}" aria-label="${esc(label(id))}: ${n.pending} pending, ${n.fresh} new, ${n.urgent} urgent"><path class="ct-road-hit" d="${lane.path}"/><path class="ct-road ${active ? 'has-requests' : ''} ${id === selected ? 'selected' : ''}" d="${lane.path}"/><path class="ct-road-center" d="${lane.path}"/></a>`;
    }).join('');
    const labels = selectedRoutes().map(id => {
      const lane = lanes[routes[id].lane];
      return `<a class="ct-lane-label ${id === selected ? 'selected' : ''}" style="left:${lane.x}%;top:${lane.y}%" href="#tower/${id}" data-road="${id}"><span>${esc(label(id))}</span>${countHtml(id)}</a>`;
    }).join('');
    const building = (name, icon, pos, route, subtitle) => `<a class="ct-building ${pos}" href="${route}"><svg viewBox="0 0 ${icon==='tower-building'?'180 240':icon==='beta-screen'||icon==='published-product'?'270 200':'240 180'}" aria-hidden="true"><use href="#${icon}"/></svg><strong>${name}</strong><span>${subtitle}</span></a>`;
    return `<div class="ct-map-wrap"><div id="ct-map" class="map-container ct-map-scroll" role="region" aria-label="Request routes. Scroll horizontally on narrow screens." tabindex="0"><div class="ct-campus"><div class="ct-product-zone"><span>Review &amp; Release</span></div><svg class="ct-roads" viewBox="0 0 1200 600" preserveAspectRatio="none"><path class="ct-shared-road" d="M490 300 H835"/>${roads}</svg>${labels}${building('Course Profiler Manager','profiler-building','ct-profiler','#tower/'+(flow==='revision'?'rev-profiler':'profiler'),'Course packages')}${building('Content Studio','studio-building','ct-studio','#tower/'+(flow==='revision'?'rev-studio':'studio'),'Course Orientation')}${building('Common Studio','studio-building','ct-common','#tower/'+(flow==='revision'?'rev-common':'common'),'Shared content')}${building('Control Tower','tower-building','ct-tower','#tower/all','All requests')}${building('AI-Wise Preview','beta-screen','ct-beta','#beta','Preview & feedback')}${building('Published','published-product','ct-published','https://aiwise-eur.github.io/AI-Wise/','Student site ↗')}</div></div><aside id="ct-road-popup" class="ct-road-popup" hidden aria-label="Route summary"></aside></div>`;
  }
  function overview(selected) {
    return `<div class="ct-overview"><div class="toolbar"><div class="view-switch" role="group" aria-label="Control Tower view"><button id="ct-map-button" type="button" aria-pressed="${mapView==='map'}">▦ Map</button><button id="ct-list-button" type="button" aria-pressed="${mapView==='list'}">☷ List</button></div><div class="view-switch" role="group" aria-label="Request direction"><button id="ct-submissions" type="button" aria-pressed="${flow==='submission'}">Submissions &amp; release</button><button id="ct-revisions" type="button" aria-pressed="${flow==='revision'}">Revision requests</button></div></div>${mapMarkup(selected)}<div id="ct-route-list" class="cards">${selectedRoutes().map(id => `<a class="card link" href="#tower/${id}"><h3>${esc(label(id))}</h3>${countHtml(id)}<span class="arrow">View requests →</span></a>`).join('')}</div><p class="ct-caption">Counts cover requests awaiting a decision. New means unopened by the named local reviewer. New and Urgent can overlap. Hover or focus a road to preview; click to open its requests.</p></div>`;
  }
  function wireMap(selected) {
    let closeTimer;
    const popup = document.getElementById('ct-road-popup');
    const close = () => { clearTimeout(closeTimer); window.AIWiseMotion.hide(popup); };
    const keep = () => { clearTimeout(closeTimer); if (popup.classList.contains('aw-leaving')) window.AIWiseMotion.show(popup); };
    const later = () => { clearTimeout(closeTimer); closeTimer = setTimeout(close, 240); };
    function preview(anchor) {
      keep(); const id = anchor.dataset.road;
      const rows = db.requests.filter(r => r.route === id && r.status === 'pending').sort((a,b) => b.submittedAt.localeCompare(a.submittedAt)).slice(0,3);
      popup.innerHTML = `<button class="ct-popup-close" type="button" aria-label="Close route preview">×</button><h3>${esc(label(id))}</h3>${countHtml(id)}<ul>${rows.map(r => `<li><strong>${esc(r.title)}</strong><span>${esc(r.target)} · ${esc(r.version)}</span><small>${esc(date(r.submittedAt))}${unread(r)?' · New':''}${r.priority==='urgent'?' · Urgent':''}</small></li>`).join('') || '<li>No pending requests.</li>'}</ul>${link('View requests','#tower/'+id)}`;
      window.AIWiseMotion.show(popup);
      const wrap = document.querySelector('.ct-map-wrap').getBoundingClientRect(), box = anchor.getBoundingClientRect();
      const width = Math.min(340, wrap.width - 24);
      popup.style.width = width + 'px';
      popup.style.left = Math.max(12, Math.min(box.left-wrap.left, wrap.width-width-12)) + 'px';
      popup.style.top = Math.max(12, Math.min(box.bottom-wrap.top+6, wrap.height-popup.offsetHeight-12)) + 'px';
      popup.querySelector('button').addEventListener('click', close);
      popup.querySelector('a').addEventListener('click', () => { close(); if(location.hash==='#tower/'+id)document.querySelector('.ct-queue').scrollIntoView({block:'start'}); });
    }
    document.querySelectorAll('[data-road]').forEach(a => {
      a.addEventListener('mouseenter', () => preview(a)); a.addEventListener('mouseleave', later);
      a.addEventListener('focus', () => preview(a)); a.addEventListener('blur', e => { if (!popup.contains(e.relatedTarget)) later(); });
      a.addEventListener('click', () => { close(); if(location.hash===a.getAttribute('href'))document.querySelector('.ct-queue').scrollIntoView({block:'start'}); });
    });
    popup.addEventListener('mouseenter', keep); popup.addEventListener('mouseleave', later);
    popup.addEventListener('focusin', keep); popup.addEventListener('focusout', e => { if (!popup.contains(e.relatedTarget)) later(); });
    const escapePopup = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', escapePopup);
    document.getElementById('ct-map').addEventListener('scroll', close);
    cleanup.push(() => { clearTimeout(closeTimer); window.AIWiseMotion.cancel(popup); document.removeEventListener('keydown', escapePopup); });
    function setView(view) {
      mapView = view; close();
      document.querySelector('.ct-map-wrap').hidden = view !== 'map';
      document.getElementById('ct-route-list').hidden = view !== 'list';
      window.AIWiseMotion.enter(document.querySelector(view === 'map' ? '.ct-map-wrap' : '#ct-route-list'));
      document.getElementById('ct-map-button').setAttribute('aria-pressed', String(view==='map'));
      document.getElementById('ct-list-button').setAttribute('aria-pressed', String(view==='list'));
    }
    setView(mapView);
    document.getElementById('ct-map-button').onclick = () => setView('map');
    document.getElementById('ct-list-button').onclick = () => setView('list');
    const setFlow = value => { flow=value; if(location.hash==='#tower')refresh();else location.hash='#tower'; };
    document.getElementById('ct-submissions').onclick = () => setFlow('submission');
    document.getElementById('ct-revisions').onclick = () => setFlow('revision');
  }
  function list(selected) {
    if (routes[selected]) flow = routes[selected].type === 'revision' ? 'revision' : 'submission';
    show('Control Tower', '', overview(selected) +
      `<section class="ct-queue" aria-labelledby="ct-queue-title"><div class="ct-queue-head"><h2 id="ct-queue-title">${selected==='all'?'All requests':esc(label(selected))}</h2><div class="toolbar">${link('All requests','#tower/all')}${link('New request','#tower/new/'+(selected==='all'?selectedRoutes()[0]:selected),true)}<button class="button" id="ct-export" type="button">Export records</button></div></div><div class="ct-filters"><label>Find a request<input type="search" id="ct-search" placeholder="Title, item, or requestor"></label><label>Status<select id="ct-status"><option value="all">All statuses</option>${Object.entries(statuses).map(([key,name])=>`<option value="${key}">${name}</option>`).join('')}</select></label><label>Attention<select id="ct-attention"><option value="all">All requests</option><option value="new">New to me</option><option value="urgent">Urgent</option></select></label></div><div id="ct-rows" aria-live="polite"></div></section>`);
    wireMap(selected);
    const draw = () => {
      const search = document.getElementById('ct-search').value.toLocaleLowerCase(), status=document.getElementById('ct-status').value, attention=document.getElementById('ct-attention').value;
      const rows = db.requests.filter(r => (selected==='all'||r.route===selected) && (status==='all'||r.status===status) && (attention==='all'||attention==='new'&&unread(r)||attention==='urgent'&&r.priority==='urgent') && [r.title,r.target,r.author.name].join(' ').toLocaleLowerCase().includes(search)).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
      document.getElementById('ct-rows').innerHTML = rows.length ? `<div class="ct-table-wrap"><table class="ct-table"><thead><tr><th>Request</th><th>Requestor</th><th>Submitted</th><th>Status</th></tr></thead><tbody>${rows.map(r=>`<tr><td><a href="${href(r.id)}">${esc(r.title||'Untitled draft')}</a><small>${esc(label(r.route))} · ${esc(r.target||'No target yet')} · ${esc(r.version||'No version yet')}</small>${badge(r.shared?'Team':'Browser only')} ${unread(r)?badge('New','ct-new'):''} ${r.priority==='urgent'?badge('Urgent','ct-urgent'):''}</td><td>${esc(r.author.name)}</td><td>${esc(date(r.submittedAt))}</td><td>${badge(statusLabel(r),r.shared&&r.status==='approved'?'ct-approved':'')}${legacyContent(r)?'<small>Not applied to Beta · original record: '+esc(statuses[r.status])+'</small>':''}</td></tr>`).join('')}</tbody></table></div>` : `<div class="empty-state"><h3>${problem?'Requests unavailable':'No matching requests'}</h3><p>${problem?'Stored data could not be read; it has not been replaced.':db.requests.length?'Adjust the filters or create a request.':'Send a saved chapter from Content Studio to create a team request.'}</p></div>`;
    };
    ['ct-search','ct-status','ct-attention'].forEach(id=>document.getElementById(id).addEventListener(id==='ct-search'?'input':'change',draw)); draw();
    document.getElementById('ct-export').onclick=()=>{
      try { const data=db, url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})); const a=document.createElement('a');a.href=url;a.download='control-tower-records.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000); } catch(error){fail(error);}
    };
  }
  function field(key, title, value='', hint='', multiline=false, required=true) {
    return `<label class="ct-field" for="ct-${key}"><span>${esc(title)}${required?' <b aria-hidden="true">*</b>':' · optional'}</span>${hint?`<small>${esc(hint)}</small>`:''}${multiline?`<textarea id="ct-${key}" name="${key}" rows="4" maxlength="12000" ${required?'required':''}>${esc(value)}</textarea>`:`<input id="ct-${key}" name="${key}" value="${esc(value)}" maxlength="${key==='title'?200:1000}" ${required?'required':''}>`}</label>`;
  }
  function form(route, original=null, previous=null) {
    const values = original || previous || {}, type=routes[route].type;
    show(original?'Edit draft':previous?'Resubmit request':'New request', label(route) + ' · ' + types[type],
      '<div class="toolbar">'+link('Back to requests','#tower/'+route)+(previous?link('Previous submission',href(previous.id)):'')+'</div>'+
      (previous?.commonSnapshot ? note('The submitted copy is retained. To change the content, save and send a new draft from Common Studio.') + link('Open Common Studio', '#common/' + previous.commonSnapshot.chapter) : '')+
      (previous?.contentSnapshot ? note('The existing submitted content copy is retained here. To change the content itself, save and send a new draft from Content Studio.') + link('Open Content Studio', '#studio/' + studioScope(previous.contentSnapshot.course) + '/' + previous.contentSnapshot.chapter) : '')+
      (previous?note('This creates a new submission linked to the previous request. Explain the response to the review; the previous submission and decision remain unchanged.'):'')+
      `<form id="ct-request-form" class="ct-form"><div class="ct-form-meta">${badge(types[type])}<strong>${esc(label(route))}</strong><span>Requestor: ${esc(original?.author.name||person||'Set your name above')}</span></div>`+
      (!original&&!previous?`<label class="ct-field">Request route<select id="ct-route">${Object.keys(routes).map(id=>`<option value="${id}" ${id===route?'selected':''}>${esc(label(id))} · ${types[routes[id].type]}</option>`).join('')}</select></label>`:'')+
      field('title','Title',values.title,'Summarize the request in one sentence.')+
      `<div class="ct-form-grid">${field('target','Target item / course',values.target)}${field('version','Exact version',values.version,'Use a version number or commit reference, not “latest”.')}</div>`+
      field('targetRef','Target reference',values.targetRef,'A URL, commit, or file reference that identifies the artifact for review. Linked files are not copied into this prototype.')+
      field('details','Request details',values.details,'What are you requesting, and why?',true)+
      field('outcome','Expected outcome',values.outcome,'What should be true when this request is complete?',true)+
      extras[type].map(([key,title,hint])=>field(key,title,values[key],hint,true)).join('')+
      field('references','References',values.references,'Related feedback, marked locations, documents, or links.',true,false)+
      `<label class="ct-field">Priority<select id="ct-priority" name="priority"><option value="normal">Normal</option><option value="urgent" ${values.priority==='urgent'?'selected':''}>Urgent</option></select></label><div id="ct-urgent-field">${field('urgentReason','Urgency reason',values.urgentReason,'Explain the deadline or impact.',true,false)}</div>`+
      (previous||original?.parentId?field('response','Response to the previous review',original?.response||'','Explain what changed to address the requested revision.',true):'')+
      '<p class="ct-caption">Required fields are marked *. Submitting fixes this request text for review. Linked artifact contents are not frozen. Approval is separate from application.</p><p id="ct-form-message" class="ct-message" role="alert" tabindex="-1"></p><div class="toolbar"><button class="button" type="submit" value="draft" formnovalidate>Save draft</button><button class="button primary" type="submit" value="submit">Submit request</button></div></form>');
    const formElement=document.getElementById('ct-request-form');
    formElement.addEventListener('input',()=>{dirty=true;});
    function priority(){const urgent=document.getElementById('ct-priority').value==='urgent';document.getElementById('ct-urgent-field').hidden=!urgent;document.getElementById('ct-urgentReason').required=urgent;}
    priority();document.getElementById('ct-priority').addEventListener('change',priority);
    document.getElementById('ct-route')?.addEventListener('change',e=>{const next=e.target.value;if(dirty&&!confirm('Change route and discard the unsaved form?')){e.target.value=route;return;}dirty=false;location.hash='#tower/new/'+next;});
    formElement.addEventListener('submit',e=>{
      e.preventDefault();
      try {
        requirePerson(); const submit=e.submitter?.value==='submit';
        const data=Object.fromEntries(new FormData(formElement)); Object.keys(data).forEach(key=>{data[key]=data[key].trim();});
        if(!data.title)throw Error('Enter a title before saving a draft.');
        if(submit){
          const required=['title','target','version','targetRef','details','outcome',...extras[type].map(x=>x[0])];
          if(data.priority==='urgent')required.push('urgentReason');if(previous||original?.parentId)required.push('response');
          if(required.some(key=>!data[key]))throw Error('Complete all required fields before submitting.');
          if(/^(latest|current|working copy)$/i.test(data.version))throw Error('Use an exact version or commit reference.');
        }
        if(data.priority!=='urgent')data.urgentReason='';
        let id=original?.id;
        if(original){
          update(id,original.rev,r=>{if(r.status!=='draft')throw Error('Only drafts can be edited.');Object.assign(r,data);if(submit){r.status='pending';r.submittedAt=now();}event(r,submit?'Submitted':'Draft saved');});
        }else{
          id=crypto.randomUUID();
          const request={...data,id,route,type,author:{name:person,key:personKey()},createdAt:now(),submittedAt:submit?now():null,status:submit?'pending':'draft',rev:1,parentId:previous?.id||null,seenBy:{},events:[]};
          if (previous?.commonSnapshot) request.commonSnapshot = JSON.parse(JSON.stringify(previous.commonSnapshot));
          if (previous?.contentSnapshot) request.contentSnapshot = JSON.parse(JSON.stringify(previous.contentSnapshot));
          event(request,submit?'Submitted':'Draft saved');
          write(store=>{
            if(previous){const parent=store.requests.find(r=>r.id===previous.id);if(!parent||parent.status!=='revision')throw Error('The previous request is not awaiting revision.');if(store.requests.some(r=>r.parentId===previous.id))throw Error('A resubmission already exists. Open it from the previous request.');}
            store.requests.push(request);
          });
        }
        dirty=false; location.hash=submit?'#tower/'+route:href(id);
      }catch(error){fail(error,'ct-form-message');}
    });
  }
  function textBlock(title,value){return `<section class="ct-detail-section"><h3>${esc(title)}</h3><p class="ct-preserve">${esc(value||'Not provided')}</p></section>`;}
  function reference(value){
    try {const url=new URL(value);if(['http:','https:'].includes(url.protocol))return `<a class="button" href="${esc(url.href)}" target="_blank" rel="noopener noreferrer">Open target reference ↗</a>`;}catch{}
    return '';
  }
  function detail(id) {
    let request=db.requests.find(r=>r.id===id);
    if(!request){show('Request not found','This request is unavailable. Sign in and refresh shared requests.',link('Back to requests','#tower/all'));return;}
    if(!request.shared&&request.status!=='draft'&&person&&!Object.hasOwn(request.seenBy,personKey())){
      try {update(request.id,request.rev,r=>{r.seenBy={...r.seenBy,[personKey()]:now()};});request=db.requests.find(r=>r.id===id);}catch(error){problem=error.message;}
    }
    const parent=db.requests.find(r=>r.id===request.parentId),child=db.requests.find(r=>r.parentId===id);
    const controls=legacyContent(request) ? '' : request.shared ? (request.status==='revision'?link(request.contentSnapshot.course === 'common' ? 'Open Common Studio' : 'Open Content Studio', '?lang='+(request.contentSnapshot.locale||'en')+(request.contentSnapshot.course === 'common' ? '#common/' + request.contentSnapshot.chapter : '#studio/'+studioScope(request.contentSnapshot.course)+'/'+request.contentSnapshot.chapter),true):'') : request.status==='draft'?link('Edit draft','#tower/edit/'+id,true):request.status==='revision'?(child?link('Open resubmission',href(child.id),true):link('Revise and resubmit','#tower/resubmit/'+id,true)):'';
    const history=request.events.map(e=>`<li><div><strong>${esc(e.action)}</strong><span>${esc(e.by)} · ${esc(date(e.at))}</span></div>${e.reason?`<p class="ct-preserve">${esc(e.reason)}</p>`:''}</li>`).join('');
    const fields=[['Target item / course',request.target],['Exact version',request.version],['Target reference',request.targetRef],['Request details',request.details],['Expected outcome',request.outcome],...extras[request.type].map(([key,title])=>[title,request[key]]),['References',request.references],...(request.priority==='urgent'?[['Urgency reason',request.urgentReason]]:[]),...(request.parentId?[['Response to previous review',request.response]]:[])];
    show(request.title||'Untitled draft',label(request.route)+' · '+types[request.type],
      '<div class="toolbar">'+link('Back to requests','#tower/'+request.route)+controls+'</div>'+
      `<div class="ct-detail-meta">${badge(request.shared?'Team':'Browser only')}${badge(statusLabel(request),request.shared&&request.status==='approved'?'ct-approved':'')}${request.priority==='urgent'?badge('Urgent','ct-urgent'):''}<span>Requested by <strong>${esc(request.author.name)}</strong></span><span>${esc(date(request.submittedAt))}</span></div>`+
      (parent?`<div class="ct-previous">${link('Previous submission',href(parent.id))}<p><strong>Previous decision</strong></p><p class="ct-preserve">${esc(parent.decision?.reason||'No decision reason recorded.')}</p><details><summary>Compare with the previous submission</summary>${textBlock('Previous target and version',parent.target+' · '+parent.version)}${textBlock('Previous request details',parent.details)}${textBlock('Previous expected outcome',parent.outcome)}</details></div>`:'')+
      `<div class="ct-detail-grid"><article class="ct-detail-card">${contentReview(request,fields)}</article><aside><section class="ct-detail-card"><h2>${request.shared && request.status==='approved'?(request.approvalResult?.no_op?'Already in Beta':'Applied to Beta'):'Review &amp; decision'}</h2>${legacyContent(request) ? resubmitGuide(request) : request.shared && request.status==='pending' && window.AIWiseSharedStudio.snapshot().role !== 'admin' ? '<p>Awaiting administrator review. Only administrators can make a decision.</p>' : request.status==='pending'?`<p>Review the target reference and request before recording a decision as <strong>${esc(request.shared ? (window.AIWiseAuth.snapshot().user?.displayName || 'Administrator') : person||'your local profile')}</strong>.</p><form id="ct-decision-form">${field('decisionReason','Decision reason','','For a revision request, specify exactly what needs to change.',true)}<p id="ct-decision-message" class="ct-message" role="alert" tabindex="-1"></p><div class="ct-decision-buttons"><button class="button primary" value="approved" type="submit">${request.shared?'Approve & apply to Beta':'Approve'}</button><button class="button" value="revision" type="submit">Request revision</button><button class="button ct-reject" value="rejected" type="submit">Reject</button></div></form>`:request.decision?`<p><strong>${esc(statuses[request.status])}</strong> by ${esc(request.decision.by)}</p><p class="ct-preserve">${esc(request.decision.reason)}</p>`:'<p>Save and submit the draft to request a review.</p>'}${nextStep(request)}</section><details class="ct-detail-card ct-processing" data-processing><summary>Processing details <span class="ct-processing-alert" data-processing-alert hidden>Needs attention</span></summary><div data-github-status></div><section class="ct-processing-history"><h3>Request history</h3><p>Who submitted and reviewed this request, with their notes.</p><ol class="ct-history">${history||'<li>No activity recorded yet.</li>'}</ol></section></details></aside></div>`);
    const localProfile=document.querySelector('.ct-local');
    if(request.shared && localProfile)localProfile.hidden=true;
    if(request.shared && request.status==='approved' && !request.approvalResult?.no_op && window.AIWiseGitHubPublishing){
      const host=document.querySelector('[data-github-status]'),details=document.querySelector('[data-processing]'),alert=document.querySelector('[data-processing-alert]');
      let needsAttention=false;
      cleanup.push(window.AIWiseGitHubPublishing.mount(host,request.id,{onStatus:({attention})=>{
        if(attention&&!needsAttention)details.open=true;
        needsAttention=attention;alert.hidden=!attention;
      }}));
    }
    const decisionForm=document.getElementById('ct-decision-form');
    decisionForm?.addEventListener('input',()=>{dirty=true;});
    decisionForm?.addEventListener('submit',async e=>{
      e.preventDefault();
      try {
        if(legacyContent(request))throw Error('Open Studio and resubmit this content as a team request.');
        if(e.submitter?.disabled)return;
        const status=e.submitter?.value,reason=document.getElementById('ct-decisionReason').value.trim();
        if(!['approved','revision','rejected'].includes(status)||!reason)throw Error('Enter a reason and choose a decision.');
        if(request.shared){
          decisionForm.querySelectorAll('button').forEach(b=>b.disabled=true);
          if(status==='approved'){
            const applied=await window.AIWiseApprovalReview.review(request,reason);
            if(!applied){decisionForm.querySelectorAll('button').forEach(b=>b.disabled=false);return;}
          }else await window.AIWiseSharedStudio.decide(request.id,request.rev,status,reason);
        } else { requirePerson();
        update(request.id,request.rev,r=>{if(r.status!=='pending')throw Error('This request already has a decision.');r.status=status;r.decision={status,reason,by:person,at:now()};event(r,statuses[status],reason);}); }
        dirty=false;await refresh();document.getElementById('room-title')?.focus({preventScroll:true});
      }catch(error){fail(error,'ct-decision-message');decisionForm.querySelectorAll('button').forEach(b=>b.disabled=false);}
    });
  }
  function nextStep(request) {
    if (!request.shared) return '';
    const snapshot=request.contentSnapshot;
    const reviewUrl='closing.html?'+new URLSearchParams({lang:snapshot.locale||'en',course:window.AIWiseCourseRegistry.previewCourse(snapshot.course),page:snapshot.chapter});
    const release=link('Review & publish',reviewUrl);
    if (request.status==='approved' && request.approvalResult?.no_op) return '<div class="ct-next-step"><h3>Already reflected in Beta</h3><p>The reviewed result was already in Beta. This approval recorded the decision without replacing content or creating another deployment.</p>'+link('Preview in Beta →',betaLink(request),true)+release+'<p>Publishing to students remains a separate action.</p></div>';
    if (request.status==='approved') return '<div class="ct-next-step"><h3>Next: review in Beta</h3><p>Your changes were added to the current Beta review copy. Open the preview to check them with the team. It shows the latest approved content.</p>'+link('Preview in Beta →',betaLink(request),true)+release+'<p class="ct-publication-note"><strong>Student site:</strong> this approval does not publish to students. After the Beta review, an administrator uses <strong>Publish to students</strong> to release the reviewed content.</p></div>';
    if (request.status==='pending') return '<p class="ct-publication-note">Approval adds these changes to the current Beta review copy. The student site updates only after a separate <strong>Publish to students</strong> confirmation.</p>';
    if (request.status==='revision') return '<p class="ct-publication-note">Update the content in Studio and submit it again. This request has not changed Beta or the student site.</p>';
    return '<p class="ct-publication-note">This request has not changed Beta or the student site.</p>';
  }
  function submissionName() {
    return window.AIWiseAuth?.snapshot().user?.displayName || 'Team member';
  }
  async function submitStudioDraft(input) {
    if (localStorage.getItem(`aiwise_content_studio_${input.course}_${input.chapter}${input.locale==='nl'?'_nl':''}_v1`) !== input.raw) throw Error('This draft changed in another tab. Reload before submitting.');
    return window.AIWiseSharedStudio.submit(input);
  }
  async function submitCommonDraft(input) {
    if (localStorage.getItem(`aiwise_common_studio_${input.chapter}${input.locale==='nl'?'_nl':''}_v1`) !== input.raw) throw Error('This draft changed in another tab. Reload before submitting.');
    const draft = JSON.parse(input.raw);
    if (!validCommonSnapshot(draft) || draft.chapter !== input.chapter || (draft.locale||'en') !== (input.locale||'en') ||
        JSON.stringify(draft.slots) !== JSON.stringify(input.slots) || JSON.stringify(draft.baseSlots) !== JSON.stringify(input.baseSlots))
      throw Error('This saved draft cannot be submitted. Reload the editor and try again.');
    return window.AIWiseSharedStudio.submit({...input, course:'common'});
  }
  const contentLabel = key => key.replace(/^(?:c[123]|map|home)\./, '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[._]/g, ' ').replace(/^./, c => c.toUpperCase());
  function sameContent(a,b) {
    if (a === b) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
    const keys=Object.keys(a);
    return keys.length===Object.keys(b).length && keys.every(key=>Object.hasOwn(b,key)&&sameContent(a[key],b[key]));
  }
  function changedFields(before,after,path=[]) {
    if (sameContent(before,after)) return [];
    if (before && after && typeof before==='object' && typeof after==='object' && Array.isArray(before)===Array.isArray(after)) {
      return [...new Set([...Object.keys(before),...Object.keys(after)])].flatMap(key=>changedFields(before[key],after[key],[...path,Array.isArray(after)?'Item '+(Number(key)+1):contentLabel(key)]));
    }
    return [{before,after,path}];
  }
  function comparisonValue(value) {
    if (value===undefined) return '<p class="ct-change-empty">Not present</p>';
    if (value===null || value==='') return '<p class="ct-change-empty">Empty</p>';
    if (Array.isArray(value)) return value.length?'<ol>'+value.map(v=>'<li>'+comparisonValue(v)+'</li>').join('')+'</ol>':'<p class="ct-change-empty">Empty list</p>';
    if (typeof value==='object') return Object.keys(value).length?'<dl>'+Object.entries(value).map(([key,v])=>'<dt>'+esc(contentLabel(key))+'</dt><dd>'+comparisonValue(v)+'</dd>').join('')+'</dl>':'<p class="ct-change-empty">Empty</p>';
    return '<p class="ct-preserve">'+esc(value)+'</p>';
  }
  function studioComparison(before,after,snapshot) {
    const empty={version:1,boxes:[],formats:[]};before=before||empty;after=after||empty;
    const rich=runs=>Array.isArray(runs)?runs.map(run=>{
      const style=[run.bold?'font-weight:700':'',run.italic?'font-style:italic':'',/^#[0-9a-f]{6}$/i.test(run.color||'')?'color:'+run.color:'',[14,16,18,22,28,36].includes(run.size)?'font-size:'+run.size+'px':''].filter(Boolean).join(';');
      return '<span style="'+style+'">'+esc(run.text||'')+'</span>';
    }).join(''):'';
    const box=b=>b?'<div style="text-align:'+(['left','center','right'].includes(b.align)?b.align:'left')+'">'+(b.fields||[]).map((r,i)=>'<'+(i?'p':'h4')+' class="ct-preserve">'+rich(r)+'</'+(i?'p':'h4')+'>').join('')+'</div><p class="ct-caption">'+(b.slot==='c2.examples'&&b.template==='text'?'Example '+((b.example??0)+1):'After existing box '+(Number(b.anchor)+1))+' · '+esc(b.align)+(b.size?' · '+esc(b.size)+' px':' · Original size')+'</p>':'<p class="ct-change-empty">Not present</p>';
    const pair=(title,a,b)=>'<section class="ct-change-item"><h3>'+esc(title)+'</h3><div class="ct-change-pair"><section class="ct-change-before" aria-label="Before"><h5>Before</h5>'+a+'</section><section class="ct-change-after" aria-label="After"><h5>After</h5>'+b+'</section></div></section>';
    const result=[];
    for(const id of new Set([...before.boxes,...after.boxes].map(b=>b.id))){const a=before.boxes.find(b=>b.id===id),b=after.boxes.find(b=>b.id===id);if(!sameContent(a,b)||before.boxes.indexOf(a)!==after.boxes.indexOf(b))result.push(pair(!a?'Added box':!b?'Removed box':'Updated box',box(a),box(b)));}
    const identity=f=>JSON.stringify([f.slot,f.path]);
    for(const id of new Set([...before.formats,...after.formats].map(identity))){const a=before.formats.find(f=>identity(f)===id),b=after.formats.find(f=>identity(f)===id);if(sameContent(a,b))continue;const f=b||a;
      const text=slots=>f.path.reduce((v,k)=>v?.[k],slots?.[f.slot]);
      result.push(pair('Text formatting · '+(f.path.at(-1)||contentLabel(f.slot)), '<p class="ct-preserve">'+rich(a?.runs||[{text:text(snapshot.baseSlots)||''}])+'</p>','<p class="ct-preserve">'+rich(b?.runs||[{text:text(snapshot.slots)||''}])+'</p>'));
    }
    return result;
  }
  function contentReview(request,fields) {
    const snapshot=request.commonSnapshot||request.contentSnapshot;
    if(request.approvalResult && !request.showingApplied){
      const applied={...request,showingApplied:true,approvalResult:null,contentSnapshot:{...snapshot,baseSlots:request.approvalResult.base_slots,slots:request.approvalResult.slots}};
      return '<h2>Approved result</h2><p>This records the reviewed result relative to Beta at approval time. The original submission is preserved below.</p>'+contentReview(applied,[])+ '<details class="ct-request-details"><summary>Original submitted request</summary>'+contentReview({...request,approvalResult:null},fields)+'</details>';
    }
    const details=fields.map(([title,value])=>textBlock(title,value)).join('')+reference(request.targetRef);
    if (!snapshot) return details;
    const baseline=snapshot.baseSlots;
    const changes=baseline?[...new Set([...Object.keys(baseline),...Object.keys(snapshot.slots)])].flatMap(key=>{
      if(key==='_studio')return studioComparison(baseline[key],snapshot.slots[key],snapshot);
      const rows=changedFields(baseline[key],snapshot.slots[key]);
      if (!rows.length) return [];
      const common=snapshot.scope==='common'||snapshot.course==='common';
      const title=key==='_studio'?'Added boxes & text formatting':common?snapshot.blockTitles?.[key]||String(Object.values(baseline[key]||snapshot.slots[key]||{})[0]||'Shared content').trim().slice(0,90):contentLabel(key);
      return [`<section class="ct-change-item"><h3>${esc(title)}</h3>${rows.map(row=>`${row.path.length?'<h4>'+esc(row.path.join(' · '))+'</h4>':''}<div class="ct-change-pair"><section class="ct-change-before" aria-label="Before"><h5>Before</h5>${comparisonValue(row.before)}</section><section class="ct-change-after" aria-label="After"><h5>After</h5>${comparisonValue(row.after)}</section></div>`).join('')}</section>`];
    }):[];
    return '<section class="ct-content-changes"><h2>Changes</h2>'+ (changes.length?changes.join(''):'<p>'+ (baseline?'No content changes in this request.':'The earlier content is unavailable for comparison.')+'</p>')+'</section><details class="ct-request-details"><summary>Request details</summary>'+details+submittedContent(snapshot)+'</details>';
  }
  function submittedContent(snapshot) {
    if (!snapshot) return '';
    const title = key => key.replace(/^(?:c[123]|home)\./, '').replace(/[._]/g, ' ').replace(/^./, c => c.toUpperCase());
    function valueMarkup(value) {
      if (value === null || typeof value !== 'object') return `<p class="ct-preserve">${esc(value)}</p>`;
      if (Array.isArray(value)) return '<ol class="ct-snapshot-list">' + value.map(item => `<li>${valueMarkup(item)}</li>`).join('') + '</ol>';
      return '<dl class="ct-snapshot-fields">' + Object.entries(value).map(([key, value]) => `<dt>${esc(title(key))}</dt><dd>${valueMarkup(value)}</dd>`).join('') + '</dl>';
    }
    return `<section class="ct-detail-section ct-submitted-content"><h2>Submitted content</h2><p>Saved ${esc(date(snapshot.savedAt))}. This copy stays with this request when the ${(snapshot.scope === 'common' || snapshot.course === 'common') ? 'Common' : 'Content'} Studio draft changes.</p>` +
      Object.entries(snapshot.slots).filter(([path])=>path!=='_studio').map(([path, value]) => `<details class="ct-snapshot-item"><summary>${esc((snapshot.scope === 'common' || snapshot.course === 'common') ? snapshot.blockTitles?.[path] || String(Object.values(snapshot.baseSlots?.[path] || {})[0] || 'Shared content').trim().slice(0,90) : title(path))} ${JSON.stringify(value) !== JSON.stringify(snapshot.baseSlots?.[path]) ? badge('Changed') : ''}</summary>${valueMarkup(value)}</details>`).join('') + '</section>';
  }
  function dispose() { renderVersion++; cleanup.forEach(fn=>fn());cleanup=[];dirty=false; }
  async function render(part, shellFunction) {
    dispose();shell=shellFunction;problem='';
    const version=renderVersion;
    if(part==='release'||part==='new/release'){cleanup.push(window.AIWisePublishedRelease.render(shell));return;}
    shell('tower','Control Tower','', '<p role="status">Loading requests…</p>',false);
    const shared=await window.AIWiseSharedStudio.refresh();
    if(version!==renderVersion)return;
    try {person=accountName()||localStorage.getItem(PERSON)||'';db=read();}catch(error){problem=error.message||'Browser storage is unavailable.';db={schema:1,requests:[]};}
    db.requests.push(...shared.rows);
    const [view='',id='']=part.split('/');
    if(view==='request'){detail(id);return;}
    if(view==='new'&&routes[id]){form(id);return;}
    if(['edit','resubmit'].includes(view)){
      const r=db.requests.find(item=>item.id===id);
      if(r&&view==='edit'&&r.status==='draft'){form(r.route,r);return;}
      if(r&&view==='resubmit'&&r.status==='revision'){
        const child=db.requests.find(item=>item.parentId===id);
        if(child){detail(child.id);return;}form(r.route,null,r);return;
      }
      show('Request unavailable','This request cannot be edited or resubmitted in its current state.',link('Back to requests','#tower/all'));return;
    }
    list(routes[view]?view:'all');
  }
  window.AIWiseAuth.subscribe(state=>{ if(!location.hash.startsWith('#tower') || !shell)return; if(state.status==='member'){refresh();return;} dispose(); db={schema:1,requests:[]};person='';show('Control Tower','',note('Sign in with an approved team account to view shared requests.')+link('Open requests','#tower/all')); });
  window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
  window.addEventListener('storage',e=>{if(e.key===KEY&&location.hash.startsWith('#tower')){
    if(dirty)fail(Error('Records changed in another tab. Your unsaved text is still here; reload before saving.'));
    else refresh();
  }});
  function getOverview() {
    const requests = [...read().requests, ...window.AIWiseSharedStudio.snapshot().rows];
    return { pending: requests.filter(r => r.status === 'pending').length,
      urgent: requests.filter(r => r.status === 'pending' && r.priority === 'urgent').length,
      updates: requests.map(r => ({title: `${r.title || 'Untitled request'} · ${statusLabel(r)}`, href: href(r.id), at: r.events.at(-1)?.at || r.submittedAt || ''})) };
  }
  window.AIWiseControlTower={render,dispose,submissionName,submitStudioDraft,submitCommonDraft,overview:getOverview,canLeave:()=>!dirty||confirm('Leave without saving your changes?')};
})();
