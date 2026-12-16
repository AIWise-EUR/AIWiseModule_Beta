/* Shared requests are read and changed through authenticated Supabase APIs. */
(() => {
  'use strict';
  let identity = '', generation = 0, rows = [], role = null, error = '', loaded = false;
  function snapshot() { return {rows:rows.map(r=>({...r})),role,error,loaded}; }
  function notify() { window.dispatchEvent(new Event('aiwise:shared-studio')); }
  function friendly(e) {
    if (['PGRST202','PGRST205','42P01','42883'].includes(e?.code)) return Error('Shared review setup is not ready. Ask the administrator to apply the shared Studio database migration.');
    return Error(e?.message || 'Shared requests could not be reached. Check your connection and retry.');
  }
  async function client() {
    if (window.AIWiseAuth.snapshot().status !== 'member' || window.AIWiseAuth.snapshot().role !== 'admin') throw Error('Administrator access is required for content review.');
    return window.AIWiseBackend.getClient();
  }
  async function query(request) {
    const controller = new AbortController(), timer = setTimeout(()=>controller.abort(),15000);
    try { const result = await request.abortSignal(controller.signal); if (result.error) throw friendly(result.error); return result.data; }
    finally { clearTimeout(timer); }
  }
  function convert(r) {
    const name=r.course==='common'?'AI-Wise Common':window.AIWiseCourseRegistry.scopeName(r.course), language=r.locale==='nl'?'Nederlands':'English';
    return {shared:true,editorSnapshot:r.editor_snapshot,id:r.id,route:r.course === 'common' ? 'common' : 'studio',type:'submission',status:r.status,rev:r.revision,
      title:`${name} · ${r.chapter.toUpperCase()} · ${language} content update`,target:`${name} · ${r.chapter.toUpperCase()} · ${language}`,
      version:'Saved draft · '+r.saved_at,targetRef:'Shared content copy · '+r.id,
      details:r.summary,changes:r.summary,outcome:'Apply the approved chapter to Beta.',references:'',priority:'normal',
      author:{name:r.author_name,userId:r.author_id},createdAt:r.submitted_at,submittedAt:r.submitted_at,seenBy:{},
      decision:r.decided_at?{status:r.status,reason:r.decision_reason,by:r.reviewer_name,at:r.decided_at}:null,
      events:[{action:'Submitted to team',by:r.author_name,at:r.submitted_at,reason:r.summary},...(r.decided_at?[{action:r.status==='approved'?(r.approval_result?.no_op?'Approved — already in Beta':'Approved and applied to Beta'):r.status==='revision'?'Revision requested':'Rejected',by:r.reviewer_name,at:r.decided_at,reason:r.decision_reason}]:[])],
      approvalResult:r.approval_result||null,
      contentSnapshot:{schema:1,course:r.course,chapter:r.chapter,locale:r.locale||'en',sourceRelease:r.source_release,courseName:name,savedAt:r.saved_at,slots:r.slots,baseSlots:r.base_slots}};
  }
  async function refresh() {
    const token=++generation, user=window.AIWiseAuth.snapshot();
    if (user.status!=='member' || user.role!=='admin') { rows=[];role=null;error='Administrator access is required for content review.';loaded=false;notify();return snapshot(); }
    try {
      const backend=await client();
      const [ownRole,records]=await Promise.all([query(backend.rpc('workspace_role')),query(backend.from('workspace_submissions').select('*').order('submitted_at',{ascending:false}))]);
      if(token!==generation)return snapshot();
      if(ownRole!=='admin')throw Error('Administrator access is required for content review.');
      role=ownRole;rows=records.map(convert);error='';loaded=true;
    } catch(e) { if(token!==generation)return snapshot(); rows=[];role=null;loaded=false;error=friendly(e).message; }
    notify();return snapshot();
  }
  async function submit({course,chapter,raw,slots,baseSlots,baseRelease,summary,locale='en',sourceRelease=null}) {
    const backend=await client(), user=window.AIWiseAuth.snapshot().user;
    const saved=JSON.parse(raw), owner=user.id;
    const assertOwner=()=>{const now=window.AIWiseAuth.snapshot();if(now.status!=='member'||now.role!=='admin'||now.user?.id!==owner)throw Error('Your account changed. Reopen the submission form.');};
    const sources=await query(backend.from('workspace_content_sources').select('course,chapter,locale').eq('course',course).eq('chapter',chapter).eq('locale',locale));
    assertOwner();
    if(!Array.isArray(sources)||sources.length!==1)throw Error('The server content catalog for '+window.AIWiseCourseRegistry.scopeName(course)+' / '+chapter.toUpperCase()+' / '+locale+' is not ready. Your draft is preserved. Ask the administrator to finish this content area’s setup before submitting.');
    // Stable per-account content ID makes a lost response safe to retry, including across tabs.
    const bytes=new TextEncoder().encode(user.id+'\n'+course+'\n'+chapter+'\n'+locale+'\n'+raw);
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(x=>x.toString(16).padStart(2,'0')).join('');
    const clientId=hash.slice(0,8)+'-'+hash.slice(8,12)+'-4'+hash.slice(13,16)+'-8'+hash.slice(17,20)+'-'+hash.slice(20,32);
    assertOwner();
    const layout=saved.layoutPlan&&window.AIWiseLayoutSync?.changed(baseSlots,slots,saved.layoutPlan.maps)?saved.layoutPlan:null;
    const id=await query(backend.rpc(layout?'workspace_submit_layout_content':'workspace_submit_localized_content',{p_client_id:clientId,p_locale:locale,p_source_release:sourceRelease,p_course:course,p_chapter:chapter,p_slots:slots,p_base_slots:baseSlots,p_base_release:baseRelease||null,p_saved_at:saved.savedAt,p_summary:summary,...(layout?{p_layout:layout}:{})}));
    assertOwner();await refresh();return {id};
  }
  async function decide(id,revision,status,reason) {
    const backend=await client();
    await query(backend.rpc('workspace_decide_content',{p_id:id,p_revision:revision,p_status:status,p_reason:reason}));
    await refresh();
  }
  async function prepareApproval(id,revision) {
    const backend=await client();
    // This read-only RPC is the authoritative readiness check. Older setup scripts
    // overwrote the advisory capability flags while leaving approval fully installed.
    // Never fall back to the legacy whole-chapter approval operation.
    const owner=window.AIWiseAuth.snapshot().user?.id;
    const context=await query(backend.rpc('workspace_prepare_content_approval',{p_id:id,p_revision:revision}));
    const now=window.AIWiseAuth.snapshot();
    if(now.status!=='member'||now.role!=='admin'||now.user?.id!==owner)throw Error('Your account changed. Reopen this request.');
    const object=value=>value&&typeof value==='object'&&!Array.isArray(value);
    if(!object(context)||!['base','draft','latest'].every(key=>object(context[key]))||!Object.hasOwn(context,'release'))
      throw Error('The review service returned an incompatible comparison. Your request has not changed. Ask the administrator to check the approval service.');
    return context;
  }
  async function applyApproval(id,revision,context,resolutions,result,reason) {
    const backend=await client();
    await query(backend.rpc(context.layout?'workspace_apply_layout_approval':'workspace_apply_content_approval',{p_id:id,p_revision:revision,p_expected_release:context.release,p_expected_slots:context.latest,p_resolutions:resolutions,p_result:result,p_reason:reason,...(context.layout?{p_peer_result:window.AIWiseLayoutSync.project(context.base,result,context.layout.peer_base,context.layout.maps)}:{})}));
    await refresh();
  }
  window.AIWiseSharedStudio=Object.freeze({snapshot,refresh,submit,decide,prepareApproval,applyApproval});
  window.AIWiseAuth.subscribe(state=>{
    const key=state.status+':'+(state.user?.id||'')+':'+(state.role||'');
    if(key===identity)return;identity=key;generation++;rows=[];role=null;loaded=false;error='';notify();
    if(state.status==='member' && state.role==='admin')refresh();
  });
})();
