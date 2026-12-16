/* Options for the chapter forms. Only the field values and layout mapping travel.
   Browser recovery, draft metadata and submission text stay on this device. */
(() => {
  'use strict';
  const canonical = value => JSON.stringify(value, (_, v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v);
  const same = (a,b) => canonical(a) === canonical(b);

  async function request(p) {
    const client = await window.AIWiseBackend.getClient();
    const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const {data,error} = await client.rpc('workspace_page_versions',{p}).abortSignal(controller.signal);
      if (error) {
        if (['PGRST202','42883'].includes(error.code)) throw Error('Install PAGE_VERSIONS_SETUP.sql to share page variations. Save draft still works in this browser.');
        if (error.code === '42501') throw Error('Check your team access from Workspace home.');
        throw Error(error.message || 'Could not confirm the team request. Refresh to check.');
      }
      return data;
    } finally { clearTimeout(timeout); }
  }

  // Older Studio drafts may contain page wording alongside the structured fields.
  function legacy(s) {
    if (!s.base || !s.values) return [];
    return Object.keys(s.base).filter(k=>k!=='_studio' && !s.fieldHost.editable(k) && !same(s.base[k],s.values[k]));
  }

  function mount(s, api) {
    const context = {scope:s.courseId,chapter:s.chapter,locale:s.locale};
    const dialog = document.getElementById('chapter-options');
    if (!dialog) return;
    s.abort.signal.addEventListener('abort',()=>{dialog.close();dialog.remove();},{once:true});
    const find = selector => dialog.querySelector(selector);
    const open = document.createElement('button');
    open.className = 'button';
    open.type = 'button';
    open.textContent = 'Page variations';
    open.dataset.chapterOpen = '';
    if (legacy(s).length) {
      s.host.querySelector('#cs-editor-help').textContent='This draft includes earlier page wording. Open Page variations to review it before sharing.';
    }
    s.host.querySelector('.cs-actions').prepend(open);
    const note = find('[role=status]'), name = find('input'), list = find('[data-list]');
    const scope = s.isCommon ? 'All bachelors' : s.config.label;
    find('[data-context]').textContent = scope+' · '+s.chapter.toUpperCase()+' · '+s.locale.toUpperCase();
    let snapshot, busy = false;
    const compare=find('[data-compare]');
    const active = () => !s.abort.signal.aborted && !document.getElementById('field-work').hidden;
    const editor=context.chapter!=='map' && window.frameElement?.id==='field-frame' ? parent.AIWiseLayouts : null;
    if(editor && s.fieldHost.slot) {
      const save=document.createElement('button');
      save.type='button';
      save.className='button primary';
      save.textContent='Save page variation';
      save.onclick=()=>open.click();
      const local=s.host.querySelector('[data-cs-save]');
      local.classList.remove('primary');
      local.textContent='Save locally';
      local.after(save);
    }
    if (!editor) dialog.querySelector('p').textContent=context.chapter==='map'
      ? 'Save the system map as one version. The star selects the map for team preview.'
      : 'Save the displayed fields with the team preview layout. The star selects a page variation for everyone.';
    const call = (action,extra={}) => request({chapter:context.chapter,locale:context.locale,action,...extra});
    let sequence=0;
    async function refresh() {
      const token=++sequence;
      const result = await call('load');
      if (token!==sequence) return;
      if (!Array.isArray(result?.options)) throw Error('Page variations are unavailable. Browser drafts still work.');
      snapshot = result;
      open.textContent = (snapshot.star ? '★ ' : '')+'Page variations';
    }
    async function read(id,automatic) {
      const page = await call('get',{scope:context.scope,option_id:id});
      const fields=page.fields[context.scope];
      if (!fields && automatic) return;
      const option={...fields,id:page.id,name:page.name};
      if (!active() || option?.id !== id || !same(option.base,s.base)) throw Error('Source changed. Reopen this chapter to compare.');
      if (automatic && (s.raw !== null || api.dirty() || s.storageBusy || s.blocked || dialog.open || s.editedSinceOpen)) return;
      api.load(option,automatic);
    }
    function button(label,action,id,disabled=false) {
      const el = document.createElement('button');
      el.type='button'; el.textContent=label; el.dataset.action=action; el.dataset.id=id;
      el.disabled=disabled;
      return el;
    }
    function draw(message='') {
      list.replaceChildren();
      const saved = s.raw !== null && !api.dirty() && !s.storageBusy && !s.blocked;
      const earlier=legacy(s);
      const hasDraft=saved || (api.save && api.dirty() && !s.storageBusy && !s.blocked);
      const canSave = hasDraft && !earlier.length && !s.layoutPeerChanged && !s.layoutProblem && !s.sourceStale && !s.translationSync?.pending.length;
      find('[data-share]').disabled = !snapshot || !canSave;
      note.textContent = message || (!hasDraft ? 'Edit a field or open a saved draft to share it.' :
        earlier.length ? 'Review the earlier wording below before sharing.' :
        !canSave ? 'Resolve the chapter review notices before sharing.' : saved ? 'Ready to share the saved draft.' : 'Saving a version also keeps a draft in this browser.');
      compare.replaceChildren();
      if (earlier.length) {
        const details=document.createElement('details'), summary=document.createElement('summary');
        summary.textContent='Earlier browser wording · '+earlier.length+' changed sections';
        details.append(summary);
        for (const key of earlier) {
          const text=document.createElement('p');
          const current=s.values[key], base=s.base[key];
          const words=typeof current==='string' ? [current] :
            Object.keys(current).filter(field=>current[field]!==base?.[field]).map(field=>current[field]);
          text.textContent=key+' · '+words.join(' ');
          details.append(text);
        }
        const help=document.createElement('p');
        help.textContent='Copy any wording you want to keep into the page by double-clicking the sentence. Separate it here before sharing or sending for review. Save draft backs up the original. Discard leaves it unchanged.';
        compare.append(details,help,button('Separate page wording','separate','',!saved));
      }
      if (!snapshot) return;
      if (snapshot.star) list.append(button('Remove star','star',''));
      for (const row of [...snapshot.options].sort((a,b)=>Number(b.id===snapshot.star)-Number(a.id===snapshot.star))) {
        const entry=document.createElement('section'), title=document.createElement('strong'), time=document.createElement('small');
        title.textContent=row.name+(row.stale?' · Earlier source':'');
        time.textContent=new Date(row.saved_at).toLocaleString();
        const chosen=snapshot.star===row.id;
        time.textContent+=' · '+row.count+' layout actions · '+row.areas.join(', ');
        entry.append(title,time,button('Load these fields','load',row.id,row.stale || !row.areas.includes(context.scope) || earlier.length>0 || api.dirty() || s.storageBusy || s.blocked),
          button(chosen?'★ Team preview':'☆ Show for team','star',row.id,chosen || row.stale));
        list.append(entry);
      }
      if (!snapshot.options.length) list.textContent='No page variations yet.';
    }
    async function run(task) {
      if (busy) return;
      busy=true;
      find('form').inert=true;
      note.textContent='Checking page variations…';
      try { const result=await task(); if(active()) draw(result); }
      catch (error) { snapshot=null; if(active()) draw(error.message+' Refresh to retry.'); }
      finally { busy=false;find('form').inert=false; }
    }
    open.onclick=()=>{
      if (busy || !active() || s.storageBusy) return;
      find('[data-share]').disabled=true;
      dialog.showModal();
      run(refresh);
    };
    dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
    find('[data-close]').onclick=()=>dialog.close();
    find('[data-refresh]').onclick=()=>run(refresh);
    find('form').onsubmit=e=>{
      e.preventDefault();
      if (!active() || !snapshot || find('[data-share]').disabled) return;
      if (!name.value.trim()) { note.textContent='Name this version.'; return; }
      run(async()=>{
        if (api.dirty()) await api.save();
        if (!active() || api.dirty() || !s.raw || localStorage.getItem(s.key)!==s.raw) throw Error('Draft changed. Reopen the chapter before sharing.');
        const input={base:s.base,slots:s.saved,maps:s.layoutPlan?.maps || {},basis:snapshot.bases[context.scope]};
        const page=editor ? editor.capture(context) : {parent_id:snapshot.options.find(o=>o.id===snapshot.star && !o.stale)?.id};
        snapshot=await call('save',{...page,version:snapshot.version,request_id:crypto.randomUUID(),
          name:name.value.trim(),fields:{[context.scope]:input}});
        if (active()) {
          open.textContent=(snapshot.star?'★ ':'')+'Page variations';
          name.value='';
        }
        return 'Saved as a new page variation. The star is unchanged.';
      });
    };
    compare.onclick=e=>{
      if (!e.target.closest('[data-action=separate]') || busy || api.dirty() || !s.raw) return;
      const slots=structuredClone(s.values), keys=legacy(s);
      for (const key of keys) slots[key]=structuredClone(s.base[key]);
      if (slots._studio) slots._studio.formats=[
        ...slots._studio.formats.filter(f=>!keys.includes(f.slot)),
        ...structuredClone(s.base._studio?.formats || []).filter(f=>keys.includes(f.slot))
      ];
      try {
        api.load({slots,maps:s.layoutPlan?.maps || {},name:'Chapter fields only'},false);
        s.host.querySelector('#cs-editor-help').textContent='Save draft to keep the separated fields and back up the previous draft.';
        dialog.close();
      } catch (error) { note.textContent=error.message; }
    };
    list.onclick=e=>{
      const el=e.target.closest('button');
      if (!el || !snapshot || busy || !active()) return;
      const {action,id}=el.dataset;
      if (action==='star') run(async()=>{
        snapshot=await call('star',{star_version:snapshot.star_version,
          request_id:crypto.randomUUID(),option_id:id||null});
        open.textContent=(snapshot.star?'★ ':'')+'Page variations';
        return 'Star updated. Use Refresh team preview in the Editor. Your browser draft is unchanged.';
      });
      if (action==='load') run(async()=>{
        if (api.dirty() || s.storageBusy || s.blocked) throw Error('Save or discard local changes before loading.');
        await read(id,false);
        dialog.close();
      });
    };
    // Never replace an existing local draft, or a change made while the request was in flight.
    s.host.addEventListener('input',()=>{s.editedSinceOpen=true;},{once:true});
    // When opened from review, make an existing local draft explicit.
    // Loading a team copy still requires the normal save/discard decision.
    if (new URL(location.href).searchParams.get('review')==='1' && s.raw!==null) {
      open.click();
      return;
    }
    refresh().then(async()=>{
      if (!active() || dialog.open || busy) return;
      if (s.raw !== null || api.dirty()) {open.title='Showing your browser draft. Open Page variations to load the star.';return;}
      const selected=editor?.selected(context) ?? snapshot.options.find(o=>o.id===snapshot.star && !o.stale)?.id;
      if (selected) await read(selected,true);
    }).catch(error=>{open.title=error.message;});
  }
  // Only project structured examples and labels. Individual wording stays in the page editor.
  async function preview(state,model,blocks=[]) {
    const chapter=state.chapter, locale=state.language, course=state.course;
    const scope=course.split('.')[0];
    const layouts=window.AIWiseLayouts;
    const id=layouts?.selected({chapter,locale});
    let page;
    try {
      page=layouts?.sourceOnly() ? {} : await request({chapter,locale,scope,action:id?'get':'preview',option_id:id});
      if (state.model!==model || state.course!==course || state.language!==locale) return;
      if (layouts && !await layouts.preview(page,model)) return;
    } catch (e) {
      if (state.model===model) layouts?.unavailable(e.message);
      return;
    }
    const shared=page?.fields?.common, examples=page?.fields?.[scope];
    if (state.model!==model || state.course!==course || state.language!==locale) return [];
    const doc=model.node.ownerDocument, win=doc.defaultView;
    if (examples && window.AIWiseCourseRenderer) {
      for (const item of model.items) {
        if (!item.slot || item.example || item.live?.length) continue;
        const key=item.slot, before=examples.base[key], after=examples.slots[key];
        if (before===undefined || after===undefined || same(before,after)) continue;
        const original=key.split('.').reduce((obj,k)=>obj?.[k],win.AIWISE_COURSE);
        if (!same(before,original) || !win.AIWiseStudioBlocks?.validCopy(after,before,key)) continue;
        // Render only this complex example. Replacing the entire course would
        // detach the plain text nodes that the editor and Undo refer to.
        const scratch=doc.implementation.createHTMLDocument();
        const target=item.node.cloneNode(false);
        scratch.body.append(target);
        const data=structuredClone(win.AIWISE_COURSE), path=key.split('.'), last=path.pop();
        path.reduce((obj,k)=>obj[k],data)[last]=after;
        window.AIWiseCourseRenderer.fillSlots(data,scratch);
        const carousel=key==='c2.examples' && before.length!==after.length;
        if (carousel && !win.initCarousel) continue;
        item.node.replaceChildren(...target.childNodes);
        if (carousel) {
          for (const id of ['carouselPrev','carouselNext']) {
            const button=doc.getElementById(id);
            button.replaceWith(button.cloneNode(true));
          }
          doc.getElementById('carouselDots').replaceChildren();
          win.initCarousel();
        }
        item.text=item.node.textContent.trim();
      }
    }
    if (shared) {
      for (const {slot,field,text} of model.directFields || []) {
        const next=shared.slots[slot]?.[field];
        if (typeof next==='string' && shared.base[slot]?.[field]===text.nodeValue) text.nodeValue=next;
      }
    }
    if (shared || examples) win.AIWiseCommonContent.sync(doc);
  }
  window.AIWiseChapterOptions={mount,preview,legacy,request};
})();
