// A page version binds layout operations to immutable field copies. Opening the list never
// replaces local work. Loading an option is one explicit, undoable edit.
(() => {
  'use strict';
  const lab = window.AIWiseLab;
  const open = document.querySelector('#layout-open'), dialog = document.querySelector('#layout-dialog');
  if (!lab?.hub?.layoutDraft || !lab.actions?.layoutReplay) {
    open.textContent = 'Reload for team layouts';
    return;
  }
  const {state, hub, escape: esc} = lab;
  const structural = op => ['move','off','add'].includes(op.type);
  const added = id => /^new-\d+\//.test(id);
  let busy = false, page, result, pending, failed = false, warning = '';
  function encode() {
    const ops = [];
    for (const op of state.ops) {
      if (op.chapter !== state.chapter || op.who) continue;
      const target = op.targets[0], type = op.type;
      if (type === 'add') {
        const fields = op.as === 'copy' ? {of:op.of} : op.as === 'part' ? {after:op.after, kind:op.kind} : {after:op.after};
        ops.push({type,target,as:op.as,...fields});
      } else if (type === 'off') ops.push({type,target,how:op.how});
      else if (type === 'move') ops.push({type,target,before:op.before,after:op.after});
      else if (type === 'words' && added(target)) ops.push({type,target,words:op.words});
    }
    return ops;
  }
  function label(ref) {
    const id = ref.split('^')[0];
    if (id.startsWith('new-')) return 'Addition ' + id.slice(4).replace('/', ' · part ');
    const item = hub.items().find(i => i.id === id);
    const text = item?.base.values?.join(' ').trim();
    return text ? text.slice(0,75) : id;
  }
  function describe(op) {
    const verb = op.type === 'off' ? (op.how === 'hidden' ? 'Hidden' : 'Deleted')
      : op.type === 'move' ? 'Moved' : op.type === 'words' ? 'Text' : 'Added ' + op.as;
    const detail = op.words ? ' · ' + op.words.join(' ') : op.before ? ' before ' + label(op.before)
      : op.after || op.of ? ' after ' + label(op.after || op.of) : '';
    return verb + ': ' + label(op.target) + detail;
  }
  function prepare(option,automatic=false,comparison=false) {
    const rest = [];
    for (const op of state.ops) {
      if (op.chapter !== state.chapter) { rest.push(op); continue; }
      if (structural(op) || op.type==='pageVersion') continue;
      const targets = op.targets.filter(id => !added(id));
      if (targets.length) rest.push({...op,targets});
    }
    const chapter = state.chapter;
    const incoming = option.ops.map(({target,...op}) => {
      const item = op.type === 'add' ? target + '/0' : target.split('^')[0];
      const place = {chapter,item,section:'',scope:'common',where:chapter.toUpperCase(),label:describe({...op,target})};
      return {...op,teamLayout:true,chapter,who:'',targets:[target],places:{[target]:place}};
    });
    if (option.id) incoming.unshift({type:'pageVersion',id:option.id,chapter,targets:[],places:{},automatic});
    const plan = {automatic,ops:[...rest,...incoming], made:state.made, chapter, locale:state.language};
    for (const op of incoming) if (op.type === 'add') plan.made = Math.max(plan.made,Number(op.targets[0].slice(4)));
    if (comparison) return plan.ops;
    pending=plan;
  }
  const request=data=>window.AIWiseChapterOptions.request(data);
  const marker=()=> (pending?.ops || state.ops).find(op=>op.chapter===state.chapter && op.type==='pageVersion');
  const active=ctx=>state.model && state.chapter===ctx.chapter && state.language===ctx.locale;
  const localLayout=()=>state.ops.some(op=>op.chapter===state.chapter && structural(op) && !op.teamLayout);
  let visible=null, restoring=false;
  async function fingerprint(model) {
    const shape=model.items.filter(item=>!item.added).map(item=>[item.id,item.base.keys,item.node.tagName]);
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(shape)));
    return Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('');
  }
  function loadVersion(option,ctx) {
    if (!active(ctx) || pending || (option.base_hash && option.base_hash!==visible?.hash))
      throw Error('Page changed. Reopen the version list.');
    prepare(option);
    dialog.close();
    hub.reload();
  }
  function blocked() {
    return failed || state.ops.some(op=>op.chapter===state.chapter && op.type==='inline' && op.targets.some(added));
  }
  function capture(ctx) {
    if (!active(ctx) || pending || blocked() || visible?.model!==state.model)
      throw Error('Reload this page and resolve layout warnings before saving.');
    return {ops:encode(),base_hash:visible.hash,parent_id:marker()?.id || visible.id || null};
  }
  lab.on('edits',()=>{
    const current=marker();
    if (current?.automatic && JSON.stringify(encode())!==visible?.encoded) current.automatic=false;
  });
  function unavailable(message) {
    visible=null;
    warning=message;
    if (pending) failed=true;
  }
  // Comparison replays into a fresh frame. Never commit its operations to Undo or recovery.
  let comparison=null;
  window.AIWiseLayouts = {
    matches: option => !!visible && !option.stale && (!option.base_hash || option.base_hash===visible.hash),
    compare(option,refresh=false) {
      if (!option) restoring=!refresh;
      comparison=option && {id:option.id,chapter:state.chapter,locale:state.language,course:state.course};
      hub.reload();
    },
    comparisonReady: () => !!comparison?.ops && !failed,
    capture,unavailable,fingerprint,
    restoreHistory() { restoring=true; },
    sourceOnly() { return comparison ? !comparison.id : restoring && !marker(); },
    selected(ctx) {
      if (!active(ctx)) return null;
      if (comparison) return comparison.id;
      const item=marker();
      return item && (restoring || !item.automatic) ? item.id : null;
    },
    async preview(option,model) {
      const hash=await fingerprint(model);
      if (state.model!==model) return false;
      if (option?.stale) warning='Team version uses an older source. Review Versions · Page layout.';
      const current=marker();
      const follow=!restoring && !pending && !localLayout() && (current?.automatic || (!current && !encode().length));
      visible={model,hash,id:option?.id,encoded:JSON.stringify(option?.ops||[])};
      if (option?.base_hash && option.base_hash!==hash) {
        warning='This version needs a matching page structure.';
        visible.id=null;
        if (pending) unavailable(warning);
        return false;
      }
      if (comparison) {
        if ((option?.id || null)!==comparison.id) return false;
        comparison.ops=prepare(option?.id?option:{ops:[]},false,true);
        return true;
      }
      if (follow && (current || option?.id)) prepare(option?.id?option:{ops:[]},true);
      return true;
    },
    draft() {
      if (comparison) { failed=false; return comparison.ops || []; }
      failed = !!pending && !visible;
      if (pending && (pending.chapter !== state.chapter || pending.locale !== state.language)) pending = null;
      return pending?.ops;
    },
    invalid() { failed = true; },
    replayed() {
      if (comparison) return true;
      if (!pending) {
        if (failed) warning = 'Some layout references no longer match this page. Review before saving.';
        return true;
      }
      const next = pending;
      pending = null;
      if (failed) {
        warning = 'Layout could not be applied. Your previous work was restored.';
        if (next.automatic) { failed=true; return true; }
        hub.reload();
        return false;
      }
      state.ops = next.ops;
      if (visible) visible.encoded=JSON.stringify(encode());
      state.made = next.made;
      if (!next.automatic) hub.emit('edits');
      else hub.syncPageHistory?.();
      return true;
    }
  };
  lab.on('loading', () => {
    if (comparison && (comparison.chapter!==state.chapter || comparison.locale!==state.language || comparison.course!==state.course)) comparison=null;
    if (comparison) delete comparison.ops;
    visible=null; open.disabled = true; if (dialog.open) dialog.close(); });
  lab.on('page', () => {
    restoring=false;
    if (!state.model) pending = null;
    open.disabled = !state.model || !!pending;
    if (warning && state.model) { hub.say(warning,true); warning = ''; }
  });
  // Drafts remain local unless explicitly included in this save.
  function drafts() {
    // The home page has layouts only: its text goes through wording options.
    const areas=page.chapter==='home'?[]:page.chapter==='c1'?['common']:['common',lab.bachelor().id];
    return areas.flatMap(scope=>{
      const key=window.AIWiseLanguage.draftKey(scope,page.chapter,page.locale);
      const raw=localStorage.getItem(key);
      if (!raw) return [];
      let draft;
      try { draft=JSON.parse(raw); } catch { draft={}; }
      if (!draft) draft={};
      const base={...draft.baseSlots},slots={...draft.slots};
      if (draft.schema===1 && draft.slot==='c2.examples') {
        base[draft.slot]=draft.baseExamples;
        slots[draft.slot]=draft.examples;
      }
      const release=result.releases?.[scope];
      const invalid=![1,2].includes(draft.schema) || (draft.schema===2 && (draft.chapter!==page.chapter || draft.scope!==scope)) || draft.translationSync?.pending?.length || !result.bases[scope]
        || (draft.locale || 'en')!==page.locale || (draft.scope || draft.course)!==scope
        || (draft.baseRelease || null)!==release?.local
        || (page.locale==='nl' && (draft.sourceRelease || null)!==release?.peer)
        || (draft.layoutPlan && draft.layoutPlan.peer_release!==release?.peer);
      return [{scope,key,raw,invalid,field:{base,slots,maps:draft.layoutPlan?.maps || {},basis:result.bases[scope]}}];
    });
  }
  let copies=[];
  const summary = ops => '<details><summary>' + ops.length + ' actions · Review details</summary>'
    + ops.map(op => '<p>' + esc(describe(op)) + '</p>').join('') + '</details>';
  function draw(message) {
    const ops = encode();
    copies=drafts();
    const parent=result.options.find(o=>o.id===(marker()?.id || visible.id));
    const options = [...result.options].sort((a,b) => Number(b.id === result.star) - Number(a.id === result.star));
    dialog.innerHTML = '<h2>Versions · Page layout · '+page.chapter.toUpperCase()+' · '+page.locale.toUpperCase()+'</h2>'
      + '<p>One star selects the layout and chapter fields for team preview. Layout and labels apply across courses. Examples stay with their bachelor.</p>'
      + '<p role="status">'+esc(message)+'</p><button data-close>Close</button>'
      + '<section><strong>Save this page</strong><p>Starting from '+esc(parent?.name || 'the original page')+'. Select saved drafts to include. Existing text and formatting stay separate.</p>'
      + summary(ops) + copies.map(({scope,invalid},i)=>'<label><input type="checkbox" data-draft="'+i+'" '+(invalid?'disabled':'')+'> '+esc(scope==='common'?'Navigation & labels':lab.bachelor().name+' examples')+(invalid?' · Review draft first':'')+'</label>').join('')
      + (blocked()?'<p>Check layout references and remove inline marks from added items before saving.</p>':'')
      + '<div class="wording-buttons"><input maxlength="80" placeholder="Variation name (optional)" aria-label="Variation name" data-name>'
      + '<button data-save>Save page variation</button></div></section>'
      + options.map(option => {
        const starred=result.star===option.id, match=!option.stale && (!option.base_hash || option.base_hash===visible.hash);
        return '<section><strong>'+(starred?'★ ':'')+esc(option.name)+'</strong> · '
          +(option.mine?'You':'Teammate')+' · '+esc(new Date(option.saved_at).toLocaleString())
          +'<p>'+option.count+' layout actions · '+esc(option.areas.join(', ') || 'No field changes')+'</p>'
          +'<div class="wording-buttons">'+(match?'<button data-load="'+option.id+'">Load page variation</button>':'Earlier page source')
          +(match || starred?'<button data-star="'+option.id+'">'+(starred?'Remove star':'☆ Show for team')+'</button>':'')+'</div></section>';
      }).join('');
    const sync=()=>dialog.querySelector('[data-save]').disabled=blocked() || (!ops.length && !dialog.querySelector('[data-draft]:checked'));
    dialog.onchange=sync;
    sync();
  }
  async function run(task) {
    if (busy) return;
    busy = true;
    dialog.querySelectorAll('button:not([data-close])').forEach(button => button.disabled = true);
    try { await task(); }
    catch (e) {
      dialog.innerHTML = '<p role="alert">' + esc(e.message) + '</p><p>Browser work is preserved. Reopen to check the latest team state.</p><button data-close>Close</button>';
    } finally { busy = false; }
  }
  open.onclick = () => run(async () => {
    const model = state.model;
    if (!model) return;
    dialog.innerHTML = '<p>Loading page variations…</p><button data-close>Close</button>';
    dialog.showModal();
    page={chapter:state.chapter,locale:state.language};
    if (!visible) {
      await request({...page,action:'load'});
      throw Error('Refresh team preview before saving this page.');
    }
    result = await request({...page,action:'load'});
    if (model === state.model && dialog.open) draw('');
  });
  dialog.onclick = event => {
    const button = event.target.closest('button');
    if (!button) return;
    const d = button.dataset;
    if ('close' in d) return dialog.close();
    if (busy || page.chapter !== state.chapter || page.locale !== state.language) return;
    if (d.load) {
      if (!d.confirm) {
        button.textContent = 'Replace layout and preview these fields? Local field drafts are kept. Click to confirm';
        button.dataset.confirm = 'yes';
        return;
      }
      return run(async()=>{
        const ctx=page, model=state.model;
        const option=await request({...ctx,action:'get',scope:lab.bachelor().id,option_id:d.load});
        if (dialog.open && model===state.model) loadVersion(option,ctx);
      });
    }
    if (!d.star && !('save' in d)) return;
    run(async () => {
      let change;
      if (d.star) {
        change={action:'star',option_id:d.star===result.star?null:d.star,star_version:result.star_version};
      } else {
        const fields={};
        for (const check of dialog.querySelectorAll('[data-draft]:checked')) {
          const copy=copies[check.dataset.draft];
          if (localStorage.getItem(copy.key)!==copy.raw) throw Error('Draft changed. Reopen the list.');
          fields[copy.scope]=copy.field;
        }
        const name=dialog.querySelector('[data-name]').value.trim() || 'Version '+(result.version+1);
        change={action:'save',...capture(page),name,fields,version:result.version};
      }
      result=await request({...page,...change,request_id:crypto.randomUUID()});
      if (!dialog.open) return;
      if (!d.star) hub.emit('layout-saved');
      draw(d.star?'Star updated. Refresh team preview to see the selection.':'Page variation saved. The star is unchanged.');
    });
  };
})();
