/* Prototype only. Stage 3 of the lab: working together (decisions 3 and 6 to 10 of
   docs/workspace-remodel-direction.md). There is no server and nobody else is here.
   Three sample colleagues are made up in this file, each named as a sample wherever
   they show. Everything is held in memory and is gone on reload.

   What it shows:
   - My draft (decision 6): what the author changed in this visit (the hub's list of
     operations), per block, seen only by the author until it is proposed.
   - Proposals (decision 7): the draft of one block, submitted. Several can stand side
     by side on one block; an administrator applies one or dismisses them.
   - Visibility without reloading (decision 8): "Play a moment" lets a sample colleague
     move and a new proposal arrive while the page stays as it is.
   - Presence (decision 9): the block a colleague has open carries a tint and their
     name, on the page and on the Map. It does not lock.
   - Two roles (decision 10): "Viewing as" switches between team member and
     administrator, to try both. In the Workspace a person has one role.
   The Map (contents.js) and the Side menu (side-area.js) ask this file what to show.
   "One component" is the block here, as in the editing window; that is still an open
   point. See docs/lab-build-plan.md, stage 3. */
(() => {
  'use strict';
  const lab = window.AIWiseLab, {state, G, escape, clip, hub} = lab;
  const PEOPLE = {me: {name: 'You'}, mila: {name: 'Mila', sample: true}, jonas: {name: 'Jonas', sample: true}, noor: {name: 'Noor', sample: true}};
  const nameOf = who => PEOPLE[who].name, possessive = who => who === 'me' ? 'Your' : nameOf(who) + '’s';
  /* The sample colleagues' proposals. Each names a block and what it would change
     there. The wording is made when the page is read: in English, on the block it
     was written for, a rewrite written here (`written`, by kind of part); otherwise
     the wording the page has with its last sentences left out (`drop`), so that it
     also works in Dutch and on content that has changed. */
  const SEEDS = [
    {by: 'mila', chapter: 'c2', block: 'c2.block-19', section: 'section-2', label: 'Perception', kinds: ['body'], drop: 1,
      written: {body: 'Humans perceive the world through five senses at once and experience it as one coherent whole. Standing next to an elephant, you see how big it is, hear it move, smell it, and may even feel the ground tremble. GenAI has no senses of its own. A multimodal model can recognise an elephant in a photograph and describe it, but it does not experience how big, close, or impressive the animal is. For perception, humans have a clear advantage.'}},
    {by: 'jonas', chapter: 'c2', block: 'c2.block-19', section: 'section-2', label: 'Perception', kinds: ['title', 'body'], drop: 3,
      written: {title: 'Perception and the senses', body: 'Humans take in the world through five senses at once, as one experience. GenAI has no sensory experience of its own: a multimodal model can describe an elephant in a photograph, but it does not feel how big or close the animal is. Here humans clearly lead.'}},
    {by: 'noor', chapter: 'c3', block: 'c3.block-9', section: 'section-1', label: 'Clear Instruction', kinds: ['caution', 'body'], drop: 1}
  ];
  // What "Play a moment" brings, per page: one proposal arrives, and the colleague who is on that page moves on.
  const LATER = {
    c1: {by: 'noor', chapter: 'c1', block: 'c1.block-10', section: 'section-3', label: 'Brainstorming and idea generation', kinds: ['body'], drop: 1},
    c2: {by: 'noor', chapter: 'c2', block: 'c2.block-11', section: 'section-1', label: 'What this means for output', kinds: ['body']},
    c3: {by: 'mila', chapter: 'c3', block: 'c3.block-43', section: 'section-3', label: 'Human Accountability Checklist', kinds: ['list-item', 'note'],
      written: {'list-item': 'Are the core ideas and the judgments in this work my own, and not the AI’s?'}}
  };
  const HERE = {noor: {chapter: 'c1', block: 'c1.block-6', section: 'section-2', label: 'What is GenAI made of?'},
    mila: {chapter: 'c2', block: 'c2.block-20', section: 'section-2', label: 'Emotional processing'},
    jonas: {chapter: 'c3', block: 'c3.block-30', section: 'section-2', label: 'Read'}};
  const MOVES = {c1: ['noor', {chapter: 'c1', block: 'c1.block-11', section: 'section-3', label: 'Structuring and outlining'}],
    c2: ['mila', {chapter: 'c2', block: 'c2.block-24', section: 'section-2', label: 'Short term storage'}],
    c3: ['jonas', {chapter: 'c3', block: 'c3.block-43', section: 'section-3', label: 'Human Accountability Checklist'}]};
  const team = {role: new URL(location.href).searchParams.get('role') === 'admin' ? 'admin' : 'member', proposals: [], presence: structuredClone(HERE), seeded: new Set(), played: new Set(), news: '', count: 0};
  const changed = () => { hub.emit('team'); draw(); paint(); };
  const admin = () => team.role === 'admin';

  // ---- Blocks, and which operations belong to which block -------------------------
  const model = () => state.model, pieces = () => model()?.pieces || [];
  const pieceOf = block => pieces().find(piece => piece.id === block) || null;
  const whereOf = (chapter, section) => G.PAGES[chapter].label + (section?.title ? ' · ' + section.title : '');
  // The block an identity belongs to. A larger thing (a card, a section) is named by the first part inside it.
  function blockOf(id, found) {
    const item = found.get(String(id).replace(/\^\d+$/, ''));
    return item ? hub.wholeOf(item).id : null;
  }
  // My draft for one block of the page shown: the operations that reach it, each cut down to the parts inside it.
  function draft(block) {
    if (!model()) return [];
    const found = new Map(hub.items().map(item => [item.id, item])), out = [];
    for (const op of state.ops) {
      if (op.chapter !== state.chapter) continue;
      const targets = op.targets.filter(id => blockOf(id, found) === block);
      if (targets.length) out.push({...structuredClone(op), targets, places: Object.fromEntries(targets.map(id => [id, structuredClone(op.places[id])]))});
    }
    return out;
  }
  // Every block of the page shown that my draft reaches.
  function drafted() {
    if (!model()) return [];
    const found = new Map(hub.items().map(item => [item.id, item])), out = new Set();
    for (const op of state.ops) if (op.chapter === state.chapter) for (const id of op.targets) { const block = blockOf(id, found); if (block) out.add(block); }
    return [...out];
  }
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const here = proposal => proposal.language === state.language;
  const waiting = (chapter, block) => team.proposals.filter(p => here(p) && p.state === 'waiting' && (!chapter || p.chapter === chapter) && (!block || p.block === block));
  const mine = block => waiting(state.chapter, block).find(p => p.by === 'me') || null;
  // 'draft': changed and not proposed. 'changed': changed again since it was proposed. '': nothing of mine that is not already proposed.
  function draftState(block) {
    const ops = draft(block), sent = mine(block);
    return !ops.length ? '' : !sent ? 'draft' : same(ops, sent.ops) ? '' : 'changed';
  }

  // ---- The sample colleagues' proposals are made from the page as it is read -----
  const shorter = (text, drop = 1) => {
    const sentences = text.match(/[^.!?]+[.!?]+(\s|$)/g);
    if (sentences && sentences.length > 1) return sentences.slice(0, Math.max(1, sentences.length - drop)).join('').trim();
    const cut = Math.max(text.lastIndexOf(', '), text.lastIndexOf(' — '), text.lastIndexOf(' – '));
    return cut > 20 ? text.slice(0, cut).trim() + '.' : text;
  };
  // A part may be several runs of wording (plain, emphasised, plain). The longest run is the one rewritten; the others stay.
  function wordingFor(seed, piece) {
    const ops = [], plain = item => item.live?.length && !item.example && !ops.some(op => op.targets[0] === item.id);
    const reword = (item, kind) => {
      const was = item.values.map(value => value.trim()), now = [...was], at = was.indexOf([...was].sort((a, b) => b.length - a.length)[0]);
      now[at] = (state.language === 'en' && was.length === 1 && seed.written?.[kind]) || (kind === 'title' ? was[at] : shorter(was[at], seed.drop));
      return same(now, was) ? null : {type: 'words', chapter: seed.chapter, who: '', targets: [item.id], places: {[item.id]: hub.placeOf(item)}, words: now};
    };
    for (const kind of seed.kinds) {
      const item = piece.items.find(item => item.kind.id === kind && plain(item)), op = item && reword(item, kind);
      if (op) ops.push(op);
      if (ops.length && !seed.written) break;
    }
    // No part of the kinds asked for: the part with the most wording that can be made shorter.
    if (!ops.length) for (const item of piece.items.filter(plain).sort((a, b) => b.text.length - a.text.length)) { const op = reword(item, ''); if (op) { ops.push(op); break; } }
    return ops;
  }
  function add(seed) {
    const proposal = {id: 'p' + (++team.count), by: seed.by, language: state.language, chapter: seed.chapter, block: seed.block, section: seed.section, label: seed.label,
      where: whereOf(seed.chapter), state: 'waiting', ops: null, seed};
    team.proposals.push(proposal); return proposal;
  }
  // A proposal of a sample colleague gets its wording the first time its page is read. One that no longer has a place is let go.
  function prepare() {
    if (!team.seeded.has(state.language)) { team.seeded.add(state.language); SEEDS.forEach(add); }
    if (!model()) return;
    for (const proposal of team.proposals) {
      if (!here(proposal) || proposal.chapter !== state.chapter) continue;
      const piece = pieceOf(proposal.block);
      if (piece) { proposal.label = clip(piece.name || proposal.label, 44); proposal.section = piece.section?.id ?? ''; proposal.where = whereOf(proposal.chapter, piece.section); }
      if (proposal.ops || !proposal.seed) continue;
      proposal.ops = piece ? wordingFor(proposal.seed, piece) : [];
      if (!proposal.ops.length) proposal.state = 'gone';
    }
  }

  // ---- Proposing and deciding ---------------------------------------------------
  function propose(block) {
    const piece = pieceOf(block), ops = draft(block); if (!piece || !ops.length) return;
    const sent = mine(block);
    if (sent) sent.ops = ops;
    else team.proposals.push({id: 'p' + (++team.count), by: 'me', language: state.language, chapter: state.chapter, block, section: piece.section?.id ?? '', label: clip(piece.name || 'Block', 44),
      where: whereOf(state.chapter, piece.section), state: 'waiting', ops});
    team.news = sent ? 'You updated your proposal for “' + clip(piece.name, 40) + '”.' : 'You proposed your draft for “' + clip(piece.name, 40) + '”. The whole team can see it now.';
    changed();
  }
  /* An administrator applies one proposal or dismisses it; its author can withdraw it.
     Applied, its wording stands as the page's own for everyone (state.settled, replayed
     by the hub before the author's draft) and the other proposals waiting on the same
     block are closed as not chosen. If it was mine, what I drafted there is no longer a
     draft. A decision is not a step of my own history. */
  function decide(proposal, how) {
    if (proposal.state !== 'waiting') return;
    if (how === 'applied' && !admin()) return;
    if (how === 'dismissed' && !admin()) return;
    if (how === 'withdrawn' && proposal.by !== 'me') return;
    proposal.state = how;
    team.news = how === 'applied' ? possessive(proposal.by) + ' proposal for “' + proposal.label + '” was applied. Everyone sees it now.'
      : how === 'dismissed' ? possessive(proposal.by) + ' proposal for “' + proposal.label + '” was dismissed.' : 'You withdrew your proposal for “' + proposal.label + '”.';
    if (how !== 'applied') { changed(); return; }
    for (const other of waiting(proposal.chapter, proposal.block)) other.state = 'not chosen';
    state.settled.push(...structuredClone(proposal.ops).map(op => ({...op, settled: true, language: proposal.language})));
    if (proposal.by === 'me' && proposal.chapter === state.chapter && model()) {
      // What was applied leaves my draft: the same steps, and anything that added, moved or took out there (it would be done twice).
      const found = new Map(hub.items().map(item => [item.id, item])), sent = proposal.ops.map(op => JSON.stringify(op));
      for (const op of state.ops) {
        if (op.chapter !== state.chapter) continue;
        const inside = op.targets.filter(id => blockOf(id, found) === proposal.block); if (!inside.length) continue;
        const cut = {...op, targets: inside, places: Object.fromEntries(inside.map(id => [id, op.places[id]]))};
        if (sent.includes(JSON.stringify(cut)) || ['add', 'move', 'off'].includes(op.type)) op.targets = op.targets.filter(id => !inside.includes(id));
      }
      state.ops = state.ops.filter(op => op.targets.length);
      hub.emit('edits'); hub.forget();
    }
    changed();
    if (proposal.chapter === state.chapter) hub.reload();
  }
  // "Play a moment": the colleague on this page moves to another block and a proposal arrives. Nothing is reloaded.
  function play() {
    const chapter = state.chapter; if (team.played.has(chapter + state.language) || !model()) return;
    team.played.add(chapter + state.language);
    const [who, to] = MOVES[chapter], proposal = add(LATER[chapter]);
    team.presence[who] = structuredClone(to); prepare();
    team.news = proposal.state === 'waiting' ? nameOf(proposal.by) + ' proposed a change to “' + proposal.label + '”, and ' + nameOf(who) + ' moved to “' + to.label + '”.' : nameOf(who) + ' moved to “' + to.label + '”.';
    hub.say(team.news); changed();
    const fresh = layer?.querySelector('[data-block="' + proposal.block + '"] [data-proposals]'); fresh?.classList.add('is-new');
  }

  // ---- On the page: a tint and a name where a colleague is, a count where proposals wait, a mark on my draft --------
  let layer = null, drawn = '', queued = false;
  const MARKS = '[data-lab-team]{position:absolute;top:0;left:0;width:0;height:0;z-index:26;font:600 11px/1 -apple-system,BlinkMacSystemFont,"SF Pro Text","Helvetica Neue","Segoe UI",system-ui,sans-serif;-webkit-font-smoothing:antialiased}'
    + 'html:not([data-lab-edit]) [data-lab-team]{display:none}'
    + '[data-lab-team] [data-tint]{position:absolute;box-sizing:border-box;border-radius:8px;background:rgba(142,42,110,.1);pointer-events:none}'
    + '[data-lab-team] [data-chips]{position:absolute;display:flex;gap:4px;white-space:nowrap}'
    + '[data-lab-team] [data-chips]>*{box-sizing:border-box;display:inline-flex;align-items:center;height:20px;margin:0;padding:0 9px;border:1px solid transparent;border-radius:999px;font:inherit;box-shadow:0 2px 8px rgba(45,35,80,.16)}'
    + '[data-lab-team] [data-who]{background:#8e2a6e;color:#fff}'
    + '[data-lab-team] [data-proposals]{background:#221f33;color:#fff;cursor:pointer}'
    + '[data-lab-team] [data-proposals][data-mine]{background:#fff;color:#221f33}'
    + '[data-lab-team] [data-proposals]:hover{background:#47425c;color:#fff}'
    + '[data-lab-team] [data-proposals]:focus-visible{outline:2px solid #221f33;outline-offset:2px}'
    + '@media (prefers-reduced-motion:no-preference){[data-lab-team] .is-new{animation:lab-team-new .9s ease-out}@keyframes lab-team-new{0%{transform:scale(.6);opacity:0}45%{transform:scale(1.15);opacity:1}}}'
    + '@media (pointer:coarse){[data-lab-team] [data-proposals]{height:32px;padding:0 12px}}';
  // What stands on each block of the page shown.
  function marks() {
    const out = new Map(), at = block => out.get(block) || out.set(block, {people: [], waiting: 0, draft: ''}).get(block);
    for (const [who, place] of Object.entries(team.presence)) if (place.chapter === state.chapter) at(place.block).people.push(who);
    for (const proposal of waiting(state.chapter)) at(proposal.block).waiting++;
    for (const block of drafted()) { const how = draftState(block); if (how) at(block).draft = how; }
    return out;
  }
  const crosses = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
  function paint() {
    queued = false;
    if (!model() || !layer?.isConnected) return;
    const doc = layer.ownerDocument, win = doc.defaultView, all = [...marks()].filter(([block]) => pieceOf(block));
    const html = all.map(([block, mark]) => '<div data-block="' + escape(block) + '">' + (mark.people.length ? '<div data-tint></div>' : '') + '<div data-chips>'
      + mark.people.map(who => '<span data-who title="' + escape(nameOf(who)) + ' has this open. Sample colleague.">' + escape(nameOf(who)) + '</span>').join('')
      + (mark.waiting ? '<button type="button" data-proposals="' + escape(block) + '">' + mark.waiting + (mark.waiting === 1 ? ' proposal' : ' proposals') + '</button>' : '')
      + (mark.draft ? '<button type="button" data-proposals="' + escape(block) + '" data-mine>' + (mark.draft === 'changed' ? 'Changed since proposed' : 'Your draft') + '</button>' : '')
      + '</div></div>').join('');
    if (html !== drawn) { layer.innerHTML = drawn = html; }
    /* Where the names and counts go: across the top edge of the block, by its right end, a little in from the corner where
       the delete button comes. Blocks often stand one on another with no room between them, and their wording keeps clear
       of their own edges; so the edge is where a name covers no wording. Each place is checked against the lines of wording
       near it (the lines, not the boxes around them), against the names already placed and against the delete button; the
       first free one of six is taken. Pictures and icons are not checked. */
    const taken = [], range = doc.createRange();
    const lines = near => pieces().filter(piece => { const box = piece.node.getBoundingClientRect(); return box.height && box.top < near.bottom + 60 && box.bottom > near.top - 60; })
      .flatMap(piece => piece.items).flatMap(item => {
        if (!item.node.isConnected) return [];
        // Wording a folded card keeps out of sight is not in the way: a line counts only where its containers let it show.
        const show = {left: -Infinity, top: -Infinity, right: Infinity, bottom: Infinity};
        for (let up = item.node; up && up !== doc.body; up = up.parentElement) {
          const style = win.getComputedStyle(up); if (style.overflowX === 'visible' && style.overflowY === 'visible') continue;
          const box = up.getBoundingClientRect(); show.left = Math.max(show.left, box.left); show.top = Math.max(show.top, box.top); show.right = Math.min(show.right, box.right); show.bottom = Math.min(show.bottom, box.bottom);
        }
        range.selectNodeContents(item.node);
        return [...range.getClientRects()].filter(line => crosses(line, show));
      });
    const remove = doc.querySelector('[data-lab-delete]:not([hidden])')?.getBoundingClientRect(); if (remove) taken.push(remove);
    for (const row of layer.children) {
      const rect = pieceOf(row.dataset.block).node.getBoundingClientRect(), tint = row.querySelector('[data-tint]'), chips = row.querySelector('[data-chips]');
      row.hidden = !rect.height; if (row.hidden) continue;
      if (tint) tint.style.cssText = 'left:' + (rect.left + win.scrollX) + 'px;top:' + (rect.top + win.scrollY) + 'px;width:' + rect.width + 'px;height:' + rect.height + 'px';
      const wide = chips.offsetWidth, high = chips.offsetHeight, most = doc.documentElement.clientWidth - wide - 2;
      const spots = [[rect.right - wide - 22, rect.top - high / 2], [rect.left + 22, rect.top - high / 2], [rect.right - wide - 22, rect.top - high - 3], [rect.left + 22, rect.top - high - 3], [rect.right - wide - 22, rect.top + 3], [rect.left + 22, rect.top + 3]]
        .map(([left, top]) => ({left: Math.max(2, Math.min(left, most)), top})).map(spot => ({...spot, right: spot.left + wide, bottom: spot.top + high}));
      const wording = lines({top: rect.top - high, bottom: rect.top + high});
      const free = spots.find(spot => ![...wording, ...taken].some(other => crosses(spot, other))) || spots[0];
      taken.push(free);
      chips.style.left = free.left + win.scrollX + 'px'; chips.style.top = free.top + win.scrollY + 'px';
    }
  }
  const repaint = () => { if (queued || !model()) return; queued = true; (model().node.ownerDocument.defaultView || window).requestAnimationFrame(paint); };
  function begin() {
    const doc = model()?.node.ownerDocument; if (!doc) return;
    const style = doc.createElement('style'); style.textContent = MARKS; doc.head.append(style);
    layer = doc.createElement('div'); layer.setAttribute('data-lab-team', ''); doc.body.append(layer); drawn = '';
    layer.addEventListener('click', event => { const button = event.target.closest('[data-proposals]'); if (button) { event.preventDefault(); open(state.chapter, button.dataset.proposals); } });
  }

  // ---- The proposals of one block, side by side --------------------------------
  const dialog = document.body.appendChild(document.createElement('dialog'));
  dialog.className = 'lab-map lab-team'; dialog.id = 'lab-proposals'; dialog.setAttribute('aria-labelledby', 'lab-proposals-title');
  let shown = null;
  const OTHER = {style: 'style', kind: 'kind', inline: 'words marked', differ: 'made to differ for one bachelor', add: 'added', move: 'moved', off: 'taken out'};
  const wordsOf = item => item.example || item.live ? hub.originalWords(item) : [clip(item.text || '', 200)];
  // What else a set of operations does besides wording, in an author's words.
  function also(ops) {
    const out = [];
    for (const op of ops) if (op.type !== 'words') for (const id of op.targets) out.push((op.type === 'off' ? (op.how === 'deleted' ? 'deleted' : 'hidden') : op.type === 'style' ? 'style ' + op.look : OTHER[op.type] || op.type) + (op.places[id]?.label ? ': ' + clip(op.places[id].label, 50) : ''));
    return out.length ? '<p class="lab-team-also"><strong>Also in it:</strong> ' + out.map(escape).join('; ') + '.</p>' : '';
  }
  // One column: the parts of the block as a set of operations would leave them. What differs from the page is tinted.
  function column(parts, ops, title, tag, foot, mineNow) {
    const made = id => ops.some(op => op.type === 'add' && id.startsWith(op.targets[0] + '/')), settled = id => state.settled.some(op => op.type === 'add' && id.startsWith(op.targets[0] + '/'));
    const rows = parts.filter(item => !/^new-/.test(item.id) || settled(item.id) || mineNow || made(item.id)).map(item => {
      const base = wordsOf(item), op = ops.find(op => op.type === 'words' && op.targets.includes(item.id) && op.words.length === base.length);
      const now = mineNow && item.words ? item.words : op ? op.words : base, differs = !same(now, base) || (/^new-/.test(item.id) && !settled(item.id));
      return '<div class="lab-team-part' + (differs ? ' is-changed' : '') + '"><span>' + escape(item.kind.name) + (differs ? ' · changed' : '') + '</span><p>' + escape(now.filter(Boolean).join(item.example ? ' / ' : ' ').trim() || '(empty)') + '</p></div>';
    }).join('');
    return '<article class="lab-team-col"><header><h3>' + title + '</h3>' + (tag ? '<small>' + tag + '</small>' : '') + '</header><div class="lab-team-parts">' + rows + '</div>' + also(ops) + (foot ? '<div class="lab-team-acts">' + foot + '</div>' : '') + '</article>';
  }
  function draw() {
    if (!dialog.open || !shown) return;
    // The hub says the mode before it says the page is ready; a sample proposal may still be without its wording then.
    prepare();
    const head = '<div class="lab-map-head"><h2 id="lab-proposals-title">Proposals</h2><button type="button" class="lab-close" data-close aria-label="Close">×</button></div>';
    const piece = shown.chapter === state.chapter ? pieceOf(shown.block) : null;
    if (!piece) { dialog.innerHTML = head + '<p class="lab-map-note">' + (model() || shown.chapter !== state.chapter ? 'Opening the page this block is on…' : 'Waiting for the page.') + '</p>'; return; }
    const parts = hub.partsOf(piece), open = waiting(shown.chapter, shown.block).filter(proposal => proposal.ops), how = draftState(shown.block), sent = mine(shown.block);
    const closed = team.proposals.filter(p => here(p) && p.chapter === shown.chapter && p.block === shown.block && ['applied', 'dismissed', 'not chosen', 'withdrawn'].includes(p.state));
    const acts = proposal => (admin() ? '<button type="button" class="is-main" data-apply="' + proposal.id + '">Apply this one</button><button type="button" data-dismiss="' + proposal.id + '">Dismiss</button>' : '')
      + (proposal.by === 'me' ? '<button type="button" data-withdraw="' + proposal.id + '">Withdraw</button>' : '');
    dialog.innerHTML = head
      + '<p class="lab-map-note"><strong>' + escape(clip(piece.name || 'Block', 60)) + '</strong> · ' + escape(whereOf(shown.chapter, piece.section)) + '. Viewing as ' + (admin() ? 'administrator: you can apply one proposal or dismiss them.' : 'team member: you see every proposal; an administrator applies one or dismisses them.') + '</p>'
      + '<div class="lab-team-grid">'
      + column(parts, [], 'On the page now', 'What everyone sees', '')
      + open.map(proposal => column(parts, proposal.ops, escape(possessive(proposal.by)) + ' proposal', PEOPLE[proposal.by].sample ? 'Sample colleague' : how === 'changed' ? 'As you proposed it' : 'Visible to the team', acts(proposal))).join('')
      + (how ? column(parts, draft(shown.block), 'Your draft', 'Only you see this', '<button type="button" class="is-main" data-propose>' + (sent ? 'Update my proposal' : 'Propose this draft') + '</button>', true) : '')
      + '</div>'
      + (!open.length && !how ? '<p class="lab-map-note">Nothing is waiting on this block.</p>' : '')
      + (closed.length ? '<p class="lab-map-note lab-team-closed"><strong>Decided in this visit:</strong> ' + closed.map(p => escape(possessive(p.by) + ' proposal ' + (p.state === 'applied' ? 'was applied' : p.state === 'withdrawn' ? 'was withdrawn' : p.state === 'dismissed' ? 'was dismissed' : 'was not chosen'))).join('; ') + '.</p>' : '')
      + '<p class="lab-map-note">Prototype: nothing is saved or sent. Applying one proposal closes the others waiting on the same block.</p>';
  }
  // Opens the proposals of a block. A block on another page is gone to first; the list is drawn when that page is ready.
  function open(chapter, block, back = null) {
    shown = {chapter, block, back};
    const proposal = team.proposals.find(p => here(p) && p.chapter === chapter && p.block === block), piece = chapter === state.chapter ? pieceOf(block) : null;
    if (!dialog.open) dialog.showModal();
    draw();
    if (!piece) lab.go({chapter, section: proposal?.section ?? ''});
    dialog.querySelector('[data-close]')?.focus();
  }
  dialog.addEventListener('click', event => {
    const hit = name => event.target.closest('[data-' + name + ']'), by = id => team.proposals.find(p => p.id === id);
    if (event.target === dialog || hit('close')) { dialog.close(); return; }
    if (hit('propose')) propose(shown.block);
    else if (hit('apply')) decide(by(hit('apply').dataset.apply), 'applied');
    else if (hit('dismiss')) decide(by(hit('dismiss').dataset.dismiss), 'dismissed');
    else if (hit('withdraw')) decide(by(hit('withdraw').dataset.withdraw), 'withdrawn');
    else return;
    dialog.querySelector('[data-close]')?.focus();
  });
  // Opened from the Map, it gives way to the Map again.
  dialog.addEventListener('close', () => { const back = shown?.back; shown = null; back?.(); });

  // ---- For the Side menu: the Team tab -----------------------------------------
  const placeLine = (label, where, attributes, extra = '') => '<li><button type="button" class="lab-place" ' + attributes + '><strong>' + escape(label) + '</strong><span>' + escape(where) + extra + '</span></button></li>';
  // Blocks with proposals waiting, on every page, in the order the first of them came.
  function waitingBlocks() {
    const out = new Map();
    for (const proposal of waiting()) { const key = proposal.chapter + '|' + proposal.block, row = out.get(key) || out.set(key, {...proposal, by: []}).get(key); row.by.push(proposal.by); }
    return [...out.values()];
  }
  function side() {
    const mineHere = drafted().map(block => [block, pieceOf(block), draftState(block), mine(block)]).filter(([, piece]) => piece), elsewhere = lab.changes().filter(line => !line.key.startsWith(state.chapter + '|')).length;
    const rows = waitingBlocks(), decided = team.proposals.filter(p => here(p) && ['applied', 'dismissed', 'not chosen', 'withdrawn'].includes(p.state));
    const done = team.played.has(state.chapter + state.language);
    return (team.news ? '<p class="lab-side-note lab-team-news" role="status">' + escape(team.news) + '</p>' : '')
      + '<h3 id="lab-role">Viewing as</h3><div class="lab-tabs lab-roles" role="group" aria-labelledby="lab-role"><button type="button" data-role="member" aria-pressed="' + !admin() + '">Team member</button><button type="button" data-role="admin" aria-pressed="' + admin() + '">Administrator</button></div>'
      + '<p class="lab-side-note">A team member drafts, proposes and sees every proposal. An administrator also applies or dismisses them. Here you can try both.</p>'
      + '<h3>Who is here</h3><ol class="lab-places">' + Object.entries(team.presence).map(([who, place]) => placeLine(nameOf(who) + ' · sample colleague', 'Editing “' + place.label + '” · ' + G.PAGES[place.chapter].label, 'data-person="' + who + '"')).join('') + '</ol>'
      + '<p class="lab-side-note"><span class="lab-swatch is-person"></span>A block someone has open carries their name. It is not locked.' + (state.mode === 'edit' ? '' : ' Names are shown on the page while Edit mode is on.') + '</p>'
      + '<h3>Your draft</h3>'
      + (mineHere.length ? '<ol class="lab-places">' + mineHere.map(([block, piece, how, sent]) => placeLine(clip(piece.name || 'Block', 44), how === 'draft' ? 'Only you see it · not proposed' : how === 'changed' ? 'Changed since you proposed it' : 'Proposed · waiting for a decision', 'data-open="' + escape(state.chapter + '|' + block) + '"')).join('') + '</ol>'
        : '<p class="lab-side-empty">Nothing drafted on this page. What you change in Edit mode is your draft: only you see it until you propose it.</p>')
      + (elsewhere ? '<p class="lab-side-note">' + elsewhere + (elsewhere === 1 ? ' change' : ' changes') + ' on other pages; open that page to propose them.</p>' : '')
      + '<h3>Waiting for a decision</h3>'
      + (rows.length ? '<ol class="lab-places">' + rows.map(row => placeLine(row.label, row.where + ' · ' + row.by.map(nameOf).join(', '), 'data-open="' + escape(row.chapter + '|' + row.block) + '"')).join('') + '</ol>' : '<p class="lab-side-empty">No proposal is waiting.</p>')
      + (decided.length ? '<h3>Decided in this visit</h3><ol class="lab-places">' + decided.map(p => placeLine(p.label, possessive(p.by) + ' proposal · ' + p.state, 'data-open="' + escape(p.chapter + '|' + p.block) + '"')).join('') + '</ol>' : '')
      + '<h3>Prototype control</h3><button type="button" class="lab-side-action" data-play' + (done || !model() ? ' disabled' : '') + '>' + (done ? 'Played on this page' : 'Play a moment: a colleague moves and a proposal arrives') + '</button>'
      + '<p class="lab-side-note">Nobody else is here. Mila, Jonas and Noor are made up, and so are their proposals.</p>';
  }
  // A click in the Team tab. Says whether it was one of its own.
  function click(event) {
    const hit = name => event.target.closest('[data-' + name + ']');
    if (hit('role')) { team.role = hit('role').dataset.role === 'admin' ? 'admin' : 'member'; team.news = ''; changed(); return 'role'; }
    if (hit('play')) { play(); return 'play'; }
    if (hit('person')) { const place = team.presence[hit('person').dataset.person]; lab.go({chapter: place.chapter, section: place.section}); arriveAt(place); return 'person'; }
    if (hit('open')) { const [chapter, block] = hit('open').dataset.open.split('|'); open(chapter, block); return 'open'; }
    return '';
  }
  // Goes to the block a colleague has open: on the page shown at once, on another page when it is ready.
  let wanted = null;
  function arriveAt(place) {
    wanted = place;
    if (place.chapter !== state.chapter || !model()) return;
    wanted = null; pieceOf(place.block)?.node.scrollIntoView({block: 'center'});
  }

  // ---- For the Map: who is where, and where proposals wait ---------------------
  function at(chapter, section) {
    const people = Object.entries(team.presence).filter(([, place]) => place.chapter === chapter && place.section === section).map(([who]) => nameOf(who));
    return {people, waiting: waiting(chapter).filter(p => p.section === section).length};
  }
  function mapRows() {
    const rows = waitingBlocks();
    return '<div class="lab-map-waiting"><h3>Waiting for a decision</h3>' + (rows.length ? rows.map(row => '<button type="button" data-proposals="' + escape(row.chapter + '|' + row.block) + '"><b>' + escape(row.label) + '</b><i>' + escape(row.where + ' · ' + row.by.map(nameOf).join(', '))
      + '</i><small>' + (admin() ? 'Decide' : 'Compare') + '</small></button>').join('') : '<p>No proposal is waiting.</p>') + '</div>';
  }

  lab.together = {team, at, mapRows, side, click, open, propose, decide, play, waiting, draftState, people: PEOPLE,
    openKey(key, back) { const [chapter, block] = key.split('|'); open(chapter, block, back); }};
  // The hub goes to its own place right after it says the page is ready; the block is gone to after that.
  lab.on('page', () => { prepare(); begin(); if (wanted) setTimeout(() => wanted && arriveAt(wanted), 60); changed(); });
  lab.on('paint', repaint);
  for (const type of ['edits', 'structure', 'mode']) lab.on(type, () => { hub.emit('team'); draw(); repaint(); });
  prepare();
})();
