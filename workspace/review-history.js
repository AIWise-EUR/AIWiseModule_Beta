(() => {
  'use strict';
  const KEY = 'aiwise_control_tower_v1';
  const routes = {
    profiler: { from: 'Course Profiler Manager', to: 'Beta', type: 'submission', lane: 'profiler' },
    studio: { from: 'Course examples', to: 'Beta', type: 'submission', lane: 'studio' },
    common: { from: 'Shared content', to: 'Beta', type: 'submission', lane: 'common' },
    'rev-profiler': { from: 'Beta', to: 'Course Profiler Manager', type: 'revision', lane: 'profiler' },
    'rev-studio': { from: 'Beta', to: 'Course examples', type: 'revision', lane: 'studio' },
    'rev-common': { from: 'Beta', to: 'Shared content', type: 'revision', lane: 'common' },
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
  const href = id => '#history/request/' + encodeURIComponent(id);
  const date = value => value ? new Date(value).toLocaleString(undefined, { dateStyle:'medium', timeStyle:'short' }) : 'Not submitted';
  let shell, db, problem = '', cleanup = [], renderVersion = 0;
  const badge = (text, style = '') => `<span class="ct-tag ${style}">${esc(text)}</span>`;
  const link = (text, url, primary = false) => `<a class="button${primary ? ' primary' : ''}" href="${esc(url)}">${esc(text)}</a>`;
  const note = text => `<p class="notice">${esc(text)}</p>`;
  const legacyContent = r => !r.shared && ['studio','common'].includes(r.route);
  const statusLabel = r => legacyContent(r) ? 'Browser-only record' : r.shared && r.status === 'pending' ? 'Awaiting approval' : r.shared && r.status === 'approved' ? (r.approvalResult?.no_op?'Already in Beta':'Applied to Beta') : statuses[r.status];
  function studioLink(r) {
    const copy = r.commonSnapshot || r.contentSnapshot;
    const common = r.route === 'common';
    const route = common ? '#common' : '#studio';
    if (!copy) return route;
    return '?lang=' + (copy.locale === 'nl' ? 'nl' : 'en') + route + (common ? '/' + copy.chapter : '/' + copy.course + '/' + copy.chapter);
  }
  function localGuide(r) {
    return '<p><strong>Browser-only record</strong></p><p>Keep a copy of the text below. Open the editor, compare with the current page, then save and star your changes.</p>' + link('Open editor',studioLink(r),true);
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
  function fail(error, target = 'ct-message') {
    const element = document.getElementById(target);
    if (element) { element.textContent = error.message || String(error); element.focus(); }
  }
  function show(title, context, body) {
    const state=window.AIWiseReviewRecords.snapshot();
    const toolbar=`<div class="toolbar"><span>${esc(state.error || 'Read-only · Make changes in the editor.')}</span><button class="button" id="ct-refresh-shared" type="button">Refresh history</button></div><p id="ct-message" class="ct-message" role="alert" tabindex="-1">${esc(problem)}</p>`;
    shell('history', title, '<p>Inspect saved copies and decisions. Browser-only records stay on this device.</p>',
      (context ? `<p class="room-lead">${esc(context)}</p>` : '') + toolbar + body, false);
    document.getElementById('ct-refresh-shared').onclick = refresh;
  }
  function refresh() { return render(location.hash.split('/').slice(1).join('/'), shell); }
  function list(selected) {
    show('Review history', '',
      `<section class="ct-queue" aria-labelledby="ct-queue-title"><div class="ct-queue-head"><h2 id="ct-queue-title">${selected==='all'?'All requests':esc(label(selected))}</h2><div class="toolbar">${link('All requests','#history/all')}<button class="button" id="ct-export" type="button">Export records</button></div></div><div class="ct-filters"><label>Find a request<input type="search" id="ct-search" placeholder="Title, item, or requestor"></label><label>Status<select id="ct-status"><option value="all">All statuses</option>${Object.entries(statuses).map(([key,name])=>`<option value="${key}">${name}</option>`).join('')}</select></label><label>Attention<select id="ct-attention"><option value="all">All requests</option><option value="urgent">Urgent</option></select></label></div><div id="ct-rows" aria-live="polite"></div></section>`);

    const draw = () => {
      const search = document.getElementById('ct-search').value.toLocaleLowerCase(), status=document.getElementById('ct-status').value, attention=document.getElementById('ct-attention').value;
      const rows = db.requests.filter(r => (selected==='all'||r.route===selected) && (status==='all'||r.status===status) && (attention==='all'||attention==='urgent'&&r.priority==='urgent') && [r.title,r.target,r.author.name].join(' ').toLocaleLowerCase().includes(search)).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
      document.getElementById('ct-rows').innerHTML = rows.length ? `<div class="ct-table-wrap"><table class="ct-table"><thead><tr><th>Request</th><th>Requestor</th><th>Submitted</th><th>Status</th></tr></thead><tbody>${rows.map(r=>`<tr><td><a href="${href(r.id)}">${esc(r.title||'Untitled draft')}</a><small>${esc(label(r.route))} · ${esc(r.target||'No target yet')} · ${esc(r.version||'No version yet')}</small>${badge(r.shared?'Team':'Browser only')}  ${r.priority==='urgent'?badge('Urgent','ct-urgent'):''}</td><td>${esc(r.author.name)}</td><td>${esc(date(r.submittedAt))}</td><td>${badge(statusLabel(r),r.shared&&r.status==='approved'?'ct-approved':'')}${legacyContent(r)?'<small>Not applied to Beta · original record: '+esc(statuses[r.status])+'</small>':''}</td></tr>`).join('')}</tbody></table></div>` : `<div class="empty-state"><h3>${problem?'Requests unavailable':'No matching requests'}</h3><p>${problem?'Stored data could not be read; it has not been replaced.':db.requests.length?'Adjust the filters.':'Decisions from Final review will appear here.'}</p></div>`;
    };
    ['ct-search','ct-status','ct-attention'].forEach(id=>document.getElementById(id).addEventListener(id==='ct-search'?'input':'change',draw)); draw();
    document.getElementById('ct-export').onclick=()=>{
      try { const data=db, url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})); const a=document.createElement('a');a.href=url;a.download='review-history.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000); } catch(error){fail(error);}
    };
  }
  function textBlock(title,value){return `<section class="ct-detail-section"><h3>${esc(title)}</h3><p class="ct-preserve">${esc(value||'Not provided')}</p></section>`;}
  function reference(value){
    try {const url=new URL(value);if(['http:','https:'].includes(url.protocol))return `<a class="button" href="${esc(url.href)}" target="_blank" rel="noopener noreferrer">Open target reference ↗</a>`;}catch{}
    return '';
  }
  function detail(id) {
    const request=db.requests.find(r=>r.id===id);
    if(!request){show('Request not found','This request is unavailable. Sign in and refresh shared requests.',link('Back to requests','#history/all'));return;}
    const parent=db.requests.find(r=>r.id===request.parentId);
    const decision=request.decision ? `<p><strong>${esc(statuses[request.status])}</strong> by ${esc(request.decision.by)}</p><p class="ct-preserve">${esc(request.decision.reason)}</p>` : '<p>No decision recorded.</p>';
    const history=request.events.map(e=>`<li><div><strong>${esc(e.action)}</strong><span>${esc(e.by)} · ${esc(date(e.at))}</span></div>${e.reason?`<p class="ct-preserve">${esc(e.reason)}</p>`:''}</li>`).join('');
    const fields=[['Target item / course',request.target],['Exact version',request.version],['Target reference',request.targetRef],['Request details',request.details],['Expected outcome',request.outcome],...extras[request.type].map(([key,title])=>[title,request[key]]),['References',request.references],...(request.priority==='urgent'?[['Urgency reason',request.urgentReason]]:[]),...(request.parentId?[['Response to previous review',request.response]]:[])];
    show(request.title||'Untitled draft',label(request.route)+' · '+types[request.type],
      '<div class="toolbar">'+link('Back to requests','#history/'+request.route)+'</div>'+
      `<div class="ct-detail-meta">${badge(request.shared?'Team':'Browser only')}${badge(statusLabel(request),request.shared&&request.status==='approved'?'ct-approved':'')}${request.priority==='urgent'?badge('Urgent','ct-urgent'):''}<span>Requested by <strong>${esc(request.author.name)}</strong></span><span>${esc(date(request.submittedAt))}</span></div>`+
      (parent?`<div class="ct-previous">${link('Previous submission',href(parent.id))}<p><strong>Previous decision</strong></p><p class="ct-preserve">${esc(parent.decision?.reason||'No decision reason recorded.')}</p><details><summary>Compare with the previous submission</summary>${textBlock('Previous target and version',parent.target+' · '+parent.version)}${textBlock('Previous request details',parent.details)}${textBlock('Previous expected outcome',parent.outcome)}</details></div>`:'')+
      `<div class="ct-detail-grid"><article class="ct-detail-card">${contentReview(request,fields)}</article><aside><section class="ct-detail-card"><h2>${request.shared && request.status==='approved'?(request.approvalResult?.no_op?'Already in Beta':'Applied to Beta'):'Decision'}</h2>${decision}${legacyContent(request) ? localGuide(request) : ''}${nextStep(request)}</section><details class="ct-detail-card ct-processing" data-processing><summary>Processing details <span class="ct-processing-alert" data-processing-alert hidden>Needs attention</span></summary><div data-github-status></div><section class="ct-processing-history"><h3>Request history</h3><p>Who submitted and reviewed this request, with their notes.</p><ol class="ct-history">${history||'<li>No activity recorded yet.</li>'}</ol></section></details></aside></div>`);
    if(request.shared && request.status==='approved' && !request.approvalResult?.no_op && window.AIWiseGitHubPublishing){
      const host=document.querySelector('[data-github-status]'),details=document.querySelector('[data-processing]'),alert=document.querySelector('[data-processing-alert]');
      let needsAttention=false;
      cleanup.push(window.AIWiseGitHubPublishing.mount(host,request.id,{onStatus:({attention})=>{
        if(attention&&!needsAttention)details.open=true;
        needsAttention=attention;alert.hidden=!attention;
      }}));
    }
  }
  function nextStep(request) {
    if (!request.shared) return '';
    const release=link('Open editor',studioLink(request));
    if (request.status==='approved' && request.approvalResult?.no_op) return '<div class="ct-next-step"><h3>Already reflected in Beta</h3><p>The reviewed result was already in Beta. This approval recorded the decision without replacing content or creating another deployment.</p>'+link('Preview in Beta →',betaLink(request),true)+release+'<p>Publishing to students remains a separate action.</p></div>';
    if (request.status==='approved') return '<div class="ct-next-step"><h3>Next: review in Beta</h3><p>Your changes were added to the current Beta review copy. Open the preview to check them with the team. It shows the latest approved content.</p>'+link('Preview in Beta →',betaLink(request),true)+release+'<p class="ct-publication-note"><strong>Student site:</strong> this approval does not publish to students. After the Beta review, an administrator uses <strong>Publish to students</strong> to release the reviewed content.</p></div>';
    if (request.status==='pending') return '<p class="ct-publication-note">Approval adds these changes to the current Beta review copy. The student site updates only after a separate <strong>Publish to students</strong> confirmation.</p>';
    if (request.status==='revision') return '<p class="ct-publication-note">Open the editor to revise the content. This request has not changed Beta or the student site.</p>';
    return '<p class="ct-publication-note">This request has not changed Beta or the student site.</p>';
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
    return `<section class="ct-detail-section ct-submitted-content"><h2>Submitted content</h2><p>Saved ${esc(date(snapshot.savedAt))}. This copy stays with this request when the editor draft changes.</p>` +
      Object.entries(snapshot.slots).filter(([path])=>path!=='_studio').map(([path, value]) => `<details class="ct-snapshot-item"><summary>${esc((snapshot.scope === 'common' || snapshot.course === 'common') ? snapshot.blockTitles?.[path] || String(Object.values(snapshot.baseSlots?.[path] || {})[0] || 'Shared content').trim().slice(0,90) : title(path))} ${JSON.stringify(value) !== JSON.stringify(snapshot.baseSlots?.[path]) ? badge('Changed') : ''}</summary>${valueMarkup(value)}</details>`).join('') + '</section>';
  }
  function dispose() { renderVersion++; db=null; cleanup.forEach(fn=>fn());cleanup=[]; }
  async function render(part, shellFunction) {
    dispose();shell=shellFunction;problem='';
    const version=renderVersion;
    if(part==='release'||part==='new/release'){location.replace('#beta/current?publish=1');return;}
    shell('history','Review history','', '<p role="status">Loading requests…</p>',false);
    const shared=await window.AIWiseReviewRecords.refresh();
    if(version!==renderVersion)return;
    try {db=read();}catch(error){problem=error.message||'Browser storage is unavailable.';db={schema:1,requests:[]};}
    db.requests.push(...shared.rows);
    const [view='',id='']=part.split('/');
    if(view==='request'){detail(id);return;}
    if(view==='new'){location.replace('editor.html?mode=edit');return;}
    if(['edit','resubmit'].includes(view)){ detail(id);return; }
    list(Object.hasOwn(routes,view)?view:'all');
  }
  window.addEventListener('storage',e=>{
    if (e.key===KEY && shell && /^#(tower|history)(\/|$)/.test(location.hash) && window.AIWiseAuth.snapshot().role==='admin') refresh();
  });
  function getOverview() {
    const requests = [...read().requests, ...window.AIWiseReviewRecords.snapshot().rows];
    return { pending: requests.filter(r => r.status === 'pending').length,
      urgent: requests.filter(r => r.status === 'pending' && r.priority === 'urgent').length,
      updates: requests.map(r => ({title: `${r.title || 'Untitled request'} · ${statusLabel(r)}`, href: href(r.id), at: r.events.at(-1)?.at || r.submittedAt || ''})) };
  }
  window.AIWiseReviewHistory=Object.freeze({render,dispose,overview:getOverview});
})();
