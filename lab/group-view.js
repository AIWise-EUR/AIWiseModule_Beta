/* Prototype only: view, no saving. Loads a module page in a frame, asks that page's
   own catalogue which blocks exist, and shows two visual groups over them. A part is
   chosen on the page itself; a movable popup says what kind of information
   it is, lets the wording be typed, and offers a few ready-made styles. Typing and
   styles are previews on the shown page and are kept nowhere. There is no side panel: the bar above the page moves between
   the parts of the group. The frame is opened with fixed=1 so the page does not
   remember the course. */
(() => {
  'use strict';
  const G = window.AIWiseLabGroups, $ = selector => document.querySelector(selector);
  const frame = $('#lab-frame'), nav = $('.lab-nav'), status = $('.lab-status'), courseSelect = $('#lab-course');
  const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const params = new URL(location.href).searchParams;
  const state = {pilot: G.PILOTS[params.get('pilot')] ? params.get('pilot') : 'c2-comparison', course: params.get('course') || '', open: false, editing: false, selected: null, model: null, registry: null, schema: null};
  const json = url => fetch(url, {cache: 'no-store'}).then(response => { if (!response.ok) throw Error(url + ' could not be read.'); return response.json(); });
  // Element positions are the same in a document and its copy, so they carry a node across.
  const position = node => { const out = []; for (; node.parentElement; node = node.parentElement) out.unshift([...node.parentElement.children].indexOf(node)); return out; };
  const locate = (doc, steps) => steps.reduce((node, index) => node?.children[index], doc.documentElement);
  const pieces = () => state.model.parts.flatMap(part => part.pieces);
  const items = () => pieces().flatMap(piece => piece.items);
  const picked = () => state.model && state.open && state.selected !== null ? items()[state.selected] : null;
  const say = (message, warning = false) => { status.textContent = message; status.classList.toggle('is-warning', warning); };

  // The module pages address a course as <bachelor>.<course>; a short id or an earlier alias is accepted in the address.
  const courseId = c => c.bachelor + '.' + c.id;
  function course() { return state.registry.courses.find(c => courseId(c) === state.course || c.id === state.course || (c.aliases || []).includes(state.course)) || state.registry.courses[0]; }
  function bachelor() { return state.registry.bachelors.find(b => b.id === course().bachelor); }
  function load() {
    const pilot = G.PILOTS[state.pilot];
    state.open = false; state.editing = false; state.selected = null; state.model = null;
    say('Loading the module page…'); nav.innerHTML = '';
    document.querySelectorAll('.lab-pilots button').forEach(button => button.setAttribute('aria-pressed', String(button.value === state.pilot)));
    frame.src = '../common/' + pilot.file + '?course=' + encodeURIComponent(courseId(course())) + '&fixed=1&lang=en';
  }
  async function analyse() {
    const pilot = G.PILOTS[state.pilot], win = frame.contentWindow, live = frame.contentDocument;
    try {
      if (!win.AIWiseCommonContent) throw Error('The module page did not load its catalogue.');
      await Promise.allSettled([win.AIWiseCommonReady, win.AIWiseCourseReady]);
      if (live.getElementById('aiwise-course-unavailable')) throw Error('The module page could not load this course.');
      await new Promise(resolve => setTimeout(resolve, 150));
      // The catalogue tidies text nodes, so it runs on a copy and never on the shown page.
      const copy = live.cloneNode(true), blocks = win.AIWiseCommonContent.catalog(copy, pilot.chapter);
      const model = G.build(copy, blocks, state.pilot), recorded = state.schema[pilot.chapter].slots;
      const differs = model.blockPaths.filter(path => { const block = blocks.find(b => b.path === path); return JSON.stringify(Object.keys(block.fields)) !== JSON.stringify(Object.keys(recorded[path] || {})); });
      const swap = node => locate(live, position(node));
      model.node = swap(model.node);
      model.parts.forEach(part => { part.node = swap(part.node); if (part.tab) part.tab = swap(part.tab); part.pieces.forEach(piece => { piece.node = swap(piece.node); }); });
      const group = model.parts.flatMap(part => part.pieces.flatMap(piece => piece.items.map(item => Object.assign(item, {piece, scope: piece.scope}))));
      const every = [...new Set([...model.all, ...group])];
      // A piece of wording is carried across by its place among the wording of its part, and only if it says the same there.
      const words = node => { const out = [], walker = node.ownerDocument.createTreeWalker(node, 4); while (walker.nextNode()) if (walker.currentNode.nodeValue.trim()) out.push(walker.currentNode); return out; };
      every.forEach(item => {
        const places = item.texts ? (before => item.texts.map(text => before.indexOf(text)))(words(item.node)) : null;
        item.node = swap(item.node);
        const after = item.node && places ? words(item.node) : [];
        item.live = places && places.every((at, i) => after[at]?.nodeValue === item.values[i]) ? places.map(at => after[at]) : null;
        if (item.piece?.renderer === 'prompt-example' && item.node) {
          const data = item.slot.split('.').reduce((value, key) => value?.[key], win.AIWISE_COURSE);
          item.example = ['bad', 'good'].map(key => {
            const row = item.node.querySelector('.ex-' + key);
            return {key, row: row?.cloneNode(true), value: String(data?.[key] ?? '')};
          });
        }
      });
      if (!model.node || model.parts.some(part => part.pieces.some(piece => !piece.node)) || every.some(item => !item.node)) throw Error('The shown page and its copy no longer correspond.');
      // The format each part has on the page, read once before any preview changes it.
      model.all.forEach(item => { item.source = format(item.node, win); });
      state.model = model; decorate(live);
      say(differs.length ? differs.length + ' block(s) differ from the recorded structure: ' + differs.join(', ') : model.blockPaths.length + ' blocks match the recorded structure', differs.length > 0);
      model.node.scrollIntoView({block: 'center'}); render();
    } catch (error) { say(error.message, true); nav.innerHTML = '<span class="lab-hint">' + escape(error.message) + '</span>'; }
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
    return {stack: style.fontFamily, size: Math.round(parseFloat(style.fontSize) * 10) / 10, color: style.color};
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
    style.fontSize = name && size !== item.source.size ? size + 'px' : '';
    style.fontWeight = name === 'emphasis' ? '700' : '';
    style.color = name === 'subtle' ? 'color-mix(in srgb, ' + item.source.color + ' 62%, transparent)' : '';
  }
  /* Frames are drawn on a layer above the page, never as outlines on the elements,
     so their geometry is ours to set. Two rules, each measured per side:
     - A frame line must not cross wording. Where the part has room inside its own
       edge (padding), the line runs just inside it. Where wording sits flush against
       the edge, the line moves out into the free space around the part instead.
     - Two frame lines must not touch. A line moving outwards takes at most half of the
       free space minus the gap it has to leave, so neighbours cannot meet.
     A part that contains another part (an explanation panel holding an example) is
     drawn as the runs of content around it, not as a box enclosing it. The group
     frame sits further out than any part can reach.
     While a part is chosen, no frame is drawn at all: the chosen part carries a tint
     without a line while the author works in the floating window. */
  const INSET = 3, OUT = 6, GAP = 4, OUTSET = 12, SIDES = ['left', 'top', 'right', 'bottom'];
  // The popup can be made larger or smaller by dragging its lower right corner, as a window can. The size is kept for the next part, in memory only.
  const POPUP = `
    :host {
      all: initial;
      position: fixed;
      z-index: 1000;
      font: 15px/1.45 'DM Sans', system-ui, sans-serif;
      color: #16363a;
    }
    *, *::before, *::after { box-sizing: border-box; }
    .box {
      --teal: #23575b;
      --muted: #50666a;
      --line: #cddbd9;
      width: 560px;
      min-width: min(280px, calc(100vw - 16px));
      max-width: calc(100vw - 16px);
      min-height: min(230px, calc(100dvh - 16px));
      max-height: calc(100dvh - 16px);
      padding: 0 16px 14px;
      overflow: auto;
      resize: both;
      border: 1px solid #9bb3b1;
      border-radius: 14px;
      background: #fff;
      box-shadow: 0 12px 32px rgb(13 48 51 / 16%), 0 2px 5px rgb(13 48 51 / 9%);
    }
    @media (prefers-reduced-motion: no-preference) {
      .box { transition: transform; transition-duration: inherit; transition-timing-function: inherit; }
      :host([hidden]) .box { transform: scale(.97); }
      @starting-style { .box { transform: scale(.97); } }
    }
    .head {
      position: sticky;
      top: 0;
      z-index: 1;
      cursor: grab;
      touch-action: none;
      user-select: none;
      display: flex;
      align-items: center;
      gap: 8px;
      margin: 0 -16px;
      padding: 9px 12px 9px 16px;
      background: #123e42;
      color: #fff;
    }
    .head:active { cursor: grabbing; }
    .head:focus-visible { outline: 2px solid white; outline-offset: -4px; }
    .kind { flex: 1; min-width: 0; font: 23px/1.15 'Instrument Serif', Georgia, serif; }
    .tag { padding: 3px 8px; border-radius: 6px; background: #daece7; color: #184f4b; font-size: 12px; font-weight: 600; overflow-wrap: anywhere; }
    .tag.is-bachelor { background: #f6e7c8; color: #654c20; }
    button, textarea { font: inherit; color: inherit; }
    button { cursor: pointer; }
    .close { flex: none; width: 32px; height: 32px; padding: 0; border: 1px solid #739292; border-radius: 8px; background: transparent; color: white; font-size: 22px; line-height: 1; }
    .close:hover { background: #31595c; }
    .label { display: block; margin: 12px 0 5px; color: var(--teal); font-size: 13px; font-weight: 700; }
    textarea { display: block; width: 100%; margin: 0 0 5px; padding: 7px 10px; resize: none; border: 1px solid #a9bfbd; border-radius: 7px; background: #fbfdfc; font-size: 15px; }
    textarea.is-bold { font-weight: 700; }
    .choices { display: flex; flex-wrap: wrap; gap: 4px; }
    .choices button { flex: 1 1 auto; min-height: 34px; padding: 5px 9px; border: 1px solid var(--line); border-radius: 7px; background: #fff; font-size: 13px; }
    .choices button:hover { border-color: var(--teal); background: #edf4f2; }
    .choices button[aria-pressed=true] { border-color: var(--teal); background: var(--teal); color: #fff; }
    [data-look=emphasis] { font-weight: 700; }
    [data-look=subtle] { color: var(--muted); }
    .scope button { flex: 0 1 auto; text-align: start; }
    .scope button::before { content: ''; display: inline-block; width: 10px; height: 10px; margin-inline-end: 6px; border: 1px solid currentColor; border-radius: 50%; }
    .scope button[aria-pressed=true] { background: #e7f2ee; color: #174f4b; }
    .scope button[aria-pressed=true]::before { background: currentColor; box-shadow: inset 0 0 0 2px #e7f2ee; }
    .note, .wording, .foot { color: var(--muted); }
    .note { margin: 6px 0 0; font-size: 12px; }
    .wording { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; margin: 12px 0 0; font-size: 14px; }
    .reset { margin-top: 8px; padding: 4px 0; border: 0; background: none; color: var(--teal); text-decoration: underline; text-underline-offset: 3px; font-size: 13px; }
    .reset[hidden] { display: none; }
    .foot { margin: 12px 0 0; padding: 8px 0 0; border-top: 1px solid var(--line); font-size: 12px; }
    :is(button, textarea):focus-visible { outline: 2px solid #27746f; outline-offset: 2px; }
    .close:focus-visible { outline-color: white; }
    @media (pointer: coarse) {
      .choices button, .close { min-height: 44px; }
      .close { width: 44px; }
      textarea { font-size: 16px; }
    }
    @media (forced-colors: active) {
      .choices button[aria-pressed=true] { outline: 2px solid Highlight; outline-offset: -3px; }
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
    const style = doc.createElement('style');
    style.textContent = '[data-lab-layer]{position:absolute;top:0;left:0;width:0;height:0;z-index:25;pointer-events:none}'
      + '[data-lab-frame]{position:absolute;box-sizing:border-box;border:2px solid #0969da;border-radius:4px}'
      + '[data-lab-frame=bachelor]{border-color:#bf8700}'
      + '[data-lab-frame=item]{border:0;border-radius:3px;background:rgba(9,105,218,.14)}'
      + '[data-lab-frame=item][data-lab-tone=bachelor]{background:rgba(191,135,0,.16)}'
      + '[data-lab-frame=group]{border:2px dashed #1f2328;border-radius:8px}'
      + '[data-lab-group] [data-slot-type="prompt-example"]:empty::before{content:"Add an example";display:block;padding:8px 12px;color:#59636e}'
      + '[data-lab-group]:not([data-lab-open]),[data-lab-open] [data-lab-piece],[data-lab-open] [data-lab-item]{cursor:pointer}'
      // The page's floating feedback button and course switch would sit on top of the frames; the lab has its own course control.
      + '.fb-widget,.aiwise-course-switch{display:none!important}';
    // The module supplies the opacity timing. A discrete display transition keeps
    // the window painted until fade-out finishes, even when close is interrupted.
    style.textContent += `
      [data-lab-popup][hidden] { display: none; opacity: 0; }
      [data-lab-popup][inert] { pointer-events: none; }
      @media (prefers-reduced-motion: no-preference) {
        [data-lab-popup] { transition-property: opacity, display; transition-behavior: allow-discrete; }
        @starting-style { [data-lab-popup]:not([hidden]) { opacity: 0; } }
      }
      @media (prefers-reduced-motion: reduce) { [data-lab-popup] { transition: none; } }
    `;
    doc.head.append(style);
    const layer = doc.createElement('div'); layer.setAttribute('data-lab-layer', ''); layer.setAttribute('aria-hidden', 'true'); doc.body.append(layer);
    state.layer = layer;
    // Use the module viewport for the floating window and isolate its controls from page styles.
    const host = doc.createElement('div');
    host.setAttribute('data-lab-popup', '');
    host.className = 'ui-transition-target';
    host.hidden = host.inert = true;
    doc.body.append(host);
    const shadow = host.attachShadow({mode: 'open'});
    shadow.innerHTML = '<style>' + POPUP + '</style><div class="box" role="dialog" aria-label="Edit this part"></div>';
    state.host = host; state.box = shadow.querySelector('.box');
    let drag = null;
    const box = state.box;
    new doc.defaultView.ResizeObserver(() => {
      if (host === state.host && !host.hidden) place();
    }).observe(box);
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
    doc.addEventListener('pointerup', () => {
      if (state.held) box.querySelectorAll('textarea').forEach(fit);
    }, true);
    // Typing changes the wording on the page as it is typed. The popup is left as it is, so the cursor stays where it was.
    shadow.addEventListener('input', event => {
      const item = picked(), at = event.target.dataset?.word;
      if ((!item?.live && !item?.example) || at === undefined) return;
      item.words ??= originalWords(item);
      item.words[at] = event.target.value;
      if (item.example) previewExample(item);
      else {
        const was = item.values[at];
        item.live[at].nodeValue = was.match(/^\s*/)[0] + event.target.value + was.match(/\s*$/)[0];
      }
      state.box.querySelector('[data-reset]').hidden = !changed(item);
      fit(event.target); paint(); place();
    });
    shadow.addEventListener('click', event => {
      const item = picked(), style = event.target.closest('[data-look]'), scope = event.target.closest('[data-scope]');
      if (event.target.closest('[data-close]')) return close();
      if (item && event.target.closest('[data-reset]')) {
        // Back to what the page has: the wording, the style, and the style of the others if it was shared with them.
        const shared = item.all ? peers(item).list : [];
        item.live?.forEach((text, i) => { text.nodeValue = item.values[i]; });
        item.words = undefined;
        if (item.example) previewExample(item);
        else [item, ...shared].forEach(part => { part.look = undefined; part.all = false; preview(part); });
        popup(); paint(); later(); return;
      }
      if (!item || (!style && !scope)) return;
      const others = peers(item).list;
      if (style) item.look = style.dataset.look; else item.all = scope.dataset.scope === 'all';
      // Applied to all, the others take this part's style; taken back to one, they return to what the page has.
      if (item.all) others.forEach(other => { other.look = look(item); other.all = true; });
      else if (scope) others.forEach(other => { other.look = undefined; other.all = false; });
      [item, ...others].forEach(preview); popup(); paint(); later();
      state.box.querySelector(style ? '[data-look="' + item.look + '"]' : '[data-scope="' + (item.all ? 'all' : 'one') + '"]')?.focus();
    });
    state.model.node.setAttribute('data-lab-group', '');
    const all = pieces();
    all.forEach((piece, index) => {
      piece.index = index; piece.node.setAttribute('data-lab-piece', index);
      const inner = all.filter(other => other !== piece && piece.node.contains(other.node));
      piece.runs = [[piece.node]];
      if (inner.length) {
        piece.runs = []; let run = [];
        for (const child of piece.node.children) {
          if (inner.some(other => child.contains(other.node))) { if (run.length) piece.runs.push(run); run = []; } else run.push(child);
        }
        if (run.length) piece.runs.push(run);
      }
    });
    const itemAt = target => {
      const hit = target.closest?.('[data-lab-item], [data-lab-piece]');
      if (!hit || !state.model.node.contains(hit)) return null;
      return hit.hasAttribute('data-lab-item') ? Number(hit.dataset.labItem) : all[Number(hit.dataset.labPiece)].items[0].index;
    };
    doc.addEventListener('click', event => {
      const held = state.held; state.held = false;
      if (state.revealing || held || host.contains(event.target)) return;
      const at = itemAt(event.target);
      if (at !== null) {
        // Let the first click activate the page's native tab or accordion just once.
        if (event.detail > 1) { event.stopPropagation(); return; }
        select(at);
      } else if (state.model.node.contains(event.target)) {
        state.open = true; close();
      } else if (state.selected !== null) close();
      later();
    }, true);
    doc.addEventListener('dblclick', event => {
      const at = itemAt(event.target);
      if (at === null) return;
      event.preventDefault();
      select(at, true);
    });
    doc.addEventListener('keydown', event => {
      if (event.key === 'Escape' && state.selected !== null) { close(); return; }
      if (event.key !== 'Enter' || host.contains(event.target)) return;
      const at = itemAt(event.target);
      if (at !== null) { event.preventDefault(); select(at, true); }
    });
    // The page moves under the layer when a card opens, a tab switches or an entrance animation ends.
    const again = () => { paint(); place(); };
    const later = () => { const win = doc.defaultView; win.requestAnimationFrame(again); win.setTimeout(again, 250); win.setTimeout(again, 700); };
    for (const type of ['transitionend', 'animationend']) doc.addEventListener(type, paint, true);
    doc.addEventListener('scroll', event => { if (!host.contains(event.target)) paint(); }, true);
    doc.defaultView.addEventListener('resize', again);
    new doc.defaultView.ResizeObserver(paint).observe(state.model.node);
    new doc.defaultView.ResizeObserver(paint).observe(doc.documentElement);
    items().forEach((item, index) => { item.index = index; item.node.setAttribute('data-lab-item', index); if (item.node.tabIndex < 0) item.node.tabIndex = 0; });
    state.later = later; paint();
  }
  // An element counts only when all of it is showing: a tab strip that scrolls sideways
  // on a narrow screen hides some tabs, and a frame must not be drawn where its part is not.
  function visible(node, win) {
    const r = node.getBoundingClientRect(), out = {left: r.left, top: r.top, right: r.right, bottom: r.bottom};
    for (let up = node.parentElement; up && state.model.node.contains(up); up = up.parentElement) {
      const style = win.getComputedStyle(up);
      if (style.overflowX === 'visible' && style.overflowY === 'visible') continue;
      const c = up.getBoundingClientRect();
      out.left = Math.max(out.left, c.left); out.top = Math.max(out.top, c.top); out.right = Math.min(out.right, c.right); out.bottom = Math.min(out.bottom, c.bottom);
    }
    // A part cut off by its scrolling container gets no frame at all: a frame around the visible half would cross its wording.
    return out.left - r.left < 1 && out.top - r.top < 1 && r.right - out.right < 1 && r.bottom - out.bottom < 1 && r.width > 0 && r.height > 0 ? out : null;
  }
  function box(nodes, win) {
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    for (const node of nodes) {
      const r = visible(node, win);
      if (!r) continue;
      left = Math.min(left, r.left); top = Math.min(top, r.top); right = Math.max(right, r.right); bottom = Math.max(bottom, r.bottom);
    }
    return right > left ? {left, top, right, bottom} : null;
  }
  // Free space inside each edge of a part before its wording starts, measured from the
  // wording itself, so padding that belongs to a child element counts as well.
  function room(run, rect, win) {
    const doc = run[0].ownerDocument, free = {left: Infinity, top: Infinity, right: Infinity, bottom: Infinity};
    for (const node of run) {
      const walker = doc.createTreeWalker(node, 4);
      while (walker.nextNode()) {
        const text = walker.currentNode;
        if (!text.nodeValue.trim() || !visible(text.parentElement, win)) continue;
        const range = doc.createRange(); range.selectNodeContents(text);
        for (const r of range.getClientRects()) {
          if (r.width < 1 || r.height < 1) continue;
          free.left = Math.min(free.left, r.left - rect.left); free.top = Math.min(free.top, r.top - rect.top);
          free.right = Math.min(free.right, rect.right - r.right); free.bottom = Math.min(free.bottom, rect.bottom - r.bottom);
        }
      }
    }
    return Object.fromEntries(SIDES.map(side => [side, Math.max(0, free[side])]));
  }
  // Free space outside one side, up to the nearest other part or the nearest drawn edge of a container.
  const title = side => side[0].toUpperCase() + side.slice(1);
  function clearance(item, side, items, win) {
    const r = item.rect, across = side === 'left' || side === 'right';
    let free = Infinity;
    for (const other of items) {
      if (other === item) continue;
      const o = other.rect;
      if (across ? o.top >= r.bottom || o.bottom <= r.top : o.left >= r.right || o.right <= r.left) continue;
      const d = side === 'left' ? r.left - o.right : side === 'right' ? o.left - r.right : side === 'top' ? r.top - o.bottom : o.top - r.bottom;
      if (d > -0.5) free = Math.min(free, Math.max(0, d));
    }
    for (let up = item.nodes[0].parentElement; up && up !== state.model.node && state.model.node.contains(up); up = up.parentElement) {
      const style = win.getComputedStyle(up), edge = parseFloat(style['border' + title(side) + 'Width']);
      const drawn = edge > 0 || style.overflowX !== 'visible' || style.overflowY !== 'visible' || !/^(rgba\(0, 0, 0, 0\)|transparent)$/.test(style.backgroundColor);
      if (!drawn) continue;
      const c = up.getBoundingClientRect();
      const d = side === 'left' ? r.left - c.left : side === 'right' ? c.right - r.right : side === 'top' ? r.top - c.top : c.bottom - r.bottom;
      free = Math.min(free, Math.max(0, d - edge));
    }
    return free;
  }
  function paint() {
    const model = state.model, layer = state.layer; if (!model || !layer?.isConnected) return;
    const win = layer.ownerDocument.defaultView, frames = [], drawn = [], item = picked();
    model.node.toggleAttribute('data-lab-open', state.open);
    const group = model.node.getBoundingClientRect();
    if (item) {
      // One thing at a time: the chosen part as a tint, nothing else.
      const tint = visible(item.node, win);
      if (tint) frames.push({kind: 'item', tone: item.scope, ...tint});
    } else {
      if (group.width) frames.push({kind: 'group', left: group.left - OUTSET, top: group.top - OUTSET, right: group.right + OUTSET, bottom: group.bottom + OUTSET});
      if (state.open) for (const piece of pieces()) for (const run of piece.runs) {
        const rect = box(run, win);
        if (rect) drawn.push({piece, nodes: run, rect, inside: room(run, rect, win)});
      }
    }
    for (const part of drawn) {
      const f = {kind: part.piece.scope, piece: part.piece.index};
      for (const side of SIDES) {
        const sign = side === 'left' || side === 'top' ? -1 : 1, out = (clearance(part, side, drawn, win) - GAP) / 2;
        // Inside when there is padding to run in; otherwise outside if the space allows; as a last resort a hair inside.
        const shift = part.inside[side] >= 2 * INSET ? -INSET : out >= 1.5 ? Math.min(OUT, out) : -Math.min(INSET, Math.max(1, part.inside[side] / 2));
        f[side] = part.rect[side] + sign * shift;
      }
      // A part too small to carry a frame is left unmarked instead of drawn over its neighbours.
      if (f.right - f.left > 16 && f.bottom - f.top > 12) frames.push(f);
    }
    while (layer.children.length > frames.length) layer.lastChild.remove();
    while (layer.children.length < frames.length) layer.append(layer.ownerDocument.createElement('div'));
    frames.forEach((f, i) => {
      const el = layer.children[i];
      el.setAttribute('data-lab-frame', f.kind);
      if (f.tone) el.setAttribute('data-lab-tone', f.tone); else el.removeAttribute('data-lab-tone');
      if (f.piece === undefined) el.removeAttribute('data-lab-for'); else el.setAttribute('data-lab-for', f.piece);
      el.style.cssText = 'left:' + (f.left + win.scrollX) + 'px;top:' + (f.top + win.scrollY) + 'px;width:' + (f.right - f.left) + 'px;height:' + (f.bottom - f.top) + 'px';
    });
  }
  function audience(piece) {
    if (piece.scope === 'common') return 'Shown to every bachelor.';
    const b = bachelor();
    return 'Shown to ' + b.name + ' only: ' + state.registry.courses.filter(c => c.bachelor === b.id).map(c => c.short_name).join(', ') + '.';
  }
  // A wording box is as tall as its wording, up to a few lines.
  const fit = box => { box.style.height = 'auto'; box.style.height = Math.min(box.scrollHeight + 2, 132) + 'px'; };
  const originalWords = item => item.example ? item.example.map(field => field.value) : (item.values || []).map(value => value.trim());
  const changed = item => !!item.look || (item.words && originalWords(item).some((value, i) => value !== item.words[i]));
  // The popup: what kind of information the part is, its wording, a few styles, and how far a style goes. Nothing technical.
  function popup() {
    const item = state.editing && picked(), host = state.host; if (!host) return;
    if (host.hidden) state.windowPosition = null;
    host.hidden = host.inert = !item;
    if (!item) return;
    const piece = item.piece, wording = item.text || 'Empty for this bachelor.';
    let html = '<div class="head" tabindex="0" role="group" aria-label="Move edit window with arrow keys" title="Drag to move"><span class="kind">' + escape(item.kind.name) + '</span><span class="tag is-' + piece.scope + '">' + (piece.scope === 'common' ? 'Common' : escape(bachelor().name)) + '</span>'
      + '<button type="button" class="close" data-close aria-label="Close">×</button></div>';
    // One box per piece of wording. A part with emphasised words has several, the emphasised ones shown in bold.
    if (item.example) html += item.example.map(({key}, i) =>
      '<label class="label" for="lab-example-' + key + '">' + (key === 'bad' ? 'Weak prompt' : 'Improved prompt') + '</label>'
      + '<textarea id="lab-example-' + key + '" rows="2" data-word="' + i + '"></textarea>').join('');
    else if (item.live) html += '<p class="label" id="lab-words">Wording</p>' + item.live.map((text, i) => { const value = item.words?.[i] ?? item.values[i].trim();
      return '<textarea data-word="' + i + '" rows="1" aria-labelledby="lab-words"' + (/^Emphasis/.test(item.keys[i]) ? ' class="is-bold"' : '') + '>' + escape(value) + '</textarea>'; }).join('');
    else html += '<p class="wording">' + escape(wording.length > 160 ? wording.slice(0, 160) + '…' : wording) + '</p>';
    if (!item.slot) {
      const {list, across} = peers(item), now = look(item), kind = item.kind.plural + (across ? ' on this page' : ' of this kind'), shared = commonest(list.map(look), now), name = id => LOOKS.find(([key]) => key === id)?.[1];
      const note = !list.length ? 'The only one of its kind on this page.'
        : item.all ? 'All ' + (list.length + 1) + ' ' + kind + ' use ' + name(now) + ' here.'
        : now === null ? 'Set apart on the page itself. The ' + list.length + ' other ' + kind + ' use ' + (name(shared) || 'another format') + '.'
        : now === shared ? (now === 'default' ? 'Default: the' : 'The') + ' same as the ' + list.length + ' other ' + kind + '.'
        : 'Different from the ' + list.length + ' other ' + kind + ', which use ' + (name(shared) || 'another format') + '.';
      html += '<p class="label" id="lab-look">Style</p><div class="choices" role="group" aria-labelledby="lab-look">' + LOOKS.map(([id, label]) => '<button type="button" data-look="' + id + '" aria-pressed="' + (now === id) + '">' + label + '</button>').join('') + '</div>'
        + '<p class="note">' + escape(note) + '</p>';
      if (list.length) html += '<p class="label" id="lab-scope">Apply to</p><div class="choices scope" role="group" aria-labelledby="lab-scope"><button type="button" data-scope="one" aria-pressed="' + !item.all + '">This part only</button>'
        + '<button type="button" data-scope="all" aria-pressed="' + !!item.all + '">All ' + (list.length + 1) + ' ' + escape(kind) + '</button></div>';
    }
    state.box.innerHTML = html + '<button type="button" class="reset" data-reset' + (changed(item) ? '' : ' hidden') + '>Undo changes to this part</button><p class="foot">' + escape(audience(piece)) + ' Preview only: nothing is saved.</p>';
    state.box.querySelectorAll('textarea').forEach((field, i) => {
      if (item.example) field.value = item.words?.[i] ?? item.example[i].value;
      fit(field);
    });
    place();
  }
  function place() {
    const {host, box, windowPosition} = state;
    if (!host || host.hidden) return;
    const viewport = host.ownerDocument.documentElement;
    const margin = 8;
    box.style.maxWidth = Math.max(0, viewport.clientWidth - 2 * margin) + 'px';
    const freeX = viewport.clientWidth - box.offsetWidth;
    const freeY = viewport.clientHeight - box.offsetHeight;
    const clamp = (value, free) => Math.max(margin, Math.min(value, free - margin));
    const x = clamp(windowPosition?.x ?? freeX / 2, freeX);
    const y = clamp(windowPosition?.y ?? freeY / 2, freeY);
    host.style.left = x + 'px';
    host.style.top = y + 'px';
  }
  function select(index, editing = false) {
    state.selected = index; state.open = true; state.editing = editing;
    render(); state.later?.();
    if (editing) (state.box.querySelector('textarea') || state.box.querySelector('[data-close]'))?.focus({preventScroll: true});
  }
  function close() { state.selected = null; state.editing = false; render(); state.later?.(); }
  // Everything that depends on what is open and chosen: the frames, the popup and the bar above the page.
  function render() {
    const model = state.model; if (!model) return;
    paint(); popup();
    const item = picked(), at = item ? model.parts.findIndex(part => part.pieces.includes(item.piece)) : -1;
    nav.innerHTML = '<div class="lab-chips">' + model.parts.map((part, index) => '<button type="button" data-part="' + index + '" aria-current="' + (index === at) + '">' + escape(part.name) + '</button>').join('')
      + '</div><button type="button" class="lab-edit" data-edit' + (item ? '' : ' disabled') + '>Edit selected part</button>'
      + '<span class="lab-hint">Click a part to select it. Double-click to edit.</span>';
  }
  // The bar above the page goes to a part of the group: it shows the part and leaves the choice of what to edit to the author.
  nav.addEventListener('click', event => {
    if (event.target.closest('[data-edit]') && picked()) { select(state.selected, true); return; }
    const button = event.target.closest('[data-part]'); if (!button || !state.model) return;
    const part = state.model.parts[Number(button.dataset.part)];
    state.open = true; state.selected = null; state.editing = false;
    if (part.tab && !part.tab.classList.contains('active')) { state.revealing = true; try { part.tab.click(); } finally { state.revealing = false; } }
    render(); (part.tab && part.node.getBoundingClientRect().height === 0 ? state.model.node : part.node).scrollIntoView({block: 'center'}); state.later?.();
  });
  frame.addEventListener('load', () => { if (frame.contentDocument?.body?.childElementCount) analyse(); });
  Promise.all([json('../common/courses/registry.json'), json('../pipelines/orientation-schema.json')]).then(([registry, schema]) => {
    state.registry = registry; state.schema = schema;
    $('.lab-pilots').innerHTML = Object.entries(G.PILOTS).map(([id, pilot]) => '<button type="button" value="' + id + '">' + escape(pilot.label) + '</button>').join('');
    $('.lab-pilots').addEventListener('click', event => { const button = event.target.closest('button'); if (button) { state.pilot = button.value; load(); } });
    courseSelect.innerHTML = registry.bachelors.map(b => '<optgroup label="' + escape(b.name) + '">' + registry.courses.filter(c => c.bachelor === b.id).map(c => '<option value="' + escape(courseId(c)) + '">' + escape(c.short_name) + '</option>').join('') + '</optgroup>').join('');
    state.course = courseId(course()); courseSelect.value = state.course;
    courseSelect.addEventListener('change', () => { state.course = courseSelect.value; load(); });
    load();
  }).catch(error => say(error.message, true));
})();
