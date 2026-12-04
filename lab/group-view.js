/* Prototype only: view, no saving. Loads a module page in a frame, asks that page's
   own catalogue which blocks exist, and shows two visual groups over them. Each part
   is listed by the kind of information it is, with its format and the default for
   that kind. A format choice is a preview on the shown page and is kept nowhere.
   The frame is opened with fixed=1 so the page does not remember the course. */
(() => {
  'use strict';
  const G = window.AIWiseLabGroups, $ = selector => document.querySelector(selector);
  const frame = $('#lab-frame'), panel = $('.lab-panel'), status = $('.lab-status'), courseSelect = $('#lab-course');
  const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const params = new URL(location.href).searchParams;
  const state = {pilot: G.PILOTS[params.get('pilot')] ? params.get('pilot') : 'c2-comparison', course: params.get('course') || '', open: false, view: 'structure', part: 0, selected: null, model: null, registry: null, schema: null};
  const json = url => fetch(url, {cache: 'no-store'}).then(response => { if (!response.ok) throw Error(url + ' could not be read.'); return response.json(); });
  // Element positions are the same in a document and its copy, so they carry a node across.
  const position = node => { const out = []; for (; node.parentElement; node = node.parentElement) out.unshift([...node.parentElement.children].indexOf(node)); return out; };
  const locate = (doc, steps) => steps.reduce((node, index) => node?.children[index], doc.documentElement);
  const pieces = () => state.model.parts.flatMap(part => part.pieces);
  const items = () => pieces().flatMap(piece => piece.items);
  const say = (message, warning = false) => { status.textContent = message; status.classList.toggle('is-warning', warning); };

  // The module pages address a course as <bachelor>.<course>; a short id or an earlier alias is accepted in the address.
  const courseId = c => c.bachelor + '.' + c.id;
  function course() { return state.registry.courses.find(c => courseId(c) === state.course || c.id === state.course || (c.aliases || []).includes(state.course)) || state.registry.courses[0]; }
  function bachelor() { return state.registry.bachelors.find(b => b.id === course().bachelor); }
  function load() {
    const pilot = G.PILOTS[state.pilot];
    state.open = false; state.selected = null; state.part = 0; state.model = null;
    say('Loading the module page…'); panel.innerHTML = '';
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
      every.forEach(item => { item.node = swap(item.node); });
      if (!model.node || model.parts.some(part => part.pieces.some(piece => !piece.node)) || every.some(item => !item.node)) throw Error('The shown page and its copy no longer correspond.');
      // The format each part has on the page, read once before any preview changes it.
      model.all.forEach(item => { item.source = format(item.node, win); });
      state.fonts = new Map(model.all.map(item => [item.source.font, item.source.stack]));
      state.sizes = [...(win.AIWiseStudioBlocks?.sizes || [14, 16, 18, 22, 28, 36])];
      state.model = model; decorate(live);
      say(differs.length ? differs.length + ' block(s) differ from the recorded structure: ' + differs.join(', ') : model.blockPaths.length + ' blocks match the recorded structure', differs.length > 0);
      model.node.scrollIntoView({block: 'center'}); render();
    } catch (error) { say(error.message, true); panel.innerHTML = '<p>' + escape(error.message) + '</p>'; }
  }
  /* Format. A part's default is what the same kind of information has in the other
     components of the same kind on this page; where it is alone there, what the same
     kind has anywhere on the page. The most common value counts as the default.
     A choice applies to the one part or to every part of that kind, as the author
     picks each time; applied to all, it becomes the default they share. */
  const PROPS = [['font', 'Font'], ['size', 'Size'], ['align', 'Alignment']];
  function format(node, win) {
    const style = win.getComputedStyle(node), first = style.fontFamily.split(',')[0].trim().replace(/^["']|["']$/g, '');
    return {font: /^(-apple-system|BlinkMacSystemFont|system-ui|sans-serif|serif)$/.test(first) ? 'System font' : first, stack: style.fontFamily,
      size: Math.round(parseFloat(style.fontSize) * 10) / 10, align: {start: 'left', end: 'right'}[style.textAlign] || style.textAlign,
      box: /^(block|list-item|table-cell|flow-root)$/.test(style.display)};
  }
  // Alignment can only move wording that sits in a plain text box wider than the wording itself.
  // A label that its box hugs, or a title its template lays out, stays where the template puts it.
  function placed(item) {
    if (!item.source.box) return true;
    const doc = item.node.ownerDocument, style = doc.defaultView.getComputedStyle(item.node), range = doc.createRange();
    range.selectNodeContents(item.node);
    const lines = [...range.getClientRects()].filter(r => r.width > 1 && r.height > 1), outer = item.node.getBoundingClientRect();
    if (!lines.length) return false;
    const inner = outer.width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - parseFloat(style.borderLeftWidth) - parseFloat(style.borderRightWidth);
    return inner - Math.max(...lines.map(r => r.width)) < 4;
  }
  const chosen = (item, prop) => item.chosen?.[prop] ?? item.source[prop];
  // The other parts a part is compared with, and that a choice for "all" reaches.
  function peers(item) {
    const same = state.model.all.filter(other => other !== item && other.kind.id === item.kind.id), close = same.filter(other => other.component === item.component);
    return close.length ? {list: close, across: false} : {list: same, across: true};
  }
  // Worked out from what is shown now, so a choice applied to all parts of a kind is their default from then on.
  function standard(item) {
    const {list, across} = peers(item), out = {peers: list.length, across};
    for (const [prop] of PROPS) {
      const counts = new Map();
      for (const peer of list) counts.set(chosen(peer, prop), (counts.get(chosen(peer, prop)) || 0) + 1);
      const top = [...counts].sort((a, b) => b[1] - a[1] || (b[0] === chosen(item, prop)) - (a[0] === chosen(item, prop)))[0];
      out[prop] = top ? {value: top[0], share: top[1]} : {value: chosen(item, prop), share: 0};
    }
    return out;
  }
  const differs = item => { const usual = standard(item); return PROPS.some(([prop]) => chosen(item, prop) !== usual[prop].value); };
  const shown = (prop, value) => prop === 'size' ? value + ' px' : prop === 'align' ? ({left: 'Left', center: 'Centre', right: 'Right', justify: 'Justified'}[value] || value) : value;
  // A preview only: an inline style on the shown page, removed again when the choice equals what the page has.
  function preview(item) {
    const style = item.node.style, pick = prop => item.chosen?.[prop] !== undefined && item.chosen[prop] !== item.source[prop] ? item.chosen[prop] : null;
    style.fontFamily = pick('font') ? state.fonts.get(pick('font')) : '';
    style.fontSize = pick('size') ? pick('size') + 'px' : '';
    style.textAlign = pick('align') || '';
  }
  function formatControls(item) {
    if (item.slot) return 'Drawn by the <code>' + escape(item.piece.renderer) + '</code> renderer for the bachelor. No format choice in this prototype.';
    const usual = standard(item), where = usual.across ? 'on this page' : 'in components of this kind on this page', others = usual.peers + ' other ' + item.kind.plural + ' ' + where;
    const scope = !usual.peers ? '' : '<div class="lab-format"><label for="lab-format-scope">Apply to</label><select id="lab-format-scope" data-scope>'
      + '<option value="one"' + (item.all ? '' : ' selected') + '>This part only</option><option value="all"' + (item.all ? ' selected' : '') + '>All ' + (usual.peers + 1) + ' ' + escape(item.kind.plural) + (usual.across ? ' on this page' : ' of this kind') + '</option></select>'
      + '<small>' + (item.all ? 'A choice below changes all ' + (usual.peers + 1) + ' ' + escape(item.kind.plural + ' ' + where) + ' together and becomes their default.' : 'A choice below changes this part and leaves the others as they are.') + '</small></div>';
    return scope + PROPS.map(([prop, label]) => {
      const now = chosen(item, prop), base = usual[prop], all = base.share === usual.peers;
      const note = !usual.peers ? 'Default: the only one of its kind on this page.'
        : now === base.value ? 'Default: ' + (all ? 'the same as all ' + others : 'used by ' + base.share + ' of the ' + others) + '.'
        : 'Not the default. ' + (all ? 'All ' : base.share + ' of the ') + others + ' use ' + shown(prop, base.value) + '.';
      if (prop === 'align' && placed(item)) return '<div class="lab-format"><span>' + label + '</span><span>' + escape(shown(prop, now)) + '</span><small>Placed by the template of this component; no choice here.</small></div>';
      const choices = prop === 'font' ? [...state.fonts.keys()] : prop === 'size' ? state.sizes : ['left', 'center', 'right'];
      const values = [...new Set([base.value, item.source[prop], ...choices])];
      return '<div class="lab-format"><label for="lab-format-' + prop + '">' + label + '</label><select id="lab-format-' + prop + '" data-format="' + prop + '">'
        + values.map(value => '<option value="' + escape(value) + '"' + (value === now ? ' selected' : '') + '>' + escape(shown(prop, value)) + (value === base.value ? ' (default)' : value === item.source[prop] ? ' (on the page now)' : '') + '</option>').join('')
        + '</select><small>' + escape(note) + '</small></div>';
    }).join('') + '<small class="lab-muted">A choice is previewed on this page only. Nothing is saved.</small>';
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
     frame sits further out than any part can reach. The chosen item inside a part
     is shown as a tint without a line, so it adds no line that could meet another. */
  const INSET = 3, OUT = 6, GAP = 4, OUTSET = 12, SIDES = ['left', 'top', 'right', 'bottom'];
  function decorate(doc) {
    // The layer sits above the page content and below the page's own sticky header (z-index 30).
    const style = doc.createElement('style');
    style.textContent = '[data-lab-layer]{position:absolute;top:0;left:0;width:0;height:0;z-index:25;pointer-events:none}'
      + '[data-lab-frame]{position:absolute;box-sizing:border-box;border:2px solid #0969da;border-radius:4px}'
      + '[data-lab-frame=bachelor]{border-color:#bf8700}'
      + '[data-lab-frame][data-lab-current]{border-width:3px}'
      + '[data-lab-frame=item]{border:0;border-radius:3px;background:rgba(9,105,218,.14)}'
      + '[data-lab-frame=item][data-lab-tone=bachelor]{background:rgba(191,135,0,.16)}'
      + '[data-lab-frame=group]{border:2px dashed #1f2328;border-radius:8px}'
      + '[data-lab-group]:not([data-lab-open]),[data-lab-open] [data-lab-piece],[data-lab-open] [data-lab-item]{cursor:pointer}'
      // The page's floating feedback button and course switch would sit on top of the frames; the lab has its own course control.
      + '.fb-widget,.aiwise-course-switch{display:none!important}';
    doc.head.append(style);
    const layer = doc.createElement('div'); layer.setAttribute('data-lab-layer', ''); layer.setAttribute('aria-hidden', 'true'); doc.body.append(layer);
    state.layer = layer;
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
    // Several pieces can share one element's ancestry; the innermost marked element wins.
    doc.addEventListener('click', event => {
      if (!state.revealing) {
        // The innermost marked element wins: an item, else the first item of the part it sits in.
        const inside = selector => { const hit = event.target.closest?.(selector); return state.open && hit && state.model.node.contains(hit) ? hit : null; };
        const item = inside('[data-lab-item]'), piece = inside('[data-lab-piece]');
        if (item) select(Number(item.getAttribute('data-lab-item')), false);
        else if (piece) select(all[Number(piece.getAttribute('data-lab-piece'))].items[0].index, false);
        else if (event.target.closest?.('[data-lab-group]')) { state.open = true; render(); }
      }
      later();
    }, true);
    // The page moves under the layer when a card opens, a tab switches or an entrance animation ends.
    const later = () => { const win = doc.defaultView; win.requestAnimationFrame(paint); win.setTimeout(paint, 250); win.setTimeout(paint, 700); };
    for (const type of ['transitionend', 'animationend', 'scroll']) doc.addEventListener(type, paint, true);
    doc.defaultView.addEventListener('resize', paint);
    new doc.defaultView.ResizeObserver(paint).observe(state.model.node);
    new doc.defaultView.ResizeObserver(paint).observe(doc.documentElement);
    items().forEach((item, index) => { item.index = index; item.node.setAttribute('data-lab-item', index); });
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
    const win = layer.ownerDocument.defaultView, frames = [], items = [], picked = state.selected === null ? null : state.model.parts.flatMap(part => part.pieces).flatMap(piece => piece.items)[state.selected];
    model.node.toggleAttribute('data-lab-open', state.open);
    const group = model.node.getBoundingClientRect();
    if (group.width) frames.push({kind: 'group', left: group.left - OUTSET, top: group.top - OUTSET, right: group.right + OUTSET, bottom: group.bottom + OUTSET});
    if (state.open) for (const piece of pieces()) for (const run of piece.runs) {
      const rect = box(run, win);
      if (rect) items.push({piece, nodes: run, rect, inside: room(run, rect, win)});
    }
    for (const item of items) {
      const f = {kind: item.piece.scope, current: item.piece === picked?.piece, piece: item.piece.index};
      for (const side of SIDES) {
        const sign = side === 'left' || side === 'top' ? -1 : 1, out = (clearance(item, side, items, win) - GAP) / 2;
        // Inside when there is padding to run in; otherwise outside if the space allows; as a last resort a hair inside.
        const shift = item.inside[side] >= 2 * INSET ? -INSET : out >= 1.5 ? Math.min(OUT, out) : -Math.min(INSET, Math.max(1, item.inside[side] / 2));
        f[side] = item.rect[side] + sign * shift;
      }
      // A part too small to carry a frame is left unmarked instead of drawn over its neighbours.
      if (f.right - f.left > 16 && f.bottom - f.top > 12) frames.push(f);
    }
    const tint = state.open && picked ? visible(picked.node, win) : null;
    if (tint) frames.push({kind: 'item', tone: picked.scope, ...tint});
    while (layer.children.length > frames.length) layer.lastChild.remove();
    while (layer.children.length < frames.length) layer.append(layer.ownerDocument.createElement('div'));
    frames.forEach((f, i) => {
      const el = layer.children[i];
      el.setAttribute('data-lab-frame', f.kind); el.toggleAttribute('data-lab-current', !!f.current);
      if (f.tone) el.setAttribute('data-lab-tone', f.tone); else el.removeAttribute('data-lab-tone');
      if (f.piece === undefined) el.removeAttribute('data-lab-for'); else el.setAttribute('data-lab-for', f.piece);
      el.style.cssText = 'left:' + (f.left + win.scrollX) + 'px;top:' + (f.top + win.scrollY) + 'px;width:' + (f.right - f.left) + 'px;height:' + (f.bottom - f.top) + 'px';
    });
  }
  function select(index, reveal = true) {
    const item = items()[index], piece = item.piece, part = state.model.parts.find(p => p.pieces.includes(piece));
    state.selected = index; state.open = true; state.part = state.model.parts.indexOf(part);
    // Showing the part for the author must not count as the author choosing what was clicked to show it.
    if (reveal) {
      const closed = piece.node.matches('.fn-card:not(.open)') ? piece.node.querySelector('.fn-card-title') : null;
      const steps = [part.tab && !part.tab.classList.contains('active') ? part.tab : null, closed && !closed.contains(item.node) ? closed : null].filter(Boolean);
      state.revealing = true; try { steps.forEach(step => step.click()); } finally { state.revealing = false; }
    }
    paint(); render(); state.later?.();
    if (reveal) item.node.scrollIntoView({block: 'nearest'});
  }
  function audience(piece) {
    if (piece.scope === 'common') return 'Every bachelor: ' + state.registry.bachelors.map(b => b.name).join(', ') + '.';
    const b = bachelor();
    return b.name + ' only: ' + state.registry.courses.filter(c => c.bachelor === b.id).map(c => c.short_name).join(', ') + '.';
  }
  const tag = piece => '<span class="lab-tag is-' + piece.scope + '">' + (piece.scope === 'common' ? 'Common' : escape(bachelor().name)) + '</span>';
  // One row: the kind of information first, then the wording. \u0001 marks the row the description goes under.
  const row = (index, current, kind, wording, piece, extra = '') => (current ? '\u0001' : '') + '<button type="button" class="lab-piece' + extra + '" data-index="' + index + '" aria-current="' + current + '">'
    + (kind ? '<span class="lab-kind">' + escape(kind) + '</span>' : '') + '<span class="lab-text">' + escape(wording || 'Empty') + '</span>' + tag(piece) + '</button>';
  const itemRow = (item, extra) => row(item.index, item.index === state.selected, item.kind.name, item.text, item.piece, extra);
  function detail(item) {
    const piece = item.piece, kind = item.kind;
    const where = item.slot ? 'Bachelor slot <code>' + escape(item.slot) + '</code> (' + escape(piece.renderer) + ')'
      : 'Block <code>' + escape(item.path) + '</code>, ' + (item.keys.length > 1 ? 'fields ' : 'field ') + item.keys.map(key => '<code>' + escape(key) + '</code>').join(', ');
    const wording = item.text || 'Empty for this bachelor.';
    return '<section class="lab-detail"><strong>' + escape(kind.name) + '</strong> ' + tag(piece)
      + '<p class="lab-wording">' + escape(wording.length > 320 ? wording.slice(0, 320) + '…' : wording) + '</p>'
      + '<dl><dt>Kind of information</dt><dd>' + escape((kind.name === kind.group ? kind.name : kind.name + ' · ' + kind.group) + (kind.level ? ', level ' + kind.level + ' of ' + LEVELS : '')) + '</dd>'
      + '<dt>Format</dt><dd>' + formatControls(item) + '</dd>'
      + '<dt>Who would see a change</dt><dd>' + escape(audience(piece)) + '</dd><dt>Where it is stored today</dt><dd>' + where + '</dd></dl></section>';
  }
  // How the parts of the group are arranged right now. Read from the page; the template decides it.
  function layout() {
    const model = state.model;
    if (model.parts.some(part => part.tab)) return model.parts.length + ' tabs, one panel shown at a time';
    const columns = new Set(model.parts.map(part => Math.round(part.node.getBoundingClientRect().left))).size;
    return columns > 1 ? columns + ' columns side by side' : model.parts.length + ' ' + model.partName + 's stacked';
  }
  const ORDER = ['Heading', 'Label', 'Body', 'Supporting', 'Other'], LEVELS = Math.max(...G.KINDS.map(kind => kind.level || 0));
  const VIEWS = [['structure', 'By structure'], ['kind', 'By kind of information'], ['editor', 'As the editor lists it today']];
  function render() {
    const model = state.model; if (!model) return;
    const all = items(), picked = state.selected === null ? null : all[state.selected], cards = pieces().filter(p => p.role === 'Card').length;
    const summary = model.id === 'c2-comparison' ? model.parts.length + ' columns, ' + cards + ' cards' : model.parts.length + ' techniques, each with a label, a panel and an example';
    let html = '<h1>' + escape(model.label) + '</h1><p class="lab-muted">' + summary + '. Today the editor lists this as ' + model.blockPaths.length + ' separate blocks'
      + (model.slots.length ? ' and ' + model.slots.length + ' bachelor slots, opened in two different places' : '') + '.</p>'
      + '<p class="lab-muted">Layout: ' + escape(layout()) + '. Set by the template of this group; no choice in this prototype.</p>';
    if (!state.open) html += '<p>Select the outlined group on the page to open it.</p><div class="lab-row"><button type="button" class="lab-action" data-open>Open the group</button></div>';
    else {
      html += '<div class="lab-row" role="group" aria-label="List">' + VIEWS.map(([id, label]) => '<button type="button" class="lab-action" data-view="' + id + '" aria-pressed="' + (state.view === id) + '">' + label + '</button>').join('') + '</div>';
      if (state.view === 'editor') {
        const seen = new Set(), current = p => !!picked && (p.path ? picked.piece.path === p.path : picked.piece === p);
        html += '<h2>Common Studio</h2>' + pieces().filter(p => p.path && !seen.has(p.path) && seen.add(p.path)).map(p => row(p.items[0].index, current(p), '', p.path + ' · ' + (p.partial ? 'All tab labels together' : p.role + ': ' + p.name), p)).join('');
        if (model.slots.length) html += '<h2>Content Studio, ' + escape(bachelor().name) + '</h2>' + pieces().filter(p => p.slot).map(p => row(p.items[0].index, current(p), '', p.slot, p)).join('');
      } else if (state.view === 'kind') {
        // The same kind of information together, whichever part it sits in, so that a format out of line shows.
        for (const kind of [...new Set(all.map(item => item.kind))].sort((a, b) => ORDER.indexOf(a.group) - ORDER.indexOf(b.group) || G.KINDS.indexOf(a) - G.KINDS.indexOf(b))) {
          const own = all.filter(item => item.kind === kind), odd = own.filter(item => !item.slot && differs(item));
          html += '<h2>' + escape(kind.name) + ' <small>' + own.length + (own[0].slot ? '' : odd.length ? ' · ' + odd.length + ' not in the default format' : ' · all in the default format') + '</small></h2>'
            + own.map(item => row(item.index, item.index === state.selected, odd.includes(item) ? 'Not default' : '', item.text, item.piece)).join('');
        }
      } else html += model.parts.map((part, index) => {
        const open = index === state.part, count = part.pieces.reduce((n, piece) => n + piece.items.length, 0);
        return '<button type="button" class="lab-part" data-part="' + index + '" aria-expanded="' + open + '"><span>' + escape(part.name) + '</span><small>' + count + ' parts</small></button>'
          + (open ? part.pieces.map((piece, at) => piece.items.map((item, i) => itemRow(item, at && model.id === 'c2-comparison' ? ' is-inner' + (i ? '' : ' is-first') : '')).join('')).join('') : '');
      }).join('');
      // The description sits directly under the chosen row, where the author is looking.
      const rows = html.split('\u0001');
      html = rows.length === 2 ? rows[0] + rows[1].replace('</button>', '</button>' + detail(picked)) : rows.join('') + (picked ? detail(picked) : '');
      if (!picked) html += '<p class="lab-muted">Select a part to see what kind of information it is, its format and the default, who would see a change and where it is stored.</p>';
      html += '<h2>Reading this list</h2><p class="lab-muted"><span class="lab-tag is-common">Common</span> the same for every bachelor. <span class="lab-tag is-bachelor">' + escape(bachelor().name) + '</span> differs by bachelor.</p>'
        + '<p class="lab-muted">The kinds of information are a proposal made for this prototype. The pages do not declare them.</p>';
    }
    panel.innerHTML = html;
  }
  panel.addEventListener('click', event => {
    const piece = event.target.closest('[data-index]'), view = event.target.closest('[data-view]'), part = event.target.closest('[data-part]');
    if (piece) select(Number(piece.dataset.index));
    else if (view) { state.view = view.dataset.view; render(); }
    else if (part) { state.part = state.part === Number(part.dataset.part) ? -1 : Number(part.dataset.part); render(); }
    else if (event.target.closest('[data-open]')) { state.open = true; paint(); render(); }
  });
  panel.addEventListener('change', event => {
    const prop = event.target.dataset?.format, scope = event.target.dataset?.scope !== undefined, item = (prop || scope) && state.selected !== null ? items()[state.selected] : null;
    if (!item) return;
    const others = peers(item).list;
    if (prop) item.chosen = {...item.chosen, [prop]: prop === 'size' ? Number(event.target.value) : event.target.value};
    else item.all = event.target.value === 'all';
    // Applied to all, the others take this part's choices; taken back to one, they return to what the page has.
    if (item.all) others.forEach(other => { other.chosen = {...item.chosen}; other.all = true; });
    else if (scope) others.forEach(other => { other.chosen = undefined; other.all = false; });
    [item, ...others].forEach(preview); paint(); render(); state.later?.();
    panel.querySelector(prop ? '[data-format="' + prop + '"]' : '[data-scope]')?.focus();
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
