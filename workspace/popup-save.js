// Workspace-only footer. Each wording option belongs to one part, while a
// popup can contain a whole block. Local recovery is independent of team saves.
(() => {
  'use strict';
  const lab = window.AIWiseLab, wording = window.AIWiseWording;
  const confirm = document.querySelector('#popup-confirm'), recovery = window.AIWiseWorkspaceRecovery;
  if (!confirm || !lab?.hub.popupCheckpoint || !wording?.saveParts || !recovery?.localStatus) return;
  const {state,hub} = lab;
  let visit;
  const editable = op => op.chapter === state.chapter && ['words','inline','kind','style','differ'].includes(op.type);
  const signature = ops => JSON.stringify(ops.filter(editable).map(({places,...op})=>op));
  function changed() {
    return visit && signature(state.ops) !== visit.initial;
  }
  function candidates() {
    // Include recovered wording too, without uploading other parts just because
    // they are visible. Each item still needs its own explicit choice.
    return visit.parts.filter(part => state.ops.some(op =>
      op.type === 'words' && op.chapter === state.chapter && op.who === hub.whoOf(part) && op.targets.includes(part.id)));
  }
  function paint() {
    if (!visit || !state.editing) return;
    const row = state.box.querySelector('.save-row');
    if (!row) return;
    const parts = candidates(), added = parts.some(part => part.added);
    const words = parts.some(wording.eligible);
    const button = row.querySelector('[data-save]');
    // Nothing here can go to the team, and the browser copy is already kept: the button only closes the window.
    const local = !words && !added && changed();
    button.dataset.local = String(local);
    button.textContent = local ? 'Done' : added && !words ? 'Save page variation' : 'Save';
    button.disabled = !(words || added || local) || !document.body.hasAttribute('data-recovery-ready');
    row.querySelector('span').textContent = recovery.localStatus() +
      (parts.some(part => !part.added && !wording.eligible(part)) ? ' · Marked or re-scoped text is not shared' :
       added ? ' · New parts use Versions · Page layout' : changed() && !words ? ' · Not shared with the team' : '');
  }
  function end() {
    visit = null;
    if (confirm.open) confirm.close();
  }
  function mount(block,parts) {
    if (visit?.block !== block) {
      visit = {block, parts, initial:signature(state.ops), ops:structuredClone(state.ops),
        scopes:new Map(state.scopes), restoreHistory:hub.popupCheckpoint()};
    }
    for (const button of state.box.querySelectorAll('[data-example-fields]')) {
      button.onclick = () => window.AIWiseFields.openExample(button.dataset.exampleFields);
    }
    const row = state.box.ownerDocument.createElement('div');
    row.className = 'save-row';
    row.innerHTML = '<span role="status"></span><button type="button" data-cancel>Cancel</button><button type="button" data-save>Save</button>';
    state.box.append(row);
    row.querySelector('[data-cancel]').onclick = cancel;
    row.querySelector('[data-save]').onclick = save;
    // Absent for a few minutes after a deployment, while an older editor page is cached.
    window.AIWiseDock?.mount(state.box);
    paint();
  }
  function cancel() {
    if (!visit) return;
    const before = visit;
    state.scopes = before.scopes;
    if (!changed()) { hub.close(); return; }
    // Keep structural actions made from the separate Actions panel. In the
    // normal case remove just the popup's Undo steps, including group styles.
    const outside = ops => ops.filter(op => !editable(op));
    const same = JSON.stringify(outside(state.ops)) === JSON.stringify(outside(before.ops));
    state.ops = same ? before.ops : [...outside(state.ops),...before.ops.filter(editable)];
    end();
    if (same) before.restoreHistory();
    else hub.emit('edits');
    recovery.flush();
    hub.reload();
  }
  function save() {
    if (!visit) return;
    if (state.box.querySelector('[data-save]')?.dataset.local === 'true') return keep();
    const parts = candidates();
    const words = parts.filter(wording.eligible);
    if (words.length) wording.saveParts(words);
    else if (parts.some(item => item.added)) document.getElementById('layout-open').click();
  }
  function confirmClose() {
    if (!changed()) return false;
    paint();
    const button = state.box.querySelector('.save-row [data-save]');
    const share = confirm.querySelector('[data-share]');
    share.hidden = button.disabled || button.dataset.local === 'true';
    share.textContent = button.textContent;
    confirm.querySelector('[data-message]').textContent = share.hidden ?
      'These changes are local. Keep them in this browser or restore the block as it was when you opened it.' :
      'Save for the team, keep a browser copy, or discard the changes made since you opened this block.';
    confirm.showModal();
    return true;
  }
  confirm.querySelector('[data-stay]').onclick = () => confirm.close();
  confirm.querySelector('[data-revert]').onclick = () => { confirm.close(); cancel(); };
  confirm.querySelector('[data-share]').onclick = () => { confirm.close(); save(); };
  function keep() {
    recovery.flush();
    if (recovery.localStatus() !== 'Saved locally') {
      const message = confirm.open ? confirm.querySelector('[data-message]') : state.box.querySelector('.save-row span');
      message.textContent = 'Browser save failed. Keep editing or export a recovery copy before leaving.';
      return;
    }
    if (confirm.open) confirm.close();
    hub.close();
  }
  confirm.querySelector('[data-keep]').onclick = keep;
  lab.on('layout-saved',()=>{
    if (visit && candidates().some(part=>part.added) && !candidates().some(wording.eligible)) hub.close(false);
  });
  lab.on('edits',paint);
  lab.on('loading',end);
  new MutationObserver(paint).observe(document.querySelector('#recovery-status'),{childList:true,attributes:true});
  // Fall back to the standalone form if the host is still cached.
  // Resolve against Workspace, as the popup itself lives inside the module frame.
  function specialField(item) {
    if (window.AIWiseFields) return '<p class="wording">' + lab.escape(lab.clip(item.text || 'Empty example',160)) +
      '</p><button class="reset" data-example-fields="' + lab.escape(item.slot) +
      '">Edit example fields</button><p class="note">Saved separately as a chapter draft in this browser.</p>';
    const url = new URL('./', window.location.href);
    url.searchParams.set('lang', state.language);
    url.hash = 'studio/' + lab.bachelor().id + '/' + state.chapter + '/' + encodeURIComponent(item.slot);
    return '<p class="wording">' + lab.escape(lab.clip(item.text || 'Empty example',160)) + '</p>' +
      '<p class="note"><a class="reset" target="_blank" rel="noopener" href="' + lab.escape(url.href) +
      '">Edit example fields ↗</a> Opens the previous editor in a new tab. Save its draft separately.</p>';
  }
  window.AIWisePopup = {mount,end,confirmClose,specialField};
})();
