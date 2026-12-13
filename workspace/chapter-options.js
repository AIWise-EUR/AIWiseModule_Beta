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
      const {data,error} = await client.rpc('workspace_chapter_options',{p}).abortSignal(controller.signal);
      if (error) {
        if (['PGRST202','42883'].includes(error.code)) throw Error('Team chapter options are not installed. Save draft still works in this browser.');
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
    open.textContent = 'Team options';
    open.dataset.chapterOpen = '';
    if (legacy(s).length) {
      s.host.querySelector('#cs-editor-help').textContent='This draft includes earlier page wording. Open Team options to review it before sharing.';
    }
    s.host.querySelector('.cs-actions').prepend(open);
    const note = find('[role=status]'), name = find('input'), list = find('[data-list]');
    const scope = s.isCommon ? 'All bachelors' : s.config.label;
    find('[data-context]').textContent = scope+' · '+s.chapter.toUpperCase()+' · '+s.locale.toUpperCase();
    let snapshot, busy = false;
    const compare=find('[data-compare]');
    const active = () => !s.abort.signal.aborted && !document.getElementById('field-work').hidden;
    const call = (action,extra={}) => request({...context,action,...extra});
    let sequence=0;
    async function refresh() {
      const token=++sequence;
      const result = await call('load');
      if (token!==sequence) return;
      if (!Array.isArray(result?.options)) throw Error('Team chapter options are unavailable. Browser drafts still work.');
      snapshot = result;
      open.textContent = (snapshot.star ? '★ ' : '')+'Team options';
    }
    async function read(id,automatic) {
      const option = await call('get',{basis:snapshot.basis,option_id:id});
      if (!active() || option?.id !== id || !same(option.base,s.base)) throw Error('Source changed. Reopen this chapter to compare.');
      if (automatic && (snapshot?.star!==id || s.raw !== null || api.dirty() || s.storageBusy || s.blocked || dialog.open || s.editedSinceOpen)) return;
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
      const canSave = saved && !earlier.length && !s.layoutPeerChanged && !s.layoutProblem && !s.sourceStale && !s.translationSync?.pending.length;
      find('[data-share]').disabled = !snapshot || !canSave;
      note.textContent = message || (!saved ? 'Save the browser draft before sharing your edits.' :
        earlier.length ? 'Review the earlier wording below before sharing.' :
        !canSave ? 'Resolve the chapter review notices before sharing.' : 'Ready to share the saved draft.');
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
      if (snapshot.star) list.append(button('☆ Use source for team preview','star',''));
      for (const row of snapshot.options) {
        const entry=document.createElement('section'), title=document.createElement('strong'), time=document.createElement('small');
        title.textContent=row.name;
        time.textContent=new Date(row.saved_at).toLocaleString();
        const chosen=snapshot.star===row.id;
        entry.append(title,time,button('Load draft','load',row.id,earlier.length>0 || api.dirty() || s.storageBusy || s.blocked),
          button(chosen?'★ Team preview':'☆ Show for team','star',row.id,chosen));
        list.append(entry);
      }
      if (!snapshot.options.length) list.textContent='No options saved for this source yet.';
    }
    async function run(task) {
      if (busy) return;
      busy=true;
      find('form').inert=true;
      note.textContent='Checking team options…';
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
      if (!name.value.trim()) { note.textContent='Enter a name for this option.'; return; }
      run(async()=>{
        if (api.dirty() || !s.raw || localStorage.getItem(s.key)!==s.raw) throw Error('Draft changed. Reopen the chapter before sharing.');
        snapshot=await call('save',{basis:snapshot.basis,version:snapshot.version,request_id:crypto.randomUUID(),
          name:name.value.trim(),base:s.base,slots:s.saved,maps:s.layoutPlan?.maps || {}});
        if (active()) {
          open.textContent=(snapshot.star?'★ ':'')+'Team options';
          name.value='';
        }
        return 'Saved as a new team option. The star is unchanged.';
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
        snapshot=await call('star',{basis:snapshot.basis,version:snapshot.version,star_version:snapshot.star_version,
          request_id:crypto.randomUUID(),option_id:id||null});
        open.textContent=(snapshot.star?'★ ':'')+'Team options';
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
      if (!active() || !snapshot.star || dialog.open || busy) return;
      if (s.raw !== null || api.dirty()) {open.title='Showing your browser draft. Open Team options to load the star.';return;}
      await read(snapshot.star,true);
    }).catch(error=>{open.title=error.message;});
  }
  // Only project structured examples and labels. Individual wording stays in the page editor.
  async function preview(state,model,blocks=[]) {
    const chapter=state.chapter, locale=state.language, course=state.course;
    const scope=course.split('.')[0];
    const load=async area=>{
      try {
        const result=await request({scope:area,chapter,locale,action:'preview'});
        return result?.slots && result.base ? result : null;
      } catch { return null; } // Older servers still support wording and layouts.
    };
    const [shared,examples]=await Promise.all([load('common'),chapter==='c1'?null:load(scope)]);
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
    const labels=blocks.find(b=>b.node.hasAttribute('data-common-copy'));
    if (shared && labels) {
      const original=shared.base[labels.path], next=shared.slots[labels.path];
      for (const node of doc.querySelectorAll('[data-common-copy] [data-copy]')) {
        const key=node.dataset.copy.replace(/^nav-/,'Navigation ').replace(/-/g,' ')+' 1';
        if (typeof next?.[key]==='string' && original?.[key]===node.textContent) node.textContent=next[key];
      }
    }
    if (shared || examples) win.AIWiseCommonContent.sync(doc);
  }
  window.AIWiseChapterOptions={mount,preview,legacy};
})();
