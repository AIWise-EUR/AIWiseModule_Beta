// A team option is an immutable Common chapter layout. Opening the list never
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
  function load(option) {
    const rest = [];
    for (const op of state.ops) {
      if (op.chapter !== state.chapter) { rest.push(op); continue; }
      if (structural(op)) continue;
      const targets = op.targets.filter(id => !added(id));
      if (targets.length) rest.push({...op,targets});
    }
    const chapter = state.chapter;
    const incoming = option.ops.map(({target,...op}) => {
      const item = op.type === 'add' ? target + '/0' : target.split('^')[0];
      const place = {chapter,item,section:'',scope:'common',where:chapter.toUpperCase(),label:describe({...op,target})};
      return {...op,teamLayout:true,chapter,who:'',targets:[target],places:{[target]:place}};
    });
    pending = {ops:[...rest,...incoming], made:state.made, chapter, locale:state.language};
    for (const op of incoming) if (op.type === 'add') pending.made = Math.max(pending.made,Number(op.targets[0].slice(4)));
    dialog.close();
    hub.reload();
  }
  window.AIWiseLayouts = {
    draft() {
      failed = false;
      if (pending && (pending.chapter !== state.chapter || pending.locale !== state.language)) pending = null;
      return pending?.ops;
    },
    invalid() { failed = true; },
    replayed() {
      if (!pending) {
        if (failed) warning = 'Some layout references no longer match this page. Review before saving.';
        return true;
      }
      const next = pending;
      pending = null;
      if (failed) {
        warning = 'Layout could not be applied. Your previous work was restored.';
        hub.reload();
        return false;
      }
      state.ops = next.ops;
      state.made = next.made;
      hub.emit('edits');
      return true;
    }
  };
  lab.on('loading', () => { open.disabled = true; if (dialog.open) dialog.close(); });
  lab.on('page', () => {
    if (!state.model) pending = null;
    open.disabled = !state.model || !!pending;
    if (warning && state.model) { hub.say(warning,true); warning = ''; }
  });
  async function request(data) {
    const client = await window.AIWiseBackend.getClient();
    const {data:answer,error} = await client.rpc('workspace_arrangement',{p:data}).abortSignal(AbortSignal.timeout(12000));
    if (error?.code === '42501') throw Error('Sign in with an active team account.');
    if (['PGRST202','42883'].includes(error?.code)) throw Error('Team layouts require ARRANGEMENTS_SETUP.sql.');
    if (error) throw Error(error.message);
    if (!Array.isArray(answer?.options)) throw Error('Team layouts are unavailable.');
    return answer;
  }
  const summary = ops => '<details><summary>' + ops.length + ' actions · Review details</summary>'
    + ops.map(op => '<p>' + esc(describe(op)) + '</p>').join('') + '</details>';
  function draw(message) {
    const ops = encode();
    const blocked = failed || state.ops.some(op => op.chapter === state.chapter && op.type === 'inline' && op.targets.some(added));
    const options = [...result.options].sort((a,b) => Number(b.id === result.star) - Number(a.id === result.star));
    dialog.innerHTML = '<h2>Team layouts · ' + page.chapter.toUpperCase() + ' · ' + page.locale.toUpperCase() + '</h2>'
      + '<p>Shared across courses in this language. The star marks the team choice. Load it to edit in this browser. Students see no change.</p>'
      + '<p role="status">' + esc(message) + '</p><button data-close>Close</button>'
      + '<section><strong>Current page</strong><p>Includes moves, additions, hidden and deleted items and plain text on new items. Existing wording, formatting and local row options stay separate.</p>'
      + summary(ops) + (failed ? '<p>Resolve missing layout references before saving.</p>' : blocked ? '<p>Remove inline marks from new items before saving.</p>' : '')
      + '<button data-save ' + (!ops.length || blocked ? 'disabled' : '') + '>Save new team layout</button></section>'
      + options.map(option => {
        const starred = result.star === option.id, match = option.base_hash === page.base_hash;
        return '<section><strong>' + (starred ? '★ ' : '') + 'Layout ' + option.version + '</strong> · '
          + (option.mine ? 'You' : 'Teammate') + ' · ' + esc(new Date(option.at).toLocaleString()) + summary(option.ops)
          + '<div class="wording-buttons">' + (match ? '<button data-load="' + option.id + '">Load layout</button>' : 'Different page structure')
          + (match || starred ? '<button data-star="' + option.id + '">' + (starred ? 'Remove star' : '☆ Make team choice') + '</button>' : '') + '</div></section>';
      }).join('');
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
    dialog.innerHTML = '<p>Loading layouts…</p><button data-close>Close</button>';
    dialog.showModal();
    const shape = model.items.filter(item => !item.added).map(item => [item.id,item.base.keys,item.node.tagName]);
    const digest = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(shape)));
    page = {chapter:state.chapter,locale:state.language,base_hash:Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('')};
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
        button.textContent = 'Replace this chapter’s local layout and edits on added items? Click to confirm';
        button.dataset.confirm = 'yes';
        return;
      }
      return load(result.options.find(o => o.id === d.load));
    }
    run(async () => {
      const change = d.star
        ? {action:'star',option_id:d.star === result.star ? null : d.star,star_version:result.star_version}
        : {action:'save',ops:encode()};
      result = await request({...page,...change,version:result.version,request_id:crypto.randomUUID()});
      if (!d.star && dialog.open) hub.emit('layout-saved');
      draw(d.star ? 'Team choice updated.' : 'Saved as a new team layout. The team choice is unchanged.');
    });
  };
})();
