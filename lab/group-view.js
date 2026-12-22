/* Prototype only: view, no saving. Loads a module page in a frame and asks that
   page's own catalogue which blocks exist. The page is read as it is until edit mode
   is switched on; then every part of the page can be chosen. A movable window says
   what kind of information a part is, lets the wording be typed, and offers a few
   ready-made styles. Typing and styles are previews on the shown page. They are held
   in memory, so they come back when the page or the bachelor shown changes, and are
   gone on reload. Nothing is kept anywhere else. The frame is opened with fixed=1 so
   the page does not remember the course.
   This file is the hub: it owns the frame, the model, the selection and the editing
   window, and publishes them as window.AIWiseLab. The map (contents.js) and
   the side menu (side-area.js) listen to it. See docs/lab-build-plan.md. */
(() => {
  'use strict';
  const pad = window.AIWisePad;
  const G = window.AIWiseLabGroups, $ = selector => document.querySelector(selector);
  const frame = $('#lab-frame'), tools = $('.lab-tools'), status = $('.lab-status'), courseSelect = $('#lab-course'), modeSwitch = $('#lab-mode');
  const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  // Only the stand-alone practice document supplies this local page adapter.
  const practice = document.querySelector('#practice-sample') ? window.AIWisePractice : null;
  // WebKit reports an observer loop when the practice toolbar changes its
  // own width during layout. Coalesce these writes into the next frame.
  function onResize(update) {
    if (!practice) return update;
    let queued = false;
    return () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => { queued = false; update(); });
    };
  }
  const params = practice ? new URLSearchParams('mode=edit&page=c2') : new URL(location.href).searchParams;
  // An address written for the earlier two-group view still opens: it lands on that group with edit mode on.
  const pilot = G.PILOTS[params.get('pilot')] || null;
  const state = {chapter: G.PAGES[params.get('page')] ? params.get('page') : pilot ? pilot.chapter : 'c1', course: params.get('course') || '',
    language: params.get('lang') === 'nl' ? 'nl' : 'en', mode: pilot || params.get('mode') === 'edit' ? 'edit' : 'read', editing: false, selected: null, hover: null, section: '', audience: false,
    bachelorChosen: false, choosing: false, target: pilot ? {selector: pilot.group} : null, ops: [], settled: [], scopes: new Map(), made: 0, bookmarks: [], model: null, registry: null, schema: null};
  const json = url => fetch(url, {cache: 'no-store'}).then(response => { if (!response.ok) throw Error(url + ' could not be read.'); return response.json(); });
  // Element positions are the same in a document and its copy, so they carry a node across.
  const position = node => { const out = []; for (; node.parentElement; node = node.parentElement) out.unshift([...node.parentElement.children].indexOf(node)); return out; };
  const locate = (doc, steps) => steps.reduce((node, index) => node?.children[index], doc.documentElement);
  const items = () => state.model ? state.model.items : [];
  const picked = () => state.model && state.mode === 'edit' && state.selected !== null ? items()[state.selected] : null;
  // The course menu is as wide as the course it shows, not as the longest name in it: the floating pane is no longer than it needs to be.
  // The name is measured as the page draws it, in a copy with the menu's own type, so it is never cut.
  function fitCourse() {
    const control = $('#lab-course-trigger') || courseSelect;
    if (control !== courseSelect) control.textContent = courseSelect.selectedOptions[0]?.textContent || '';
    const look = getComputedStyle(control), copy = document.body.appendChild(document.createElement('span'));
    copy.textContent = courseSelect.selectedOptions[0]?.textContent || '';
    copy.style.cssText = 'position:absolute;visibility:hidden;white-space:pre';
    for (const trait of ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'letterSpacing', 'wordSpacing', 'textTransform', 'fontFeatureSettings', 'fontVariationSettings']) copy.style[trait] = look[trait];
    courseSelect.style.width = Math.ceil(copy.getBoundingClientRect().width + parseFloat(look.paddingLeft) + parseFloat(look.paddingRight) + parseFloat(look.borderLeftWidth) + parseFloat(look.borderRightWidth) + 6) + 'px';
    $('#lab-dock')?.style.setProperty('--lab-course-width', courseSelect.style.width);
    copy.remove();
  }
  const say = (message, warning = false) => { status.textContent = message; status.classList.toggle('is-warning', warning); };
  // Other files of the lab follow what happens here by name: loading, page, select, mode, section, edits, bookmarks.
  const listeners = {};
  const emit = type => { if (type === 'edits') queueHistory(); if (type === 'page') frame.removeAttribute('data-loading'); (listeners[type] || []).forEach(listener => listener(state)); };
  // Several records made by one action (for example changing audience) form one step.
  // Snapshots contain only the replayable operations, never live DOM nodes.
  const history = {past: [], future: [], current: {ops: [], scopes: []}, pending: null, restoring: false};
  // Language visits keep separate edits, bookmarks and chronological history.
  const languageVisits = new Map();
  const courseChoice = () => state.course + (state.language === 'nl' ? '|nl' : '');
  function switchLanguage(language) {
    const next = language === 'nl' ? 'nl' : 'en';
    if (next === state.language) return;
    flushHistory();
    languageVisits.set(state.language, {ops: state.ops, scopes: state.scopes, bookmarks: state.bookmarks,
      past: history.past, future: history.future, current: history.current});
    const visit = languageVisits.get(next) || {ops: [], scopes: new Map(), bookmarks: [], past: [], future: [], current: {ops: [], scopes: []}};
    state.language = next; state.ops = visit.ops; state.scopes = visit.scopes; state.bookmarks = visit.bookmarks;
    history.past = visit.past; history.future = visit.future; history.current = visit.current;
  }
  const undoButton = $('#lab-undo'), redoButton = $('#lab-redo');
  const snapshot = () => structuredClone({ops: state.ops, scopes: [...state.scopes]});
  function historyControls() {
    const unavailable = state.mode !== 'edit' || !state.model;
    if (undoButton) undoButton.disabled = unavailable || !history.past.length;
    if (redoButton) redoButton.disabled = unavailable || !history.future.length;
  }
  function flushHistory() {
    if (!history.pending) return;
    const place = history.pending; history.pending = null;
    const after = snapshot();
    if (JSON.stringify(after.ops) !== JSON.stringify(history.current.ops)) {
      // In the sample, Undo should reverse the whole title typed into one
      // field, as shown in the guide. Never retain a detached field in history.
      const last = history.past.at(-1);
      if (place.typing && place.typing === last?.place.typing) last.after = after;
      else history.past.push({before: history.current, after, place});
      history.current = after; history.future = [];
    }
    historyControls();
  }
  function queueHistory() {
    if (history.restoring || history.pending) return;
    history.pending = {chapter: state.chapter, course: state.course, section: state.section, top: frame.contentWindow.scrollY};
    queueMicrotask(flushHistory);
  }
  function travelHistory(forward) {
    flushHistory();
    if (state.mode !== 'edit' || !state.model) return;
    const from = forward ? history.future : history.past, to = forward ? history.past : history.future;
    const step = from.pop(); if (!step) return;
    to.push(step);
    const restored = structuredClone(forward ? step.after : step.before);
    state.ops = restored.ops; state.scopes = new Map(restored.scopes);
    history.current = structuredClone(restored);
    history.restoring = true; emit('edits'); history.restoring = false;
    state.chapter = step.place.chapter; state.course = step.place.course; courseSelect.value = courseChoice();
    window.AIWiseLayouts?.restoreHistory?.();
    state.target = {...step.place}; load();
  }
  undoButton?.addEventListener('click', () => travelHistory(false));
  redoButton?.addEventListener('click', () => travelHistory(true));
  /* Every part has a lab identity, given when the page is read: for a part the page
     has, its storage name (kept out of sight, used only to find the part again); for
     a part added in this visit, a name made here. What the author does is kept as a
     list of operations in memory, state.ops, in the order it was done. Each names its
     kind, the page, whose wording it is ('' for Common, else a bachelor) and the
     identities it applies to. Reading a page again replays the list. */
  const key = item => item.id;
  const whoOf = item => item.scope === 'bachelor' ? bachelor().id : '';
  const editKey = item => state.chapter + '|' + whoOf(item) + '|' + item.id;
  // The pieces of wording inside a node, in reading order.
  const words = node => { const out = [], walker = node.ownerDocument.createTreeWalker(node, 4); while (walker.nextNode()) if (walker.currentNode.nodeValue.trim()) out.push(walker.currentNode); return out; };
  // The other files of the lab that add to what the hub does (actions.js). The hub works without them.
  const more = () => window.AIWiseLab.actions;
  const clip = (value, length = 70) => value.length > length ? value.slice(0, length).trimEnd() + '…' : value;
  // What a part says now, with what was typed in this visit.
  const says = item => item.words ? item.words.filter(Boolean).join(item.example ? ' / ' : ' ').replace(/\s+/g, ' ').trim() : item.text;
  // A part as a place to come back to, in words an author would use.
  const placeOf = item => ({chapter: state.chapter, section: item.piece.section?.id ?? '', item: key(item), scope: item.scope,
    label: item.kind.name + (says(item) ? ': ' + clip(says(item)) : ''), where: G.PAGES[state.chapter].label + (item.piece.section?.title ? ' · ' + item.piece.section.title : '')});

  // The module pages address a course as <bachelor>.<course>; a short id or an earlier alias is accepted in the address.
  const courseId = c => c.bachelor + '.' + c.id;
  function course() { return state.registry.courses.find(c => courseId(c) === state.course || c.id === state.course || (c.aliases || []).includes(state.course)) || state.registry.courses[0]; }
  function bachelor() { return state.registry.bachelors.find(b => b.id === course().bachelor); }
  function load() {
    state.editing = false; state.selected = null; state.hover = null; state.model = null; state.section = '';
    // The page fades out while another is read, and in again when it is ready (group-view.css).
    frame.setAttribute('data-loading', '');
    say('Loading the module page…'); render(); emit('loading');
    if (practice) { frame.srcdoc = practice.source; return; }
    frame.src = '../common/' + G.PAGES[state.chapter].file + '?course=' + encodeURIComponent(courseId(course())) + '&fixed=1&lang=' + state.language;
  }
  // Goes to a place: a page, a section on it, or one part. Another page is loaded first and the place is reached when it is ready.
  function go(place) {
    // A change made for one bachelor is shown under that bachelor.
    const moved = place.course && place.course !== state.course;
    if (moved) { state.course = place.course; courseSelect.value = courseChoice(); }
    // With no page read (the frame is still loading, or has left C1 to C3) the page is opened first.
    if (moved || !state.model || (place.chapter && place.chapter !== state.chapter)) { state.chapter = place.chapter || state.chapter; state.target = place; load(); return; }
    arrive(place);
  }
  function reveal(item) {
    // A part in a panel that is not showing: let the page's own tab open it.
    if (item.node.getBoundingClientRect().height) return;
    const pane = item.node.closest('.technique-pane[data-pane]'), tab = pane?.closest('.technique-panel')?.querySelector('.technique-tab[data-tab="' + pane.dataset.pane + '"]');
    if (!tab) return;
    state.revealing = true; try { tab.click(); } finally { state.revealing = false; }
  }
  // After a page has just loaded the place is jumped to; on the page already shown the page's own scrolling is used.
  function arrive(place, jump = false) {
    const model = state.model, doc = frame.contentDocument; if (!model) return;
    let node = null, block = 'start';
    const at = place.item ? items().findIndex(item => key(item) === place.item) : -1;
    if (at >= 0) {
      reveal(items()[at]);
      if (state.mode === 'edit') select(at, !!place.edit);
      for (node = items()[at].node; node && !node.getBoundingClientRect().height; node = node.parentElement);
      block = 'center';
    }
    if (!node && place.selector) { node = doc.querySelector(place.selector); block = 'center'; }
    if (!node && place.top !== undefined) { doc.defaultView.scrollTo({top: place.top, behavior: 'instant'}); state.later?.(); return; }
    if (!node && place.section !== undefined) node = model.sections.find(section => section.id === place.section)?.node;
    (node || doc.body).scrollIntoView({block, behavior: jump ? 'instant' : 'auto'});
    state.later?.();
  }
  async function analyse() {
    const chapter = state.chapter, win = frame.contentWindow, live = frame.contentDocument;
    try {
      if (!practice && !win.AIWiseCommonContent) throw Error('The module page did not load its catalogue.');
      await Promise.allSettled([win.AIWiseCommonReady, win.AIWiseCourseReady]);
      if (live.getElementById('aiwise-course-unavailable')) throw Error('The module page could not load this course.');
      await new Promise(resolve => setTimeout(resolve, 150));
      // The catalogue tidies text nodes, so it runs on a copy and never on the shown page.
      const copy = live.cloneNode(true), blocks = practice ? practice.catalog(copy) : win.AIWiseCommonContent.catalog(copy, chapter);
      const model = G.page(copy, blocks, chapter), recorded = state.schema[chapter].slots;
      const differs = model.blockPaths.filter(path => { const block = blocks.find(b => b.path === path); return JSON.stringify(Object.keys(block.fields)) !== JSON.stringify(Object.keys(recorded[path] || {})); });
      const swap = node => locate(live, position(node));
      model.node = live.body;
      window.AIWiseDirectFields?.bind(state, model, blocks, swap);
      model.sections.forEach(section => { section.node = swap(section.node); });
      model.pieces.forEach(piece => { piece.node = swap(piece.node); piece.id = piece.path || piece.slot; piece.items.forEach(item => Object.assign(item, {piece, scope: piece.scope, id: item.slot || item.path + '#' + item.keys[0]})); });
      const every = model.items = model.pieces.flatMap(piece => piece.items);
      // A piece of wording is carried across by its place among the wording of its part, and only if it says the same there.
      every.forEach(item => {
        const places = item.texts ? (before => item.texts.map(text => before.indexOf(text)))(words(item.node)) : null;
        item.node = swap(item.node);
        const after = item.node && places ? words(item.node) : [];
        item.live = places && places.every((at, i) => after[at]?.nodeValue === item.values[i]) ? places.map(at => after[at]) : null;
        item.places = item.live && places;
        if (item.piece.renderer === 'prompt-example' && item.node) {
          const data = item.slot.split('.').reduce((value, key) => value?.[key], win.AIWISE_COURSE);
          item.example = ['bad', 'good'].map(key => {
            const row = item.node.querySelector('.ex-' + key);
            return {key, row: row?.cloneNode(true), value: String(data?.[key] ?? '')};
          });
        }
        // A bachelor part that is one run of plain text can be typed like any other wording.
        if (item.piece.renderer === 'text' && item.node) {
          const run = words(item.node);
          if (run.length === 1) { item.live = run; item.values = [run[0].nodeValue]; item.keys = ['Text']; item.places = [0]; }
        }
        // How the page has the part, kept so that it can be put back and copied.
        item.base = {kind: item.kind, keys: [...item.keys], values: [...(item.values || [])]};
      });
      if (model.sections.some(section => !section.node) || model.pieces.some(piece => !piece.node) || every.some(item => !item.node)) throw Error('The shown page and its copy no longer correspond.');
      // The format each part has on the page, read once before any preview changes it.
      model.all.forEach(item => { item.source = format(item.node, win); });
      if (window.AIWiseWorkspaceRecovery && !(await window.AIWiseWorkspaceRecovery.checkBase(state, model))) {
        state.model = null; frame.removeAttribute('data-loading'); modeSwitch.disabled = true;
        say('Recovery paused: the source page changed. Select Resume editing to reopen this chapter.', true); return;
      }
      // Keep existing recovery fingerprints stable. A configured empty string
      // needs a text node too, but only after the source has been fingerprinted.
      for (const item of every) {
        if (item.piece.renderer !== 'text' || item.live?.length || item.node.hasChildNodes()) continue;
        const value = item.slot.split('.').reduce((v, k) => v?.[k], win.AIWISE_COURSE);
        if (value !== '') continue;
        item.live = [item.node.appendChild(live.createTextNode(''))];
        item.keys = ['Text']; item.values = ['']; item.places = [0];
        item.base = {kind: item.kind, keys: ['Text'], values: ['']};
        item.node.setAttribute('data-lab-blank', '');
      }
      state.model = model; more()?.begin(live.body); decorate(live);
      // What was done earlier in this visit is shown again by replaying the list. It is held in memory only.
      // Stage 3: what an administrator applied in this visit (state.settled, kept by together.js) stands as the page's own
      // wording for everyone. It is replayed first, and is not part of the author's draft: not listed, not undone.
      await window.AIWiseWording?.apply(state, model, blocks);
      if (state.model !== model) return; // A course/language switch may finish while team wording is loading.
      const draft = window.AIWiseLayouts?.draft() || state.ops;
      const mine = [...state.settled.filter(op => op.language === state.language), ...draft].filter(op => op.chapter === chapter && (!op.who || op.who === bachelor().id));
      // First what changes the page's parts themselves: what was added, moved, taken out, given another kind or marked inside its wording.
      more()?.replay(mine);
      if (window.AIWiseLayouts?.replayed() === false) return;
      const found = new Map(items().map(item => [item.id, item]));
      for (const op of mine) for (const id of op.targets) {
        const item = found.get(id), fields = item && (item.example || item.live || []);
        if (!item) continue;
        if (op.type === 'style') item.look = op.look;
        if (op.type !== 'words' || op.who !== whoOf(item) || op.words.length !== fields.length) continue;
        if (op.settled) { stands(item, op.words); continue; }
        item.words = [...op.words];
        if (item.example) previewExample(item); else item.live.forEach((text, i) => { text.nodeValue = edge(item.values[i], item.words[i]); });
      }
      for (const item of items()) item.all = !!state.scopes.get(editKey(item));
      model.all.forEach(item => { if (item.look) preview(item); });
      // A block whose fields are not the recorded ones is usually one that approved content has reshaped. It is counted, not treated as a fault.
      const total = model.blockPaths.length;
      // Upkeep information, not something an author acts on: it is listed with the tools, and the bar stays free for what went wrong.
      state.check = {text: differs.length ? (total - differs.length) + ' of ' + total + ' blocks match the recorded structure' : total + ' blocks match the recorded structure', detail: differs.join(', ')};
      say('');
      setMode(state.mode); emit('page');
      const target = state.target; state.target = null;
      if (target) arrive(target, true);
      track();
    } catch (error) { state.model = null; say(error.message, true); render(); emit('page'); }
  }
  // Wording keeps the white space the page has around it.
  const edge = (was, value) => was.match(/^\s*/)[0] + value + was.match(/\s*$/)[0];
  // Applied wording becomes what the page has: the part is not "reworded" by it, and a reset goes back to it.
  function stands(item, wording) {
    if (item.example) { item.example.forEach((field, i) => { if (field.value !== wording[i]) { field.value = wording[i]; field.row = null; } }); previewExample(item); }
    else { item.live.forEach((text, i) => { item.values[i] = edge(item.values[i], wording[i]); text.nodeValue = item.values[i]; }); item.base.values = [...item.values]; }
    item.text = wording.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
  }
  /* One entry in the list. A part has at most one entry of a type: a later one takes
     its place, unless `keep` says every step counts (a move, a mark inside wording).
     `targets` are [{id, place}]: the identity, and the place as an author would name
     it, for the list of changes. With no `data` the earlier entry is only taken out. */
  function record(type, who, targets, data, keep = false) {
    const ids = targets.map(target => target.id);
    if (!keep) for (const op of state.ops) if (op.type === type && op.chapter === state.chapter && op.who === who) op.targets = op.targets.filter(id => !ids.includes(id));
    state.ops = state.ops.filter(op => op.targets.length);
    if (data) state.ops.push({type, chapter: state.chapter, who, targets: ids, places: Object.fromEntries(targets.map(target => [target.id, target.place])), ...data});
    emit('edits');
  }
  const reworded = item => !!item.words && originalWords(item).some((value, i) => value !== item.words[i]);
  // What was typed in a part, so it survives a change of page or bachelor.
  function remember(item) {
    record('words', whoOf(item), [{id: item.id, place: {...placeOf(item), course: item.scope === 'bachelor' ? state.course : undefined}}], reworded(item) ? {words: [...item.words]} : null);
  }
  // The list as an author reads it: one line for everything done to the wording, style and kind of one part, and one line for each thing added, moved or taken out.
  const WHAT = {words: 'reworded', style: 'styled', kind: 'kind changed', inline: 'words marked', differ: 'made to differ', add: 'added', move: 'moved', off: 'taken out'};
  function changes() {
    const lines = new Map();
    for (const op of state.ops) for (const id of op.targets) {
      const own = ['add', 'move', 'off'].includes(op.type), k = op.chapter + '|' + op.who + '|' + id + (own ? '|' + op.type : '');
      const line = lines.get(k) || {key: k, what: [], parts: [], who: op.who && state.registry.bachelors.find(b => b.id === op.who)?.name};
      // The place is the latest one: it carries the wording as it stands.
      line.place = op.places[id]; line.added = op.type === 'add' ? id : line.added;
      const what = op.type === 'off' ? op.how : WHAT[op.type] || op.type;
      if (!line.what.includes(what)) line.what.push(what);
      line.parts.push([op, id]); lines.set(k, line);
    }
    return [...lines.values()];
  }
  /* Takes one line back. What was built on something added goes with it, and what was
     built on that in turn: a copy of the copy, the wording typed into it, a part added
     inside it (R12). A step that also reaches other parts keeps those. A move that only
     named the thing as its neighbour keeps its other neighbour. The page is read
     again, so what remains is replayed in order. */
  function undo(k) {
    const line = changes().find(line => line.key === k); if (!line) return;
    for (const [op, id] of line.parts) op.targets = op.targets.filter(target => target !== id);
    if (line.added) {
      const gone = [line.added], of = name => typeof name === 'string' && gone.some(id => name.startsWith(id + '/'));
      for (let found = true; found;) {
        found = false;
        for (const op of state.ops) if (op.chapter === line.place.chapter && op.type === 'add' && !gone.includes(op.targets[0]) && (of(op.of) || of(op.after))) { gone.push(op.targets[0]); found = true; }
      }
      for (const op of state.ops) {
        if (op.chapter !== line.place.chapter) continue;
        op.targets = op.targets.filter(id => !gone.includes(id) && !of(id));
        if (op.type === 'move') { for (const side of ['before', 'after']) if (of(op[side])) op[side] = null; if (!op.before && !op.after) op.targets = []; }
      }
    }
    state.ops = state.ops.filter(op => op.targets.length);
    state.target = {section: state.section, top: frame.contentWindow.scrollY}; emit('edits'); load();
  }
  /* Styles. An author does not set font and size one by one but picks one of a few
     ready-made styles. Default is how the same kind of information looks in the other
     components of the same kind on this page (where a part is alone there: the same
     kind anywhere on the page). The other styles are steps away from that default.
     The three names and what they change are candidates, not an agreed list. A style
     applies to the one part or to every part of that kind, as the author picks. */
  const LOOKS = [['default', 'Default'], ['emphasis', 'Emphasis'], ['subtle', 'Subtle']];
  function format(node, win) {
    const style = win.getComputedStyle(node);
    return {weight: style.fontWeight, stack: style.fontFamily, size: Math.round(parseFloat(style.fontSize) * 10) / 10, color: style.color};
  }
  // The other parts a part is compared with, and that a choice for "all" reaches.
  function peers(item) {
    const same = state.model.all.filter(other => other !== item && other.kind.id === item.kind.id), close = same.filter(other => other.component === item.component);
    return close.length ? {list: close, across: false} : {list: same, across: true};
  }
  const commonest = (values, own) => { const counts = new Map(); for (const value of values) counts.set(value, (counts.get(value) || 0) + 1); return [...counts].sort((a, b) => b[1] - a[1] || (b[0] === own) - (a[0] === own))[0]?.[0] ?? own; };
  // What Default means for a part: the font and size most of its peers have on the page.
  function usual(item) { const {list} = peers(item); return {stack: commonest(list.map(peer => peer.source.stack), item.source.stack), size: commonest(list.map(peer => peer.source.size), item.source.size)}; }
  // The style a part shows now. A part that was never given one is Default when it matches its peers, and has no named style when the page itself sets it apart.
  function look(item) { if (item.look) return item.look; const base = usual(item); return base.stack === item.source.stack && base.size === item.source.size ? 'default' : null; }
  // A preview only: inline styles on the shown page, cleared again when the part is as the page has it.
  function preview(item) {
    const style = item.node.style, base = usual(item), name = item.look;
    const size = name === 'emphasis' ? Math.round(base.size * 1.2) : name === 'subtle' ? Math.round(base.size * 0.9 * 2) / 2 : base.size;
    style.fontFamily = name && base.stack !== item.source.stack ? base.stack : '';
    style.fontSize = name && size !== item.source.size ? size + 'px' : item.homeText ? item.source.size + 'px' : '';
    style.fontWeight = name === 'emphasis' ? '700' : item.homeText ? item.source.weight : '';
    style.color = name === 'subtle' ? 'color-mix(in srgb, ' + item.source.color + ' 62%, transparent)' : item.homeText ? item.source.color : '';
  }
  /* Marks are drawn on a layer above the page, never as outlines on the elements. A
     mark is a tint without a line: one under the pointer, one on the chosen part with
     a fainter one on the whole block it belongs to, and one on each part that differs
     by bachelor when that view is on. With no lines
     drawn, none can touch another or cross wording. */
  // The popup can be made larger or smaller by dragging its lower right corner, as a window can. The size is kept for the next part, in memory only.
  /* The look of the window is the lab's own, not the module's (owner, 2026-12-10, look
     "E", on a lilac ground): a pane of frosted glass over the page, pill controls, one dark accent,
     the system typeface. See group-view.css for the same look outside the page. */
  const POPUP = `
    :host {
      all: initial;
      position: fixed;
      z-index: 1000;
      font: 15px/1.45 -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Helvetica Neue', 'Segoe UI', system-ui, sans-serif;
      color: #221f33;
      -webkit-font-smoothing: antialiased;
    }
    *, *::before, *::after { box-sizing: border-box; }
    .box {
      --dark: #221f33;
      --muted: #47425c;
      --line: rgba(34, 31, 51, .09);
      --pill: rgba(255, 255, 255, .78);
      width: 560px;
      min-width: min(280px, calc(100vw - 16px));
      max-width: calc(100vw - 16px);
      min-height: min(230px, calc(100dvh - 16px));
      max-height: calc(100dvh - 16px);
      display: flex;
      flex-direction: column;
      overflow: hidden;
      resize: both;
      border: 1px solid transparent;
      border-radius: 26px;
      background: rgba(239, 236, 249, .68);
      -webkit-backdrop-filter: blur(30px) saturate(1.7);
      backdrop-filter: blur(30px) saturate(1.7);
      box-shadow: 0 30px 80px rgba(45, 35, 80, .24), inset 0 0 0 1px rgba(255, 255, 255, .6);
    }
    @media (prefers-reduced-motion: no-preference) {
      .box { transition: transform .2s cubic-bezier(.2,.8,.2,1); }
      :host([hidden]) .box { transform: scale(.975); transition: transform .14s ease-in; }
      @starting-style { .box { transform: scale(.975); } }
      button, textarea, .part { transition: background-color .12s, color .12s; }
    }
    /* The head and the styles stay in place; the parts scroll between them in a pane of their own, so no wording passes under the glass of either. */
    .head {
      flex: none;
      cursor: grab;
      touch-action: none;
      user-select: none;
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 14px 16px 10px 22px;
    }
    .body { flex: 1 1 auto; min-height: 0; overflow: auto; padding: 0 20px 6px; }
    .head:active { cursor: grabbing; }
    .head:focus-visible { outline: 2px solid var(--dark); outline-offset: -4px; }
    .kind { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 22px; font-weight: 300; line-height: 1.2; letter-spacing: -.01em; }
    .tag { flex: none; padding: 3px 10px; border-radius: 999px; background: var(--pill); font-size: 12px; font-weight: 600; overflow-wrap: anywhere; }
    .tag.is-bachelor { background: #dbe9fb; color: #0b4a8f; }
    button, textarea { font: inherit; color: inherit; }
    button { cursor: pointer; }
    .close { flex: none; width: 30px; height: 30px; padding: 0; border: 1px solid transparent; border-radius: 50%; background: var(--pill); color: var(--muted); font-size: 18px; line-height: 1; }
    .close:hover { background: #fff; color: var(--dark); }
    .label { display: block; margin: 12px 0 5px; color: var(--muted); font-size: 12px; font-weight: 600; }
    .label .tag { margin-inline-start: 4px; }
    .label .of { font-weight: 400; }
    .sub, .ask { display: block; margin: 6px 0 4px; color: var(--muted); font-size: 13px; }
    .ask { color: inherit; font-weight: 600; }
    /* Each part of the block is a band of its own; the one the cursor is in is lighter. */
    .part { margin: 4px -12px 0; padding: 0 12px 8px; border-radius: 20px; }
    .part .label { margin-top: 8px; }
    .type-picker { display:inline-flex; align-items:center; position:relative; border-radius:16px; background:var(--pill) }
    .type-picker::after { content:''; pointer-events:none; position:absolute; right:12px; width:6px; height:6px; border:solid currentColor; border-width:0 1.6px 1.6px 0; transform:translateY(-2px) rotate(45deg) }
    .type-picker select { appearance:none; -webkit-appearance:none; background:none; color:inherit; font:inherit; border:0; border-radius:inherit; padding:5px 29px 5px 11px; cursor:pointer; field-sizing:content }
    .type-picker:hover { background:white; color:var(--dark) }
    .type-picker select:focus-visible { outline:2px solid var(--dark); outline-offset:1px }
    .type-picker select:disabled { opacity:.55; cursor:default }
    .type-name { position:absolute; width:1px; height:1px; clip-path:inset(50%); overflow:hidden }
    .part[data-current] { background: rgba(255, 255, 255, .46); }
    /* The styles of the chosen part stay in view at the foot of the window while its parts scroll. */
    .styles { flex: none; display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 8px 12px; padding: 12px 20px 16px; border-top: 1px solid var(--line); }
    .save-row { flex:none; display:flex; align-items:center; flex-wrap:wrap; gap:8px; padding:0 20px 16px; }
    .save-row span { flex:1 1 100px; color:var(--muted); font-size:12px; overflow-wrap:anywhere; }
    .save-row button { padding:9px 16px; background:var(--pill); border:0; border-radius:99px; font-size:14px; font-weight:550; }
    .save-row [data-save] { background:var(--dark); color:white; }
    .save-row button:disabled { opacity:.45; cursor:default; }
    .save-row button:enabled:hover { background:#ddd7ed; color:var(--dark); }
    .box:has(.save-row) { overflow:auto; }
    .box:has(.save-row) .body { min-height:90px; }
    .styles .label { margin: 0; color: var(--dark); font-size: 13px; }
    .styles .note, .styles .reset { grid-column: 1 / -1; margin: 0; justify-self: start; }
    @media (max-height: 480px) { .box { display: block; overflow: auto; } .body { overflow: visible; } }
    @media (max-width: 480px) { .tag.has-more { display: none; } }
    textarea, [data-paragraph] { display: block; width: 100%; margin: 0 0 5px; padding: 8px 14px; resize: none; border: 1px solid transparent; border-radius: 18px; background: var(--pill); font-size: 15px; }
    [data-paragraph] { white-space: pre-wrap; overflow-wrap: anywhere; min-height: 40px; }
    [data-paragraph] .italic { font-style: italic; }
    [data-paragraph] .bold, textarea.is-bold { font-weight: 700; }
    [data-paragraph] .link, textarea.is-link { color: #0b57a4; text-decoration: underline; }
    .tag.is-off { background: rgba(34, 31, 51, .1); }
    .linkrow { grid-column: 1 / -1; display: flex; gap: 6px; }
    .linkrow[hidden] { display: none; }
    .linkrow input { flex: 1; min-width: 0; padding: 7px 14px; border: 1px solid transparent; border-radius: 999px; background: var(--pill); font: inherit; color: inherit; }
    .linkrow button { padding: 7px 16px; border: 1px solid transparent; border-radius: 999px; background: var(--dark); color: #fff; font: inherit; cursor: pointer; }
    .choices button:disabled { opacity: .45; cursor: default; }
    /* A row of choices is one track with the chosen one filled. */
    .choices { display: flex; flex-wrap: wrap; gap: 2px; padding: 3px; border-radius: 20px; background: rgba(255, 255, 255, .5); }
    .choices button { flex: 1 1 auto; min-height: 32px; padding: 4px 12px; border: 1px solid transparent; border-radius: 17px; background: none; font-size: 13px; }
    .choices button:hover:not(:disabled, [aria-pressed=true]) { background: rgba(255, 255, 255, .8); }
    .choices button[aria-pressed=true] { background: var(--dark); color: #fff; }
    [data-look=emphasis] { font-weight: 700; }
    [data-look=subtle]:not([aria-pressed=true]) { color: var(--muted); }
    .scope button { flex: 0 1 auto; text-align: start; }
    .scope button::before { content: ''; display: inline-block; width: 10px; height: 10px; margin-inline-end: 6px; border: 1px solid currentColor; border-radius: 50%; }
    .scope button[aria-pressed=true]::before { background: currentColor; box-shadow: inset 0 0 0 2px var(--dark); }
    .note, .wording, .foot { color: var(--muted); }
    .note { margin: 6px 0 0; font-size: 12px; }
    .wording { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; margin: 12px 0 0; font-size: 14px; }
    .reset { margin-top: 8px; padding: 4px 0; border: 0; background: none; color: var(--dark); text-decoration: underline; text-underline-offset: 3px; font-size: 13px; }
    .reset[hidden] { display: none; }
    .who { margin: 10px 0 0; color: var(--muted); font-size: 13px; }
    .who .reset { margin: 0 0 0 4px; }
    .bachelors button { flex: 1 1 100%; text-align: start; }
    .foot { margin: 10px 0 0; font-size: 12px; }
    :is(button, textarea, input, [data-paragraph]):focus-visible { outline: 2px solid var(--dark); outline-offset: 2px; }
    /* Where glass is not drawn, or not wanted, the window is plain. */
    @supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) { .box { background: #f1eff8; } }
    @media (prefers-reduced-transparency: reduce) { .box { background: #f1eff8; -webkit-backdrop-filter: none; backdrop-filter: none; } }
    @media (pointer: coarse) {
      .choices button, .close { min-height: 44px; }
      .close { width: 44px; }
    }
  `;
  // Reuse the loaded rows when unchanged. Edited text and line breaks are DOM nodes,
  // so prompt markup remains literal and the template keeps ownership of its markers.
  function previewExample(item) {
    const doc = item.node.ownerDocument;
    item.node.replaceChildren();
    item.example.forEach(({key, row, value}, i) => {
      const wording = item.words?.[i] ?? value;
      if (wording === value && row) { item.node.append(row.cloneNode(true)); return; }
      if (!wording) return;
      const line = doc.createElement('div');
      line.className = 'ex-' + key;
      line.append(key === 'bad' ? '✗ ' : '✓ ');
      wording.split('\n').forEach((part, index) => {
        if (index) line.append(doc.createElement('br'));
        line.append(part);
      });
      item.node.append(line);
    });
  }
  function decorate(doc) {
    // The layer sits above the page content and below the page's own sticky header (z-index 30).
    // The marks are the lab's colours, not the page's: warm for what is chosen, blue for what differs by bachelor, green for what was added.
    const style = doc.createElement('style');
    style.textContent = '[data-lab-layer]{position:absolute;top:0;left:0;width:0;height:0;z-index:25;pointer-events:none}'
      + '[data-lab-frame]{position:absolute;box-sizing:border-box;border-radius:5px;background:rgba(238,140,60,.24)}'
      + '[data-lab-frame][data-lab-tone=bachelor]{background:rgba(9,105,218,.2)}'
      + '[data-lab-frame=hover]{background:rgba(238,140,60,.11)}'
      + '[data-lab-frame=whole]{border-radius:8px;background:rgba(238,140,60,.08)}'
      + '[data-lab-frame=added]{border-radius:8px;background:rgba(26,127,55,.09)}'
      // Taken out: a deleted part is gone; a hidden one is gone for a reader and dimmed for an author.
      + '[data-lab-off=deleted],html:not([data-lab-edit]) [data-lab-off=hidden]{display:none!important}'
      + '[data-lab-edit] [data-lab-off=hidden]{opacity:.35}'
      + '[data-lab-frame=hover][data-lab-tone=bachelor],[data-lab-frame=audience][data-lab-tone=bachelor]{background:rgba(9,105,218,.11)}'
      + '[data-lab-edit] [data-slot-type="prompt-example"]:empty::before{content:"Add an example";display:block;padding:8px 12px;color:#59636e}'
      + '[data-lab-edit] [data-lab-blank]:empty::before{content:"Add text";display:inline-block;padding:4px 8px;color:#59636e;background:#efedf8}'
      // While editing, a double-click opens the window; it should not also select a word on the page.
      + '[data-lab-edit] [data-lab-item]{cursor:pointer;user-select:none;-webkit-user-select:none}'
      // A section reached from the map or a bookmark stops below the page's own sticky header.
      + 'section.section{scroll-margin-top:64px}'
      // The page's floating feedback button and course switch would sit on top of the marks; the lab has its own course control.
      + '.fb-widget,.aiwise-course-switch{display:none!important}';
    // The window fades with the lab's own timing, the same as every other pane of the
    // lab (group-view.css), and no longer with the module's. A discrete display
    // transition keeps it painted until the fade-out finishes, even when close is interrupted.
    style.textContent += `
      [data-lab-popup][hidden] { display: none; opacity: 0; }
      [data-lab-popup][inert] { pointer-events: none; }
      @media (prefers-reduced-motion: no-preference) {
        [data-lab-popup] { transition: opacity .2s cubic-bezier(.2,.8,.2,1), display .2s allow-discrete; }
        [data-lab-popup][hidden] { transition: opacity .14s ease-in, display .14s allow-discrete; }
        @starting-style { [data-lab-popup]:not([hidden]) { opacity: 0; } }
        [data-lab-insert] { animation: lab-insert-in .14s ease-out; }
        @keyframes lab-insert-in { from { opacity: 0; transform: translateY(3px); } }
      }
      @media (prefers-reduced-motion: reduce) { [data-lab-popup] { transition: none; } }
    `;
    doc.head.append(style);
    const layer = doc.createElement('div'); layer.setAttribute('data-lab-layer', ''); layer.setAttribute('aria-hidden', 'true'); doc.body.append(layer);
    state.layer = layer;
    state.container = null;
    const scope = doc.createElement('div');
    scope.hidden = true;
    scope.setAttribute('data-lab-scope','');
    scope.setAttribute('role','group');
    scope.setAttribute('aria-label','Deletion scope');
    for (const [level,label] of [['part','Item'],['box','Box'],['section','Section']]) {
      const button = doc.createElement('button');
      button.type='button'; button.dataset.level=level; button.textContent=label;
      scope.append(button);
    }
    doc.body.append(scope);
    state.scopeBar=scope;
    style.textContent += `
      [data-lab-frame=container]{box-shadow:inset 0 0 0 2px #bf5a20;background:rgba(238,140,60,.09);border-radius:10px}
      [data-lab-scope]{position:absolute;z-index:26;background:#f2effc;border-radius:18px;padding:2px;box-shadow:0 2px 10px #24194126;white-space:nowrap;line-height:1}
      [data-lab-scope] button{padding:5px 9px;font:600 12px/1.2 system-ui;border:0;border-radius:16px;background:transparent;color:#27223c;cursor:pointer}
      [data-lab-scope] button:hover{background:white}
      [data-lab-scope] button[aria-pressed=true]{background:#27223c;color:white}
      [data-lab-scope][hidden],[data-lab-scope] button[hidden]{display:none!important}
      @media(pointer:coarse){[data-lab-scope] button{min-height:40px}}
      html[data-general] .content:has(.card-accent[data-lab-off=deleted]),
      .video-cta-section:has(.video-cta-link[data-lab-off=deleted]),
      body:has(#guide-video[data-lab-off=deleted]) .video-cta-section{display:none!important}
      .content-wrap:has(>.content[data-lab-off=deleted]),html[data-general] .content-wrap:has(.card-accent[data-lab-off=deleted]){flex:none}
    `;
    // Keep the interactive control outside the aria-hidden mark layer.
    const remove = doc.createElement('button');
    remove.type = 'button'; remove.textContent = '×'; remove.hidden = true;
    remove.setAttribute('data-lab-delete', '');
    remove.style.cssText = 'position:absolute;z-index:26;box-sizing:border-box;width:26px;height:26px;padding:0;border:1px solid rgba(179,38,30,.2);border-radius:50%;background:#fff4f2;color:#b3261e;font:20px/1 system-ui;cursor:pointer;box-shadow:0 2px 8px rgba(45,35,80,.16)';
    doc.body.append(remove); state.removeButton = remove;
    style.textContent += '[data-lab-delete][hidden]{display:none!important}[data-lab-delete]:hover{background:#b3261e!important;color:white!important}[data-lab-delete]:focus-visible{outline:2px solid #b3261e;outline-offset:2px}@media(pointer:coarse){[data-lab-delete]{min-width:44px;min-height:44px}}';
    // Use the module viewport for the floating window and isolate its controls from page styles.
    const host = doc.createElement('div');
    host.setAttribute('data-lab-popup', '');
    host.hidden = host.inert = true;
    doc.body.append(host);
    const shadow = host.attachShadow({mode: 'open'});
    shadow.innerHTML = '<style>' + POPUP + '</style><div class="box" role="dialog" aria-label="Edit this block"></div>';
    state.host = host; state.box = shadow.querySelector('.box');
    let drag = null;
    const box = state.box;
    // The practice frame is scriptless. Schedule its layout work in the parent.
    const view = practice ? window : doc.defaultView;
    new view.ResizeObserver(onResize(() => {
      if (host === state.host && !host.hidden) place();
    })).observe(box);
    doc.addEventListener('pointerdown', () => { state.held = false; }, true);
    shadow.addEventListener('pointerdown', event => {
      state.held = true;
      if (!event.isPrimary || event.button !== 0) return;
      const rect = host.getBoundingClientRect();
      const head = event.target.closest('.head');
      if (!head || event.target.closest('button')) {
        // Keep the top-left corner stationary during native resizing.
        if (event.target === box && event.clientX >= rect.right - 20 && event.clientY >= rect.bottom - 20) {
          state.windowPosition = {x: rect.left, y: rect.top};
        }
        return;
      }
      drag = {id: event.pointerId, dx: event.clientX - rect.left, dy: event.clientY - rect.top};
      head.setPointerCapture(event.pointerId);
    });
    shadow.addEventListener('pointermove', event => {
      if (drag?.id !== event.pointerId) return;
      state.windowPosition = {x: event.clientX - drag.dx, y: event.clientY - drag.dy};
      place();
    });
    shadow.addEventListener('lostpointercapture', event => {
      if (drag?.id === event.pointerId) drag = null;
    });
    shadow.addEventListener('keydown', event => {
      if (!event.target.matches('.head')) return;
      const delta = {ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16]}[event.key];
      if (!delta) return;
      event.preventDefault();
      const rect = host.getBoundingClientRect();
      state.windowPosition = {x: rect.left + delta[0], y: rect.top + delta[1]};
      place();
    });
    // The styles sit at the foot of the window but belong to the part the cursor is in, so Tab goes from that part to its styles and from there on to the next part.
    const stops = node => [...node.querySelectorAll('textarea, [data-paragraph], input, button, select')].filter(el => !el.disabled && !el.closest('[hidden]'));
    shadow.addEventListener('keydown', event => {
      const strip = box.querySelector('[data-styles]'), now = box.querySelector('[data-current]');
      if (event.key !== 'Tab' || !strip || !now) return;
      const parts = [...box.querySelectorAll('[data-part]')].filter(part => stops(part).length), at = parts.indexOf(now), from = event.target;
      let to = null;
      if (!event.shiftKey && from === stops(now).at(-1)) to = stops(strip)[0];
      else if (!event.shiftKey && from === stops(strip).at(-1)) to = parts[at + 1] && stops(parts[at + 1])[0];
      else if (event.shiftKey && from === stops(strip)[0]) to = stops(now).at(-1);
      else if (event.shiftKey && from === stops(now)[0] && at > 0) { current(Number(parts[at - 1].dataset.part)); to = stops(strip).at(-1); }
      if (!to) return;
      event.preventDefault(); to.focus();
    });
    doc.addEventListener('pointerup', () => {
      if (state.held) box.querySelectorAll('textarea').forEach(fit);
    }, true);
    // Typing changes the wording on the page as it is typed. The popup is left as it is, so the cursor stays where it was.
    shadow.addEventListener('input', event => {
      const item = items()[event.target.dataset?.item], at = event.target.dataset?.word;
      if (item?.live && event.target.hasAttribute('data-paragraph')) {
        if (window.AIWiseKeys && !window.AIWiseKeys.canType(item)) {
          event.target.replaceChildren(); window.AIWiseParagraph.mount(event.target,item); return;
        }
        item.words = window.AIWiseParagraph.read(event.target);
        item.live.forEach((text,i) => { text.nodeValue = edge(item.values[i], item.words[i]); });
        if (item === picked()) box.querySelector('[data-reset]').hidden = !changed(item);
        remember(item); window.AIWiseKeys?.typed(item); paint(); place();
        return;
      }
      if ((!item?.live && !item?.example) || at === undefined) return;
      if (window.AIWiseKeys && !window.AIWiseKeys.canType(item)) {
        event.target.value = (item.words || originalWords(item))[at]; return;
      }
      item.words ??= originalWords(item);
      item.words[at] = event.target.value;
      if (item.example) previewExample(item);
      else {
        const was = item.values[at];
        item.live[at].nodeValue = was.match(/^\s*/)[0] + event.target.value + was.match(/\s*$/)[0];
      }
      if (item === picked()) state.box.querySelector('[data-reset]').hidden = !changed(item);
      remember(item);
      if (practice && history.pending) history.pending.typing = event.target.practiceTyping ??= {};
      window.AIWiseKeys?.typed(item); fit(event.target); paint(); place();
    });
    // The words selected in a wording box: what Emphasis and Link apply to.
    const selected = event => {
      const field = event.target.closest?.('textarea,[data-paragraph]'), part = items()[field?.dataset.item];
      if (!field || !part?.live || part.example) return;
      if (field.hasAttribute('data-paragraph')) {
        const segments = window.AIWiseParagraph.selection(field);
        state.range = segments.length ? {item:part.index,segments} : null;
      } else state.range = field.selectionEnd > field.selectionStart ? {item: part.index, run: Number(field.dataset.word), start: field.selectionStart, end: field.selectionEnd} : null;
      const on = !!state.range && state.range.item === state.selected;
      state.box.querySelectorAll('[data-mark]').forEach(button => { button.disabled = !on; });
      if (!on) { const row = state.box.querySelector('.linkrow'); if (row) row.hidden = true; }
    };
    for (const type of ['select', 'keyup', 'pointerup', 'input']) shadow.addEventListener(type, selected);
    shadow.addEventListener('keydown', event => { if (event.key === 'Enter' && event.target.matches('.linkrow input')) { event.preventDefault(); state.box.querySelector('[data-link-add]').click(); } });
    shadow.addEventListener('change', event => {
      const field = event.target;
      if (!field.matches('[data-text-type]') || !state.editing) return;
      const item = items()[Number(field.closest('[data-part]').dataset.part)];
      if (!item || (window.AIWiseKeys && !window.AIWiseKeys.canType(item))) {
        if (item) field.value = item.kind.id;
        return;
      }
      more().changeType(item,field.value);
      field.value = item.kind.id;
      field.closest('.label').querySelector('[data-type-local]').hidden = item.kind === item.base.kind;
      field.closest('.label').querySelector('.type-name').textContent = item.kind.name;
      state.range = null;
      current(item.index);
      place();
    });
    shadow.addEventListener('focusin', event => {
      const section = event.target.closest?.('[data-part]');
      if (section && Number(section.dataset.part) !== state.selected) current(Number(section.dataset.part));
    });
    shadow.addEventListener('click', event => {
      const item = picked(), style = event.target.closest('[data-look]'), scope = event.target.closest('[data-scope]');
      if (event.target.closest('[data-close]')) return requestClose();
      const chosen = event.target.closest('[data-bachelor]');
      if (item && chosen) {
        // The bachelor is asked once per visit; after that the window opens on the bachelor in use.
        state.bachelorChosen = true; state.choosing = false;
        if (chosen.dataset.bachelor === bachelor().id) { popup(); focusWindow(); return; }
        state.course = courseId(state.registry.courses.find(c => c.bachelor === chosen.dataset.bachelor)); courseSelect.value = courseChoice();
        state.target = {item: key(item), edit: true}; load(); return;
      }
      if (item && event.target.closest('[data-rechoose]')) { state.choosing = true; popup(); focusWindow(); return; }
      if (item && event.target.closest('[data-reset]')) {
        // A local reset never changes peers, even if a previous style affected a group. Marks inside the wording and a changed kind go back too.
        more()?.restore(item);
        item.live?.forEach((text, i) => { text.nodeValue = item.values[i]; });
        item.words = undefined; item.look = undefined; item.all = false; state.scopes.delete(editKey(item));
        if (item.example) previewExample(item);
        // Bachelor slots have no style controls or common style baseline.
        else if (!item.slot) preview(item);
        record('style', '', [{id: item.id}], null); remember(item); popup(); focusWindow(); paint(); later(); return;
      }
      // Emphasis or a link on the words selected in a wording box.
      const marking = event.target.closest('[data-mark]'), range = state.range;
      if (item && (marking || event.target.closest('[data-link-add]'))) {
        const row = state.box.querySelector('.linkrow'), how = marking ? marking.dataset.mark : 'link';
        if (!range || range.item !== item.index) return;
        if (marking && how === 'link') { row.hidden = false; row.querySelector('input').focus(); return; }
        // Cut from the end so earlier run indices remain stable.
        const href = row.querySelector('input').value.trim();
        let applied = false;
        for (const segment of [...(range.segments || [range])].reverse()) {
          if (how === 'link' && item.live[segment.run]?.parentElement.closest('a')) continue;
          if (more()?.mark(item, segment.run, segment.start, segment.end, how, href)) applied = true;
        }
        if (applied) { state.range = null; remember(item); popup(); focusWindow(); paint(); later(); }
        return;
      }
      if (!item || (!style && !scope)) return;
      // Scope selects the targets of the NEXT style action; selecting it is not an edit.
      if (scope) {
        item.all = scope.dataset.scope === 'all';
        if (item.all) state.scopes.set(editKey(item), true); else state.scopes.delete(editKey(item));
      } else {
        const targets = item.all ? [item, ...peers(item).list] : [item];
        targets.forEach(part => { part.look = style.dataset.look; preview(part); });
        // One step, however many parts it reaches.
        record('style', '', targets.map(part => ({id: part.id, place: placeOf(part)})), {look: style.dataset.look});
      }
      popup(); paint(); later();
      state.box.querySelector(style ? '[data-look="' + item.look + '"]' : '[data-scope="' + (item.all ? 'all' : 'one') + '"]')?.focus();
    });
    const itemAt = target => {
      const hit = target.closest?.('[data-lab-item]');
      const index = hit ? Number(hit.dataset.labItem) : null;
      return index !== null && items()[index]?.node === hit ? index : null;
    };
    // While reading, the page is left alone: its tabs, cards and links work as they do for a student.
    doc.addEventListener('click', event => {
      // The names and counts together.js draws over a block are its own controls, not parts of the page.
      if (event.target.closest('[data-lab-team],[data-lab-bookmark]')) return;
      if (scope.contains(event.target)) {
        const level=event.target.dataset.level, item=items()[Number(remove.dataset.index)];
        if (!level || !item || state.mode!=='edit' || state.editing) return;
        const node=level==='part'?item.node:more().containers(item)[level];
        if (!node) return;
        state.hover=null;
        select(item.index);
        state.container=level==='part'?null:{node,item,level,pinned:true};
        paint();
        return;
      }
      if (event.target.closest('[data-lab-delete]')) {
        event.preventDefault(); event.stopImmediatePropagation();
        if (state.mode === 'edit' && !remove.hidden) {
          const index = Number(remove.dataset.index);
          state.hover = null;
          if (state.container) state.container.pinned=false;
          more()?.deletePart(index,remove.dataset.level);
          paint();
        }
        return;
      }
      const held = state.held; state.held = false;
      if (state.mode !== 'edit' || state.revealing || held || host.contains(event.target)) return;
      const at = itemAt(event.target);
      const container=at===null && !state.editing && more()?.background?.(event.target);
      if (container && !event.target.closest('button,summary,input,video,select,textarea,a:not(.card)')) {
        event.preventDefault();
        select(container.item.index);
        state.container={...container,pinned:true};
        paint();
        return;
      }
      state.container=null;
      if (at !== null) {
        // A link inside a part would leave the page. The page's own tabs and cards still open on the first click.
        if (event.target.closest('a[href]')) event.preventDefault();
        if (event.detail > 1) { event.stopPropagation(); return; }
        select(at);
      } else if (state.selected !== null) close(false);
      later();
    }, true);
    doc.addEventListener('dblclick', event => {
      const at = state.mode === 'edit' ? itemAt(event.target) : null;
      if (at === null) return;
      event.preventDefault();
      select(at, true);
    });
    doc.addEventListener('keydown', event => {
      if (state.mode !== 'edit') return;
      if (event.key === 'Escape' && state.selected !== null) { event.preventDefault(); requestClose(); return; }
      if (event.key !== 'Enter' || host.contains(event.target)) return;
      const at = itemAt(event.target);
      if (at !== null) { event.preventDefault(); select(at, true); }
    });
    const point = event => {
      // A dismissed confirmation can deliver a last hover from the departing page.
      if (state.model?.node.ownerDocument !== doc) return;
      // Crossing from the item onto its corner control must keep the target alive.
      // Clicking a scope locks the highlighted target while crossing its children to the corner.
      if (state.container?.pinned || event.target.closest('[data-lab-delete],[data-lab-scope],[data-lab-bookmark]')) return;
      const at = state.mode === 'edit' && !host.contains(event.target) ? itemAt(event.target) : null;
      const container=at===null && state.mode==='edit' && !state.editing && !host.contains(event.target)
        && !event.target.closest('button,summary,input,video,select,textarea,a:not(.card)') ? more()?.background?.(event.target) : null;
      if (at !== state.hover || container?.node !== state.container?.node) {
        state.container=container; state.hover=at; paint();
      }
    };
    doc.addEventListener('mouseover', point);
    doc.documentElement.addEventListener('mouseleave', () => { if (!state.container?.pinned && (state.hover !== null || state.container)) { state.container=null; state.hover = null; paint(); } });
    // The page moves under the layer when a card opens, a tab switches or an entrance animation ends.
    const again = () => { if (host === state.host) { paint(); place(); } };
    const later = () => { view.requestAnimationFrame(again); view.setTimeout(again, 250); view.setTimeout(again, 700); };
    for (const type of ['transitionend', 'animationend']) doc.addEventListener(type, paint, true);
    doc.addEventListener('scroll', event => { if (!host.contains(event.target)) { paint(); track(); } }, true);
    doc.defaultView.addEventListener('resize', again);
    new view.ResizeObserver(onResize(paint)).observe(doc.documentElement);
    items().forEach((item, index) => { item.index = index; item.node.setAttribute('data-lab-item', index); });
    state.later = later;
  }
  // An element counts only when all of it is showing: a tab strip that scrolls sideways
  // on a narrow screen hides some tabs, and a mark must not be drawn where its part is not.
  function visible(node, win) {
    const r = node.getBoundingClientRect(), out = {left: r.left, top: r.top, right: r.right, bottom: r.bottom};
    for (let up = node.parentElement; up && state.model.node.contains(up); up = up.parentElement) {
      const style = win.getComputedStyle(up);
      if (style.overflowX === 'visible' && style.overflowY === 'visible') continue;
      const c = up.getBoundingClientRect();
      out.left = Math.max(out.left, c.left); out.top = Math.max(out.top, c.top); out.right = Math.min(out.right, c.right); out.bottom = Math.min(out.bottom, c.bottom);
    }
    // A part cut off by its scrolling container gets no mark at all.
    return out.left - r.left < 1 && out.top - r.top < 1 && r.right - out.right < 1 && r.bottom - out.bottom < 1 && r.width > 0 && r.height > 0 ? out : null;
  }
  function paint() {
    const model = state.model, layer = state.layer; if (!model || !layer?.isConnected) return;
    const win = layer.ownerDocument.defaultView, frames = [], item = picked();
    const mark = (kind, part) => { const rect = part?.node && visible(part.node, win); if (rect) frames.push({kind, tone: part.scope, ...rect}); };
    if (state.mode === 'edit' && state.audience) for (const part of [...model.pieces, ...items().filter(part => part.differs)]) if (part.scope === 'bachelor' && part !== item?.piece && part !== item) mark('audience', part);
    // What was added in this visit carries a tint of its own while editing.
    if (state.mode === 'edit') for (const node of layer.ownerDocument.querySelectorAll('[data-lab-added]')) mark('added', {node, scope: 'common'});
    if (state.mode === 'edit' && state.hover !== null && state.hover !== state.selected) mark('hover', items()[state.hover]);
    if (item) {
      // The whole the chosen part belongs to is shown with it (owner, 2026-12-09): its block, or for a bachelor part the block it sits in.
      const whole = wholeOf(item).node;
      if (whole && whole !== item.node) mark('whole', {node: whole, scope: 'common'});
      mark('item', item);
    }
    const container=state.mode==='edit' && !state.editing && state.container;
    if (container) mark('container',container);
    while (layer.children.length > frames.length) layer.lastChild.remove();
    while (layer.children.length < frames.length) layer.append(layer.ownerDocument.createElement('div'));
    frames.forEach((f, i) => {
      const el = layer.children[i];
      el.setAttribute('data-lab-frame', f.kind); el.setAttribute('data-lab-tone', f.tone);
      el.style.cssText = 'left:' + (f.left + win.scrollX) + 'px;top:' + (f.top + win.scrollY) + 'px;width:' + (f.right - f.left) + 'px;height:' + (f.bottom - f.top) + 'px';
    });
    const remove = state.removeButton;
    if (remove) {
      const target = state.mode === 'edit' && !state.editing && more()?.deletePart
        ? container?.item || items()[state.hover ?? state.selected] : null;
      const rect = target && visible(container?.node || target.node, win);
      const scope=state.scopeBar;
      remove.hidden = !rect || rect.bottom <= 0 || rect.top >= win.innerHeight || rect.right <= 0 || rect.left >= win.innerWidth;
      scope.hidden=remove.hidden || !more()?.containers || (!container && (target!==item || more().open));
      if (!remove.hidden) {
        const size = remove.offsetWidth;
        remove.dataset.index = target.index;
        remove.dataset.level=container?.level || 'part';
        const label = 'Delete ' + (container?.level || target.kind.name.toLowerCase()) + ': ' + clip((container?.node || target.node).textContent.trim(), 60);
        remove.setAttribute('aria-label', label); remove.title = label;
        remove.style.left = (win.scrollX + Math.max(2, Math.min(rect.right - size / 2, win.innerWidth - size - 2))) + 'px';
        const top=container ? Math.max(2, Math.min(rect.bottom-size, Math.max(70,rect.top-size/2))) : Math.max(2,rect.top-size/2);
        remove.style.top=(win.scrollY+top)+'px';
        if (!scope.hidden) {
          const parents=more().containers(target);
          const selected=target===item && target.node.getClientRects().length;
          for (const button of scope.children) {
            const level=button.dataset.level;
            button.hidden=selected ? level!=='part' && !parents[level] : level!==container.level;
            button.setAttribute('aria-pressed',String(level===remove.dataset.level));
          }
          scope.style.left=Math.max(2,remove.offsetLeft-scope.offsetWidth-3-(pad?size+4:0))+'px';
          // Straddle the edge, leaving the centres of both this row and its neighbour clickable.
          const overlap=Math.min(scope.offsetHeight/2, Math.max(0,(rect.bottom-rect.top)/2-6));
          scope.style.top=(win.scrollY+Math.max(2,top+size/2-scope.offsetHeight+overlap))+'px';
        }
      }
      pad?.bookmarks(win,items(),remove.hidden?null:target,remove,visible);
    }
    // Others draw over the page too (together.js) and follow the same moments.
    emit('paint');
  }
  // The section being read: the last one whose top has passed the upper third of the view.
  function track() {
    const model = state.model; if (!model) return;
    const line = frame.contentWindow.innerHeight / 3;
    let now = model.sections[0];
    for (const section of model.sections) if (section.node.getBoundingClientRect().top <= line) now = section;
    if (now && now.id !== state.section) { state.section = now.id; emit('section'); }
  }
  // Who sees what is in the window: Common wording every bachelor, a part that differs only the bachelor shown.
  function reach(parts) {
    const differing = parts.filter(part => part.scope === 'bachelor');
    if (!differing.length) return 'Shown to every bachelor.';
    const b = bachelor(), only = b.name + ' only: ' + state.registry.courses.filter(c => c.bachelor === b.id).map(c => c.short_name).join(', ') + '.';
    return differing.length < parts.length ? 'Common wording is shown to every bachelor; the part that differs by bachelor to ' + only : 'Shown to ' + only;
  }
  // A wording box is as tall as its wording, up to a few lines.
  /* The parts scroll between the head and the styles, in a pane of their own, so nothing passes under either (the glass would let it show through). On a very low screen the whole window scrolls instead. */
  const scroller = box => { const body = box.querySelector('.body'); return body && getComputedStyle(body).overflowY !== 'visible' ? body : box; };
  const fit = box => { box.style.height = 'auto'; box.style.height = Math.min(box.scrollHeight + 2, 132) + 'px'; };
  const originalWords = item => item.example ? item.example.map(field => field.value) : (item.values || []).map(value => value.trim());
  const changed = item => !!item.look || reworded(item) || !!item.marked || item.kind !== item.base.kind;
  /* The window opens on the whole block the chosen part belongs to, and starts at
     that part (owner, 2026-12-09). Every part of the block is there to be typed,
     each under the name of its kind. The part the cursor is in is the chosen part:
     the page marks it, the tools bar names it, and the styles at the foot of the
     window are its styles. Nothing technical is shown. */
  const wholeOf = item => item.piece.role === 'Block' ? item.piece : state.model.pieces.find(piece => piece.role === 'Block' && piece.node.contains(item.node)) || item.piece;
  // The parts of a block in the order the page has them, with any bachelor part that sits inside it.
  const partsOf = block => items().filter(item => (item.piece === block || (item.slot && block.node.contains(item.node))) && !item.node.closest('[data-lab-off=deleted]')).sort((a, b) => a.node.compareDocumentPosition(b.node) & 4 ? -1 : 1);
  function partHtml(item) {
    const at = item.index, differs = item.scope === 'bachelor', choosing = differs && (state.choosing || !state.bachelorChosen), label = 'lab-part-' + at;
    const choices = window.AIWisePopup && item.live?.length && !item.slot && !choosing
      ? more()?.typeChoices?.(item) : null;
    const name = choices?.length > 1
      ? '<span class="type-name" id="' + label + '">' + escape(item.kind.name) + '</span>'
        + '<span class="type-picker"><select data-text-type aria-label="Text type" title="Change the text type. Only you see it, in this browser">'
        + choices.map(kind => '<option value="' + kind.id + '"' + (kind === item.kind ? ' selected' : '') + '>' + escape(kind.name) + '</option>').join('')
        + '</select></span> <span class="tag" data-type-local' + (item.kind === item.base.kind ? ' hidden' : '') + '>Preview only</span>'
      : '<span id="' + label + '">' + escape(item.kind.name) + '</span>';
    let html = '<section class="part" data-part="' + at + '"><p class="label">' + name + (differs ? ' <span class="tag is-bachelor">' + (choosing ? 'Differs by bachelor' : escape(bachelor().name)) + '</span>' : '')
      + (item.node.closest('[data-lab-off=hidden]') ? ' <span class="tag is-off">Hidden</span>' : '') + '</p>';
    // Decision 5: a part that differs by bachelor asks which bachelor before anything can be typed. The Common parts beside it need no answer.
    if (choosing) return html + '<p class="ask" id="lab-bachelor-' + at + '">This part differs by bachelor. Which bachelor do you want to edit?</p><div class="choices bachelors" role="group" aria-labelledby="lab-bachelor-' + at + '">'
      + state.registry.bachelors.map(b => '<button type="button" data-bachelor="' + escape(b.id) + '" aria-pressed="' + (state.bachelorChosen && b.id === bachelor().id) + '">' + escape(b.name) + (b.id === bachelor().id ? ' · shown now' : '') + '</button>').join('')
      + '</div><p class="note">Another bachelor shows this page with that bachelor’s own wording. What you typed stays for this visit.</p></section>';
    if (differs) html += '<p class="who">Editing for ' + escape(bachelor().name) + '. <button type="button" class="reset" data-rechoose>Change bachelor</button></p>';
    // Examples retain their separate labels. The Workspace joins inline runs in a single field.
    if (item.example) html += item.example.map(({key}, i) =>
      '<label class="sub" for="lab-example-' + at + '-' + key + '">' + (key === 'bad' ? 'Weak prompt' : 'Improved prompt') + '</label>'
      + '<textarea id="lab-example-' + at + '-' + key + '" rows="2" data-item="' + at + '" data-word="' + i + '"></textarea>').join('');
    else if (window.AIWiseParagraph && item.live?.length > 1) html += '<div data-paragraph data-item="' + at + '" contenteditable="plaintext-only" role="textbox" aria-labelledby="' + label + '"></div>';
    else if (item.live) html += item.live.map((text, i) => '<textarea data-item="' + at + '" data-word="' + i + '" rows="1" aria-labelledby="' + label + '"' + (/^Emphasis/.test(item.keys[i]) ? ' class="is-bold"' : /^Link/.test(item.keys[i]) ? ' class="is-link"' : '') + '>' + escape(item.words?.[i] ?? item.values[i].trim()) + '</textarea>').join('');
    else if (window.AIWisePopup?.specialField && item.slot) html += window.AIWisePopup.specialField(item);
    else html += '<p class="wording">' + escape(clip(item.text || 'Empty for this bachelor.', 160)) + '</p>' + (item.text ? '<p class="note">This part has several fields of its own. They cannot be typed in this prototype yet.</p>' : '');
    return html + '</section>';
  }
  // The styles of the part the cursor is in, and the way back for that part.
  function stylesHtml(item) {
    let html = '';
    if (item.slot) html = '<p class="note">A part that differs by bachelor has no style choice in this prototype.</p>';
    else {
      const {list, across} = peers(item), now = look(item), kind = item.kind.plural + (across ? ' on this page' : ' of this kind'), shared = commonest(list.map(look), now), name = id => LOOKS.find(([key]) => key === id)?.[1];
      const note = !list.length ? 'The only one of its kind on this page.'
        : item.all ? 'The next style choice applies to all ' + (list.length + 1) + ' ' + kind + '.'
        : now === null ? 'Set apart on the page itself. The ' + list.length + ' other ' + kind + ' use ' + (name(shared) || 'another format') + '.'
        : now === shared ? (now === 'default' ? 'Default: the' : 'The') + ' same as the ' + list.length + ' other ' + kind + '.'
        : 'Different from the ' + list.length + ' other ' + kind + ', which use ' + (name(shared) || 'another format') + '.';
      // How far comes first, because it decides where the style chosen below goes.
      if (list.length) html += '<p class="label" id="lab-scope">Apply to</p><div class="choices scope" role="group" aria-labelledby="lab-scope"><button type="button" data-scope="one" aria-pressed="' + !item.all + '">This part only</button>'
        + '<button type="button" data-scope="all" aria-pressed="' + !!item.all + '">All ' + (list.length + 1) + ' ' + escape(kind) + '</button></div>';
      html += '<p class="label" id="lab-look">Style <span class="of">of the ' + escape(item.kind.name.toLowerCase()) + '</span></p><div class="choices" role="group" aria-labelledby="lab-look">' + LOOKS.map(([id, label]) => '<button type="button" data-look="' + id + '" aria-pressed="' + (now === id) + '">' + label + '</button>').join('') + '</div>'
        + '<p class="note">' + escape(note) + '</p>';
    }
    // Inside the wording: emphasis or a link on the words selected in a box above. A candidate, like the rest of stage 2.
    if (more() && item.live && !item.example) html += '<p class="label" id="lab-marks">Selected words</p><div class="choices marks" role="group" aria-labelledby="lab-marks"><button type="button" data-mark="emphasis" disabled>Emphasis</button><button type="button" data-mark="link" disabled>Link</button></div>'
      + '<div class="linkrow" hidden><input type="url" placeholder="https://" aria-label="Link address"><button type="button" data-link-add>Add link</button></div>';
    return html + '<button type="button" class="reset" data-reset' + (changed(item) ? '' : ' hidden') + '>Undo changes to this part</button>';
  }
  function popup() {
    const item = state.editing && picked(), host = state.host; if (!host) return;
    if (host.hidden) state.windowPosition = null;
    host.hidden = host.inert = !item;
    if (!item) { state.shown = null; window.AIWisePopup?.end(); return; }
    const box = state.box, block = wholeOf(item), parts = partsOf(block), differing = parts.filter(part => part.scope === 'bachelor').length, common = parts.length - differing;
    state.range = null;
    // Redrawn for the same block, the window stays where the author has scrolled it.
    const stay = state.shown === block && !state.jump ? scroller(box).scrollTop : null;
    box.innerHTML = '<div class="head" tabindex="0" role="group" aria-label="Move edit window with arrow keys" title="Drag to move"><span class="kind">' + escape(block.role === 'Block' ? clip(block.name, 44) : item.kind.name) + '</span>'
      + (common && !practice ? '<span class="tag is-common' + (differing ? ' has-more' : '') + '">Common</span>' : '')
      + (differing ? '<span class="tag is-bachelor">' + (common ? differing + (differing === 1 ? ' differs' : ' differ') + ' by bachelor' : 'Differs by bachelor') + '</span>' : '')
      + '<button type="button" class="close" data-close aria-label="Close">×</button></div>'
      + '<div class="body">' + parts.map(partHtml).join('') + '<p class="foot">' + (practice ? '' : escape(reach(parts))) + (practice ? 'Practice only. Changes disappear when you leave.' : window.AIWisePopup ? ' Text types and styles stay in this browser.' : window.AIWiseWording ? ' Typing stays in browser recovery. Use Text variations to save for the team.' : window.AIWiseWorkspaceRecovery ? ' Typing stays in browser recovery.' : ' Preview only: nothing is saved.') + '</p></div>'
      + '<div class="styles" data-styles>' + stylesHtml(item) + '</div>';
    box.querySelectorAll('[data-paragraph]').forEach(field => window.AIWiseParagraph.mount(field, items()[field.dataset.item]));
    box.querySelectorAll('textarea').forEach(field => {
      const part = items()[field.dataset.item];
      if (part.example) field.value = part.words?.[field.dataset.word] ?? part.example[field.dataset.word].value;
      fit(field);
    });
    const section = box.querySelector('[data-part="' + item.index + '"]');
    section.setAttribute('data-current', '');
    state.shown = block; state.jump = false;
    window.AIWisePopup?.mount(block, parts);
    window.AIWiseKeys?.enter(item);
    place();
    // The window starts at the part that was opened, just below its own title bar.
    const pane = scroller(box);
    pane.scrollTop = stay ?? pane.scrollTop + section.getBoundingClientRect().top - box.querySelector('.head').getBoundingClientRect().bottom - 6;
  }
  // The cursor has moved to another part of the block: that part is now the chosen one.
  function current(index) {
    state.selected = index;
    const item = picked(), box = state.box;
    box.querySelectorAll('[data-part]').forEach(section => section.toggleAttribute('data-current', Number(section.dataset.part) === index));
    box.querySelector('[data-styles]').innerHTML = stylesHtml(item);
    bar(); paint(); emit('select');
  }
  function place() {
    const {host, box, windowPosition} = state;
    if (!host || host.hidden) return;
    const viewport = host.ownerDocument.documentElement;
    const margin = 8;
    box.style.maxWidth = Math.max(0, viewport.clientWidth - 2 * margin) + 'px';
    const freeX = viewport.clientWidth - box.offsetWidth;
    const clamp = (value, free) => Math.max(margin, Math.min(value, free - margin));
    const centred = clamp(windowPosition?.x ?? freeX / 2, freeX);
    // The lab's floating controls lie over the page. Until the author moves the window
    // it keeps clear of them: it takes the room above or below them, whichever they leave.
    let top = 0, bottom = viewport.clientHeight, left = 0, right = viewport.clientWidth;
    const pane = !windowPosition && docked();
    box.style.maxHeight = Math.max(0, viewport.clientHeight - 2 * margin) + 'px';
    if (pane && pane.right > centred && pane.left < centred + box.offsetWidth) {
      // Lying flat it leaves room above or below; standing upright, to one side.
      if (pane.upright) { if (pane.left + pane.right > viewport.clientWidth) right = pane.left; else left = pane.right; }
      else if (pane.top + pane.bottom > viewport.clientHeight) bottom = pane.top; else top = pane.bottom;
      if (right - left < 340) { left = 0; right = viewport.clientWidth; }
      if (bottom - top >= 260) box.style.maxHeight = bottom - top - 2 * margin + 'px'; else { top = 0; bottom = viewport.clientHeight; }
      box.style.maxWidth = Math.max(0, right - left - 2 * margin) + 'px';
    }
    const x = windowPosition ? clamp(windowPosition.x, viewport.clientWidth - box.offsetWidth) : left + clamp((right - left - box.offsetWidth) / 2, right - left - box.offsetWidth);
    const freeY = bottom - top - box.offsetHeight;
    const y = top + clamp(windowPosition?.y ?? freeY / 2, freeY);
    host.style.left = x + 'px';
    host.style.top = y + 'px';
  }
  const focusWindow = () => (state.box.querySelector('[data-current] textarea, [data-current] [data-paragraph], [data-current] [data-bachelor]') || state.box.querySelector('[data-close]'))?.focus({preventScroll: true});
  function select(index, editing = false) {
    state.container=null; state.selected = index; state.editing = editing; if (!editing) state.choosing = false;
    state.jump = editing;
    render(); state.later?.();
    if (editing) focusWindow();
    emit('select');
  }
  function requestClose() {
    if (!window.AIWisePopup?.confirmClose()) close();
  }
  function close(restoreFocus = true) {
    const returnTo = picked()?.node, wasEditing = state.editing;
    state.container=null; state.selected = null; state.editing = false; state.choosing = false;
    render(); state.later?.(); emit('select');
    if (restoreFocus && wasEditing && returnTo?.isConnected) returnTo.focus({preventScroll: true});
  }
  /* Read and edit are two modes of the same page (decision 1). Reading leaves the
     page as a student has it. Switching edit on brings the tools bar in above the
     page and makes every part of the page something that can be chosen. */
  function setMode(mode) {
    state.mode = mode === 'edit' ? 'edit' : 'read';
    if (state.mode === 'read') { state.container=null; state.selected = null; state.editing = false; state.choosing = false; state.hover = null; }
    modeSwitch.setAttribute('aria-checked', String(state.mode === 'edit'));
    document.body.dataset.mode = state.mode;
    if (state.model) {
      state.model.node.ownerDocument.documentElement.toggleAttribute('data-lab-edit', state.mode === 'edit');
      // Parts can be reached with the keyboard only while editing; a reader tabs through the page as it is.
      for (const item of items()) {
        if (state.mode === 'edit') { if (item.node.tabIndex < 0) { item.node.tabIndex = 0; item.tabbed = true; } }
        else if (item.tabbed) { item.node.removeAttribute('tabindex'); item.tabbed = false; }
      }
    }
    render(); state.later?.(); emit('mode');
  }
  const bookmarked = place => state.bookmarks.some(mark => mark.chapter === place.chapter && mark.item === place.item && mark.section === place.section);
  // A bookmark is a place to come back to: a part, or a section when no part is named. Held in memory for this visit.
  function bookmark(place) {
    if (bookmarked(place)) state.bookmarks = state.bookmarks.filter(mark => !(mark.chapter === place.chapter && mark.item === place.item && mark.section === place.section));
    else state.bookmarks.push(place);
    render(); emit('bookmarks');
  }
  // Everything that depends on the mode and on what is chosen: the marks, the window and the tools bar above the page.
  function render() {
    bar();
    if (!state.model) return;
    paint(); popup();
  }
  function bar() {
    historyControls();
    const item = picked();
    tools.hidden = state.mode !== 'edit' || (!!pad && !item);
    // One short row: what can be done with the chosen part. What it is and who sees it ("Title · Common") and where it is
    // ("in C2 › …") stood above it until the owner took both out on 2026-12-10: the page marks the part, and the window says who sees it.
    // They are still said to someone who cannot see the marks, as the name of the tools.
    tools.setAttribute('aria-label', item ? 'Selected part: ' + item.kind.name + (practice ? '' : ', ' + (item.scope === 'common' ? 'Common' : 'Differs by bachelor · showing ' + bachelor().name)) : 'Editing tools');
    const variations = window.AIWiseWording?.reason, why = item && variations ? variations() : '';
    tools.innerHTML = (item ? '<span class="lab-acts' + (variations ? ' has-variations' : '') + '"><button type="button" data-edit>Edit<span class="lab-long"> selected part</span></button>'
      // Adding, moving and taking out are in a panel of their own (actions.js), opened from here.
      + (more() ? '<button type="button" data-actions aria-expanded="' + !!more().open + '" aria-controls="lab-actions">Actions</button>' : '')
      + (variations && !pad ? '<button type="button" data-variations' + (why ? ' disabled' : '') + ' title="' + escape(why || 'Compare and save wording for this text') + '">Text variations</button>' : '')
      + (pad ? '</span>' : '<button type="button" data-bookmark aria-pressed="' + bookmarked(placeOf(item)) + '">Bookmark</button></span>')
      : pad ? '' : '<span class="lab-hint">' + (state.model ? 'Click a part to select it. Double-click to edit.' : 'Waiting for the page.') + '</span>');
    pad?.controls(tools,item,why);
    fitCourse();
  }
  tools.addEventListener('click', event => {
    const item = picked(); if (!item) return;
    if (event.target.closest('[data-edit]')) select(state.selected, true);
    else if (event.target.closest('[data-variations]')) window.AIWiseWording.open();
    else if (event.target.closest('[data-bookmark]')) { bookmark(placeOf(item)); tools.querySelector('[data-bookmark]')?.focus(); }
  });
  modeSwitch.addEventListener('click', () => setMode(state.mode === 'edit' ? 'read' : 'edit'));
  /* The floating controls (owner, 2026-12-10: not a bar across the top but something
     that floats and can be moved). They start at the foot of the screen, in the
     middle. Dragging the grip, or any empty part of the pane, moves them; so do the
     arrow keys on the grip; a double-click on the grip puts them back. Let go, they
     rest at the nearest edge (see GAP below). Where they are
     is kept as the distance from the nearer side and from the nearer of top and bottom,
     so the pane grows away from those edges when the tools come in. Kept for this visit
     only: the lab stores nothing. On a narrow screen there is no pane (group-view.css). */
  const dock = $('#lab-dock'), grip = $('#lab-grip'), floating = () => !!dock && getComputedStyle(dock).position === 'fixed';
  const tab = $('#lab-tab');
  let docking = null, hold = null, upright = false, size = null, glass = null, slide = null, away = null;
  /* Always at an edge (owner, 2026-12-10: "가장 가까운 변 포맷으로 … 항상 가장자리에
     있도록"). The pane is free only while it is held. Let go, it goes to the edge its
     grip is nearest to, the same division of the screen that decides its shape: lying
     flat it rests at the top or the bottom, upright at the left or the right, GAP from
     that edge, and keeps its place along it. The top edge is the foot of the banner. */
  const GAP = 12, roof = () => $('.lab-banner')?.getBoundingClientRect().bottom || 0;
  /* By the side of the screen the pane stands upright (owner: "옆쪽으로 가면 세로로
     배치"). The side is where the left or right edge is nearer than the top or bottom:
     the screen divided by its nearest edge, which the owner chose of three ways to
     divide it. The point judged is the grip, at the top of the pane in the middle, so a
     pane whose middle is in the middle of the screen lies flat wherever it is held.
     It has to be 24px nearer before the pane turns, so it does not flicker on the line.
     The turn is drawn frame by frame at the screen's own rate (owner: "프레임수를
     높여서 부드럽게"): every control slides from its old place to its new one, the pane
     slides to where it now belongs, and the glass changes size under them, all over
     the same time and with the same easing. Nothing moves where the system asks for
     less motion. */
  const TURN = pad ? {duration: 360, easing: 'cubic-bezier(.32,0,.18,1)'} : {duration: 380, easing: 'cubic-bezier(.3,.7,.1,1)'}, calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sideways = (x, y) => {
    x = Math.max(0, Math.min(x, innerWidth)); y = Math.max(0, Math.min(y, innerHeight));
    return Math.min(x, innerWidth - x) < Math.min(y, innerHeight - y) + (upright ? 24 : -24);
  };
  // Where the pane is, in the page's own frame of reference, for the window to keep clear of it.
  function docked() {
    if (!floating() || away) return null;
    const pane = size?.at || dock.getBoundingClientRect(), page = frame.getBoundingClientRect();
    return {left: pane.left - page.left, right: pane.right - page.left, top: pane.top - page.top, bottom: pane.bottom - page.top, upright};
  }
  let pinned=false;
  function attach(on) {
    if (!pad || pinned===on) return;
    pinned=on;
    pad.joined(on);
    docking=null;
  }
  function togglePin(){
    const from=dock.getBoundingClientRect();
    const stand=upright;
    turn(false,()=>{ attach(!pinned); moor(); });
    if(!calm() && !stand){
      slide?.cancel();
      slide=dock.animate([{transform:'translate('+(from.left-size.at.left)+'px,'+(from.top-size.at.top)+'px)'},{transform:'none'}],
        {duration:460,easing:TURN.easing});
    }
  }
  function moor() {
    if (!dock) return;
    if (!floating()) { dock.style.left = dock.style.top = dock.style.bottom = ''; size = null; if (away) { away = null; dock.classList.remove('is-away'); dock.inert = false; tab.hidden = true; } return; }
    const anchor=pad?.anchor(pinned,upright,docking);
    const width = dock.offsetWidth, height = dock.offsetHeight, edge = 8, within = (value, most) => Math.max(edge, Math.min(value, most - edge));
    // Has the pane changed size (it turned, or the tools came or went)? Then it and its glass are drawn from where they are now to where they belong.
    const grew = size && !away && (Math.abs(width - size.width) > 1 || Math.abs(height - size.height) > 1) && !calm();
    let was, glassWas;
    if (grew) {
      was = dock.getBoundingClientRect();
      const now = glass?.playState === 'running' && getComputedStyle(dock, '::before');
      glassWas = now ? [parseFloat(now.width), parseFloat(now.height)] : [size.width, size.height];
      slide?.cancel(); glass?.cancel();
    }
    const top = anchor?.top ?? docking?.top ?? innerHeight - (docking?.bottom ?? GAP) - height;
    const across = anchor ? anchor.left : !docking ? (innerWidth - width) / 2 : docking.left ?? innerWidth - docking.right - width;
    // Held upright, it can be pushed out over a side until only a strip of it is left on the screen.
    const left = loose() ? Math.max(40 - width, Math.min(across, innerWidth - 40)) : within(across, innerWidth - width), down = pinned ? Math.max(0,top) : within(top, innerHeight - height);
    dock.style.left = left + 'px'; dock.style.top = down + 'px'; dock.style.bottom = 'auto';
    // Where it belongs, not where it is drawn on the way there: the window and the panel are placed by this.
    size = {width, height, at: {left, top: down, right: left + width, bottom: down + height, upright}};
    place(); emit('dock');
    if (grew) {
      const centeredResize=pad && !upright && !hold && Math.abs(was.top-down)<1;
      if(!centeredResize)slide = dock.animate([{transform: 'translate(' + (was.left - left) + 'px,' + (was.top - down) + 'px)'}, {transform: 'none'}], TURN);
      glass = dock.animate([{left:(centeredResize?(width-glassWas[0])/2:0)+'px',width: glassWas[0] + 'px', height: glassWas[1] + 'px'}, {left:'0px',width: width + 'px', height: height + 'px'}], {...TURN, pseudoElement: '::before'});
    }
  }
  /* Put away (owner: like the mini player of a phone that slips off the side of the
     screen and hides). An upright pane held by the pointer can be pushed out over the
     side it stands by. Let go with more than a third of it off the screen, it slides
     away and a tab is left at that edge, at its height; with less, it comes back. The
     tab brings it out again: a click, or a pull inwards; dragged up or down it moves
     along the edge and the pane will come out there. With the keys: pushing on against
     the side puts it away, and the tab takes the focus. Away, the controls cannot be
     used and the window and panel no longer make room for them. */
  const loose = () => !!hold && upright && !!tab;
  const beyond = side => side === 'left' ? -size.at.right - 24 : innerWidth - size.at.left + 24;
  function tuck(side, from = size.at.left) {
    const focused = dock.contains(document.activeElement);
    settle(Math.max(GAP, Math.min(from, innerWidth - size.width - GAP)), size.at.top);
    away = side; dock.classList.add('is-away'); dock.inert = true;
    tab.dataset.side = side; tab.hidden = false;
    tab.style.top = Math.max(8, Math.min(size.at.top + 16, innerHeight - tab.offsetHeight - 8)) + 'px';
    if (focused) tab.focus({preventScroll: true});
    if (!calm()) dock.animate([{visibility: 'visible', opacity: 1, transform: 'translateX(' + (from - size.at.left) + 'px)'}, {visibility: 'visible', opacity: 0, transform: 'translateX(' + beyond(side) + 'px)'}], {duration: pad?360:300, easing: 'cubic-bezier(.4,0,.9,.5)'});
    place(); emit('dock');
  }
  function untuck() {
    if (!away) return;
    const from = beyond(away);
    away = null; dock.classList.remove('is-away'); dock.inert = false; tab.hidden = true;
    if (!calm()) dock.animate([{opacity: 0, transform: 'translateX(' + from + 'px)'}, {opacity: 1, transform: 'none'}], TURN);
    place(); emit('dock');
  }
  // Left where it is put: the nearer edge is the one it keeps its distance from.
  function settle(left, top) {
    const width = dock.offsetWidth, height = dock.offsetHeight;
    left = loose() ? Math.max(40 - width, Math.min(left, innerWidth - 40)) : Math.max(8, Math.min(left, innerWidth - width - 8)); top = Math.max(8, Math.min(top, innerHeight - height - 8));
    const fromRight = (!pad || upright) && left + width / 2 > innerWidth / 2;
    const fromBottom = (!pad || !upright) && top + height / 2 > innerHeight / 2;
    docking = {...(fromRight ? {right: innerWidth - left - width} : {left}),
      ...(fromBottom ? {bottom: innerHeight - top - height} : {top})};
    moor();
  }
  // To its edge. Drawn from where it is now to where it rests, unless it is to be there at once.
  function rest(atOnce) {
    if (!floating() || !size || away) return;
    const was = dock.getBoundingClientRect(), [dx, dy] = handle(), x = size.at.left + dx, y = size.at.top + dy, top = roof();
    if (pad && !upright && y-top<=innerHeight-y) { attach(true); moor(); }
    else if (pad && !upright) { docking=null; moor(); }
    else if (upright) settle(x > innerWidth / 2 ? innerWidth - size.width - GAP : GAP, size.at.top);
    else settle(size.at.left, y - top > innerHeight - y ? innerHeight - size.height - GAP : top + GAP);
    if (atOnce || calm() || (Math.abs(was.left - size.at.left) < 1 && Math.abs(was.top - size.at.top) < 1)) return;
    slide?.cancel();
    slide = dock.animate([{transform: 'translate(' + (was.left - size.at.left) + 'px,' + (was.top - size.at.top) + 'px)'}, {transform: 'none'}], {duration: pad?360:320, easing: TURN.easing});
  }
  // The pane lies flat or stands upright. Each control is measured before and after, against the pane, and slides the difference.
  function turn(stand, put) {
    if (stand === upright || !floating()) { put(); return; }
    const parts = [...dock.querySelectorAll('.lab-grip, .lab-bar > *, .lab-tools button, .lab-hint')], against = node => { const a = node.getBoundingClientRect(), b = dock.getBoundingClientRect(); return a.width ? [a.left - b.left, a.top - b.top] : null; };
    const from = parts.map(against);
    for (const part of parts) part.getAnimations().forEach(running => running.cancel());
    upright = stand; dock.classList.toggle('is-upright', stand);
    put();
    if (calm()) return;
    parts.forEach((part, index) => {
      const to = against(part);
      if (from[index] && to) part.animate([{transform: 'translate(' + (from[index][0] - to[0]) + 'px,' + (from[index][1] - to[1]) + 'px)'}, {transform: 'none'}], TURN);
    });
  }
  // Where the grip is in the pane as it is laid out now, whatever is still sliding.
  const handle = () => [grip.offsetLeft + grip.offsetWidth / 2, grip.offsetTop + grip.offsetHeight / 2];
  // The grip is to be at this point of the screen: the pane turns if that is by a side, and goes there.
  // The point asked for is remembered even where the flat pane is too wide to reach it, so the arrow keys can push on to the side.
  let aim = null;
  function carry(x, y) { aim = [Math.max(0, Math.min(x, innerWidth)), Math.max(0, Math.min(y, innerHeight))]; turn(sideways(x, y), () => { const [dx, dy] = handle(); settle(x - dx, y - dy); }); }
  if (dock) {
    const resizeDock = onResize(moor);
    pad?.mount(togglePin,resizeDock);
    dock.addEventListener('pointerdown', event => {
      if (pad && event.target!==grip) return;
      if (!floating() || !event.isPrimary || event.button !== 0) return;
      if (event.target !== grip && event.target.closest('button, select, label, input, a, #block-key')) return;
      const [dx, dy] = handle();
      hold = {id: event.pointerId, x:event.clientX,y:event.clientY, dx: event.clientX - size.at.left - dx, dy: event.clientY - size.at.top - dy};
      dock.setPointerCapture(event.pointerId); dock.classList.add('is-moving');
    });
    dock.addEventListener('pointermove', event => { if (hold?.id !== event.pointerId) return;
      if(pad && !hold.moved && Math.hypot(event.clientX-hold.x,event.clientY-hold.y)<4)return;
      hold.moved=true;
      if(pinned)attach(false);
      carry(event.clientX - hold.dx, event.clientY - hold.dy); });
    dock.addEventListener('lostpointercapture', event => {
      if (hold?.id !== event.pointerId) return;
      const moved=hold.moved, pushed = loose() && size.at; hold = null; aim = null; dock.classList.remove('is-moving');
      if(pad && !moved)return;
      // Let go over a side: away if more than a third of it is off the screen, back inside if less.
      const out = pushed ? Math.max(8 - pushed.left, pushed.right - innerWidth + 8) : 0;
      if (out > size.width / 3) tuck(pushed.left < 8 ? 'left' : 'right', pushed.left);
      else rest();
    });
    // While the pane holds the pointer the double-click is reported on the pane, so the grip is found by where the pointer is.
    dock.addEventListener('dblclick', event => { if (document.elementFromPoint(event.clientX, event.clientY) === grip) { if(pad)return togglePin(); aim = null; turn(false, () => { docking = null; moor(); }); } });
    grip.addEventListener('keydown', event => {
      if(pad && ['Enter',' '].includes(event.key)){event.preventDefault();togglePin();return}
      if(pad && pinned && (event.key==='ArrowUp'||event.key==='ArrowDown')){
        event.preventDefault();
        if(event.key==='ArrowDown')togglePin();
        return;
      }
      if(pad && event.key.startsWith('Arrow') && pinned)attach(false);
      const step = {ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16]}[event.key];
      if (!step || !floating()) return;
      event.preventDefault();
      const [dx, dy] = handle(), now = [size.at.left + dx, size.at.top + dy];
      // Across its edge: away from it, the pane goes to the edge opposite; on against a side, an upright pane is put away.
      if (step[upright ? 0 : 1]) {
        const far = upright ? (now[0] > innerWidth / 2 ? 1 : -1) : (now[1] - roof() > innerHeight - now[1] ? 1 : -1), push = Math.sign(step[upright ? 0 : 1]);
        aim = null;
        if (pad && !upright) { if(push<0)togglePin(); else rest(); return; }
        if (push !== far) { const was = dock.getBoundingClientRect(); if (upright) settle(far > 0 ? GAP : innerWidth - size.width - GAP, size.at.top); else settle(size.at.left, far > 0 ? roof() + GAP : innerHeight - size.height - GAP); if (!calm()) { slide?.cancel(); slide = dock.animate([{transform: 'translate(' + (was.left - size.at.left) + 'px,' + (was.top - size.at.top) + 'px)'}, {transform: 'none'}], TURN); } }
        else if (upright && tab) tuck(far > 0 ? 'right' : 'left');
        return;
      }
      // Along its edge. Pushing on past the corner goes on from the point asked for, so the pane turns onto the next edge.
      const from = now.map((at, axis) => aim && step[axis] && Math.sign(aim[axis] - at) === Math.sign(step[axis]) ? aim[axis] : at);
      const asked = [from[0] + step[0], from[1] + step[1]];
      carry(asked[0], asked[1]); rest(true); aim = asked;
    });
    if (tab) {
      let pull = null;
      tab.addEventListener('click', () => { if (pull?.moved) return; untuck(); grip.focus({preventScroll: true}); });
      tab.addEventListener('pointerdown', event => {
        if (!event.isPrimary || event.button !== 0) return;
        pull = {id: event.pointerId, x: event.clientX, y: event.clientY, top: parseFloat(tab.style.top) || tab.offsetTop, moved: false};
        tab.setPointerCapture(event.pointerId);
      });
      tab.addEventListener('pointermove', event => {
        if (pull?.id !== event.pointerId || !away) return;
        const inwards = (away === 'left' ? 1 : -1) * (event.clientX - pull.x), down = event.clientY - pull.y;
        if (inwards > 32) { pull = null; tab.releasePointerCapture(event.pointerId); untuck(); return; }
        if (Math.abs(down) > 4) pull.moved = true;
        if (!pull.moved) return;
        const top = Math.max(8, Math.min(pull.top + down, innerHeight - tab.offsetHeight - 8));
        tab.style.top = top + 'px';
        // The pane will come out level with the tab.
        docking = {[away]: GAP, top: top - 16}; moor();
      });
      // The click that ends a drag comes right after the pointer is let go; only then is the drag forgotten.
      tab.addEventListener('lostpointercapture', () => setTimeout(() => { pull = null; }));
    }
    new ResizeObserver(resizeDock).observe(dock);
    const banner = $('.lab-banner');
    if (banner) new ResizeObserver(() => {
      if (!pad && docking?.top !== undefined && !upright && !hold) docking.top = roof() + GAP;
      resizeDock();
    }).observe(banner);
    addEventListener('resize', () => { aim = null; moor(); });
    moor();
  }
  // Escape closes the window from the lab's own controls too, not only from inside the page.
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && state.editing && !document.querySelector('dialog[open], .editor-pop:popover-open')) { event.preventDefault(); requestClose(); } });
  // The frame can also move by itself: a reader may follow the page's own links. The lab follows, and keeps the course fixed.
  frame.addEventListener('load', () => {
    let where;
    try { where = frame.contentWindow.location; if (!frame.contentDocument?.body?.childElementCount) return; }
    catch { state.model = null; say('The frame left the module pages. Open the Map to choose a page.', true); render(); emit('page'); return; }
    if (practice) { if (where.href === 'about:srcdoc') analyse(); return; }
    const file = where.pathname.split('/').pop(), chapter = Object.keys(G.PAGES).find(id => G.PAGES[id].file === file), query = new URLSearchParams(where.search);
    if (!chapter) { state.model = null; say('This page is outside Home and C1 to C3. Open the Map to choose a page.', true); render(); emit('page'); return; }
    const pinned = query.get('fixed') === '1' && query.get('lang') === state.language && query.get('course') === courseId(course());
    if (chapter !== state.chapter) { state.chapter = chapter; if (where.hash) state.target = {section: where.hash.slice(1)}; }
    if (!pinned && !state.repinned) { state.repinned = true; load(); return; }
    state.repinned = false; analyse();
  });
  // A part or a block added in this visit joins the model, so it can be chosen, typed and styled like any other.
  function adopt(item, piece) {
    const model = state.model;
    Object.assign(item, {piece, scope: 'common', base: {kind: item.kind, keys: [...item.keys], values: [...item.values]}, index: model.items.length, source: format(item.node, frame.contentWindow)});
    model.items.push(item); model.all.push(item); piece.items.push(item);
    item.node.setAttribute('data-lab-item', item.index);
    if (state.mode === 'edit' && item.node.tabIndex < 0) { item.node.tabIndex = 0; item.tabbed = true; }
    return item;
  }
  function adoptPiece(piece) { piece.section = state.model.sections.find(section => section.node.contains(piece.node)) || null; state.model.pieces.push(piece); return piece; }
  // What actions.js needs from the hub.
  const hub = {layoutDraft: true, syncPageHistory() { history.current=snapshot(); }, dock: () => floating() && size && !away ? size.at : null, items, picked, words, edge, record, adopt, adoptPiece, wholeOf, partsOf, originalWords, whoOf, placeOf, select, close, preview, say, emit,
    // Preserve history from before the popup, including a pending Redo.
    popupCheckpoint() {
      flushHistory();
      const count = history.past.length, future = history.future.slice();
      return () => {
        history.pending = null;
        history.past.length = count; history.future = future;
        history.current = snapshot();
        history.restoring = true; emit('edits'); history.restoring = false;
        historyControls();
      };
    },
    // Stage 3. A decision on a proposal is not a step of the author's own history: Undo does not cross it.
    forget() { flushHistory(); history.past = []; history.future = []; history.current = snapshot(); historyControls(); },
    // Reads the page again where it stands, so the list is replayed.
    reload() { state.target = picked() ? {item: key(picked())} : {section: state.section, top: frame.contentWindow.scrollY}; load(); },
    format: node => format(node, frame.contentWindow), refresh() { render(); state.later?.(); },
    // Lets a click the lab makes on the page's own tabs pass without choosing a part.
    quietly(run) { state.revealing = true; try { run(); } finally { state.revealing = false; } }};
  window.AIWiseLab = {state, G, escape, clip, go, setMode, bookmark, bookmarked, bachelor, course, hub, changes, undo,
    on(type, listener) { (listeners[type] ||= []).push(listener); },
    // The place being read, for a bookmark made without a part.
    here() { const section = state.model?.sections.find(s => s.id === state.section); return section ? {chapter: state.chapter, section: section.id, label: section.title, where: G.PAGES[state.chapter].label, scope: 'section'} : null; },
    // Turns the bachelor marks on or off: every part that differs by bachelor carries a tint.
    showAudience(on) { state.audience = !!on; paint(); },
    // Puts back everything typed or styled in this visit.
    undoAll() { state.ops = []; state.scopes.clear(); state.target = picked() ? {item: key(picked())} : {section: state.section}; emit('edits'); load(); }};
  // Optional recovery host. The Lab itself still has no persistence.
  window.AIWiseLab.session = {
    capture() {
      const visits = [...languageVisits].map(([language, visit]) => [language, {ops: visit.ops, scopes: [...visit.scopes], bookmarks: visit.bookmarks}]);
      const current = {ops: state.ops, scopes: [...state.scopes], bookmarks: state.bookmarks};
      return structuredClone({chapter: state.chapter, course: state.course, language: state.language, made: state.made,
        visits: [...visits.filter(([language]) => language !== state.language), [state.language, current]], options: window.AIWiseLab.options?.capture() || []});
    },
    // With keep, the restore is one more step of the author's history: Undo goes back over it (Practice Mode).
    restore(saved, keep) {
      if (keep) flushHistory();
      const step = keep && {past: history.past, before: history.current, place: {chapter: state.chapter, course: state.course, section: state.section, top: frame.contentWindow.scrollY}};
      for (const [language, visit] of saved.visits) languageVisits.set(language, {...visit, scopes: new Map(visit.scopes),
        past: [], future: [], current: {ops: structuredClone(visit.ops), scopes: structuredClone(visit.scopes)}});
      state.language = saved.language; state.chapter = saved.chapter; state.course = saved.course; state.made = saved.made;
      const visit = languageVisits.get(state.language);
      state.ops = visit.ops; state.scopes = visit.scopes; state.bookmarks = visit.bookmarks;
      history.past = []; history.future = []; history.current = snapshot();
      if (step) history.past = [...step.past, {before: step.before, after: history.current, place: step.place}];
      window.AIWiseLab.options?.restore(saved.options);
    }
  };
  const inputs = practice ? Promise.resolve(practice.inputs)
    : Promise.all([json('../common/courses/registry.json'), json('../pipelines/orientation-schema.json')]);
  inputs.then(async ([registry, schema]) => {
    state.registry = registry; state.schema = schema;
    // Practice waits too: a sample read before actions.js arrives has no page copy, and no card can be added (2026-12-21).
    if ((window.AIWiseWorkspaceRecovery || practice) && document.readyState === 'loading') await new Promise(resolve => document.addEventListener('DOMContentLoaded', resolve, {once: true}));
    await window.AIWiseWorkspaceRecovery?.start(window.AIWiseLab);
    // A course or chapter shortcut changes the view once, after restoring all
    // language visits. Ordinary reloads and imported copies resume as before.
    if (window.AIWiseWorkspaceRecovery && params.get('launch') === '1' && !modeSwitch.disabled) {
      const requested = params.get('course');
      if (requested && !registry.courses.some(c => courseId(c) === requested)) {
        // The shortcut is not followed, so no other course is edited by mistake: the view that was open before
        // comes back in Read mode with the reason, and the course menu still works. The address keeps the
        // shortcut, so a reload tries again once the course is deployed.
        state.mode = 'read';
        const note = () => { listeners.page.splice(listeners.page.indexOf(note), 1); say('The course you opened is not available yet. Showing the last view in Read mode. Reload after deployment, or choose another course.', true); };
        (listeners.page ||= []).push(note);
      } else {
        if (requested) state.course = requested;
        if (Object.hasOwn(G.PAGES, params.get('page'))) state.chapter = params.get('page');
        if (['en','nl'].includes(params.get('lang'))) switchLanguage(params.get('lang'));
        const address = new URL(location.href);
        address.searchParams.delete('launch');
        window.history.replaceState(null, '', address);
      }
    }
    courseSelect.innerHTML = registry.bachelors.map(b => [['en', 'English'], ['nl', 'Nederlands']].map(([locale, name]) => '<optgroup label="' + escape(b.name + ' · ' + name) + '">' + registry.courses.filter(c => c.bachelor === b.id).map(c => '<option value="' + escape(courseId(c) + (locale === 'nl' ? '|nl' : '')) + '">' + escape(c.short_name + ' · ' + locale.toUpperCase()) + '</option>').join('') + '</optgroup>').join('')).join('');
    state.course = courseId(course()); courseSelect.value = courseChoice();
    courseSelect.setAttribute('aria-label', 'Course and language');
    courseSelect.addEventListener('change', () => {
      const [chosen, locale = 'en'] = courseSelect.value.split('|');
      const changed = locale !== state.language;
      state.target = !changed && picked() ? {item: key(picked())} : {section: state.section};
      switchLanguage(locale); state.course = chosen;
      const address = new URL(location.href); address.searchParams.set('lang', state.language); address.searchParams.set('course', chosen);
      window.history.replaceState(null, '', address);
      load();
    });
    setMode(state.mode); load();
  }).catch(error => say(error.message, true));
})();
