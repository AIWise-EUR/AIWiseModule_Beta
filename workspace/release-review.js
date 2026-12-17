// The team queue and the release candidate are site-wide. Wording and chapter
// options use the current bachelor/language filter. A star never approves a request.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const root = $('release-review');
  if (!root) return;
  const params = new URLSearchParams(location.search);
  let current, expanded=false;
  const courseId = c => c.bachelor+'.'+c.id;
  function course(registry, scope) {
    const courses=registry.courses.filter(c=>c.bachelor===scope);
    return courses.find(c=>courseId(c)===params.get('course')) || courses[0];
  }
  function initialize(registry) {
    const selected=registry.courses.find(c=>courseId(c)===params.get('course'));
    if (selected) $('scope').value=selected.bachelor;
    if (params.get('lang')==='nl') $('locale').value='nl';
  }
  function reset() {
    current=null;
    root.hidden=true;
    $('final-review').hidden=true;
    $('final-review').removeAttribute('href');
    $('request-list').replaceChildren();
    $('chapter-list').replaceChildren();
    $('layout-note').textContent='';
  }
  async function data(query) {
    const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),15000);
    try {
      const {data,error}=await query.abortSignal(controller.signal);
      if (error || !data) throw Error('Review unavailable');
      return data;
    } finally { clearTimeout(timer); }
  }
  async function queue(ctx) {
    const list=$('request-list');
    $('request-count').textContent='Checking requests…';
    $('request-note').textContent='Pending requests stay out of the student release.';
    try {
      const rows=await data(ctx.client.from('workspace_submissions')
        .select('id,course,chapter,locale,summary').eq('status','pending').order('submitted_at',{ascending:false}));
      if (ctx!==current) return;
      $('request-count').textContent=rows.length ? rows.length+' awaiting approval' : 'No pending requests';
      if (!rows.length) list.textContent='No chapter requests are waiting for approval.';
      for (const row of rows) {
        const link=document.createElement('a');
        link.href='./#history/request/'+encodeURIComponent(row.id);
        link.target='_blank'; link.rel='noopener';
        const scope=row.course==='common'?'All bachelors':ctx.registry.bachelors.find(b=>b.id===row.course)?.name || row.course;
        link.textContent=[scope,row.chapter.toUpperCase(),row.locale.toUpperCase(),row.summary].join(' · ')+' ↗';
        list.append(link);
      }
    } catch {
      if (ctx!==current) return;
      $('request-count').textContent='Queue unavailable';
      list.textContent='Refresh review to check pending requests.';
    }
  }
  async function chapters(ctx) {
    if (ctx.loaded) return;
    ctx.loaded=true;
    const {scope,locale,client}=ctx;
    const chapters=['c1','c2','c3'];
    const groups=[...chapters,'map'].map(ch=>['common',ch]);
    groups.push([scope,'c2'],[scope,'c3']);
    const read=(name,p)=>data(client.rpc(name,{p:{action:'load',locale,...p}}));
    const list=$('chapter-list');
    list.textContent='Checking team variations…';
    // The home page has team layouts like a chapter, but no field panels.
    const pages=[...chapters,'map','home'], layoutPages=['home',...chapters];
    const options=await Promise.allSettled(pages.map(chapter=>read('workspace_page_versions',{chapter})));
    if (ctx!==current) return;
    list.replaceChildren();
    groups.forEach(([area,chapter],i)=>{
      const result=options[pages.indexOf(chapter)].value, choices=result?.options?.filter(o=>o.areas.includes(area));
      const star=choices?.find(o=>o.id===result.star);
      const title=chapter==='map'?'System map':chapter.toUpperCase()+' · '+(area==='common'?'Navigation & labels':'Bachelor examples');
      const button=document.createElement('button'), name=document.createElement('strong'), status=document.createElement('span');
      name.textContent=title;
      status.textContent=star?'★ '+star.name:!choices?'Options unavailable':choices.length?choices.length+' saved · no star':'No saved options';
      button.append(name,status);
      button.disabled=!ctx.course || !window.AIWiseFields;
      button.onclick=()=>{
        if (current!==ctx) return;
        window.AIWiseFields.open(title+' · '+locale.toUpperCase(),{scope:area,chapter,lang:locale,course:ctx.course,review:'1'});
      };
      list.append(button);
    });
    const starred=layoutPages.filter(ch=>{const r=options[pages.indexOf(ch)].value;return r?.options?.some(o=>o.id===r.star && o.count);}).map(ch=>ch==='home'?'Home':ch.toUpperCase());
    $('layout-note').textContent='Layout changes stay in the Editor and are excluded from publication.'+
      (starred.length?' Starred here: '+starred.join(', ')+'.':'')+
      (options.some(r=>r.status==='rejected')?' Some layout choices could not be checked.':'');
  }
  function toggle() {
    $('requests').hidden=!expanded;
    $('show-requests').setAttribute('aria-expanded',String(expanded));
    $('show-requests').textContent=current?.review.unified?(expanded?'Hide requests':'View requests'):(expanded?'Hide chapters':'View chapters');
    if (expanded && current && !current.review.unified) chapters(current);
  }
  $('show-requests').onclick=()=>{expanded=!expanded;toggle();};
  $('show-words').onclick=()=>{
    if (current.review.pending) $('pending').querySelector('details').open=true;
    $(current.review.pending?'pending':'controls').scrollIntoView({block:'start'});
  };
  async function candidate(ctx) {
    const {review}=ctx;
    const label=$('release-count'),note=$('release-note'),next=$('final-review');
    label.textContent='Checking Beta…';
    note.textContent='The student release covers the whole site.';
    try {
      const result=await data(ctx.client.rpc('workspace_beta_review_context',{p_version:null}));
      if (ctx!==current) return;
      if (!result.fingerprint) throw Error();
      const p=window.AIWiseBetaChecklist.progress(result);
      label.textContent=p.total?p.reviewed+' of '+p.total+' reviewed':'No changes in Beta';
      note.textContent='Site-wide · '+p.open+' open '+(p.open===1?'memo':'memos')+'. ';
      if (!ctx.overlay || review.pending_stale) {
        note.textContent+=ctx.overlay?'Prepared choices need a new review.':'Check the closing setup before publishing.';
      } else if (!review.unified && !review.pending && review.items.length) {
        note.textContent+='Review and prepare wording first.';
      } else {
        note.textContent+=review.pending?'Includes prepared wording and approved Beta changes.':'Includes approved Beta changes.';
        const query=new URLSearchParams({publish:'1',reviewed:result.fingerprint});
        next.href='./#beta/current?'+query;
        next.hidden=false;
      }
    } catch {
      if (ctx!==current) return;
      label.textContent='Review unavailable';
      note.textContent='Refresh to check the student release.';
    }
  }
  async function show(client,registry,review,{scope,locale},overlay) {
    reset();
    const selected=course(registry,scope);
    const ctx=current={client,registry,review,scope,locale,overlay,course:selected && courseId(selected)};
    const page=['home','c1','c2','c3'].includes(params.get('page'))?params.get('page'):'c1';
    if(ctx.course) {
      const query=new URLSearchParams({course:ctx.course,lang:locale,page});
      history.replaceState(null,'','?'+query);
      $('editor-return').href='./editor.html?'+query+'&launch=1&mode=edit';
    }
    const count=review.items.length;
    $('word-count').textContent=review.pending?'Choices prepared':count+' wording '+(count===1?'item':'items');
    $('word-note').textContent=review.pending?
      (registry.bachelors.find(b=>b.id===review.pending_scope)?.name || review.pending_scope)+' · '+review.pending_locale.toUpperCase()+(review.pending_stale?' · needs review':' · awaiting confirmation'):
      count?'Check C1–C3 below. Shared wording applies to all bachelors in this language.':'No saved wording for this selection.';
    $('show-words').hidden=!count && !review.pending;
    $('show-words').textContent=review.pending?'Check prepared choices':'Review wording';
    $('legacy-fields').hidden=review.unified;
    $('review-step').textContent=review.unified?'02   APPROVED CHANGES':'02   WORDING';
    if(review.unified){
      $('word-count').textContent='Check the Beta preview';
      $('word-note').textContent='Review approved text, examples and layouts together before publishing.';
      $('show-words').hidden=true;
    }
    root.hidden=false;
    toggle();
    await Promise.all([queue(ctx),candidate(ctx)]);
  }
  window.AIWiseReleaseReview={initialize,reset,show};
})();
