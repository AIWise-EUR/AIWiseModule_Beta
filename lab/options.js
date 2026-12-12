/* Prototype only. A first piece of working together as the owner set it out on
   2026-12-11 (decisions 26, 27 and 34 of docs/workspace-remodel-direction.md): a change
   to the structure is saved as an option, and a star marks the option the page shows.
   This file shows one thing to be looked at: the before and after of such options,
   for one row of repeated things (cards, techniques, list items).

   Each column is one arrangement of the row. Parts are matched by what they are, not
   by where they stand: a part the student site has carries the number of its place
   there into every column; a part that was added carries a letter, and the columns
   without it leave that row empty, so what follows stays level. No lines are drawn
   between columns.

   Nothing is saved. An option is a list of the lab's own operations (adding, moving,
   taking out) for that row; choosing one puts that list in place of the row's own
   and reads the page again. Mila and Jonas are samples made up here. None of the look
   is decided. See docs/lab-build-plan.md, "Options of an arrangement". */
(() => {
  'use strict';
  const lab = window.AIWiseLab, {state, G, escape, clip, hub} = lab;
  const A = () => lab.actions;
  const rows = new Map();
  let shown = null, seq = 0;
  const copy = value => JSON.parse(JSON.stringify(value));
  const ups = ref => ref.slice(ref.lastIndexOf('^'));
  const essence = ops => JSON.stringify(ops.map(op => [op.type, op.targets, op.as, op.of, op.before, op.after, op.how, op.words, op.look, op.kind]));

  // The row a part stands in: its neighbours of the same shape, as the student site has them.
  function rowOf(item) {
    const unit = A().unitOf(item.node); if (!unit) return null;
    const first = A().rowOf(unit).filter(node => !node.hasAttribute('data-lab-added')).sort((a, b) => A().first(a) - A().first(b));
    if (first.length < 2) return null;
    const refs = first.map(A().refOf), key = state.chapter + '|' + state.language + '|' + refs[0];
    if (!rows.has(key)) {
      const section = item.piece.section, name = A().levels(item).name || 'part';
      const row = {key, chapter: state.chapter, refs, titles: first.map(node => { const part = hub.items().find(item => node.contains(item.node) && item.base?.values?.some(Boolean)); return part?.base.values.join(' ').trim() || 'Untitled'; }), name, section: section?.id ?? '', where: G.PAGES[state.chapter].label + (section?.title ? ' · ' + section.title : ''),
        letters: new Map(), options: [{id: 1, by: '', ops: []}], star: 1};
      // What was done to this row before it was first opened here is the author's, not yet saved as an option.
      if (!window.AIWiseWorkspaceRecovery) samples(row);
      rows.set(key, row);
    }
    return rows.get(key);
  }
  /* Two sample options, so that the comparison has something in it: one moves a part
     and adds one, the other hides a part and adds two. */
  function samples(row) {
    const n = row.refs.length, name = row.name, place = label => ({chapter: row.chapter, section: row.section, item: '', scope: 'common', label, where: row.where});
    const op = (type, id, label, data) => ({type, chapter: row.chapter, who: '', targets: [id], places: {[id]: place(label)}, ...data});
    const added = (after, title) => { const id = 'new-sample-' + (++seq); return [op('add', id, 'Added: ' + name + ' after “' + row.titles[after] + '”', {as: 'copy', of: row.refs[after], name}), op('words', id + '/0', 'Reworded: “' + title + '”', {words: [title]})]; };
    const last = n - 1, mid = Math.min(2, last);
    row.options.push({id: 2, by: 'Mila', sample: true, ops: [op('move', row.refs[1], 'Moved: ' + name + ' “' + row.titles[1] + '”', {before: row.refs[0], after: null}), ...added(mid, 'Mila’s new ' + name)]});
    row.options.push({id: 3, by: 'Jonas', sample: true, ops: [...added(0, 'Jonas’s first new ' + name), ...added(mid, 'Jonas’s second new ' + name), op('off', row.refs[last], 'Hidden: ' + name + ' “' + row.titles[last] + '”', {how: 'hidden'})]});
  }
  // The operations in the author's list that belong to this row, and the rest.
  function split(row) {
    const mine = [], rest = [], made = [];
    const inRow = ref => typeof ref === 'string' && (row.refs.includes(ref) || made.some(id => ref.startsWith(id + '/')));
    for (const op of state.ops) {
      let own = op.chapter === row.chapter && (op.type === 'add' ? op.as === 'copy' && inRow(op.of) : ['move', 'off'].includes(op.type) ? inRow(op.targets[0]) : made.some(id => op.targets[0].startsWith(id + '/')));
      if (own && op.type === 'add') made.push(op.targets[0]);
      (own ? mine : rest).push(op);
    }
    return {mine, rest};
  }
  // An arrangement worked out from its operations, without touching the page.
  function arrange(row, ops) {
    let list = row.refs.map((ref, i) => ({ref, n: i + 1, title: row.titles[i]}));
    const level = ups(row.refs[0]);
    const at = ref => list.findIndex(entry => entry.ref ? entry.ref === ref : typeof ref === 'string' && ref.startsWith(entry.added + '/') && ups(ref) === level);
    for (const op of ops) {
      if (op.type === 'add') { const i = at(op.of); if (i >= 0) list.splice(i + 1, 0, {added: op.targets[0], title: 'New ' + row.name}); }
      else if (op.type === 'move') {
        const i = at(op.targets[0]); if (i < 0) continue;
        const entry = list.splice(i, 1)[0], before = at(op.before), after = at(op.after);
        entry.moved = true; list.splice(before >= 0 ? before : after >= 0 ? after + 1 : i, 0, entry);
      } else if (op.type === 'off') { const i = at(op.targets[0]); if (i >= 0) list[i].off = op.how; }
      else if (op.type === 'words') { const entry = list.find(entry => entry.added && op.targets[0] === entry.added + '/0'); if (entry) entry.title = clip(op.words.filter(Boolean).join(' '), 32) || entry.title; }
    }
    // Only what the author moved is marked as moved: with the numbers back in order, nothing was.
    const numbers = list.filter(entry => entry.n).map(entry => entry.n);
    if (numbers.every((n, i) => !i || numbers[i - 1] < n)) for (const entry of list) if (entry.n) entry.moved = false;
    for (const entry of list) if (entry.added && !row.letters.has(entry.added)) row.letters.set(entry.added, String.fromCharCode(65 + row.letters.size % 26));
    return list;
  }
  /* The rows of the comparison. Numbered parts fill the numbered rows of each column
     in that column's order. Between two numbered rows there is one row for each letter
     any column has there; a column without that letter leaves it empty. */
  function grid(row, columns) {
    const gaps = columns.map(list => { const out = [[]]; for (const entry of list) if (entry.n) out.push([]); else out.at(-1).push(entry); return out; });
    const numbered = columns.map(list => list.filter(entry => entry.n)), lines = [];
    for (let k = 0; k <= row.refs.length; k++) {
      if (k) lines.push(columns.map((_, c) => numbered[c][k - 1] || null));
      const letters = [...new Set(gaps.flatMap(gap => gap[k].map(entry => row.letters.get(entry.added))))].sort();
      for (const letter of letters) lines.push(columns.map((_, c) => gaps[c][k].find(entry => row.letters.get(entry.added) === letter) || null));
    }
    return lines;
  }

  const dialog = document.body.appendChild(document.createElement('dialog'));
  dialog.className = 'lab-map lab-team lab-options'; dialog.id = 'lab-options'; dialog.setAttribute('aria-labelledby', 'lab-options-title');
  const TAG = {hidden: 'Hidden', deleted: 'Deleted'};
  function cell(entry, row) {
    if (!entry) return '<div class="lab-opt-cell is-empty" role="cell"></div>';
    const tag = entry.off ? TAG[entry.off] : entry.added ? 'Added' : entry.moved ? 'Moved' : '';
    return '<div class="lab-opt-cell' + (tag ? ' is-changed' : '') + (entry.off ? ' is-off' : '') + '" role="cell"><b class="' + (entry.added ? 'is-letter' : '') + '">' + (entry.n || row.letters.get(entry.added)) + '</b><span title="' + escape(entry.title) + '">' + escape(entry.title) + '</span>' + (tag ? '<i>' + tag + '</i>' : '') + '</div>';
  }
  function draw() {
    if (!dialog.open || !shown) return;
    const row = shown, {mine} = split(row), starred = row.options.find(option => option.id === row.star), unsaved = essence(mine) !== essence(starred.ops);
    const heads = [{title: 'On the student site', note: 'Before'}, ...row.options.map(option => ({title: 'Option ' + option.id, note: option.sample ? option.by + ' · sample colleague' : option.by === 'me' ? 'Saved by you' : 'As on the student site', option}))];
    const columns = [arrange(row, []), ...row.options.map(option => arrange(row, option.ops))];
    if (unsaved) { heads.push({title: 'Not saved yet', note: 'On the page now, only for you', mine: true}); columns.push(arrange(row, mine)); }
    const head = heads.map(column => {
      const on = column.option && column.option.id === row.star;
      return '<div class="lab-opt-head' + (on && !unsaved ? ' is-shown' : '') + '" role="columnheader"><strong>' + column.title + '</strong><small>' + escape(column.note) + '</small>'
        + (column.option ? '<button type="button" class="lab-opt-star" data-star="' + column.option.id + '" aria-pressed="' + on + '"' + (unsaved && !on ? ' disabled' : '') + '><span aria-hidden="true">' + (on ? '★' : '☆') + '</span> ' + (on ? (unsaved ? 'Starred' : 'Shown on the page') : 'Show this one') + '</button>' : '') + '</div>';
    }).join('');
    const body = grid(row, columns).map(line => line.map(entry => cell(entry, row)).join('')).join('');
    const acts = unsaved
      ? '<p class="lab-map-note">The arrangement on the page is not option ' + starred.id + ' any more. Saving asks which it is to be.</p><div class="lab-team-acts lab-opt-acts"><button type="button" class="is-main" data-save="new">Save as a new option</button><button type="button" data-save="over">Overwrite option ' + starred.id + '</button><button type="button" data-save="back">Put option ' + starred.id + ' back</button></div>'
      : '<p class="lab-map-note">To make another option, close this, then add, move or hide a ' + escape(row.name) + ' on the page and come back.</p>';
    dialog.innerHTML = '<div class="lab-map-head"><h2 id="lab-options-title">' + (window.AIWiseLayouts ? 'Arrangement · this browser only' : 'Arrangement') + '</h2><button type="button" class="lab-close" data-close aria-label="Close">×</button></div>'
      + '<p class="lab-map-note"><strong>' + escape(row.where) + '</strong>. Each column is one arrangement of these ' + row.refs.length + '. A number is a part’s place on the student site; a letter is a part that was added. The star marks the option the page shows.</p>'
      + '<div class="lab-opt-scroll"><div class="lab-opt-grid" role="table" aria-label="Arrangements side by side" style="--columns:' + heads.length + '"><div role="row" class="lab-opt-line">' + head + '</div><div role="rowgroup" class="lab-opt-line">' + body + '</div></div></div>' + acts
      + '<p class="lab-map-note" role="status" data-opt-said>' + escape(row.said || '') + '</p>';
  }
  function put(row, ops, said) {
    state.ops = [...split(row).rest, ...copy(ops)];
    row.said = said; hub.emit('edits'); hub.reload();
  }
  function open(item) {
    const row = item && rowOf(item);
    if (!row) { hub.say('Nothing of this shape repeats here, so there is no arrangement to compare.', true); return false; }
    shown = row; row.said = '';
    if (!dialog.open) dialog.showModal();
    draw(); dialog.querySelector('[data-close]')?.focus();
    return true;
  }
  dialog.addEventListener('click', event => {
    const hit = name => event.target.closest('[data-' + name + ']'), row = shown;
    if (event.target === dialog || hit('close')) { dialog.close(); return; }
    if (hit('star')) {
      const option = row.options.find(option => option.id === Number(hit('star').dataset.star));
      if (!option || option.id === row.star) return;
      row.star = option.id; put(row, option.ops, 'The page now shows option ' + option.id + '. Close this to look at it.');
    } else if (hit('save')) {
      const how = hit('save').dataset.save, starred = row.options.find(option => option.id === row.star), {mine} = split(row);
      if (how === 'new') { const id = Math.max(...row.options.map(option => option.id)) + 1; row.options.push({id, by: 'me', ops: copy(mine)}); row.star = id; row.said = 'Saved as option ' + id + '. It has the star.'; }
      else if (how === 'over') { starred.ops = copy(mine); starred.by = 'me'; starred.sample = false; row.said = 'Option ' + starred.id + ' was overwritten.'; }
      else { put(row, starred.ops, 'Option ' + starred.id + ' is on the page again.'); return; }
      hub.emit('options'); draw();
    } else return;
    dialog.querySelector('[data-close]')?.focus();
  });
  dialog.addEventListener('close', () => { shown = null; });
  /* The star says which option the page shows. Undo and Redo change the page without
     passing through here, so after any change the star goes to the option the row's
     arrangement now is. Where it is none of them, the star stays and the comparison
     says "Not saved yet". Only the rows of the language being worked in are looked at:
     the list of operations is that language's. */
  function follow() {
    let moved = false;
    for (const row of rows.values()) {
      if (row.key.split('|')[1] !== state.language) continue;
      const now = essence(split(row).mine);
      if (essence(row.options.find(option => option.id === row.star).ops) === now) continue;
      const match = row.options.find(option => essence(option.ops) === now);
      if (match) { row.star = match.id; if (row === shown) row.said = 'The page now shows option ' + match.id + '.'; moved = true; }
    }
    if (moved) hub.emit('options');
    draw();
  }
  lab.on('page', follow);
  lab.on('edits', follow);
  lab.options = {open, rows, arrange,
    capture: () => [...rows].map(([key, row]) => [key, {...copy({...row, letters: undefined}), letters: [...row.letters]}]),
    restore: saved => { rows.clear(); for (const [key, row] of saved || []) rows.set(key, {...row, letters: new Map(row.letters)});
      seq = Math.max(0, ...[...rows.values()].flatMap(row => row.options.flatMap(option => option.ops.flatMap(op => op.targets.map(id => Number(/^new-sample-(\d+)/.exec(id)?.[1] || 0)))))); },
    available: item => !!(item && A() && A().unitOf(item.node) && A().rowOf(A().unitOf(item.node)).filter(node => !node.hasAttribute('data-lab-added')).length > 1)};
})();
