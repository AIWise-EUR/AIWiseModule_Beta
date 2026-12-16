/* Course-slot authoring: local drafts, team submissions and approved Beta baseline. */
(() => {
  'use strict';
  // Course examples are edited once per bachelor; every course of that bachelor shows them.
  const registry = () => window.AIWiseCourseRegistry;
  const bachelor = id => registry().bachelors().find(b => b.id === id);
  const scopeConfig = id => { const b = bachelor(id); return b ? {label: b.name, source: '../' + b.content} : null; };
  const language = () => window.AIWiseLanguage;
  const chapterURL = chapter => `../common/${chapter === 'map' ? 'aiwise-c1-anatomy-2d' : 'aiwise-'+chapter+'-final'}.html`;
  function betaURL(chapter, course, locale) {
    const url = new URL(chapterURL(chapter), location.href);
    url.searchParams.set('course', course);
    url.searchParams.set('fixed', '1');
    return language().url(url.href, locale);
  }
  const common = () => window.AIWiseCommonStudio;
  const targetNode = (s, index) => s.isCommon ? common().target(s, index) : s.frame.contentDocument.getElementById('cs-item-' + index);
  const supports = id => !!bachelor(id);
  const clone = value => JSON.parse(JSON.stringify(value));
  const sameSourceHTML = (a, b) => window.AIWiseDraftRecovery.sameSource(a, b);
  const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  // Preserve older Psychology drafts when its previously absent SAT slots are
  // introduced as an empty template. Never overwrite an authored SAT value.
  function extendEmptySAT(values, baseline, source) {
    const keys=['c2.sat_example_title','c2.sat_example'],sat=source[keys[1]];
    if(!values||!baseline||source[keys[0]]!=='S.A.T worked example'||sat?.note!==''||!sat?.phases?.length||
      !sat.phases.every(p=>p.steps?.length&&p.steps.every(step=>step.text===''))||
      keys.some(k=>Object.hasOwn(values,k)||Object.hasOwn(baseline,k)))return false;
    keys.forEach(k=>{values[k]=clone(source[k]);baseline[k]=clone(source[k]);});return true;
  }
  const get = (data, path) => path.split('.').reduce((value, key) => value?.[key], data);
  const put = (data, path, value) => {
    const keys = path.split('.'), last = keys.pop();
    keys.reduce((obj, key) => obj[key], data)[last] = value;
  };
  const labels = {
    'c2.sat_example_title': 'S.A.T example title', 'c2.sat_example': 'S.A.T worked example',
    'c3.amd_example': 'Adopt / Modify / Discard example',
    'c3.template_compare.md': 'Markdown template', 'c3.template_compare.xml': 'XML template',
    'c3.full_example_title': 'Full worked example title', 'c3.full_example': 'Full worked example',
    title: 'Title', thinking: 'What you are actually thinking', typing_note: 'Context note (optional)',
    typing: 'What you type', processing: 'How the model actually processes this',
    bad: 'Initial prompt', good: 'Improved prompt', actor: 'Speaker', tag: 'Tag'
  };
  const label = key => labels[key] || key.replace(/^c3\./, '').replace(/[._]/g, ' ').replace(/^./, c => c.toUpperCase());
  const titleSlots = {'c2.sat_example': 'c2.sat_example_title', 'c3.full_example': 'c3.full_example_title'};
  function catalogItems(paths, data) {
    const configured = paths.filter(path => get(data, path) !== undefined);
    return configured.flatMap(path => {
      if (Object.entries(titleSlots).some(([body, title]) => path === title && configured.includes(body))) return [];
      if (path === 'c2.examples') return get(data, path).map((_, example) => ({path, example}));
      return [{path, ...(configured.includes(titleSlots[path]) ? {titlePath: titleSlots[path]} : {})}];
    });
  }
  let session = null;
  const dirty = () => !!session?.values && (!!session.needsUpgrade || !!session.saveFailed || !equal(session.values, session.saved));
  const storage = () => window.AIWiseDraftStorage;
  const reduceMotion = () => window.AIWiseMotion.reduced();
  const finishAfterMotion = (node, token, complete) => window.AIWiseMotion.after(node, complete, token);
  function message(s, text, error = false) {
    s.host.querySelectorAll('.cs-status').forEach(node => { node.textContent = text; node.dataset.error = String(error); });
  }
  function storageBusy(s, value) {
    s.storageBusy=value;
    for(const selector of ['.cs-toolbar','.cs-fields','.cs-preview','[data-cs-reset]','[data-cs-source-reviewed]']) {
      const node=s.host.querySelector(selector);if(node)node.inert=value;
    }
    s.storageActions?.forEach(action=>action.busy(value));controls(s);
  }
  function storageError(s,error) {
    s.saveFailed=true;
    s.storageActions?.forEach(action=>action.show(error));
    message(s,storage().quota(error)?'Browser storage is full. Archive backups and retry, or export your current work. Keep this editor open.':error.message || 'Saving failed. Keep this editor open and export your current work.',true);
  }
  function exportWork(s,recovery=s.recoveryUI?.snapshot?.()) {
    try {
      const file=storage().exportPackage({key:s.key,workingDraft:record(s),savedRaw:s.raw,recovery,
        editorState:{itemIndex:s.index,slideIndex:s.slideIndex,blocked:s.blocked,sourceStale:s.sourceStale,
          pendingRecoveryDraft:s.pendingRecoveryDraft || null,
          submissionSummary:s.submitDialog?.querySelector('[data-cs-submit-summary]')?.value || ''}});
      storage().download(JSON.stringify(file,null,2),`aiwise-${s.courseId}-${s.chapter}-${s.locale}-work-${Date.now()}.json`);
    }catch(error){message(s,'Export failed: '+error.message+'. Keep this editor open and copy your text before leaving.',true);}
  }
  async function archiveAndRetry(s) {
    if(s.storageBusy || session!==s)return;
    storageBusy(s,true);
    try {
      const result=await storage().migrate(({moved,total})=>message(s,`Archiving backups… ${moved} of ${total}. Keep this page open.`));
      message(s,`${result.moved} backup(s) archived. Retrying draft save…`);
    }catch(error){storageError(s,error);return;}
    finally{storageBusy(s,false);}
    if(session===s)await save(s);
  }
  function backupIdentity(s,raw) {
    if(s.pendingBackup?.raw!==raw)s.pendingBackup={raw,key:s.key+':recovery-backup:'+crypto.randomUUID()};
    return s.pendingBackup.key;
  }
  function controls(s) {
    s.host.querySelectorAll('[data-cs-edit]').forEach(button => button.disabled = !s.ready || s.blocked);
    s.host.querySelectorAll('[data-cs-save]').forEach(button => button.disabled = !!s.storageBusy || !s.ready || s.blocked || (!dirty() && s.raw !== null && !s.needsUpgrade));
    s.host.querySelectorAll('[data-cs-submit]').forEach(button => {
      button.disabled = !canSubmit(s);
      button.title = window.AIWiseAuth?.snapshot().role !== 'admin' ? 'Administrator access is required to submit content.' : button.disabled ? 'Save this chapter’s draft before sending it for review.' : 'Send the saved chapter to the review queue.';
    });
  }
  const canSubmit = s => !s.storageBusy && s.ready && !s.blocked && !s.sourceStale && !s.layoutPeerChanged && !s.translationSync?.pending.length && !s.needsUpgrade && !!s.raw && !dirty() && (!s.fieldHost || !window.AIWiseChapterOptions.legacy(s).length) && window.AIWiseAuth?.snapshot().status === 'member' && window.AIWiseAuth?.snapshot().role === 'admin';
  function openSubmission(s) {
    if (!canSubmit(s)) return;
    try {
      if (localStorage.getItem(s.key) !== s.raw) throw Error('This draft changed in another tab. Reload before sending it.');
      s.cancelEditorClose?.(); s.cancelEditorClose = null; s.dialog.classList.remove('cs-closing');
      if (!s.fieldHost && s.dialog.open) s.dialog.close();
      const panel = s.submitDialog;
      panel.querySelector('[data-cs-submit-name]').value = window.AIWiseControlTower.submissionName();
      panel.querySelector('[data-cs-submit-name]').readOnly = true;
      panel.querySelector('[data-cs-submit-error]').textContent = '';
      panel.querySelector('[data-cs-submit-scope]').textContent = `${s.config.label} · ${s.chapter.toUpperCase()} · ${language().name(s.locale)} · Saved ${new Date(JSON.parse(s.raw).savedAt).toLocaleString()}`;
      panel.showModal(); window.AIWiseMotion.enter(panel);
      panel.querySelector('[data-cs-submit-summary]').focus({preventScroll:true});
    } catch (error) { message(s, error.message || 'The submission could not be prepared.', true); }
  }
  // Fixed source structure prevents malformed local records reaching the renderers.
  function valid(value, base, key = '') {
    if(window.AIWiseStudioBlocks)return window.AIWiseStudioBlocks.validCopy(value,base,key);
    if (typeof base === 'string') {
      if (typeof value !== 'string') return false;
      if (key === 'actor') return ['self', 'ai', 'team'].includes(value);
      if (key === 'tag' && ['adopt','modify','discard'].includes(base)) return ['adopt','modify','discard'].includes(value);
      return true;
    }
    if (Array.isArray(base)) return Array.isArray(value) && value.length === base.length && base.every((v, i) => valid(value[i], v));
    if (!base || typeof base !== 'object' || !value || typeof value !== 'object' || Array.isArray(value)) return false;
    return Object.keys(value).every(k => Object.hasOwn(base, k) || (k === 'typing_note' && Object.hasOwn(base, 'typing') && typeof value[k] === 'string')) &&
      Object.keys(base).every(k => valid(value[k], base[k], k));
  }
  function record(s) {
    const recovery = {...(s.backupKey ? {recoveryBackup:s.backupKey} : {}), ...(s.translationSync ? {translationSync:s.translationSync} : {})};
    if (s.isCommon) return {...recovery, layoutPlan:s.layoutPlan, schema: 1, scope: 'common', chapter: s.chapter, locale:s.locale, sourceRelease:s.reviewedSource, baseRelease:s.baseRelease, savedAt: new Date().toISOString(), sourceHTML: s.sourceHTML, blockTitles: Object.fromEntries(s.items.map(item => [item.path, item.title])), baseSlots: s.base, slots: s.values};
    const shared = {...recovery, layoutPlan:s.layoutPlan, schema: 1, course: s.courseId, locale:s.locale, sourceRelease:s.reviewedSource, baseRelease:s.baseRelease, savedAt: new Date().toISOString()};
    if (s.chapter === 'c2') {
      const extras = values => Object.fromEntries(Object.entries(values).filter(([k]) => k !== 'c2.examples'));
      return {...shared, slot: 'c2.examples', baseExamples: s.base['c2.examples'], examples: s.values['c2.examples'],
        baseSlots: extras(s.base), slots: extras(s.values)};
    }
    return {...shared, chapter: s.chapter, baseSlots: s.base, slots: s.values};
  }
  // Treat a loaded team copy like an edit until the user explicitly saves it.
  function loadTeamChapter(s, option, automatic) {
    if (s !== session || s.blocked || s.storageBusy || dirty() || !valid(option.slots, s.base))
      throw Error('Cannot safely load these chapter fields. Your draft is unchanged.');
    if (s.layoutPeerChanged || s.layoutProblem) throw Error('Review the other language before loading.');
    if (s.layoutPlan) window.AIWiseLayoutSync.project(s.base,option.slots,s.layoutPlan.peer_base,option.maps);
    else if (Object.keys(option.maps).length) throw Error('Language layout is unavailable.');
    const previous = {values:s.values,index:s.index,layoutPlan:s.layoutPlan,slideIndex:s.slideIndex};
    try {
      const current = s.items[s.index];
      // Postgres JSONB orders object keys by length. Keep the form's field order.
      const ordered = (value,base) => {
        if (Array.isArray(value)) return value.map((v,i)=>ordered(v,base?.[i] || base?.[0]));
        if (!value || typeof value!=='object') return value;
        const keys=new Set([...Object.keys(base || {}),...Object.keys(value)]);
        return Object.fromEntries([...keys].filter(k=>Object.hasOwn(value,k)).map(k=>[k,ordered(value[k],base?.[k])]));
      };
      s.values = ordered(option.slots,s.base);
      if (s.layoutPlan) s.layoutPlan = {...s.layoutPlan,maps:clone(option.maps)};
      updatePreview(s);
      const index = s.items.findIndex(it=>it.path===current.path && it.example===current.example);
      s.index = index < 0 ? 0 : index;
      chooseItem(s,s.index,true);
    } catch (e) {
      Object.assign(s,previous);
      updatePreview(s);
      chooseItem(s,s.index,true);
      throw e;
    }
    s.undo=[]; s.redo=[];
    if (automatic) s.saved=clone(s.values);
    else {
      s.needsUpgrade=true;
      if (s.raw !== null) s.layoutBackupNeeded=true;
    }
    message(s,(automatic?'★ Team preview · ':'Loaded · ')+option.name+' · Save draft to keep this copy in your browser.');
    controls(s);
  }

  async function save(s) {
    if (s !== session || s.blocked || !s.ready || s.storageBusy) return;
    storageBusy(s,true);
    try {
      if(s.layoutEnabled)window.AIWiseLayoutSync?.payload(s);
      if(!valid(s.values,s.base))throw Error('The draft contains an unsupported block or text format.');
      let backupRaw,backupKey;
      if((s.layoutBackupNeeded&&s.raw!==null)||(s.translationSync && s.translationBackupNeeded && (s.raw!==null || s.translationSync.retired.length))){
        backupRaw=s.raw ?? JSON.stringify({...record(s),slots:s.base,translationSync:undefined});
        backupKey=backupIdentity(s,backupRaw);
      }
      const raw=JSON.stringify(record({...s,backupKey:backupKey || s.backupKey})),values=clone(s.values);
      await storage().write({key:s.key,expected:s.raw,next:raw,backupKey,backupRaw,reason:'before-layout-sync',
        check:()=>{if(session!==s)throw Error('This editor was closed. Your previous saved draft is preserved.');}});
      if(backupKey){s.backupKey=backupKey;s.host.querySelector('[data-cs-backup]').hidden=false;}
      s.raw=raw;s.layoutBackupNeeded=false;s.translationBackupNeeded=false;s.needsUpgrade=false;s.saved=values;s.pendingBackup=null;s.saveFailed=false;
      s.storageActions?.forEach(action=>action.show(null));
      message(s, 'Draft saved in this browser · ' + new Date().toLocaleTimeString() + '. Beta is unchanged.');
    }catch(error){storageError(s,error);}
    finally{storageBusy(s,false);}
  }
  function reset(s) {
    if(s.storageBusy)return;
    if (!confirm(`Discard this browser’s ${s.chapter.toUpperCase()} draft and current edits? The preview will return to current Beta content.`)) return;
    try {
      if (!s.storageRead || localStorage.getItem(s.key) !== s.raw) {
        message(s, 'The saved draft could not be safely reset. Copy any text you want to keep before reloading.', true); return;
      }
      localStorage.removeItem(s.key); s.raw = null; s.blocked = false; s.saveFailed=false;
      s.recoveryUI?.dispose(); s.recoveryUI = null; s.host.querySelector('[data-cs-recover]').hidden = true;
      s.values = clone(s.base);if(s.layoutEnabled)window.AIWiseLayoutSync?.initialize(s,null);s.translationSync=null;s.translationBackupNeeded=false;common()?.syncTranslation(s);s.refreshLanguageStatus(); s.saved = clone(s.base);
      updatePreview(s); controls(s); message(s, 'Draft reset to current Beta content.');
      if (s.dialog.open) openEditor(s, s.index);
    } catch { message(s, 'Draft could not be reset. The saved copy has been preserved.', true); }
  }
  // Recovery only rebases a valid draft with a known original. Malformed records or
  // changed Common markup remain exportable, never silently mapped onto new IDs.
  function prepareRecovery(s, html) {
    const recovery = window.AIWiseDraftRecovery;
    if (!recovery || s.raw === null || !s.storageRead) return;
    let model, saved, issue, report;
    try {
      try { saved = JSON.parse(s.raw); } catch { throw Error('Draft file: the saved JSON could not be read. No item locations can be identified from this file.'); }
      if (saved?.schema !== 1 || (saved.locale || 'en') !== s.locale || (s.isCommon ? saved.scope !== 'common' || saved.chapter !== s.chapter : saved.course !== s.courseId || (s.chapter === 'c2' ? saved.slot !== 'c2.examples' : saved.chapter !== s.chapter))) throw Error(`Draft identity: saved ${saved?.scope || saved?.course || 'unknown scope'} / ${saved?.chapter || saved?.slot || 'unknown chapter'} / ${saved?.locale || 'en'} (format ${saved?.schema ?? 'missing'}); opened ${s.courseId} / ${s.chapter} / ${s.locale} (format 1). These identities must match.`);
      if (s.isCommon) report = recovery.sourceReport(saved.sourceHTML, html, s.chapter);
      let base, values;
      if (!s.isCommon && s.chapter === 'c2') {
        if (!saved.baseSlots || !saved.slots) throw Error('This older draft is missing its complete original comparison copy.');
        base = {...saved.baseSlots, 'c2.examples':saved.baseExamples};
        values = {...saved.slots, 'c2.examples':saved.examples};
        extendEmptySAT(values, base, s.base);
      } else { base = saved.baseSlots; values = saved.slots; }
      if (!base || !values) throw Error('Draft comparison data: baseSlots or slots is missing. The original and edited copies are both required.');
      if (!valid(base, base) || !valid(values, base)) {
        const paths = [...new Set([...Object.keys(base), ...Object.keys(values)])].filter(path => path === '_studio' ? !window.AIWiseStudioBlocks.valid(values._studio, values) : !Object.hasOwn(base, path) || !valid(values[path], base[path], path));
        throw Error('Unsupported saved content at: ' + (paths.join(' · ') || 'original baseline or formatting metadata') + '. This data cannot be applied to the current editor safely.');
      }
      const title = path => {
        const item = s.items.find(i => i.path === path[0]);
        return [s.isCommon ? item?.title || saved.blockTitles?.[path[0]] || path[0] : label(path[0]), ...path.slice(1).map(label)].join(' · ');
      };
      model = recovery.plan(base, values, s.base, title);
      if (report) recovery.restrictLocations(model, report);
      // Structural incompatibilities are surfaced at apply, with the original intact.
    } catch (error) { issue = error.message || 'This draft could not be read.'; }
    if (!model && report) model = {details:report.details};
    s.recoveryUI = recovery.mount(s.host, {model, issue, latest:clone(s.base), scope:`${s.config.label} · ${s.chapter.toUpperCase()} · ${language().name(s.locale)}`, savedAt:saved?.savedAt, raw:s.raw,
      exportWork:context=>exportWork(s,context), archiveBackups:progress=>storage().migrate(progress),
      returnToEditor: () => { if (session === s) openEditor(s, s.index); },
      sendForReview: () => { if (session === s) openSubmission(s); },
      apply: async (values, {restart = false} = {}) => {
        if (session !== s || !s.ready || s.storageBusy) throw Error('Reopen this chapter after the current save finishes.');
        storageBusy(s,true);
        try {
        if (!valid(values, s.base)) throw Error('The selected combination does not fit the current page structure. Choose the latest Beta version for removed or restructured items, or download the original draft for manual recovery.');
        const releases = await (window.AIWiseBetaContent.editing||window.AIWiseBetaContent.read)(s.courseId, s.locale);
        if (session !== s) throw Error('This chapter was closed. Nothing was changed.');
        const latest = releases.find(r => r.chapter === s.chapter);
        if ((latest?.submission_id || null) !== s.baseRelease || latest && !recovery.equal(latest.slots, s.base)) throw Error('Beta changed again while this review was open. Reload to compare with the newest version. Your original draft is preserved.');
        if (s.isCommon) {
          const currentHTML = await fetch(new URL(chapterURL(s.chapter), location.href), {signal:s.abort.signal,cache:'no-cache'}).then(r => { if (!r.ok) throw Error('Could not recheck the page layout. Nothing was saved.'); return r.text(); });
          if (session !== s || !sameSourceHTML(html, currentHTML)) throw Error('The page layout changed during this review. Reload to review the new locations. Your original draft is preserved.');
        }
        const previous = s.values, previousBackup = s.backupKey, previousReviewed = s.reviewedSource, previousStale = s.sourceStale, previousSync=s.translationSync, previousUpgrade=s.needsUpgrade, previousBackupNeeded=s.translationBackupNeeded;
        const previousLayout={layoutPlan:s.layoutPlan,layoutProblem:s.layoutProblem,layoutPeerChanged:s.layoutPeerChanged,layoutBackupNeeded:s.layoutBackupNeeded};
        try {
          s.values = values;
          if(s.layoutEnabled){
            window.AIWiseLayoutSync.initialize(s,restart?null:window.AIWiseLayoutSync.recoveredPlan(s,saved,values));
            if(s.layoutProblem)throw Error(s.layoutProblem);
          }
          if (s.locale === 'nl' && !restart) { s.reviewedSource = saved.sourceRelease || null; s.sourceStale = s.reviewedSource !== s.englishRelease; }
          if(s.isCommon&&s.locale==='nl')s.translationSync=restart?null:saved.translationSync;
          const wasBlocked=s.blocked;s.blocked=false;try{common()?.syncTranslation(s);}finally{s.blocked=wasBlocked;}
          // Render before storing; stale box anchors must not destroy the original.
          updatePreview(s);
          s.backupKey = backupIdentity(s,s.raw);
          const raw = JSON.stringify(record(s));
          s.pendingRecoveryDraft=JSON.parse(raw);
          await storage().write({key:s.key,expected:s.raw,next:raw,backupKey:s.backupKey,backupRaw:s.raw,reason:'before-merge',
            check:()=>{if(session!==s)throw Error('This editor was closed. The original draft is preserved.');}});
          s.pendingRecoveryDraft=null;s.pendingBackup=null;s.saveFailed=false;
          s.raw = raw; s.layoutBackupNeeded=false; s.translationBackupNeeded=false;s.saved = clone(s.values); s.blocked = false; s.needsUpgrade = false;
          s.host.querySelector('[data-cs-recover]').hidden = true;
          s.host.querySelector('[data-cs-backup]').hidden = false;
          s.refreshLanguageStatus(); controls(s); message(s, 'Updated draft saved in this browser. Your original is backed up. Continue editing, then send to Control Tower when ready.');
        } catch (error) { Object.assign(s,previousLayout);s.values = previous; s.backupKey = previousBackup; s.reviewedSource = previousReviewed; s.sourceStale = previousStale;s.translationSync=previousSync;s.needsUpgrade=previousUpgrade;s.translationBackupNeeded=previousBackupNeeded; updatePreview(s); throw error; }
        } finally {storageBusy(s,false);}
      }
    });
    s.host.querySelector('[data-cs-recover]').hidden = false;
    s.host.querySelector('[data-cs-recover]').onclick = () => s.recoveryUI.open();
  }
  // Item selection jumps the preview at once; only in-page anchor links glide. A long smooth
  // scroll is easy to miss and some browsers drop it when focus moves back to the picker.
  function scrollPreview(s, id, animate = false) {
    const target = s.frame.contentDocument.getElementById(id);
    if (target) s.frame.contentWindow.scrollTo({top: target.getBoundingClientRect().top + s.frame.contentWindow.scrollY - 84,
      behavior: animate && !reduceMotion() ? 'smooth' : 'auto'});
  }
  function closePicker(s, focus = false) {
    const menu = s.host.querySelector('#cs-examples-menu');
    const trigger = s.host.querySelector('#cs-example');
    trigger.setAttribute('aria-expanded', 'false');
    if (!menu.hidden && !s.cancelPickerClose) {
      const complete = () => {
        menu.hidden = true; menu.inert = false; menu.classList.remove('cs-closing'); s.cancelPickerClose = null;
      };
      if (reduceMotion()) complete();
      else {
        menu.classList.add('cs-closing');
        s.cancelPickerClose = finishAfterMotion(menu, '--cs-motion-menu', complete);
        menu.inert = true;
      }
    }
    if (focus) trigger.focus({ preventScroll: true });
  }
  function currentValue(s, item) { return item.example === undefined ? s.values[item.path] : s.values[item.path][item.example]; }
  function itemTitle(s, item) { if (s.isCommon) return item.title; return item.example === undefined ? label(item.path) : currentValue(s, item).title || 'Untitled example'; }
  function showExample(s, example) {
    const doc = s.frame.contentDocument;
    s.slideIndex = example;
    doc.getElementById('carouselTrack').style.transform = `translateX(-${example * 100}%)`;
    doc.querySelectorAll('.carousel-slide').forEach((slide, i) => {
      slide.inert = i !== example;
      slide.setAttribute('aria-hidden', String(i !== example));
    });
    doc.querySelectorAll('.carousel-dot').forEach((dot, i) => {
      dot.classList.toggle('active', i === example);
      dot.setAttribute('aria-pressed', String(i === example));
    });
    doc.getElementById('carouselPrev').disabled = example === 0;
    doc.getElementById('carouselNext').disabled = example === s.values['c2.examples'].length - 1;
  }

  function connectExampleControls(s) {
    const doc = s.frame.contentDocument;
    const examples = s.values['c2.examples'];
    const dots = doc.getElementById('carouselDots');
    function selectExample(example) {
      const index = s.items.findIndex(item => item.path === 'c2.examples' && item.example === example);
      if (index >= 0) chooseItem(s, index);
    }
    dots.replaceChildren();
    examples.forEach((_, i) => {
      const dot = doc.createElement('button');
      dot.className = 'carousel-dot';
      dot.type = 'button';
      dot.setAttribute('aria-label', 'Show example ' + (i + 1));
      dot.onclick = () => selectExample(i);
      dots.appendChild(dot);
    });
    doc.getElementById('carouselPrev').onclick = () => selectExample(s.slideIndex - 1);
    doc.getElementById('carouselNext').onclick = () => selectExample(s.slideIndex + 1);
    showExample(s, Math.min(s.slideIndex, examples.length - 1));
  }

  function chooseItem(s, index, scroll = false) {
    if (s.fieldHost && s.dialog.open) openEditor(s, index);
    else selectItem(s, index, scroll);
  }
  // Keep source indices stable for preview nodes, recovery and saved layouts.
  function visibleItems(s) {
    return s.items.flatMap((item,i) => !s.fieldHost || s.fieldHost.editable(item.path) ? [i] : []);
  }
  function selectItem(s, index, scroll = false) {
    const visible = visibleItems(s);
    if (s.fieldHost && !visible.includes(index)) index = visible[0];
    const pos = visible.indexOf(index);
    s.index = Math.max(0, Math.min(index, s.items.length - 1));
    const item = s.items[s.index];
    s.host.querySelector('[data-cs-count]').textContent = `${s.chapter==='map'?'System map':s.chapter.toUpperCase()} · ${pos + 1} / ${visible.length}`;
    s.host.querySelector('[data-cs-title]').textContent = itemTitle(s, item);
    s.host.querySelector('[data-cs-prev]').disabled = pos <= 0;
    s.host.querySelector('[data-cs-next]').disabled = pos === visible.length - 1;
    s.host.querySelectorAll('[data-cs-choice]').forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.csChoice) === s.index)));
    const target = targetNode(s, s.index);
    if (item.example !== undefined) showExample(s, item.example);
    const pane = target?.closest('.technique-pane');
    if (pane) pane.closest('.technique-panel').querySelector(`[data-tab="${pane.dataset.pane}"]`)?.click();
    const slide = target?.closest('.critique-slide');
    if (slide) slide.closest('.critique-stepper').querySelector(`[data-step="${slide.dataset.slide}"]`)?.click();
    for (let parent = target?.parentElement; parent; parent = parent.parentElement) if (parent.tagName === 'DETAILS') parent.open = true;
    if (scroll && target) scrollPreview(s, target.id);
  }
  function refreshPicker(s) {
    const menu = s.host.querySelector('#cs-examples-menu'); menu.replaceChildren();
    const searchWrap = document.createElement('div'); searchWrap.className = 'cs-picker-search';
    const search = document.createElement('input'); search.type = 'search'; search.placeholder = 'Find an item…'; search.setAttribute('aria-label', 'Find a studio item');
    searchWrap.appendChild(search); menu.appendChild(searchWrap);
    const empty = document.createElement('p'); empty.className = 'cs-picker-empty'; empty.textContent = 'No matching items'; empty.hidden = true; empty.setAttribute('role', 'status');
    search.addEventListener('input', () => {
      const query = search.value.trim().toLocaleLowerCase(); let matches = 0;
      menu.querySelectorAll('.cs-picker-section').forEach(section=>{const buttons=[...section.querySelectorAll('button')];section.hidden=!!query&&!buttons.some(b=>b.textContent.toLocaleLowerCase().includes(query));section.open=!!query||section.contains(menu.querySelector('[aria-pressed="true"]'));});
      menu.querySelectorAll('[role="group"]').forEach(group => {
        let count = 0;
        group.querySelectorAll('button').forEach(button => { button.hidden = !button.textContent.toLocaleLowerCase().includes(query); if (!button.hidden) count++; });
        group.hidden = !count; matches += count;
      });
      empty.hidden = !!matches;
    });
    for (const chapter of s.fieldHost ? [s.chapter] : s.isCommon ? common().chapters : ['c2', 'c3']) {
      const group = document.createElement('div'); group.setAttribute('role', 'group');
      group.setAttribute('aria-labelledby', 'cs-group-' + chapter);
      const heading = document.createElement('div'); heading.className = 'cs-picker-heading';
      heading.id = 'cs-group-' + chapter;
      heading.textContent = s.isCommon ? (chapter==='map'?'':chapter.toUpperCase() + ' · ') + common().names[chapter] : chapter === 'c2' ? 'C2 · GenAI and human cognition' : 'C3 · How to engage with GenAI';
      group.appendChild(heading);
      const sections=new Map();
      let ordinal=0;
      s.catalog[chapter].forEach((item, i) => {
        if (s.fieldHost && !s.fieldHost.editable(item.path)) return;
        ordinal++;
        const sectionName=item.section||(item.example!==undefined?'Worked examples':item.path.includes('sat_')?'Self–AI–Team':item.path.includes('template')?'Prompt templates':item.path.includes('full_example')?'Full worked example':'Techniques & practice');
        if(!sections.has(sectionName)){const section=document.createElement('details');section.className='cs-picker-section';const summary=document.createElement('summary');summary.textContent=sectionName;section.append(summary);sections.set(sectionName,section);group.append(section);}
        const section=sections.get(sectionName);if(chapter===s.chapter&&i===s.index)section.open=true;
        const button = document.createElement('button'); button.type = 'button';
        button.dataset.csChapter = chapter; button.dataset.csItem = String(i);
        if (chapter === s.chapter) button.dataset.csChoice = String(i);
        const title = s.isCommon ? item.title : chapter === s.chapter ? itemTitle(s, item) : item.example === undefined
          ? label(item.path) : s.otherExamples?.[item.example]?.title || get(s.source, item.path)[item.example].title || 'Untitled example';
        button.textContent = `${ordinal}. ${title}`;
        button.setAttribute('aria-pressed', String(chapter === s.chapter && i === s.index));
        button.addEventListener('click', () => {
          if (chapter === s.chapter) { closePicker(s, true); chooseItem(s, i, true); }
          else { closePicker(s, true); location.hash = s.isCommon ? `#common/${chapter}/${i}` : `#studio/${s.courseId}/${chapter}/${i}`; }
        });
        section.appendChild(button);
      });
      menu.appendChild(group);
    }
    menu.appendChild(empty);
    selectItem(s, s.index);
  }
  function updatePreview(s) {
    if (s.isCommon) { common().apply(s, openEditor); refreshPicker(s); return; }
    const doc = s.frame.contentDocument, data = clone(s.source), y = s.frame.contentWindow.scrollY;
    Object.entries(s.values).filter(([path])=>path!=='_studio').forEach(([path, value]) => put(data, path, value));
    data._studio={...(data._studio||{}),[s.chapter]:s.values._studio};
    // Restored C2 records store the carousel separately. Keep the source order.
    s.items=catalogItems(s.slotOrder,data);s.catalog[s.chapter]=s.items;
    if (s.requestedPath) {
      const index = s.items.findIndex(item => item.path === s.requestedPath && (s.fieldHost?.example == null || item.example === s.fieldHost.example));
      if (index >= 0) s.index = index;
      else if (s.fieldHost) throw Error('The requested example is unavailable.');
      s.requestedPath = null;
    }
    s.index=Math.min(s.index,s.items.length-1);
    window.AIWiseCourseRenderer.fillSlots(data, doc);
    window.AIWiseCourseRenderer.toggleRequired(data, doc);
    s.items.forEach((item, i) => {
      const node = item.example === undefined ? doc.querySelector(`[data-slot="${item.path}"]`) : doc.querySelectorAll('.carousel-card')[item.example];
      node.id = 'cs-item-' + i;
      if (s.fieldHost && !s.fieldHost.editable(item.path)) return;
      const targets = [node];
      if (item.titlePath && !s.fieldHost) targets.push(doc.querySelector(`[data-slot="${item.titlePath}"]`));
      targets.forEach(target => {
        target.classList.add('cs-editable'); target.tabIndex = 0;
        target.setAttribute('role', 'button'); target.setAttribute('aria-label', 'Edit ' + itemTitle(s, item));
        // Title and body open the same editor. Prevent a title click from also collapsing its details element.
        target.onclick = event => { if(event.target!==target&&event.target.closest('a,button,input,select,textarea,summary'))return;event.preventDefault(); openEditor(s, i); };
        target.onkeydown = event => { if (event.target===target&&(event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); openEditor(s, i); } };
      });
    });
    if (s.chapter === 'c2') connectExampleControls(s);
    window.AIWiseStudioEditing?.examplePreview(s);
    if (!s.fieldHost) common().linkExampleHeadings(doc, key => s.openSharedHeading(key));
    refreshPicker(s); s.frame.contentWindow.scrollTo(0, y);
  }
  function openEditor(s, index) {
    if (s.fieldHost && !s.fieldHost.editable(s.items[index].path)) {
      message(s,'Double-click this sentence on the Editor page to edit it.');
      return;
    }
    if (s.blocked) { s.recoveryUI?.open(); return; }
    if(s.feedback?.canLeave&&!s.feedback.canLeave())return;
    closePicker(s); selectItem(s, index, true);
    const item = s.items[index];
    s.feedback?.();if(window.AIWiseStudioFeedback)s.feedback=window.AIWiseStudioFeedback.mount(s.host.querySelector("[data-cs-feedback]"),{course:s.isCommon?"common":s.courseId,chapter:s.chapter,locale:s.locale,key:item.path,extraKey:item.titlePath,node:targetNode(s,index),doc:s.frame.contentDocument});
    s.host.querySelector('#cs-editor-title').textContent = s.isCommon ? item.title : item.example === undefined ? label(item.path) : `Example ${item.example + 1}`;
    const container = s.host.querySelector('.cs-fields'); container.replaceChildren();
    if (s.isCommon && s.commonBlocks?.[index]?.node.hasAttribute('data-common-copy')) {
      const note = document.createElement('p'); note.className = 'cs-language-status';
      note.textContent = 'Shared headings and labels: changes apply to all courses and examples in this chapter, in ' + language().name(s.locale) + ' only. The other language keeps its own wording.';
      container.append(note);
    }
    function field(value, path, name, valuePath = item.path) {
      if (typeof value === 'string') {
        const wrap = document.createElement('label'); wrap.textContent = label(name);
        const targets=window.AIWiseEditorTargets;
        const targetPath=item.example!==undefined&&valuePath===item.path?[String(item.example),...path]:path;
        const definition=targets.field(s,valuePath,targetPath,value),options=definition.choices;
        const input=document.createElement(definition.control);
        if(options)options.forEach(text=>{const option=document.createElement('option');option.value=text;option.textContent=text?label(text):'Choose an action…';input.appendChild(option);});
        input.setAttribute('aria-label',label(name)); input.name = path.join('.') || 'value'; input.value = value;
        if (input.tagName === 'TEXTAREA') input.rows = 5;
        input.addEventListener('input', () => {
          const editing=window.AIWiseStudioEditing;
          const omitEmpty=targets.omitEmptyNote(s,item,path,input.value);
          editing.editText(s,editing.slotTarget(s,valuePath,targetPath,{omitEmpty}),input.value,{notify:()=>{
            updatePreview(s);controls(s);
            message(s, s.blocked ? 'Preview edits only. Saving is unavailable until the saved draft is reset.' : dirty() ? 'Unsaved edits · Preview only.' : '', s.blocked);
          }});
        });
        if(!value.trim()){input.placeholder='Enter '+label(name).toLowerCase();const hint=document.createElement('small');hint.textContent='Empty field · add text in this language.';wrap.append(hint);}
        wrap.appendChild(input);
        if(definition.formatOffered)window.AIWiseStudioEditing?.field(s,wrap,input,valuePath,targetPath);
        if(s.isCommon && s.translationSync)common().translationField(s,wrap,JSON.stringify(['field',valuePath,path[0]]));
        if(s.locale==='nl') {
          let original=s.englishBase[valuePath];
          if(item.example!==undefined && valuePath===item.path)original=original?.[item.example];
          for(const key of path)original=original?.[key];
          if(typeof original==='string'){const detail=document.createElement('details'),summary=document.createElement('summary'),text=document.createElement('p');summary.textContent='Show English source';text.textContent=original;text.className='cs-source-text';detail.append(summary,text);wrap.append(detail);}
        }
        return wrap;
      }
      const group = document.createElement('fieldset'), legend = document.createElement('legend'); legend.textContent = label(name); group.appendChild(legend);
      Object.entries(value).forEach(([key, child]) => group.appendChild(field(child, [...path, key], Array.isArray(value) ? `${name} ${Number(key) + 1}` : key, valuePath)));
      return group;
    }
    const value = currentValue(s, item);
    if (item.titlePath && !s.fieldHost) container.appendChild(field(s.values[item.titlePath], [], 'title', item.titlePath));
    if (typeof value === 'string') container.appendChild(field(value, [], 'Text'));
    else if (s.isCommon) { Object.entries(value).forEach(([name, text]) => container.appendChild(field(text, [name], name))); }
    else if (item.example !== undefined) {
      window.AIWiseEditorTargets.exampleFields.forEach(key => container.appendChild(field(value[key] || '', [key], key)));
      window.AIWiseStudioEditing?.unknownPanel(s,container,item.example);
    } else if(item.path==='c2.sat_example'&&window.AIWiseEditorTargets.capabilities(s).satPanel&&window.AIWiseStudioEditing?.satPanel) {
      window.AIWiseStudioEditing.satPanel(s,container,item,field);
    } else container.appendChild(field(value, [], label(item.path)));
    window.AIWiseStudioEditing?.panel(s,container,item);
    if (s.fieldHost) {
      if (!s.dialog.open) {
        s.dialog.show();
        // Opening the side pane changes line wrapping throughout the preview.
        scrollPreview(s, targetNode(s, s.index)?.id);
      }
      s.dialog.querySelector('.cs-editor-body').scrollTop = 0;
    } else if (!s.dialog.open) s.dialog.showModal();
    const inputs = [...container.querySelectorAll('input,textarea,select')];
    const focus = s.fieldHost?.field && s.fieldHost.slot === item.path && (s.fieldHost.example===null || s.fieldHost.example===item.example) && inputs.find(el=>el.name===s.fieldHost.field);
    if (focus) {
      const detail=focus.closest('details');
      if(detail) detail.open=true;
      if(s.isCommon && inputs.length>1){
        const rest=document.createElement('details'), summary=document.createElement('summary');
        summary.textContent='Other labels in this group';
        rest.append(summary);
        for(const input of inputs) if(input!==focus) {
          const label=input.closest('label');
          if(label?.parentElement===container) rest.append(label);
        }
        container.append(rest);
      }
    }
    (focus || inputs[0])?.focus({preventScroll:true});
    if (focus) focus.scrollIntoView({block:'center'});
  }
  function closeEditor(s) {
    if (!s.dialog.open || s.cancelEditorClose) return;
    if(s.feedback?.canLeave&&!s.feedback.canLeave())return;
    if (reduceMotion()) { s.dialog.close(); return; }
    s.dialog.classList.add('cs-closing');
    s.cancelEditorClose = finishAfterMotion(s.dialog, '--cs-motion-panel', () => {
      s.cancelEditorClose = null;
      s.dialog.close(); s.dialog.classList.remove('cs-closing');
    });
  }

  function setupEditorResize(s) {
    const handle = s.host.querySelector('.cs-resize-handle');
    let width = 600, drag = null;
    const apply = () => {
      const max = document.documentElement.clientWidth, min = Math.min(360, max);
      const actual = Math.max(min, Math.min(width, max));
      s.dialog.style.setProperty('--cs-editor-width', actual + 'px');
      handle.setAttribute('aria-valuemin', String(min));
      handle.setAttribute('aria-valuemax', String(max));
      handle.setAttribute('aria-valuenow', String(Math.round(actual)));
      handle.setAttribute('aria-valuetext', Math.round(actual) + ' pixels wide');
    };
    const setWidth = next => {
      const max = document.documentElement.clientWidth;
      width = Math.max(Math.min(360, max), Math.min(next, max));
      apply();
    };
    const stop = () => {
      const pointer = drag?.id; drag = null;
      s.dialog.classList.remove('cs-resizing');
      if (pointer !== undefined && handle.hasPointerCapture(pointer)) handle.releasePointerCapture(pointer);
    };
    handle.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      event.preventDefault();
      drag = { id: event.pointerId, x: event.clientX, width: s.dialog.getBoundingClientRect().width };
      handle.setPointerCapture(event.pointerId);
      handle.focus({ preventScroll: true });
      s.dialog.classList.add('cs-resizing');
    });
    handle.addEventListener('pointermove', event => {
      if (drag?.id === event.pointerId) setWidth(drag.width + drag.x - event.clientX);
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => handle.addEventListener(type, stop));
    // A drag ending on the backdrop must not be interpreted as a click outside the editor.
    handle.addEventListener('click', event => event.stopPropagation());
    handle.addEventListener('keydown', event => {
      const step = event.shiftKey ? 50 : 20, current = s.dialog.getBoundingClientRect().width;
      const next = { ArrowLeft: current + step, ArrowRight: current - step, Home: 360, End: document.documentElement.clientWidth }[event.key];
      if (next !== undefined) { event.preventDefault(); setWidth(next); }
    });
    s.dialog.addEventListener('close', stop);
    s.abort.signal.addEventListener('abort', stop, { once: true });
    window.addEventListener('resize', apply, { signal: s.abort.signal });
    apply();
  }

  // The real module HTML and renderers are reused, with scripts and navigation isolated.
  function previewHTML(html, url, isCommon = false, commonRelease = null) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    if (commonRelease) window.AIWiseCommonContent.apply(doc, commonRelease.chapter, commonRelease.slots);
    doc.querySelectorAll('script, base, object, embed, meta[http-equiv]').forEach(node => node.remove());
    doc.querySelectorAll('iframe').forEach(node => {
      if (isCommon && node.getAttribute('src') === 'aiwise-c1-anatomy-2d.html') {
        node.setAttribute('sandbox', 'allow-scripts');
        node.setAttribute('src', language().url(new URL('aiwise-c1-anatomy-2d.html',url).href));
      } else node.remove();
    });
    doc.querySelectorAll('*').forEach(node => {
      [...node.attributes].forEach(attr => {
        if (/^on/i.test(attr.name) || (/^(href|src|action)$/i.test(attr.name) && /^\s*javascript:/i.test(attr.value))) node.removeAttribute(attr.name);
      });
    });
    const base = doc.createElement('base'); base.href = url; doc.head.prepend(base);
    // WebKit blocks parent-installed listeners without allow-scripts on the frame.
    // CSP still prevents all scripts in the module (including inline handlers) from running.
    const policy = doc.createElement('meta'); policy.httpEquiv = 'Content-Security-Policy';
    policy.content = `script-src 'none'; object-src 'none'; frame-src ${isCommon ? new URL('aiwise-c1-anatomy-2d.html', url).href : "'none'"}; connect-src 'none'; form-action 'none'`;
    doc.head.prepend(policy);
    const style = doc.createElement('style');
    style.textContent = `
      #carousel { scroll-margin-top:84px; }
      .cs-editable { position:relative; min-height:32px; cursor:pointer; outline:2px dashed #35617f; outline-offset:-3px; }
      .cs-editable:empty { display:block; padding:12px; }
      .cs-editable:empty::before { content:'Empty example · select Edit item to add text'; color:#607375; font:13px/1.5 sans-serif; }
      .cs-editable:hover,.cs-editable:focus-visible { outline:3px solid #35617f; }
      .cs-edit-label { display:block; position:relative; z-index:2; width:max-content; margin:0 0 8px auto; padding:5px 12px; border:1px solid #c6d4de; border-radius:6px; color:#294c63; background:#edf3f7; cursor:pointer; font:600 12px/1.5 sans-serif; }
      .cs-edit-label:hover,.cs-edit-label:focus-visible { background:#dee8ef; outline:2px solid #35617f; }
      .carousel-layer-label { flex-wrap:wrap; }
      .cs-shared-heading-edit { display:inline-block; margin:0 0 0 8px; text-transform:none; letter-spacing:normal; white-space:normal; max-width:100%; }
      [data-cs-common-item] { overflow-wrap:anywhere; }
      .carousel-card p { white-space:pre-wrap; overflow-wrap:anywhere; }
      .carousel-card-header { overflow-wrap:anywhere; }
      html { scroll-behavior:auto !important; }
      @media (prefers-reduced-motion: reduce) {
        *, *::before, *::after { transition:none !important; animation:none !important; scroll-behavior:auto !important; }
      }
    `;
    doc.head.appendChild(style);
    return '<!doctype html>\n' + doc.documentElement.outerHTML;
  }

  function connectPreview(s) {
    if (session !== s || s.abort.signal.aborted) return;
    try {
      const doc = s.frame.contentDocument;doc.documentElement.lang=s.locale;
      if (s.isCommon) common().apply(s, openEditor);
      if (s.fieldHost && s.chapter === 'map') {
        const style = doc.createElement('style');
        style.textContent = '[data-cs-shared-labels]{border:0;border-radius:20px;background:#f1eff8;color:#221f33;padding:7px 14px;margin:5px auto;font:550 12px system-ui;cursor:pointer}[data-cs-shared-labels]:hover{background:#e2dcf6}';
        doc.head.append(style);
      }
      doc.addEventListener('pointerdown', () => closePicker(s));
      doc.querySelectorAll('.technique-panel').forEach(panel => panel.querySelectorAll('.technique-tab').forEach(tab => {
        tab.tabIndex = 0; tab.setAttribute('role', 'button');
        const activate = () => {
          panel.querySelectorAll('.technique-tab').forEach(t => { t.classList.toggle('active', t === tab); t.setAttribute('aria-pressed', String(t === tab)); });
          panel.querySelectorAll('.technique-pane').forEach(p => { p.classList.toggle('active', p.dataset.pane === tab.dataset.tab); p.inert = p.dataset.pane !== tab.dataset.tab; });
        };
        tab.addEventListener('click', activate);
        tab.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(); } });
        if (tab.classList.contains('active')) activate();
      }));
      doc.querySelectorAll('.critique-stepper').forEach(stepper => {
        const tabs = [...stepper.querySelectorAll('.critique-stepper-tab')], slides = [...stepper.querySelectorAll('.critique-slide')];
        let index = 0;
        const go = next => {
          index = Math.max(0, Math.min(next, slides.length - 1));
          stepper.querySelector('.critique-window-inner').style.transform = `translateX(-${index * 100}%)`;
          tabs.forEach((t, i) => { t.classList.toggle('active', i === index); t.setAttribute('aria-pressed', String(i === index)); });
          slides.forEach((slide, i) => { slide.classList.toggle('active', i === index); slide.inert = i !== index; });
          stepper.querySelectorAll('.critique-nav-dot').forEach((d, i) => d.classList.toggle('active', i === index));
          stepper.querySelector('.critique-prev').disabled = index === 0;
          stepper.querySelector('.critique-next').disabled = index === slides.length - 1;
        };
        tabs.forEach((tab, i) => { tab.tabIndex = 0; tab.setAttribute('role', 'button'); tab.addEventListener('click', () => go(i)); tab.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(i); } }); });
        stepper.querySelector('.critique-prev').addEventListener('click', () => go(index - 1));
        stepper.querySelector('.critique-next').addEventListener('click', () => go(index + 1));
        go(0);
      });
      if (s.isCommon && s.chapter === 'c2') {
        const slides = [...doc.querySelectorAll('.carousel-slide')], dots = doc.getElementById('carouselDots');
        let index = 0;
        const go = next => { index = Math.max(0, Math.min(next, slides.length - 1));
          doc.getElementById('carouselTrack').style.transform = `translateX(-${index * 100}%)`;
          slides.forEach((slide, i) => { slide.inert = i !== index; });
          [...dots.children].forEach((dot, i) => { dot.classList.toggle('active', i === index); dot.setAttribute('aria-pressed', String(i === index)); });
          doc.getElementById('carouselPrev').disabled = index === 0; doc.getElementById('carouselNext').disabled = index === slides.length - 1; };
        dots.replaceChildren();
        slides.forEach((_, i) => { const dot = doc.createElement('button'); dot.type = 'button'; dot.className = 'carousel-dot'; dot.setAttribute('aria-label', `Show example ${i + 1}`); dot.onclick = () => go(i); dots.appendChild(dot); });
        doc.getElementById('carouselPrev').onclick = () => go(index - 1); doc.getElementById('carouselNext').onclick = () => go(index + 1); go(0);
      }
      doc.querySelectorAll('.fn-card-title, .sl-item-title, .sources-toggle').forEach(node => {
        if(node.closest('[data-studio-box]'))return;
        node.tabIndex = 0; if (node.tagName !== 'BUTTON') node.setAttribute('role', 'button');
        node.setAttribute('aria-expanded', 'false');
        const toggle = () => { const target = node.matches('.fn-card-title, .sl-item-title') ? node.parentElement : node;
          target.classList.toggle('open'); if (node.matches('.sources-toggle')) node.nextElementSibling.classList.toggle('open');
          node.setAttribute('aria-expanded', String(target.classList.contains('open'))); };
        node.addEventListener('click', toggle);
        if (node.tagName !== 'BUTTON') node.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
      });
      doc.querySelectorAll('#coreNavDesktop, #mobileCoreNav').forEach(nav => doc.querySelectorAll('section[id]').forEach(section => {
        const link = doc.createElement('a'); link.className = 'core-nav-sub'; link.href = '#' + section.id; link.dataset.copyUse='nav-'+s.chapter+'-'+section.id;
        link.textContent = section.querySelector('h2,h3')?.textContent.trim() || section.id; nav.appendChild(link);
      }));
      doc.addEventListener('click', event => {
        const link = event.target.closest('a'); if (!link) return; event.preventDefault();
        const href = link.getAttribute('href') || '';
        if (href.startsWith('#')) scrollPreview(s, href.slice(1), true);
        else {const next=window.AIWisePreviewSections.destination(href,doc.baseURI,{course:registry().previewCourse(s.isCommon?'common':s.courseId),locale:s.locale,root:new URL('../',location.href)});if(!next){message(s,'This link opens outside the module. Use Open in Beta to follow external resources.');return;}
          const chapter=/aiwise-(c[123])-final\.html$/.exec(next.pathname)?.[1]||(next.pathname.endsWith('aiwise-c1-anatomy-2d.html')?'map':null);
          if(chapter===s.chapter){if(next.hash)scrollPreview(s,decodeURIComponent(next.hash.slice(1)),true);return;}
          if(s.fieldHost){message(s,'Return to the editor to change chapters.');return;}
          if(chapter&&(s.isCommon||['c2','c3'].includes(chapter)))location.hash=s.isCommon?'#common/'+chapter:'#studio/'+s.courseId+'/'+chapter;
          else location.hash='#beta/current?page='+encodeURIComponent(next.pathname.split('/').slice(-2).join('/')+next.search+next.hash);
        }
      });
      doc.querySelectorAll('[data-copy-template]').forEach(button=>button.addEventListener('click',async()=>{const block=button.closest('[data-copyable]')?.cloneNode(true);if(!block)return;block.querySelectorAll('[data-copy-template],.cs-edit-label').forEach(n=>n.remove());try{await navigator.clipboard.writeText(block.textContent.trim());message(s,'Prompt template copied.');}catch{message(s,'Select the template text and copy it with your keyboard.');}}));
      doc.addEventListener('submit', event => event.preventDefault());
      updatePreview(s); s.ready = true;
      s.host.querySelectorAll('[data-cs-ready]').forEach(node => node.disabled = false);
      controls(s); selectItem(s, s.index, true);
      if (s.blocked) s.recoveryUI?.open();
      else if (s.fieldHost) {
        const labels = s.commonBlocks?.findIndex(b => b.node.hasAttribute('data-common-copy'));
        const annotation = s.commonBlocks?.findIndex(b => b.node.hasAttribute('data-anatomy-copy'));
        const index = s.chapter === 'map' ? annotation : s.isCommon && s.requestedPath
          ? s.commonBlocks.findIndex(b=>b.path===s.requestedPath) : labels;
        if (s.isCommon && s.requestedPath && index < 0) throw Error('This label is unavailable.');
        openEditor(s, index >= 0 ? index : s.index);
        window.AIWiseChapterOptions?.mount(s, {dirty,save:()=>save(s),load:(option,auto)=>loadTeamChapter(s,option,auto)});
      }
      else if (s.focusCopy) { const key=s.focusCopy; s.focusCopy=null; s.openSharedHeading(key); }
    } catch { message(s, 'The preview could not be prepared. Reload to try again; saved drafts are unchanged.', true); }
  }

  // Drafts saved before the bachelor structure are stored under the earlier scope id.
  function adoptEarlierDrafts(scope, locale) {
    for (const alias of bachelor(scope)?.aliases || []) for (const chapter of ['c2','c3']) {
      try {
        const from = language().draftKey(alias, chapter, locale), to = language().draftKey(scope, chapter, locale), raw = localStorage.getItem(from);
        if (raw === null || localStorage.getItem(to) !== null) continue;
        const saved = JSON.parse(raw);
        if (saved?.course !== alias) continue;
        localStorage.setItem(to, JSON.stringify({...saved, course: scope})); localStorage.removeItem(from);
      } catch { /* An unreadable earlier draft is left where it is. */ }
    }
  }
  // For a few minutes after a deployment, a cached page can pair this file with
  // editor scripts from before the shared target definitions. Load the matching
  // ones before editing starts instead of failing when an item is opened.
  async function editorModules() {
    const load = src => new Promise(resolve => { const el = document.createElement('script'); el.src = src; el.onload = el.onerror = resolve; document.head.append(el); });
    if (!window.AIWiseEditorTargets) await load('editor-targets.js?v=editor-targets-v1');
    if (!window.AIWiseStudioEditing?.editText) await load('studio-editing.js?v=editor-targets-v1');
  }
  async function render(shell, courseId, chapter = 'c2', itemIndex = 0, focusCopy = null, fieldHost = null) {
    const isCommon = courseId === 'common', locale=language().current();
    if (isCommon ? !common().chapters.includes(chapter) : !supports(courseId) || !['c2','c3'].includes(chapter)) throw Error('Course editor not connected');
    if (!window.AIWiseEditorTargets || !window.AIWiseStudioEditing?.editText) await editorModules();
    // Common Studio shows one bachelor's examples as read-only context.
    const selected = fieldHost && registry().course(fieldHost.course);
    const context = isCommon ? selected?.bachelor || registry().bachelors()[0].id : courseId;
    const preview = selected || registry().course(registry().previewCourse(context));
    const config = isCommon ? {label: 'AI-Wise Common', source: scopeConfig(context).source} : scopeConfig(courseId), chapterName = chapter.toUpperCase();
    if (!isCommon) adoptEarlierDrafts(courseId, locale);
    shell(isCommon ? 'common' : 'studio', config.label, `<p>${chapterName} ${isCommon ? 'shared content · Course examples are read-only.' : 'examples · Shown in ' + registry().coursesOf(courseId).map(c => c.name.replace(/[&<>"']/g, '')).join(', ') + ' · Common content is read-only.'} Drafts stay in this browser. Saving does not update Beta or Published.</p><p data-cs-coverage></p><p data-cs-example-context></p><p><a href="${betaURL(chapter,preview.id,locale)}" target="_blank" rel="noopener">Open ${chapterName} in Beta ↗</a></p>`, `
      <div id="cs-studio">
        <div class="cs-toolbar">
          <label class="cs-language">Language<select data-cs-language><option value="en">English</option><option value="nl">Nederlands</option></select></label>
          <div class="cs-example-block">
            <p class="cs-picker-meta"><span>${isCommon ? 'Common' : 'Course'} item</span><span data-cs-count></span></p>
            <div class="cs-example-nav" role="group" aria-label="${isCommon ? 'Common' : 'Course'} items">
              <button type="button" class="button cs-step" data-cs-prev disabled aria-label="Previous item"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m12 5-5 5 5 5"/></svg></button>
              <div class="cs-picker">
                <button type="button" id="cs-example" data-cs-ready disabled aria-expanded="false" aria-controls="cs-examples-menu" aria-label="Choose a ${isCommon ? 'common' : 'course'} item">
                  <span data-cs-title>Loading items…</span><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 8 5 5 5-5"/></svg>
                </button>
                <div id="cs-examples-menu" role="group" aria-label="Choose a ${isCommon ? 'common' : 'course'} item" hidden></div>
              </div>
              <button type="button" class="button cs-step" data-cs-next disabled aria-label="Next item"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m8 5 5 5-5 5"/></svg></button>
            </div>
          </div>
          <div class="cs-actions" role="group" aria-label="Content actions">
            <button type="button" class="button" data-cs-edit data-cs-ready disabled>Edit item</button>
            <button type="button" class="button" data-cs-submit disabled>Send to Control Tower</button>
          </div>
        </div>
        <p class="cs-language-status" data-cs-language-status></p><button type="button" class="button" data-cs-source-reviewed hidden>Mark English source reviewed</button>
        <p class="cs-status" role="status">Loading ${chapterName} preview…</p>
        <button type="button" class="button" data-cs-recover hidden>Review saved draft</button><button type="button" class="button" data-cs-backup hidden>Download original draft backup</button>
        <div class="cs-preview">
          <iframe title="${config.label} ${chapterName} module editing preview" sandbox="allow-same-origin allow-scripts"></iframe></div>
        <dialog class="cs-editor" aria-labelledby="cs-editor-title" aria-describedby="cs-editor-help">
          <div class="cs-resize-handle" role="separator" aria-orientation="vertical" aria-label="Resize editor" aria-controls="cs-editor-body" tabindex="0" title="Drag to resize. Use Left or Right arrow keys."></div>
          <div class="cs-editor-body" id="cs-editor-body"><div class="cs-editor-head"><div><h2 id="cs-editor-title">${isCommon ? 'Common' : 'Course'} item</h2><button type="button" class="button" data-cs-close autofocus>Close</button></div>
            <p id="cs-editor-help">Changes appear as you type. Save draft to keep them in this browser. Reset applies to this chapter only.</p></div>
            <section class="cs-feedback" data-cs-feedback></section><div class="cs-fields"></div><div class="cs-editor-foot"><p class="cs-status" role="status"></p><div>
              <button type="button" class="cs-reset-link" data-cs-reset data-cs-ready disabled>Reset chapter draft</button>
              <button type="button" class="button primary" data-cs-save disabled>Save draft</button><button type="button" class="button" data-cs-close>Back to preview</button>
            </div></div></div></dialog>
        <dialog class="cs-submit-dialog aw-account-dialog" aria-labelledby="cs-submit-title">
          <div class="aw-account-header"><h2 id="cs-submit-title">Send to Control Tower</h2><button type="button" class="aw-account-close" data-cs-submit-close aria-label="Close submission">×</button></div>
          <div class="aw-account-body"><p data-cs-submit-scope></p><p class="aw-account-help">Share a fixed copy of this chapter with the team. Administrator approval applies it to Beta. Published stays unchanged.</p>
            <form class="cs-submit-form">
              <label>Submitting as<input data-cs-submit-name type="text" maxlength="80" required autocomplete="name"></label>
              <label>What changed?<textarea data-cs-submit-summary rows="4" maxlength="12000" required placeholder="Briefly describe what should be reviewed."></textarea></label>
              <p data-cs-submit-error role="alert" class="aw-account-error"></p>
              <button type="submit" class="aw-account-button primary">Send for review</button>
            </form></div>
        </dialog>
      </div>`, false);
    const host = document.getElementById('cs-studio');
    const s = session = {host, fieldHost, courseId, chapter, isCommon, locale, config, key: language().draftKey(courseId,chapter,locale), frame: host.querySelector('iframe'), dialog: host.querySelector('.cs-editor'), submitDialog: host.querySelector('.cs-submit-dialog'),
      abort: new AbortController(), index: typeof itemIndex === 'string' ? 0 : itemIndex, requestedPath: typeof itemIndex === 'string' ? itemIndex : null, focusCopy, slideIndex: 0, raw: null, blocked: false, storageRead: false, ready: false};
    if (fieldHost) {
      fieldHost.bind({
        leave() {
          if (s.storageBusy || s.submitting || s.recoveryUI?.isBusy?.() || s.submitDialog.open || s.recoveryUI?.hasChanges?.()) return 'busy';
          return dirty() ? 'dirty' : 'clean';
        },
        async save() { await save(s); return !dirty() && session === s; }
      });
    }
    s.openSharedHeading = key => {
      if (!common().headingKeys.includes(key)) return;
      if (!s.isCommon) { location.hash = `#common/${s.chapter}/labels/${key}`; return; }
      const index = s.commonBlocks?.findIndex(block => block.node.hasAttribute('data-common-copy')) ?? -1;
      if (index < 0) return;
      openEditor(s, index);
      if (!s.dialog.open || s.index !== index) return;
      const input = [...s.dialog.querySelectorAll('.cs-fields input,.cs-fields textarea')].find(node => node.name === key+' 1');
      input?.focus();
      input?.scrollIntoView({block:'center'});
    };
    s.openCourseSlot = fieldHost ? null : path => {
      if (['c3.template_compare.md','c3.template_compare.xml'].includes(path)) location.hash = `#studio/${context}/${chapter}/${path}`;
    };
    host.querySelector('[data-cs-language]').value=locale;
    if (fieldHost) host.querySelector('[data-cs-language]').disabled = true;
    host.querySelector('[data-cs-language]').onchange=event=>{
      if(!window.AIWiseContentStudio.canLeave()){event.target.value=locale;return;}
      const next=event.target.value;window.AIWiseContentStudio.dispose();history.replaceState(null,'',language().url(location.href,next));render(shell,courseId,chapter,s.index);
    };
    try {
      const url = new URL(chapterURL(chapter), location.href);
      const otherChapter = chapter === 'c2' ? 'c3' : 'c2';
      const [html, sourceData, otherHTML, releases, contextReleases, englishReleases, seeds, commonEnglish, peerRows, peerSeeds, layoutCapability] = await Promise.all([
        fetch(url, {signal: s.abort.signal, cache: 'no-cache'}).then(r => { if (!r.ok) throw Error('Preview unavailable'); return r.text(); }),
        fetch(config.source, {signal: s.abort.signal, cache: 'no-cache'}).then(r => { if (!r.ok) throw Error('Data unavailable'); return r.json(); }).then(data=>({...data,course:{id:preview.id,short_name:preview.short_name,full_name:preview.full_name,bachelor:preview.bachelor}})),
        fetch(new URL(`../common/aiwise-${otherChapter}-final.html`, location.href), {signal: s.abort.signal, cache: 'no-cache'}).then(r => { if (!r.ok) throw Error('Item list unavailable'); return r.text(); }),
        (window.AIWiseBetaContent.editing||window.AIWiseBetaContent.read)(courseId,locale),
        window.AIWiseBetaContent.read(isCommon ? context : 'common',locale),
        window.AIWiseBetaContent.read(courseId,'en'),
        locale==='nl'?window.AIWiseBetaContent.sources(courseId,'nl'):Promise.resolve([]),
        !isCommon&&locale==='nl'?window.AIWiseBetaContent.read('common','en'):Promise.resolve([]),
        (window.AIWiseBetaContent.editing||window.AIWiseBetaContent.read)(courseId,locale==='en'?'nl':'en'),
        window.AIWiseBetaContent.sources(courseId,locale==='en'?'nl':'en'),
        window.AIWiseBackend.getClient().then(c=>c.rpc('workspace_studio_capabilities')).then(r=>!r.error&&r.data?.bidirectional_layout===1).catch(()=>false)
      ]);
      if (session !== s) return;
      // Course Studio uses the same Common layout as the standalone Dutch module.
      if(!isCommon&&locale==='nl')for(const english of commonEnglish){
        const index=contextReleases.findIndex(row=>row.chapter===english.chapter),row=contextReleases[index];
        if(row)contextReleases[index]={...row,slots:window.AIWiseCommonContent.translation(english.slots,row.slots,null,row.source_release===english.submission_id).slots};
        else contextReleases.push({...english,fallback_locale:'en'});
      }
      const data = window.AIWiseBetaContent.apply(sourceData, isCommon ? contextReleases : releases);
      s.layoutEnabled=layoutCapability;s.layoutPeer=peerRows.find(r=>r.chapter===chapter)||peerSeeds.find(r=>r.chapter===chapter);
      s.layoutReviewRequired=!!releases.find(r=>r.chapter===chapter)?.layout_review_required;
      s.baseRelease = releases.find(r => r.chapter === chapter)?.submission_id || null;
      if (!isCommon && data.course?.bachelor !== s.courseId) throw Error('Wrong course');
      s.source = data;
      s.englishRelease=locale==='nl'?(englishReleases.find(r=>r.chapter===chapter)?.submission_id||null):null;
      const englishData=window.AIWiseBetaContent.apply(sourceData,isCommon?[]:englishReleases);
      if (isCommon) {
        s.sourceHTML = html; s.catalog = {}; s.base = {};
        const chaptersHTML = await Promise.all(common().chapters.map(id => id === chapter ? html : fetch(new URL(chapterURL(id), location.href), {signal:s.abort.signal, cache:'no-cache'}).then(r => { if (!r.ok) throw Error('Chapter unavailable'); return r.text(); })));
        if (session !== s) return;
        common().chapters.forEach((id, i) => {
          s.catalog[id] = common().catalog(new DOMParser().parseFromString(chaptersHTML[i], 'text/html'), id).map(({path, title, section, fields}) => {
            if (id === chapter) s.base[path] = fields;
            return {path, title, section};
          });
        });
        s.items = s.catalog[chapter];
        if (!s.items.length) throw Error('No common items');
        s.index = Math.min(s.index, s.items.length - 1);
        document.querySelector('[data-cs-coverage]').textContent = `${s.items.length} editable blocks. Choose a block or click its Edit button in the preview.`;
      } else {
      const slotPaths = text => [...new DOMParser().parseFromString(text, 'text/html').querySelectorAll('[data-slot]')].map(node => node.dataset.slot);
      const slots = slotPaths(html);
      if (!slots.length || new Set(slots).size !== slots.length || slots.some(path => !path.startsWith(chapter + '.'))) throw Error('Invalid slot catalog');
      s.base = {}; const missing = [];
      slots.forEach(path => {
        const value = get(data, path);
        if (value === undefined) { missing.push(label(path)); return; }
        if (!valid(value, value)) throw Error('Unsupported source');
        s.base[path] = clone(value);
      });
      s.slotOrder = slots;
      s.items = catalogItems(slots, data);
      if (!s.items.length) throw Error('No course items');
      s.index = Math.min(s.index, s.items.length - 1);
      s.catalog = {[chapter]: s.items, [otherChapter]: catalogItems(slotPaths(otherHTML), data)};
      // Show saved C2 example titles in the other chapter's group when their source still matches.
      if (otherChapter === 'c2') try {
        const draft = JSON.parse(localStorage.getItem(language().draftKey(courseId,'c2',locale)));
        if (draft?.schema === 1 && draft.course === courseId && draft.slot === 'c2.examples' && equal(draft.baseExamples, data.c2.examples) && valid(draft.examples, data.c2.examples)) s.otherExamples = draft.examples;
      } catch { /* The destination editor reports unreadable drafts without changing them. */ }

      document.querySelector('[data-cs-coverage]').textContent = `${s.items.length} editable items.` + (missing.length ? ' Not configured for this course: ' + missing.join(', ') + '.' : ' All course slots in this chapter are connected.');
      }
      const contextNote = document.querySelector('[data-cs-example-context]');
      contextNote.textContent = `Example course: ${preview.bachelor_name} · ${preview.short_name} · ${language().name(locale)}.`;
      if (isCommon && chapter === 'c2') {
        contextNote.append(` ${data.c2.examples.length} examples in this preview. `);
        const editExamples = document.createElement('a');
        editExamples.href = `#studio/${context}/c2/0`;
        editExamples.textContent = 'Open these course examples';
        contextNote.append(editExamples);
      }
      const sourceBase=clone(s.base);
      s.englishBase=isCommon?Object.fromEntries(Object.entries(sourceBase).map(([path,fields])=>[path,Object.fromEntries(Object.keys(fields).map(key=>[key,englishReleases.find(r=>r.chapter===chapter)?.slots?.[path]?.[key] ?? fields[key]]))])):
        Object.fromEntries(Object.keys(sourceBase).map(path=>[path,clone(get(englishData,path))]));
      s.englishApproved=isCommon&&locale==='nl'?englishReleases.find(r=>r.chapter===chapter)?.slots:null;
      const approved=releases.find(r=>r.chapter===chapter);
      s.translationNew=isCommon&&locale==='nl'&&!approved;
      const baseline=approved || (locale==='nl'?seeds.find(r=>r.chapter===chapter):null);
      if(baseline){
        if(!valid(baseline.slots,sourceBase))throw Error('Content no longer matches its source.');
        // Retain catalog order after JSONB reorders object keys.
        s.base=isCommon?Object.fromEntries(Object.entries(sourceBase).map(([path,fields])=>[path,Object.fromEntries(Object.keys(fields).map(key=>[key,baseline.slots[path][key]]))])):clone(baseline.slots);
      } else if(locale==='nl')throw Error('Translation setup is not ready.');
      if(baseline?.slots._studio)s.base._studio=clone(baseline.slots._studio);
      s.reviewedSource=locale==='nl'?(approved?(approved.source_release||null):s.englishRelease):null;
      s.sourceStale=locale==='nl' && s.reviewedSource!==s.englishRelease;
      const languageStatus=()=>{
        host.querySelector('[data-cs-language-status]').textContent=locale==='nl'?(s.sourceStale?'English source changed. Compare and review your translation before submitting.':approved?'Nederlands · Approved Beta baseline':'Nederlands · Translation draft. English starting text is not a completed translation.'):'English · Source content';
        if(s.translationSync){const pending=s.translationSync.pending;host.querySelector('[data-cs-language-status]').textContent=`Nederlands · Shared English layout · ${pending.filter(i=>i.kind==='translate').length} fields need translation · ${pending.filter(i=>i.kind==='review').length} fields need review`+(s.translationSync.retired.length?` · ${s.translationSync.retired.length} removed box copies retained in the draft backup`:'');}
        const reviewButton=host.querySelector('[data-cs-source-reviewed]');
        reviewButton.textContent=s.translationSync?'Mark chapter translation reviewed':'Mark English source reviewed';
        reviewButton.hidden=!s.sourceStale&&!s.translationSync?.pending.length;reviewButton.disabled=!!s.blocked;
      };
      s.refreshLanguageStatus = languageStatus;
      host.querySelector('[data-cs-source-reviewed]').onclick=()=>{if(s.blocked)return;if(s.translationSync){s.translationSync.pending=[];s.needsUpgrade=true;}s.reviewedSource=s.englishRelease;s.sourceStale=false;languageStatus();save(s);controls(s);};
      s.values = clone(s.base);
      let status = '';
      try {
        s.raw = localStorage.getItem(s.key); s.storageRead = true;
        if (s.raw !== null) {
          const saved = JSON.parse(s.raw);
          if (typeof saved.recoveryBackup === 'string' && saved.recoveryBackup.startsWith(s.key + ':recovery-backup:')) s.backupKey = saved.recoveryBackup;
          const upgraded=isCommon && locale==='en' ? common().upgradeDraft(saved,s.base) : null;
          if(upgraded){s.needsUpgrade=true;saved.slots=upgraded;saved.baseSlots=clone(s.base);}
          if (saved.schema !== 1 || (saved.locale || 'en') !== locale || (isCommon ? saved.scope !== 'common' || saved.chapter !== chapter || !sameSourceHTML(saved.sourceHTML,html) && !upgraded : saved.course !== courseId) || (saved.baseRelease || null) !== s.baseRelease) throw Error('Invalid draft');
          let values, baseline;
          if (!isCommon && chapter === 'c2') {
            if (saved.slot !== 'c2.examples' || !equal(saved.baseExamples, s.base['c2.examples'])) throw Error('Invalid examples');
            // Existing C2 drafts have no extra slots. Preserve those examples and use source S.A.T content.
            const extras = Object.fromEntries(Object.entries(s.base).filter(([k]) => k !== 'c2.examples'));
            if ((saved.slots === undefined) !== (saved.baseSlots === undefined)) throw Error('Incomplete draft');
            values = {...(saved.slots ?? extras), 'c2.examples': saved.examples};
            baseline = {...(saved.baseSlots ?? extras), 'c2.examples': saved.baseExamples};
            if(extendEmptySAT(values,baseline,s.base))s.needsUpgrade=true;
          } else {
            if (saved.chapter !== chapter) throw Error('Wrong chapter');
            values = saved.slots; baseline = saved.baseSlots;
          }
          // Compare keys without relying on serialized property order.
          if (!baseline || Object.keys(baseline).length !== Object.keys(s.base).length || Object.keys(s.base).some(k => !equal(baseline[k], s.base[k])) || !valid(values, s.base)) throw Error('Changed source or invalid draft');
          s.values = clone(values);
          if(locale==='nl'){s.reviewedSource=saved.sourceRelease||null;s.sourceStale=s.reviewedSource!==s.englishRelease;if(isCommon && saved.translationSync?.version===1)s.translationSync=saved.translationSync;}
          status = s.needsUpgrade?'Saved draft restored. Save once to include the newly editable items.':'Saved browser draft restored. Beta is unchanged.';
        }
      } catch {
        s.blocked = true;
        status = s.storageRead ? 'Your saved draft needs review before editing. The original is preserved; the preview shows current Beta. Select Review saved draft to compare the copies.' : 'Browser storage could not be read. Check your browser storage settings and reload. No saved drafts were changed.';
        prepareRecovery(s, html);
      }
      const backup = host.querySelector('[data-cs-backup]'); backup.hidden = !s.backupKey;
      backup.onclick = async () => {
        try { const raw = await storage().read(s.backupKey); if (!raw) throw Error('The original backup is not available in this browser.'); window.AIWiseDraftRecovery.download(raw, `aiwise-${s.chapter}-original-draft.json`); }
        catch (error) { message(s, error.message, true); }
      };
      if(s.layoutEnabled&&!s.blocked)window.AIWiseLayoutSync?.initialize(s,s.raw?JSON.parse(s.raw):null);
      common()?.syncTranslation(s);
      languageStatus();
      s.saved = clone(s.values); message(s, status, s.blocked);
      const statuses = fieldHost ? [host.querySelector('.cs-status')] : [...host.querySelectorAll('.cs-status')];
      s.storageActions=statuses.map(node=>{
        const holder=document.createElement('div');node.after(holder);
        return storage().actions(holder,{exportWork:()=>exportWork(s),retry:()=>archiveAndRetry(s)});
      });
      window.AIWiseStudioEditing?.mount(s,{update:()=>updatePreview(s),controls:()=>controls(s),open:()=>openEditor(s,s.index),message:text=>message(s,text)});
      host.querySelectorAll('[data-cs-save]').forEach(button => button.addEventListener('click', () => save(s)));
      host.querySelector('[data-cs-reset]').addEventListener('click', () => reset(s));
      host.querySelectorAll('[data-cs-submit]').forEach(button => button.addEventListener('click', () => openSubmission(s)));
      const submission = s.submitDialog;
      submission.querySelector('[data-cs-submit-close]').addEventListener('click', () => submission.close());
      submission.querySelector('form').addEventListener('submit', async event => {
        event.preventDefault();
        const button = submission.querySelector('[type="submit"]');
        if (button.disabled) return;
        button.disabled = true;
        try {
          if (!canSubmit(s)) throw Error('Save your latest changes before sending this chapter.');
          s.submitting = true;
          const result = await (s.isCommon ? window.AIWiseControlTower.submitCommonDraft : window.AIWiseControlTower.submitStudioDraft)({course:s.courseId, chapter:s.chapter, locale:s.locale, sourceRelease:s.reviewedSource,
            courseName:s.config.label, raw:s.raw, slots:s.saved, baseSlots:s.base, baseRelease:s.baseRelease,
            summary:submission.querySelector('[data-cs-submit-summary]').value,
            name:submission.querySelector('[data-cs-submit-name]').value});
          if (session !== s) return;
          submission.close();
          if (fieldHost) {
            fieldHost.submitted(result.id);
            submission.querySelector('[data-cs-submit-summary]').value = '';
          }
          else location.hash = '#tower/request/' + result.id;
        } catch (error) {
          submission.querySelector('[data-cs-submit-error]').textContent = error.message || 'The request could not be saved. Your draft has been preserved.';
        } finally {
          s.submitting = false;
          button.disabled = false;
        }
      });
      const step = offset => {
        const visible = visibleItems(s);
        const next = visible[visible.indexOf(s.index) + offset];
        if (next !== undefined) chooseItem(s, next, true);
      };
      host.querySelector('[data-cs-prev]').addEventListener('click', () => step(-1));
      host.querySelector('[data-cs-edit]').addEventListener('click',()=>openEditor(s,s.index));
      host.querySelector('[data-cs-next]').addEventListener('click', () => step(1));
      const trigger = host.querySelector('#cs-example'), menu = host.querySelector('#cs-examples-menu');
      const openPicker = () => { s.cancelPickerClose?.(); s.cancelPickerClose = null; menu.classList.remove('cs-closing'); menu.inert = false; menu.hidden = false; trigger.setAttribute('aria-expanded', 'true'); const search = menu.querySelector('input'); if (search) { search.value = ''; search.dispatchEvent(new Event('input')); search.focus({preventScroll: true}); } menu.scrollTop = 0; };
      trigger.addEventListener('click', () => trigger.getAttribute('aria-expanded') === 'true' ? closePicker(s) : openPicker());
      trigger.addEventListener('keydown', e => { if (['ArrowDown','ArrowUp'].includes(e.key)) { e.preventDefault(); openPicker(); } });
      menu.addEventListener('keydown', e => {
        const buttons = [...menu.querySelectorAll('summary,button')].filter(b => !b.hidden && !b.closest('[role="group"]').hidden && !b.closest('details[hidden]') && (b.tagName==='SUMMARY'||!b.closest('details:not([open])'))), index = buttons.indexOf(document.activeElement), count = buttons.length;
        if (!count || e.target.tagName === 'INPUT' && ['Home','End'].includes(e.key)) return;
        if (e.target.tagName === 'INPUT' && e.key === 'Enter') { e.preventDefault(); const match=buttons.find(b=>b.tagName==='BUTTON');(match||buttons[0]).click(); return; }
        const next = {ArrowDown: (index + 1) % count, ArrowUp: index < 0 ? count - 1 : (index + count - 1) % count, Home: 0, End: count - 1}[e.key];
        if (next !== undefined) { e.preventDefault(); buttons[next].focus(); }
      });
      host.querySelector('.cs-picker').addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); closePicker(s, true); } });
      // Pressing a menu item must not move focus away first: Safari gives buttons no focus on click, so the
      // focusout below would close and inert the menu before the click lands. Focus stays on the trigger.
      menu.addEventListener('mousedown', e => { if (e.target.closest('button')) e.preventDefault(); });
      host.querySelector('.cs-picker').addEventListener('focusout', e => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) closePicker(s); });
      document.addEventListener('pointerdown', e => { if (!host.querySelector('.cs-picker').contains(e.target)) closePicker(s); }, {signal: s.abort.signal});
      if (!fieldHost) setupEditorResize(s);
      host.querySelectorAll('[data-cs-close]').forEach(button => button.addEventListener('click', () => closeEditor(s)));
      s.dialog.addEventListener('cancel', e => { e.preventDefault(); closeEditor(s); });
      s.dialog.addEventListener('close', () => {
        s.feedback?.();s.feedback=null;
        if (fieldHost && session === s && !s.dialog.open) selectItem(s, s.index, true);
        // A queued close event must not steal focus from a picker the user has already reopened.
        const active = document.activeElement;
        if (session === s && (active === document.body || s.dialog.contains(active)))
          targetNode(s, s.index)?.focus({preventScroll: true});
      });
      s.dialog.addEventListener('click', e => { if (e.target === s.dialog && e.clientX < s.dialog.getBoundingClientRect().left) closeEditor(s); });
      s.frame.addEventListener('load', () => connectPreview(s), {once: true});
      if(chapter==='map'){url.searchParams.set('studio-preview','1');s.frame.src=url.href;}
      else s.frame.srcdoc = previewHTML(html, url.href, s.isCommon, isCommon ? null : contextReleases.find(row => row.chapter === chapter));
    } catch (error) { if (session === s && error.name !== 'AbortError') { console.error('[Content Studio]',error); message(s, 'This chapter could not be loaded. Reload to try again or open it in Beta. Saved drafts are unchanged.', true); } }
  }
  window.AIWiseAuth?.subscribe(() => { if(session) controls(session); });
  window.addEventListener('beforeunload', event => { if (dirty() || session?.storageBusy || session?.recoveryUI?.hasChanges?.()) { event.preventDefault(); event.returnValue = ''; } });
  window.AIWiseContentStudio = {render, supports, betaURL,
    canLeave: () => !session?.storageBusy && !session?.recoveryUI?.isBusy?.() && (!session?.feedback?.canLeave||session.feedback.canLeave()) && (!(dirty() || session?.recoveryUI?.hasChanges?.()) || confirm(`Leave ${session?.isCommon ? 'Common' : 'Content'} Studio without saving your edits?`)),
    dispose: () => { const old = session; session = null; old?.recoveryUI?.dispose();old?.feedback?.();old?.abort.abort(); old?.cancelPickerClose?.(); old?.cancelEditorClose?.(); if (old?.dialog.open) old.dialog.close(); if (old?.submitDialog.open) old.submitDialog.close(); }
  };
})();
