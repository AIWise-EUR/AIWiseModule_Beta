// Submit saved team stars on this page. Local drafts never enter this request.
(() => {
  const link=document.getElementById('review-link');
  const dialog=document.getElementById('editor-review');
  if (!link || !dialog) return;
  const q=selector=>dialog.querySelector(selector);
  const status=q('[role=status]'), list=q('[data-requests]'), send=q('[data-submit]'), summary=q('textarea');
  let busy=false, epoch=0;
  function node(tag,text) {
    const el=document.createElement(tag);
    el.textContent=text;
    return el;
  }
  async function rpc(p) {
    const client=await window.AIWiseBackend.getClient();
    const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),15000);
    try {
      const {data,error}=await client.rpc('workspace_editor_review',{p}).abortSignal(controller.signal);
      if(error) throw Error(['PGRST202','42883'].includes(error.code)?
        'Editor review needs setup. Open Workspace home → Setup status.':error.message);
      return data;
    } finally { clearTimeout(timer); }
  }
  function show(row) {
    const section=node('section','');
    section.append(node('strong',row.scope==='common'?'All bachelors':row.scope));
    const changes=Object.entries(row.changes);
    section.append(node('p',row.first_dutch?'First Dutch approval · wording unchanged. Dutch can only be published once it has been approved.':
      row.words+' starred text items · '+changes.length+' changed content blocks'));
    if(row.first_dutch) {list.append(section);return;}
    if(row.layout) section.append(node('p',row.layout.ops.length?
      'Page layout · '+row.layout.ops.length+' actions':'Restore original page layout'));
    const details=node('details','');
    details.append(node('summary','View submitted content'));
    for(const [key,value] of changes) details.append(node('h4',key),node('p',JSON.stringify(value,null,2)));
    for(const op of row.layout?.ops||[]) details.append(node('p',[op.type,op.target,op.how||op.as,op.before||op.after||op.of,op.words?.join(' ')].filter(Boolean).join(' · ')));
    section.append(details);
    list.append(section);
  }
  dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
  dialog.addEventListener('close',()=>epoch++);
  q('[data-close]').onclick=()=>dialog.close();
  link.addEventListener('click',async event=>{
    if(!link.dataset.unified || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    const {state}=window.AIWiseLab, model=state.model, token=++epoch;
    list.replaceChildren();
    summary.value='';
    summary.parentElement.hidden=true;
    send.hidden=true;
    q('[data-overview]').href=link.href;
    q('h2').textContent='Submit for review';
    q('[data-context]').textContent=state.course+' · '+state.chapter.toUpperCase()+' · '+state.language.toUpperCase();
    status.textContent='Checking team selections…';
    dialog.showModal();
    try {
      if(!model || state.editing || !document.body.hasAttribute('data-recovery-ready') ||
         document.querySelector('#lab-frame').hasAttribute('data-loading'))
        throw Error('Finish editing and wait for the page to be ready.');
      const runs={};
      for(const {item,ident} of window.AIWiseWording.cards(model)) {
        runs[item.id]={hash:ident.base_hash,fields:item.slot?(item.example?['bad','good']:['']):item.base.keys};
      }
      const args={scope:state.course.split('.')[0],chapter:state.chapter,locale:state.language,runs,
        layout_hash:await window.AIWiseLayouts.fingerprint(model)};
      const result=await rpc({...args,action:'preview'});
      if(token!==epoch) return;
      if(!result.requests.length) throw Error('No starred changes to submit. Use Show edits to choose a saved variation.');
      result.requests.forEach(show);
      status.textContent=(result.page?'★ '+result.page+' · ':'')+
        (result.requests.length===1?'One request':'Separate requests for shared and bachelor content')+
        ' for Control Tower. '+(result.requests.every(row=>row.first_dutch)?'The Dutch text is sent as it is.':
        'Only saved, starred changes on this page are included.')+' Local edits stay in this browser.';
      summary.parentElement.hidden=false;
      send.hidden=false;
      send.disabled=true;
      summary.oninput=()=>send.disabled=busy || !summary.value.trim();
      send.onclick=async()=>{
        if(busy || !summary.value.trim())return;
        busy=send.disabled=summary.disabled=q('[data-close]').disabled=true;
        status.textContent='Sending to Control Tower…';
        try {
          if(state.model!==model)throw Error('Page changed. Reopen review.');
          const {ids}=await rpc({...args,action:'submit',fingerprint:result.fingerprint,summary:summary.value.trim()});
          list.replaceChildren();
          summary.parentElement.hidden=send.hidden=true;
          q('h2').textContent='Awaiting approval';
          status.textContent='Control Tower has the submitted copy. Students will see changes only after approval and publication.';
          ids.forEach((id,i)=>{
            const a=node('a','View request · '+result.requests[i].scope+' ↗');
            a.href='./#tower/request/'+encodeURIComponent(id);
            a.target='_blank';a.rel='noopener';
            list.append(a);
          });
        } catch(error) {status.textContent=error.message+' Check Control Tower before retrying.';}
        finally {busy=summary.disabled=q('[data-close]').disabled=false;send.disabled=false;}
      };
    } catch(error) { if(token===epoch)status.textContent=error.message; }
  });
})();
