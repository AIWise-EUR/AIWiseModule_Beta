/* Workspace rollout: browser recovery only. Never a team save or a publication. */
(() => {
  'use strict';
  const KEY = 'aiwise_workspace_editor_recovery_v1';
  const MAX = 4 * 1024 * 1024;
  const list = value => Array.isArray(value) && value.length <= 20000;
  const operations = value => list(value) && value.every(op => op && ['pageVersion','words','style','add','move','off','kind','differ','inline'].includes(op.type)
    && ['home','c1','c2','c3'].includes(op.chapter) && list(op.targets) && op.targets.every(id => typeof id === 'string')
    && op.places && typeof op.places === 'object' && (!op.words || list(op.words) && op.words.every(word => typeof word === 'string'))
    && (op.type !== 'pageVersion' || (typeof op.id==='string' && !op.targets.length))
    && (op.type !== 'words' || list(op.words))
    && (op.type !== 'style' || ['default','emphasis','subtle'].includes(op.look))
    && (op.type !== 'off' || ['hidden','deleted'].includes(op.how))
    && (op.type !== 'inline' || Number.isInteger(op.run) && op.run >= 0 && ['link','emphasis'].includes(op.how)
      && Array.isArray(op.parts) && op.parts.length === 3 && op.parts.every(part => typeof part === 'string')
      && (op.how !== 'link' || typeof op.href === 'string' && /^(https?:\/\/|mailto:)/i.test(op.href)))
    && (op.type !== 'add' || ['copy','part','section'].includes(op.as)));

  function decode(raw) {
    if (typeof raw !== 'string' || raw.length > MAX) throw Error('Recovery copy is too large or unreadable.');
    const data = JSON.parse(raw), s = data?.session;
    if (data.version !== 1 || !data.base || typeof data.base !== 'object' || !s || !['en','nl'].includes(s.language)
      || !['home','c1','c2','c3'].includes(s.chapter) || typeof s.course !== 'string' || !Number.isSafeInteger(s.made) || s.made < 0
      || !Array.isArray(s.visits) || !s.visits.length || s.visits.length > 2 || new Set(s.visits.map(v => v[0])).size !== s.visits.length
      || !s.visits.some(v => v[0] === s.language) || !s.visits.every(v => Array.isArray(v) && ['en','nl'].includes(v[0]) && operations(v[1]?.ops)
        && list(v[1].scopes) && v[1].scopes.every(x => Array.isArray(x) && x.length === 2 && typeof x[0] === 'string') && list(v[1].bookmarks))
      || !list(s.options) || !s.options.every(entry => Array.isArray(entry) && typeof entry[0] === 'string' && entry[1]
        && list(entry[1].letters) && entry[1].letters.every(x => Array.isArray(x) && x.length === 2 && x.every(v => typeof v === 'string'))
        && list(entry[1].refs) && entry[1].refs.every(v => typeof v === 'string') && list(entry[1].titles) && entry[1].titles.every(v => typeof v === 'string') && list(entry[1].options)
        && entry[1].options.some(option => option.id === entry[1].star)
        && entry[1].options.every(option => Number.isSafeInteger(option.id) && option.id > 0 && operations(option.ops)))) throw Error('Recovery copy has an unsupported format.');
    return data;
  }
  // Shared edits have no owner. Bachelor edits are keyed by Bachelor, not course ID.
  const applies = (op, chapter, bachelor) => op.chapter === chapter && (!op.who || op.who === bachelor);
  function resetChapter(data, {chapter, language, course, bachelor}) {
    const s = data.session;
    const visit = s.visits.find(([lang]) => lang === language)[1];
    visit.ops = visit.ops.filter(op => !applies(op, chapter, bachelor));
    visit.scopes = visit.scopes.filter(([key]) => !key.startsWith(chapter + '||') && !key.startsWith(chapter + '|' + bachelor + '|'));
    s.options = s.options.filter(([key]) => !key.startsWith(chapter + '|' + language + '|'));
    delete data.base[language + '|' + course + '|' + chapter];
    return data;
  }
  // Unit tests can exercise validation without starting the browser host.
  if (typeof module !== 'undefined' && module.exports) { module.exports = {decode, KEY, resetChapter}; return; }
  const status = document.querySelector('#recovery-status');
  let lab, base = {}, original = null, lastRaw = null, timer, dirty = false, blocked = false, writable = false, ready = false, release;
  // `state` is what the toolbar shows; the text is the full explanation.
  const say = (text, warning = false, state = warning ? 'error' : 'ready') => { status.dataset.state = state; status.dataset.warning = String(warning); status.textContent = text; };
  const envelope = () => ({version: 1, revision: crypto.randomUUID(), savedAt: new Date().toISOString(), base, session: lab.session.capture()});
  function pause(message) { document.body.removeAttribute('data-recovery-ready'); blocked = true; clearTimeout(timer); say(message, true, 'paused'); }
  function save() {
    clearTimeout(timer);
    if (!lab || !ready || blocked || !dirty) return;
    if (!writable) { say('Not saved: recovery storage is unavailable. Export your work before leaving.', true); return; }
    try {
      if (localStorage.getItem(KEY) !== lastRaw) { pause('Another page changed the recovery copy. Export this work before reloading.'); return; }
      const raw = JSON.stringify(envelope());
      if (raw.length > MAX) throw Error('Recovery storage is full');
      localStorage.setItem(KEY, raw); lastRaw = raw; original = null; dirty = false;
      say('Recovery saved in this browser · ' + new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'}), false, 'saved');
    } catch { say('Not saved: browser storage is unavailable or full. Export your work before leaving.', true); }
  }
  function changed() {
    if (!ready || blocked) return;
    dirty = true; say('Saving browser recovery…', false, 'saving'); clearTimeout(timer); timer = setTimeout(save, 180);
  }
  async function lock() {
    if (!navigator.locks) return false;
    return new Promise(resolve => {
      navigator.locks.request(KEY, {ifAvailable: true}, async held => {
        if (!held) { resolve(false); return; }
        await new Promise(done => { release = done; resolve(true); });
      }).catch(() => resolve(false));
    });
  }
  async function start(api) {
    lab = api;
    if (!lab.session?.capture || !lab.session?.restore || !lab.options?.capture || !lab.options?.restore) {
      pause('Editor files are updating. Reload before editing; your recovery copy is untouched.');
      lab.state.mode = 'read'; document.querySelector('#lab-mode').disabled = true; return;
    }
    writable = await lock();
    if (!writable) {
      pause('This editor is open in another tab, or exclusive recovery storage is unavailable. Close the other editor and reload.');
      lab.state.mode = 'read'; document.querySelector('#lab-mode').disabled = true; return;
    }
    try {
      lastRaw = localStorage.getItem(KEY);
      if (lastRaw) {
        original = decode(lastRaw);
        if (!lab.state.registry.courses.some(course => course.bachelor + '.' + course.id === original.session.course)) throw Error('The recovered course is no longer in the registry.');
        base = {...original.base}; lab.session.restore(original.session);
        say('Restoring this browser’s recovery copy…', false, 'saving');
      } else say('Ready · recovery copies stay in this browser');
      if (discard) discard.disabled = false;
    } catch {
      pause('Recovery could not be opened safely. Export the original copy, or choose Load latest version to set it aside.');
      lab.state.mode = 'read'; document.querySelector('#lab-mode').disabled = true; return;
    }
    for (const event of ['edits','options','bookmarks']) lab.on(event, changed);
    lab.on('page', () => { if (blocked) return; ready = true; document.body.setAttribute('data-recovery-ready',''); changed(); });
    lab.on('loading', save);
  }
  async function checkBase(state, model) {
    if (blocked) return false;
    const key = state.language + '|' + state.course + '|' + state.chapter;
    const source = JSON.stringify(model.items.map(item => [item.id, item.base, item.example?.map(field => field.value)]));
    const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(source)))].map(byte => byte.toString(16).padStart(2,'0')).join('');
    const saved = lab.session.capture();
    const hasWork = state.ops.some(op => applies(op, state.chapter, lab.bachelor().id)) || saved.options.some(([id]) => id.startsWith(state.chapter + '|' + state.language + '|'));
    if (hasWork && base[key] && base[key] !== hash) {
      pause('Recovery paused. Choose how to reopen this chapter.');
      conflict = target();
      resolve.hidden = false;
      for (const id of ['recovery-restart','recovery-discard']) {
        const button = document.getElementById(id);
        if (button) button.hidden = true;
      }
      confirmRestart('conflict');
      return false;
    }
    base[key] = hash; return true;
  }
  function download() {
    // Keep both a preserved original and current work when recovery or saving is blocked.
    const data = lab ? {format: 'aiwise-workspace-recovery-export', current: envelope(), preserved: lastRaw} : {preserved: lastRaw};
    const url = URL.createObjectURL(new Blob([JSON.stringify(data,null,2)], {type: 'application/json'}));
    const link = document.createElement('a'); link.href = url; link.download = 'aiwise-workspace-recovery-' + new Date().toISOString().slice(0,10) + '.json';
    link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  let conflict;
  const target = () => {
    const {chapter, language, course} = lab.state;
    return {chapter, language, course, bachelor:lab.bachelor().id};
  };
  const resolve = document.createElement('button');
  resolve.id = 'resolve-recovery'; resolve.hidden = true;
  resolve.textContent = 'Resume editing';
  document.querySelector('.workspace-recovery').after(resolve);
  const dialog = document.createElement('dialog'); dialog.className = 'lab-confirm';
  dialog.id = 'recovery-choice';
  dialog.setAttribute('aria-labelledby','recovery-reset-title');
  dialog.setAttribute('aria-describedby','recovery-explanation');
  dialog.innerHTML = '<form method="dialog"><h2 id="recovery-reset-title"></h2><p id="recovery-explanation"></p><div class="lab-confirm-buttons"><button value="restart">Keep a copy and load latest</button><button value="discard">Discard and load latest</button><button value="cancel" autofocus>Cancel</button></div></form>';
  document.body.append(dialog);
  document.querySelector('#recovery-export').addEventListener('click', download);
  function confirmRestart(choice) {
    const area = conflict || target();
    const label = area.chapter.toUpperCase() + ' · ' + (area.language === 'nl' ? 'Nederlands' : 'English');
    dialog.querySelector('h2').textContent = conflict ? label + ' has changed' : 'Reload ' + label + '?';
    dialog.querySelector('p').textContent = 'Reload only ' + label + '. This replaces local changes to shared content and ' + lab.bachelor().name +
      ' examples. Other chapters, languages and bookmarks stay intact. ' +
      (choice === 'restart' ? 'A copy will be kept in Recovery history.' : 'Keep a browser backup or discard these edits permanently.');
    if (blocked && !conflict) {
      dialog.querySelector('h2').textContent = 'Set the unreadable recovery copy aside?';
      dialog.querySelector('p').textContent = 'The whole session will be kept in Recovery history. This copy cannot be separated by chapter.';
    }
    dialog.querySelector('[value="restart"]').hidden = choice === 'discard';
    dialog.querySelector('[value="discard"]').hidden = choice === 'restart' || (blocked && !conflict) || !writable;
    dialog.returnValue = '';
    dialog.showModal();
  }
  resolve.onclick = () => confirmRestart('conflict');
  // Older cached shells still have two separate menu entries.
  const discard = document.querySelector('#recovery-discard');
  document.querySelector('#recovery-restart').addEventListener('click', () => confirmRestart(discard ? 'restart' : 'choose'));
  discard?.addEventListener('click', () => confirmRestart('discard'));
  dialog.addEventListener('close', () => {
    if (!['restart','discard'].includes(dialog.returnValue)) return;
    if (!writable) { say('Close the other editor before starting fresh.', true); return; }
    try {
      const current = localStorage.getItem(KEY);
      if (current !== lastRaw) { pause('Recovery changed in another tab. Export this work before reloading.'); return; }
      if (blocked && !conflict && dialog.returnValue !== 'restart') return;
      const area = conflict || target();
      const next = envelope();
      next.base = {...next.base};
      const raw = JSON.stringify(next);
      if (dialog.returnValue === 'restart') {
        if (current) localStorage.setItem(KEY + ':archive:' + crypto.randomUUID(), current);
        if (dirty) localStorage.setItem(KEY + ':archive:' + crypto.randomUUID(), raw);
      }
      const url = new URL(location.href);
      url.searchParams.set('page', area.chapter);
      url.searchParams.set('course', area.course);
      url.searchParams.set('lang', area.language);
      url.searchParams.set('mode', lab.state.mode);
      history.replaceState(null, '', url);
      const updated = JSON.stringify(resetChapter(next,area));
      decode(updated);
      localStorage.setItem(KEY, updated);
      blocked = true; dirty = false; clearTimeout(timer);
      location.reload();
    } catch { say('Could not restart safely. Export your work first.', true); }
  });
  const file = document.querySelector('#recovery-file');
  document.querySelector('#recovery-import').addEventListener('click', () => file.click());
  file.addEventListener('change', async () => {
    const chosen = file.files[0]; file.value = ''; if (!chosen) return;
    if (!writable) { say('Close the other editor before importing a recovery copy.', true); return; }
    try {
      if (chosen.size > MAX * 3) throw Error('File is too large');
      const parsed = JSON.parse(await chosen.text());
      const raw = JSON.stringify(parsed.format === 'aiwise-workspace-recovery-export' ? parsed.current : parsed);
      decode(raw);
      const current = localStorage.getItem(KEY);
      if (current) localStorage.setItem(KEY + ':archive:' + crypto.randomUUID(), current);
      if (dirty && lab) localStorage.setItem(KEY + ':archive:' + crypto.randomUUID(), JSON.stringify(envelope()));
      localStorage.setItem(KEY, raw); dirty = false; location.reload();
    } catch { say('Could not import this recovery file safely. Current work and recovery copies are preserved.', true); }
  });
  const archive = document.createElement('dialog'); archive.className = 'lab-confirm';
  archive.setAttribute('aria-labelledby','recovery-archive-title'); document.body.append(archive);
  document.querySelector('#recovery-archive').addEventListener('click', () => {
    archive.replaceChildren();
    const close = document.createElement('button'); close.type = 'button'; close.textContent = 'Close'; close.addEventListener('click', () => archive.close());
    const title = document.createElement('h2'); title.id = 'recovery-archive-title'; title.textContent = 'Recovery history'; archive.append(title);
    const note = document.createElement('p'); note.textContent = 'Restoring an entry first keeps a copy of your current work here. Deleting an entry cannot be undone. These are browser recovery copies, not published versions.'; archive.append(note);
    try {
      const keys = Object.keys(localStorage).filter(key => key.startsWith(KEY + ':archive:'));
      for (const key of keys.reverse()) {
        let data; try { data = decode(localStorage.getItem(key)); } catch { continue; }
        const button = document.createElement('button'); button.type = 'button';
        button.textContent = 'Restore ' + data.savedAt + ' · ' + data.session.language.toUpperCase();
        button.addEventListener('click', () => {
          if (!writable) { say('Close the other editor before restoring a recovery copy.', true); return; }
          try {
            const raw = localStorage.getItem(key); decode(raw);
            const current = localStorage.getItem(KEY);
            if (current) localStorage.setItem(KEY + ':archive:' + crypto.randomUUID(), current);
            if (dirty && lab) localStorage.setItem(KEY + ':archive:' + crypto.randomUUID(), JSON.stringify(envelope()));
            localStorage.setItem(KEY, raw); dirty = false; location.reload();
          } catch { say('Could not restore safely. Export your work first; the recovery copy is preserved.', true); }
        });
        /* Owner, 2026-12-11: archived copies can be deleted. One entry at a time, and only after a second press on the same
           button, since nothing brings a deleted copy back. The copy being worked on is never deleted here. */
        const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'recovery-delete'; remove.textContent = 'Delete';
        remove.setAttribute('aria-label', 'Delete the recovery copy of ' + data.savedAt);
        remove.addEventListener('click', () => {
          if (!remove.dataset.sure) { remove.dataset.sure = 'true'; remove.textContent = 'Delete for good? Press again'; return; }
          try { localStorage.removeItem(key); row.remove(); say('Recovery copy deleted.'); if (!archive.querySelector('.recovery-entry')) { const empty = document.createElement('p'); empty.textContent = 'No recovery copies are kept.'; note.after(empty); } close.focus(); }
          catch { say('Could not delete this recovery copy.', true); }
        });
        remove.addEventListener('blur', () => { delete remove.dataset.sure; remove.textContent = 'Delete'; });
        const row = document.createElement('div'); row.className = 'recovery-entry'; row.append(button, remove); archive.append(row);
      }
      if (!keys.length) { const empty = document.createElement('p'); empty.textContent = 'No recovery copies yet.'; archive.append(empty); }
    } catch { note.textContent = 'Recovery history is unavailable in this browser.'; }
    archive.append(close);
    archive.showModal(); close.focus();
  });
  addEventListener('storage', event => { if (event.key === KEY && event.newValue !== lastRaw) pause('Recovery changed in another tab. Export this work before reloading.'); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  addEventListener('pagehide', () => { save(); release?.(); });
  addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
  addEventListener('beforeunload', event => { save(); if (dirty) { event.preventDefault(); event.returnValue = ''; } });
  window.AIWiseWorkspaceRecovery = {start, checkBase, flush:save,
    localStatus() {
      if (!ready || blocked || !writable || status.dataset.warning === 'true') return 'Not saved locally';
      return dirty ? 'Saving locally…' : 'Saved locally';
    }
  };
})();
