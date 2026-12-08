/* Editing on the page, first slice (Workspace remodel, pilot step 2).
   Behind a switch in Common Studio, for Common wording in C2, in English, and only for
   the functional comparison. A part chosen on the preview opens in a floating window.
   Typing goes through the editor's own text edit and Save draft is the editor's own
   save, so the draft, review and publishing path are the ones already in use.
   Which fields make up a part comes from lab/group-model.js. What is stored is still
   the block path and field name, so a change to that table cannot move saved text.
   See docs/workspace-remodel-direction.md. */
(() => {
  'use strict';
  const PILOT = 'c2-comparison', REMEMBER = 'aiwise-page-editing', MODEL = '../lab/group-model.js?v=page-editing-v1';
  const eligible = s => !!s && s.isCommon && s.chapter === 'c2' && s.locale === 'en';
  // A field keeps the white space the page has around its wording. The author edits what is between.
  const split = value => { const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(value); return {raw: value, lead: m[1], text: m[2], trail: m[3]}; };
  // Headings are one line: the catalogue's own headings, and whatever the kinds table ranks as a heading (a card title).
  const oneLine = (item, key) => key.startsWith('Heading') || !!item.kind.level;
  const remembered = () => { try { return sessionStorage.getItem(REMEMBER) === '1'; } catch { return false; } };
  const remember = value => { try { if (value) sessionStorage.setItem(REMEMBER, '1'); else sessionStorage.removeItem(REMEMBER); } catch { /* The switch then lasts until reload. */ } };
  let on = remembered(), live = null, loading = null;

  const PAGE = '[data-pe-layer]{position:absolute;top:0;left:0;width:0;height:0;z-index:25;pointer-events:none}'
    + '[data-pe-tint]{position:absolute;box-sizing:border-box;border-radius:4px;background:rgba(35,87,91,.10)}'
    + '[data-pe-tint=selected]{background:rgba(35,87,91,.20)}'
    + '[data-pe-part]{cursor:pointer}'
    + '[data-pe-part]:focus-visible{outline:2px solid #23575b;outline-offset:2px}';
  const WINDOW = `
    :host { all: initial; position: fixed; z-index: 900; font: 15px/1.45 'DM Sans', system-ui, sans-serif; color: #16363a; }
    :host([hidden]) { display: none; }
    *, *::before, *::after { box-sizing: border-box; }
    .box { width: 520px; min-width: min(300px, calc(100vw - 16px)); max-width: calc(100vw - 16px); min-height: 220px; max-height: calc(100dvh - 16px);
      padding: 0 16px 14px; overflow: auto; resize: both; border: 1px solid #9bb3b1; border-radius: 14px; background: #fff;
      box-shadow: 0 12px 32px rgb(13 48 51 / 16%), 0 2px 5px rgb(13 48 51 / 9%); }
    .head { position: sticky; top: 0; z-index: 1; display: flex; align-items: center; gap: 8px; margin: 0 -16px; padding: 9px 12px 9px 16px;
      background: #123e42; color: #fff; cursor: grab; touch-action: none; user-select: none; }
    .head:active { cursor: grabbing; }
    .kind { flex: 1; min-width: 0; font: 23px/1.15 'Instrument Serif', Georgia, serif; }
    .tag { padding: 3px 8px; border-radius: 6px; background: #daece7; color: #184f4b; font-size: 12px; font-weight: 600; }
    button, textarea { font: inherit; color: inherit; }
    button { cursor: pointer; }
    button:disabled { cursor: default; opacity: .55; }
    .close { flex: none; width: 32px; height: 32px; padding: 0; border: 1px solid #739292; border-radius: 8px; background: transparent; color: #fff; font-size: 22px; line-height: 1; }
    .close:hover { background: #31595c; }
    .where { margin: 10px 0 0; color: #50666a; font-size: 13px; overflow-wrap: anywhere; }
    .label { margin: 12px 0 5px; color: #23575b; font-size: 13px; font-weight: 700; }
    textarea { display: block; width: 100%; margin: 0 0 5px; padding: 7px 10px; resize: none; border: 1px solid #a9bfbd; border-radius: 7px; background: #fbfdfc; font-size: 15px; }
    textarea.is-bold { font-weight: 700; }
    .status { min-height: 1.45em; margin: 10px 0 0; color: #50666a; font-size: 13px; }
    .status[data-error=true] { color: #9a2a1f; }
    .actions { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin-top: 8px; }
    .save { min-height: 36px; padding: 6px 14px; border: 1px solid #23575b; border-radius: 8px; background: #23575b; color: #fff; font-weight: 600; }
    .save:hover:not(:disabled) { background: #1a4447; }
    .undo { padding: 4px 0; border: 0; background: none; color: #23575b; text-decoration: underline; text-underline-offset: 3px; font-size: 13px; }
    .undo[hidden] { display: none; }
    .foot { margin: 12px 0 0; padding: 8px 0 0; border-top: 1px solid #cddbd9; color: #50666a; font-size: 12px; }
    :is(button, textarea):focus-visible { outline: 2px solid #27746f; outline-offset: 2px; }
    .close:focus-visible { outline-color: #fff; }
    @media (pointer: coarse) { .close { width: 44px; height: 44px; } .save { min-height: 44px; } textarea { font-size: 16px; } }
  `;
  const el = (doc, tag, props = {}, children = []) => { const node = Object.assign(doc.createElement(tag), props); node.append(...children); return node; };
  const editing = () => window.AIWiseStudioEditing;
  const say = (s, text, error = false) => s.host.querySelectorAll('.cs-status').forEach(node => { node.textContent = text; node.dataset.error = String(error); });

  // The switch and its one-line explanation live in the editor's own toolbar.
  function control(s) {
    const actions = s.host.querySelector('.cs-actions'), toolbar = s.host.querySelector('.cs-toolbar');
    if (!actions || !toolbar || s.host.querySelector('[data-pe-switch]')) return;
    const button = el(document, 'button', {type: 'button', className: 'button', textContent: 'Edit on the page · trial'});
    button.setAttribute('data-pe-switch', ''); button.setAttribute('aria-pressed', String(on));
    const hint = el(document, 'p', {className: 'cs-language-status', hidden: !on}); hint.setAttribute('data-pe-hint', '');
    const edit = el(document, 'button', {type: 'button', className: 'button', textContent: 'Edit selected part', disabled: true}); edit.setAttribute('data-pe-edit', '');
    hint.append('Trial, functional comparison only: click a part of the comparison to select it, double-click it to edit. Everything else on this page still uses Edit. ', edit);
    button.addEventListener('click', () => {
      on = !on; remember(on);
      if (on) sync(s); else stop();
      draw(s);
    });
    edit.addEventListener('click', () => { if (live?.selected) open(live.selected); });
    actions.prepend(button); toolbar.after(hint);
  }
  function draw(s) {
    const button = s.host.querySelector('[data-pe-switch]'), hint = s.host.querySelector('[data-pe-hint]'), edit = s.host.querySelector('[data-pe-edit]');
    if (button) button.setAttribute('aria-pressed', String(on));
    if (hint) hint.hidden = !on;
    if (edit) edit.disabled = !(on && live?.s === s && live.selected);
  }
  function model(s) {
    if (window.AIWiseLabGroups) return true;
    loading ||= new Promise(resolve => { const script = el(document, 'script', {src: MODEL}); script.onload = script.onerror = resolve; document.head.append(script); });
    loading.then(() => {
      if (window.AIWiseLabGroups) { if (on && live?.s === s && !s.abort.signal.aborted) { sync(s); draw(s); } return; }
      loading = null; on = false; remember(false); draw(s);
      say(s, 'Editing on the page could not be loaded. Use Edit as before; nothing was changed.', true);
    });
    return false;
  }

  /* Called by Common Studio each time it has drawn the preview. */
  function sync(s) {
    if (!eligible(s) || !s.commonBlocks) return;
    if (live?.s !== s) {
      teardown(); live = {s};
      s.abort.signal.addEventListener('abort', () => { if (live?.s === s) teardown(); }, {once: true});
      control(s);
    }
    if (!on || !model(s)) return;
    if (!live.items && !start()) return;
    paint(); refresh();
  }
  function start() {
    const {s} = live, doc = s.frame.contentDocument, G = window.AIWiseLabGroups;
    let built;
    try { built = G.build(doc, s.commonBlocks, PILOT); }
    catch (error) {
      on = false; remember(false); draw(s);
      say(s, 'Editing on the page is not available here: ' + error.message + ' Use Edit as before.', true);
      return false;
    }
    live.group = built.node;
    live.items = built.parts.flatMap(part => part.pieces.flatMap(piece => piece.items.map(item => ({...item, piece, part}))));
    // The blocks of the group stop opening the side editor; their parts are chosen instead.
    live.owned = new Map();
    s.commonBlocks.filter(block => built.blockPaths.includes(block.path)).forEach(block => {
      const node = block.target || block.node, label = node.previousElementSibling?.matches('.cs-edit-label') ? node.previousElementSibling : null;
      live.owned.set(node, label);
      node.classList.remove('cs-editable'); node.removeAttribute('tabindex');
      // The preview styles these buttons with a display of their own, so the hidden attribute alone would not hide them.
      if (label) label.style.display = 'none';
    });
    live.items.forEach((item, index) => {
      item.focusable = item.node.hasAttribute('tabindex');
      item.node.setAttribute('data-pe-part', index);
      if (!item.focusable) item.node.tabIndex = 0;
    });
    live.style = el(doc, 'style', {textContent: PAGE}); doc.head.append(live.style);
    live.layer = el(doc, 'div'); live.layer.setAttribute('data-pe-layer', ''); live.layer.setAttribute('aria-hidden', 'true'); doc.body.append(live.layer);
    live.off = new AbortController();
    const signal = live.off.signal, part = event => {
      const node = event.target.closest?.('[data-pe-part]');
      return node && live.group.contains(node) ? live.items[Number(node.getAttribute('data-pe-part'))] : null;
    };
    doc.addEventListener('mouseover', event => { const item = part(event); if (item !== live.hovered) { live.hovered = item; paint(); } }, {signal});
    doc.addEventListener('click', event => {
      const item = part(event);
      if (item) { select(item); if (live.editing) open(item); }
      // A card opens or closes on the same click, so the tint is drawn again afterwards.
      later(paint);
    }, {signal});
    doc.addEventListener('dblclick', event => {
      const item = part(event); if (!item) return;
      doc.getSelection?.()?.removeAllRanges(); open(item);
    }, {signal});
    doc.addEventListener('focusin', event => { const item = part(event); if (item) select(item); }, {signal});
    doc.addEventListener('keydown', event => {
      if (event.key === 'Escape' && live.editing) { close(); return; }
      const item = part(event);
      // A card title already uses Enter to open its card. Use Edit selected part there.
      if (event.key !== 'Enter' || !item || event.target !== item.node || item.node.getAttribute('role') === 'button') return;
      event.preventDefault(); open(item);
    }, {signal});
    const view = doc.defaultView;
    if (view?.ResizeObserver) { live.resize = new view.ResizeObserver(() => paint()); live.resize.observe(live.group); }
    return true;
  }
  const later = fn => { const view = live?.s.frame.contentWindow; if (view?.requestAnimationFrame) view.requestAnimationFrame(() => { if (live?.items) fn(); }); else fn(); };
  function paint() {
    const {layer, hovered, selected} = live; if (!layer) return;
    layer.replaceChildren();
    const origin = layer.getBoundingClientRect?.(); if (!origin) return;
    const tint = (item, tone) => {
      const rect = item.node.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const box = el(layer.ownerDocument, 'div'); box.setAttribute('data-pe-tint', tone);
      Object.assign(box.style, {left: rect.left - origin.left - 3 + 'px', top: rect.top - origin.top - 2 + 'px', width: rect.width + 6 + 'px', height: rect.height + 4 + 'px'});
      layer.append(box);
    };
    if (hovered && hovered !== selected) tint(hovered, 'hover');
    if (selected) tint(selected, 'selected');
  }
  function select(item) {
    if (live.selected === item) return;
    live.selected = item; paint(); draw(live.s);
  }

  // The editor's own text edit: history, formatting runs, preview and the unsaved state all follow from it.
  function write(item, key, value) {
    const {s} = live;
    if (s.values[item.path][key] === value) return;
    editing().editText(s, editing().slotTarget(s, item.path, [key]), value);
  }
  function fit(field) { field.style.height = 'auto'; if (field.scrollHeight) field.style.height = field.scrollHeight + 2 + 'px'; }
  function windowHost() {
    if (live.host) return live.host;
    const host = el(document, 'div', {hidden: true}); host.setAttribute('data-pe-window', '');
    const shadow = host.attachShadow({mode: 'open'});
    shadow.append(el(document, 'style', {textContent: WINDOW}), live.box = el(document, 'div', {className: 'box'}));
    live.box.setAttribute('role', 'dialog'); live.box.setAttribute('aria-label', 'Edit this part');
    document.body.append(host);
    let drag = null;
    shadow.addEventListener('pointerdown', event => {
      const head = event.target.closest?.('.head'); if (!head || event.target.closest('button')) return;
      const rect = host.getBoundingClientRect(); drag = {x: event.clientX - rect.left, y: event.clientY - rect.top};
      head.setPointerCapture?.(event.pointerId); event.preventDefault();
    });
    shadow.addEventListener('pointermove', event => { if (drag) { live.at = {x: event.clientX - drag.x, y: event.clientY - drag.y}; place(); } });
    shadow.addEventListener('pointerup', () => { drag = null; });
    shadow.addEventListener('lostpointercapture', () => { drag = null; });
    // Escape closes from anywhere in the Workspace page, unless one of its own dialogs is open and takes the key.
    document.addEventListener('keydown', event => { if (event.key === 'Escape' && live?.host === host && live.editing && !document.querySelector('dialog[open]')) { event.preventDefault(); close(); } }, {signal: live.s.abort.signal});
    shadow.addEventListener('input', event => {
      const field = event.target, item = live.editing; if (!item || !field.matches?.('textarea')) return;
      const key = field.getAttribute('data-key'), parts = live.opened[key];
      // A pasted line break becomes a space.
      if (oneLine(item, key) && /[\r\n]/.test(field.value)) field.value = field.value.replace(/\s*[\r\n]+\s*/g, ' ');
      write(item, key, parts.lead + field.value + parts.trail);
      fit(field); state();
    });
    shadow.addEventListener('click', event => {
      const item = live.editing; if (!item) return;
      if (event.target.closest('[data-close]')) close();
      else if (event.target.closest('[data-save]')) live.s.host.querySelector('[data-cs-save]')?.click();
      else if (event.target.closest('[data-undo]')) {
        item.keys.forEach(key => write(item, key, live.opened[key].raw));
        refresh(); state();
      }
    });
    if (window.ResizeObserver) new ResizeObserver(() => { if (!host.hidden) place(); }).observe(live.box);
    window.addEventListener('resize', () => { if (live?.host === host && !host.hidden) place(); }, {signal: live.s.abort.signal});
    // The editor reports saving and its state in its own status line and Save button; the window repeats them.
    if (window.MutationObserver) {
      live.watch = new MutationObserver(() => state());
      const status = live.s.host.querySelector('.cs-status'), save = live.s.host.querySelector('[data-cs-save]');
      if (status) live.watch.observe(status, {childList: true, characterData: true, subtree: true, attributes: true});
      if (save) live.watch.observe(save, {attributes: true, attributeFilter: ['disabled']});
    }
    return live.host = host;
  }
  function open(item) {
    const {s} = live;
    if (!s.ready) return;
    if (s.blocked) { s.recoveryUI?.open(); return; }
    select(item);
    const host = windowHost(), box = live.box, fresh = host.hidden;
    live.editing = item;
    live.opened = Object.fromEntries(item.keys.map(key => [key, split(s.values[item.path][key])]));
    const shut = el(document, 'button', {type: 'button', className: 'close', textContent: '×'}); shut.setAttribute('data-close', ''); shut.setAttribute('aria-label', 'Close');
    const head = el(document, 'div', {className: 'head', title: 'Drag to move'}, [el(document, 'span', {className: 'kind', textContent: item.kind.name}), el(document, 'span', {className: 'tag', textContent: 'Common'}), shut]);
    const where = el(document, 'p', {className: 'where', textContent: ['Functional comparison', item.part.name, item.piece.role === 'Card' ? item.piece.name : ''].filter(Boolean).join(' · ')});
    const label = el(document, 'p', {className: 'label', id: 'pe-words', textContent: 'Wording'});
    const fields = item.keys.map(key => {
      const field = el(document, 'textarea', {rows: 1, value: live.opened[key].text, className: key.startsWith('Emphasis') ? 'is-bold' : ''});
      field.setAttribute('data-key', key); field.setAttribute('aria-labelledby', 'pe-words');
      return field;
    });
    const status = el(document, 'p', {className: 'status'}); status.setAttribute('role', 'status');
    const save = el(document, 'button', {type: 'button', className: 'save', textContent: 'Save draft'}); save.setAttribute('data-save', '');
    const undo = el(document, 'button', {type: 'button', className: 'undo', textContent: 'Undo changes to this part', hidden: true}); undo.setAttribute('data-undo', '');
    const foot = el(document, 'p', {className: 'foot', textContent: 'Shown to every bachelor. Save draft keeps it in this browser; Beta changes only after review.'});
    box.replaceChildren(head, where, label, ...fields, status, el(document, 'div', {className: 'actions'}, [save, undo]), foot);
    host.hidden = false;
    if (fresh) live.at = null;
    fields.forEach(fit); state(); place();
    fields[0]?.focus?.({preventScroll: true});
  }
  // Wording changed from elsewhere (the editor's undo, a reset) reaches the open window, except in the box being typed in.
  function refresh() {
    const item = live.editing; if (!item || !live.box) return;
    const active = live.host.shadowRoot.activeElement;
    live.box.querySelectorAll('textarea').forEach(field => {
      const now = split(live.s.values[item.path][field.getAttribute('data-key')]).text;
      if (field !== active && field.value !== now) { field.value = now; fit(field); }
    });
  }
  function state() {
    const item = live?.editing; if (!item || !live.box) return;
    const {s} = live, source = s.host.querySelector('.cs-status'), save = s.host.querySelector('[data-cs-save]'), status = live.box.querySelector('.status');
    const idle = !save || save.disabled;
    // The editor says "Unsaved edits" after every keystroke, also when the wording is back to what is saved.
    status.textContent = idle && /^Unsaved edits/.test(source?.textContent || '') ? 'Same as the saved draft.' : source?.textContent || '';
    status.dataset.error = source?.dataset.error || 'false';
    live.box.querySelector('[data-save]').disabled = idle;
    live.box.querySelector('[data-undo]').hidden = item.keys.every(key => s.values[item.path][key] === live.opened[key].raw);
  }
  function place() {
    const {host, box, at} = live; if (!host || host.hidden) return;
    const width = document.documentElement.clientWidth, height = document.documentElement.clientHeight, margin = 8;
    const clamp = (value, free) => Math.max(margin, Math.min(value, free - margin));
    // Centred when it opens. After that its corner stays where it is, so the window does not shift as the wording grows.
    live.at = {x: clamp(at?.x ?? (width - box.offsetWidth) / 2, width - box.offsetWidth), y: clamp(at?.y ?? (height - box.offsetHeight) / 2, height - box.offsetHeight)};
    host.style.left = live.at.x + 'px'; host.style.top = live.at.y + 'px';
  }
  function close() {
    if (!live?.editing) return;
    const item = live.editing; live.editing = null; live.host.hidden = true;
    item.node.focus?.({preventScroll: true});
  }

  function stop() {
    if (!live?.items) return;
    close();
    live.off.abort(); live.resize?.disconnect();
    // Parts first: a column heading is both a part and a block, and the block's own settings are what must remain.
    live.items.forEach(item => { item.node.removeAttribute('data-pe-part'); if (!item.focusable) item.node.removeAttribute('tabindex'); });
    live.owned.forEach((label, node) => { node.classList.add('cs-editable'); node.tabIndex = 0; if (label) label.style.display = ''; });
    live.layer.remove(); live.style.remove();
    live.items = live.owned = live.layer = live.style = live.group = live.hovered = live.selected = null;
  }
  function teardown() {
    if (!live) return;
    try { stop(); } catch { /* The preview it belonged to has already gone. */ }
    live.watch?.disconnect(); live.host?.remove(); live = null;
  }
  window.AIWisePageEditing = {sync, eligible, split,
    // Common Studio asks before opening its side editor for a block.
    owns: (s, node) => on && live?.s === s && !!live.owned?.has(node)};
})();
