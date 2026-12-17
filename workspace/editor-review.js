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
  const site=document.getElementById('site-review');
  function openSite(){
    const frame=site.querySelector('iframe');
    dialog.close();
    frame.src='./index.html#beta/current';
    site.showModal();
    function back(){
      const w=frame.contentDocument && frame.contentWindow;
      if(w?.AIWiseBetaReview?.canLeave()===false || w?.AIWiseBetaSpace?.canLeave()===false ||
         w?.document.querySelector('.release-main[aria-busy="true"],dialog:modal'))return;
      site.close();
      frame.removeAttribute('src');
      link.focus();
    }
    site.querySelector('[data-return]').onclick=back;
    site.oncancel=e=>{e.preventDefault();back();};
  }
  const direct=()=>link.dataset.unified==='final';
  async function rpc(p) {
    const client=await window.AIWiseBackend.getClient();
    const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),15000);
    try {
      const {data,error}=await client.rpc(direct()?'workspace_final_review':'workspace_editor_review',{p}).abortSignal(controller.signal);
      if(error) throw Error(['PGRST202','42883'].includes(error.code)?
        'Editor review needs setup. Open Workspace home → Setup status.':error.message);
      return data;
    } finally { clearTimeout(timer); }
  }
  // Compare only changed fields, including additions and removals inside a block.
  function compare(parent,before,after,path){
    if(before===after)return;
    const nested=value=>value!==null && typeof value==='object';
    if(nested(before)&&nested(after)){
      for(const k of new Set([...Object.keys(before),...Object.keys(after)])){
        compare(parent,before[k],after[k],path+' · '+(Array.isArray(after)?Number(k)+1:k));
      }
      return;
    }
    const text=value=>nested(value)?Object.values(value).map(text).join(' '):String(value??'');
    parent.append(node('h4',path));
    if(before!==undefined)parent.append(node('strong','Before'),node('p',text(before)));
    if(after!==undefined)parent.append(node('strong','After'),node('p',text(after)));
    else parent.append(node('p','Removed'));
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
    details.append(node('summary','View changes'));
    for(const [key,value] of changes) {
      compare(details,row.before?.[key],value,key);
    }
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
    q('h2').textContent=direct()?'Final review':'Submit for review';
    send.textContent=direct()?'Approve for preview':'Submit for review';
    q('[data-overview]').hidden=direct();
    q('[data-overview]').textContent=direct()?'Review site without adding this page':'Review & publish ↗';
    q('[data-overview]').onclick=direct()?e=>{e.preventDefault();if(!busy)openSite();}:null;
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
      q('[data-overview]').hidden=false;
      if(direct() && !result.requests.length){openSite();return;}
      if(!result.requests.length) throw Error('No starred changes to submit. Use Show edits to choose a saved variation.');
      result.requests.forEach(show);
      status.textContent=(result.page?'★ '+result.page+' · ':'')+
        (result.requests.length===1?'One request':'Separate requests for shared and bachelor content')+
        ' for review. '+(result.requests.every(row=>row.first_dutch)?'The Dutch text is sent as it is.':
        'Only saved, starred changes on this page are included.')+' Local edits stay in this browser.';
      if(direct()) status.textContent='Approve these selections for the team preview. Shared layouts may affect both languages. Check all courses and languages before publishing. Local drafts stay private.';
      summary.parentElement.hidden=false;
      send.hidden=false;
      send.disabled=true;
      summary.oninput=()=>send.disabled=busy || !summary.value.trim();
      send.onclick=async()=>{
        if(busy || !summary.value.trim())return;
        busy=send.disabled=summary.disabled=q('[data-close]').disabled=true;
        status.textContent=direct()?'Updating team preview…':'Submitting for review…';
        try {
          if(state.model!==model)throw Error('Page changed. Reopen review.');
          const {ids}=await rpc({...args,action:direct()?'stage':'submit',fingerprint:result.fingerprint,summary:summary.value.trim()});
          if(direct()){openSite();return;}
          list.replaceChildren();
          summary.parentElement.hidden=send.hidden=true;
          q('h2').textContent='Awaiting approval';
          status.textContent='Request saved in Review history. Students will see changes only after approval and publication.';
          ids.forEach((id,i)=>{
            const a=node('a','View request · '+result.requests[i].scope+' ↗');
            a.href='./#tower/request/'+encodeURIComponent(id);
            a.target='_blank';a.rel='noopener';
            list.append(a);
          });
        } catch(error) {status.textContent=error.message+(direct()?' Refresh the team preview before retrying.':' Check Review history before retrying.');}
        finally {busy=summary.disabled=q('[data-close]').disabled=false;send.disabled=false;}
      };
    } catch(error) { if(token===epoch)status.textContent=error.message; }
  });
})();
