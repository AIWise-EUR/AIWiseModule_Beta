/* Prototype only. What an author can do to a part besides rewording and styling it
   (stage 2 of docs/lab-build-plan.md): put one in, take one out, move it, give it
   another kind, let it differ for one bachelor, and emphasise or link some of its
   words. None of this is decided; the lists and names here are candidates set down
   so that they can be looked at.
   Every step is a preview on the shown page and one entry in the hub's list of
   operations (state.ops in group-view.js). Nothing is stored anywhere else. When a
   page is read again the hub hands the list back and `replay` repeats it in order.
   Parts are named by their lab identity. A larger thing, such as a card or a section,
   is named by the first part inside it and the number of steps up from that part. */
(() => {
  'use strict';
  // The frozen release reuses the same structural operations without mounting any editing controls.
  if (!window.AIWiseLab) {
    window.AIWiseLayoutEngine = install;
    return;
  }
  install(window.AIWiseLab);
  function install(lab) {
  const {state, G, escape, clip, hub} = lab;
  const tools = document.querySelector('.lab-tools');
  const kindOf = id => G.KINDS.find(kind => kind.id === id);
  // The kinds an author can give a part or add as a new part: headings below the section title, body text and what supports it. A candidate list.
  const OFFERED = ['sub-heading', 'title', 'concept', 'body', 'caution', 'evidence', 'note', 'notice'];
  /* Shapes the page's own script counts when the page loads (the stepper, the
     carousel), drawings and table cells. One more or one fewer would break the page,
     so the prototype does not add, move or take out these. */
  const FIXED = '.critique-stepper-tab,.critique-slide,.carousel-slide,.carousel-dot,svg,svg *,th,td,tr,.cycle-step';
  // Only standalone containers: never offer an arbitrary ancestor, slide or table cell.
  const BOX = '.card,.fn-card,.dual-card,.framework-card,.principle-card,.result-card,.checklist-card,.framing-box,.figure-box,.part-block,.template-block,.framework-transition-block,.sources-block,.hero-quote,.code-panel';
  const SECTION = 'section.section,section.hero';
  function containers(item) {
    const section=item.node.closest(SECTION);
    const box=item.node.parentElement?.closest(BOX);
    return {box:box && section?.contains(box) ? box : null, section};
  }
  function background(target) {
    const node=target.closest(BOX + ',' + SECTION);
    if (!node || node.closest('[data-lab-off="deleted"]')) return null;
    const level=node.matches(SECTION)?'section':'box';
    const item=hub.items().find(i=>node.contains(i.node) && containers(i)[level]===node);
    return item ? {item,level,node} : null;
  }
  const NAMES = {card: 'card', row: 'row', node: 'step', pane: 'technique', tab: 'technique', col: 'column', block: 'block', panel: 'panel', li: 'list item', p: 'paragraph'};
  let snapshot = null, origin = new WeakMap(), panel = null, chip = null;

  const doc = () => state.model.node.ownerDocument;
  // The course summary shares card styling but has no layout reference.
  // It is a fixed course slot, not a movable sibling of the description.
  const shape = node => node.matches('[data-slot="course.summary"]') ? 'course.summary' : node.tagName.toLowerCase() + (node.classList[0] ? '.' + node.classList[0] : '');
  // The neighbours of the same shape, the node itself among them, without what was deleted.
  const alike = node => [...node.parentElement.children].filter(other => shape(other) === shape(node) && other.getAttribute('data-lab-off') !== 'deleted');
  // The repeated thing a part belongs to: the nearest element at or above it with a neighbour of its shape. A card among cards, a paragraph among paragraphs.
  function unitOf(node) {
    const section = node.closest('section');
    for (let up = node; up?.parentElement && up !== section && up !== node.ownerDocument.body; up = up.parentElement) if (alike(up).length > 1 || up.hasAttribute('data-lab-added')) return up.matches(FIXED) ? null : up;
    return null;
  }
  // A tab and its panel are one thing in two places: what is done to one is done to the other.
  function partner(node) {
    const panel = node.closest('.technique-panel'); if (!panel) return null;
    if (node.matches('.technique-tab')) return panel.querySelector('.technique-pane[data-pane="' + node.dataset.tab + '"]');
    if (node.matches('.technique-pane')) return panel.querySelector('.technique-tab[data-tab="' + node.dataset.pane + '"]');
    return null;
  }
  const nameOf = (unit, item) => NAMES[(unit.classList[0] || unit.tagName.toLowerCase()).split('-').pop()] || (unit === item.node ? item.kind.name.toLowerCase() : 'group');
  const inside = node => hub.items().filter(item => node.contains(item.node));
  const titleOf = node => clip((inside(node).find(item => item.text || item.words)?.node.textContent || '').replace(/\s+/g, ' ').trim(), 32);
  // A node's name in the list of operations: its first part, and the steps up from that part to the node.
  function refOf(node) {
    const item = node && inside(node)[0]; if (!item) return null;
    let up = 0; for (let at = item.node; at !== node; at = at.parentElement) up++;
    return item.id + '^' + up;
  }
  function nodeAt(ref) {
    if (!ref) return null;
    const cut = ref.lastIndexOf('^'); let node = hub.items().find(item => item.id === ref.slice(0, cut))?.node;
    for (let up = Number(ref.slice(cut + 1)); up > 0 && node; up--) node = node.parentElement;
    return node || null;
  }
  const sectionOf = node => state.model.sections.find(section => section.node === node.closest('section')) || null;
  // After the page's parts changed places: the sections in page order, and everyone who lists them told.
  function tidy() {
    const model = state.model;
    model.sections.sort((a, b) => a.node.compareDocumentPosition(b.node) & 4 ? -1 : 1);
    for (const section of model.sections) section.off = section.node.getAttribute('data-lab-off') || '';
    for (const piece of model.pieces) piece.section = sectionOf(piece.node);
    // The numbers on the technique tabs are the page's own, not wording. They follow the order, so a preview does not read 1, 7, 2.
    for (const tabs of model.node.querySelectorAll('.technique-tabs')) [...tabs.querySelectorAll('.technique-tab')].filter(tab => tab.getAttribute('data-lab-off') !== 'deleted').forEach((tab, i) => { const number = tab.querySelector('.technique-num'); if (number) number.textContent = i + 1; });
  }

  /* The page as it was read, kept beside the shown page. A copy of a card or a section
     is taken from here, so it has the shape the page has, whatever was typed, styled
     or marked in the original since. */
  function begin(body) { snapshot = body.cloneNode(true); origin = new WeakMap(); pair(body, snapshot); }
  function pair(node, copy) { origin.set(node, copy); for (let i = 0; i < node.children.length; i++) if (copy.children[i]) pair(node.children[i], copy.children[i]); }
  const path = (root, node) => { const out = []; for (; node && node !== root; node = node.parentElement) out.unshift([...node.parentElement.children].indexOf(node)); return out; };
  const walk = (root, steps) => steps.reduce((node, index) => node?.children[index], root);
  function copyOf(node) {
    const from = origin.get(node); if (!from) return null;
    const clone = doc().importNode(from, true);
    pair(clone, from);
    // A copy is a new thing: it takes no identifier, no bachelor wording and none of the page's state with it.
    for (const el of [clone, ...clone.querySelectorAll('*')]) {
      for (const attribute of [...el.attributes]) if (/^(id|tabindex|on.*|data-lab-.*|data-cs-.*|data-review-.*)$/.test(attribute.name)) el.removeAttribute(attribute.name);
      if (el.hasAttribute('data-slot')) { el.removeAttribute('data-slot'); el.replaceChildren(); }
      el.classList.remove('active', 'open');
    }
    return clone;
  }
  // The page's scripts found their cards and tabs when the page loaded. A copy is given the same behaviour here.
  function wire(clone) {
    const all = selector => [clone, ...clone.querySelectorAll(selector)].filter(node => node.matches(selector));
    for (const title of all('.fn-card-title,.sl-item-title')) title.addEventListener('click', () => title.parentElement.classList.toggle('open'));
    for (const tab of all('.technique-tab')) tab.addEventListener('click', () => {
      const group = tab.closest('.technique-panel');
      group.querySelectorAll('.technique-tab,.technique-pane').forEach(node => node.classList.remove('active'));
      tab.classList.add('active'); group.querySelector('.technique-pane[data-pane="' + tab.dataset.tab + '"]')?.classList.add('active');
    });
  }
  // The parts of a copy: one for each part of what it was copied from, with the kind's name where the wording will go.
  function settle(source, clone, id, count, name, prune) {
    const from = origin.get(source), blocks = new Map(), twinOf = node => origin.get(node) && walk(clone, path(from, origin.get(node)));
    // Places are read before anything is cut from the copy, while it still has the shape of what it was copied from.
    const pairs = inside(source).filter(item => !item.slot).map(item => [item, twinOf(item.node), source.contains(item.piece.node) ? twinOf(item.piece.node) || clone : null]);
    prune?.();
    for (const [item, node, blockNode] of pairs) {
      if (!node || !clone.contains(node)) continue;
      let piece = item.piece;
      // A block inside what was copied has a block of its own in the copy; a copy made inside a block belongs to that block.
      if (blockNode) {
        if (!blocks.has(piece)) blocks.set(piece, hub.adoptPiece({role: 'Block', name: 'New ' + name, node: clone.contains(blockNode) ? blockNode : clone, scope: 'common', path: null, id: id + '/b' + blocks.size, items: [], added: true}));
        piece = blocks.get(piece);
      }
      const run = hub.words(node), live = item.places && item.places.every(at => run[at]) ? item.places.map(at => run[at]) : null, kind = item.base.kind;
      live?.forEach((text, i) => { text.nodeValue = i ? '' : kind.name; });
      hub.adopt({kind, node, id: id + '/' + count.n++, path: null, component: item.component, keys: [...item.base.keys], places: item.places, live, values: live ? live.map(text => text.nodeValue) : [], text: live ? kind.name : '', added: true}, piece);
    }
  }

  /* Putting in, in the three sizes of the direction record: one more of the same (a
     copy of the shape, after the one chosen), one more part inside a block (after the
     part chosen), and a whole new section (after the section being worked in). The
     place is the thing chosen; what to add is chosen after it. */
  // A new lobby section needs its own text scale. The main orientation title
  // and the card descriptions are not suitable typography samples here.
  const homeType = {
    'section-title':'margin:0 0 10px;font-size:20px;font-weight:700;line-height:1.3;letter-spacing:-0.005em;color:var(--text)',
    'sub-heading':'margin:0 0 8px;font-size:17px;font-weight:600;line-height:1.4;color:var(--text)',
    body:'margin:0;max-width:720px;font-size:15px;font-weight:400;line-height:1.7;color:var(--text)',
    note:'margin:0;max-width:720px;font-size:13px;font-weight:400;line-height:1.55;color:var(--muted)'
  };
  function add(op) {
    const id = op.targets[0], count = {n: 0}, model = state.model;
    let first = model.items.length;
    if (op.as === 'copy') {
      const node = nodeAt(op.of); if (!node) return null;
      const other = partner(node), clone = copyOf(node), twin = other && copyOf(other); if (!clone) return null;
      if (twin) {
        // The tab and the panel of a new technique find each other by a name of their own.
        const [tab, pane] = node.matches('.technique-tab') ? [clone, twin] : [twin, clone];
        tab.dataset.tab = pane.dataset.pane = id;
      }
      for (const [source, copy] of twin ? [[node, clone], [other, twin]] : [[node, clone]]) {
        copy.setAttribute('data-lab-added', id); source.after(copy); wire(copy);
        settle(source, copy, id, count, op.name || 'part');
      }
    } else if (op.as === 'part') {
      const after = hub.items().find(item => item.id === op.after), kind = kindOf(op.kind); if (!after || !kind) return null;
      // The new part goes after the chosen one, as a block of its own and not inside a line of text.
      let anchor = after.node; const win = doc().defaultView, stop = anchor.closest('section');
      while (anchor.parentElement && anchor.parentElement !== stop && /^inline/.test(win.getComputedStyle(anchor).display)) anchor = anchor.parentElement;
      const node = doc().createElement(anchor.tagName === 'LI' ? 'li' : 'div'); node.textContent = kind.name;
      node.setAttribute('data-lab-added', id); dress(node, kind); anchor.after(node);
      const block = hub.wholeOf(after), piece = block.node.contains(node) ? block : hub.adoptPiece({role: 'Block', name: 'New ' + kind.name.toLowerCase(), node, scope: 'common', path: null, id: id + '/b0', items: [], added: true});
      hub.adopt({kind, node, id: id + '/0', path: null, component: 'added', keys: ['Text'], places: [0], live: [node.firstChild], values: [kind.name], text: kind.name, added: true, made: true}, piece);
    } else if (op.as === 'section' && state.chapter === 'home') {
      /* The home page has no two sections alike (opening, link, cards, video, page end),
         so a copy of the one chosen gives a second footer or a second video, and wording
         typed into a copy of the page end is an 11px line nobody can read (owner,
         2026-12-16). A new section here is made, not copied: a title and one paragraph,
         as wide as the cards. The page end stays last. */
      const after = nodeAt(op.after)?.closest('section'); if (!after) return null;
      const section = doc().createElement('section'), title = kindOf('section-title'), body = kindOf('body');
      section.className = 'section'; section.id = 'section-' + id; section.setAttribute('data-lab-added', id);
      section.style.cssText = 'box-sizing:border-box;width:100%;max-width:1080px;margin:0 auto;padding:12px 32px 28px;background:none;animation:none';
      const parts = [[title, 'h3'], [body, 'p']];
      for (const [kind, tag] of parts) {
        const node = doc().createElement(tag);
        node.textContent = kind.name;
        node.style.cssText = homeType[kind.id];
        section.append(node);
      }
      if (after.matches('.page-end')) after.before(section); else after.after(section);
      model.sections.push({id: section.id, node: section, title: 'New section', added: true});
      const piece = hub.adoptPiece({role: 'Block', name: 'New section', node: section, scope: 'common', path: null, id: id + '/b0', items: [], added: true});
      parts.forEach(([kind], i) => { const node = section.children[i]; hub.adopt({kind, node, id: id + '/' + i, homeText: true, path: null, component: 'added', keys: ['Text'], places: [0], live: [node.firstChild], values: [kind.name], text: kind.name, added: true, made: true}, piece); });
    } else if (op.as === 'section') {
      const after = nodeAt(op.after), from = after?.matches('.section') ? after : model.sections.find(section => section.node.matches('.section') && origin.get(section.node))?.node;
      const clone = after && from && copyOf(from); if (!clone) return null;
      /* A new section starts with what every section opens with: its tag, its title
         and one paragraph. The rest of the section it was shaped after is left out. */
      const opening = [...from.children].findIndex(child => inside(child).some(item => item.base.kind.group === 'Body'));
      clone.id = 'section-' + id; clone.setAttribute('data-lab-added', id); after.after(clone);
      model.sections.push({id: clone.id, node: clone, title: 'New section', added: true});
      settle(from, clone, id, count, 'section', () => {
        [...clone.children].forEach((child, i) => { if (opening < 0 ? i > 1 : i > opening) child.remove(); });
        for (const el of [...clone.querySelectorAll('*')]) if (clone.contains(el)) { const before = el.previousElementSibling; if (before && shape(before) === shape(el)) el.remove(); }
      });
    }
    tidy();
    return model.items[first] || null;
  }
  /* Hidden parts remain dimmed for authors and are absent for readers. The owner
     now permits direct deletion from the page's Actions panel (2026-12-10).
     Hidden items can also be deleted from Tools. Both paths use the same operation
     and can be undone from the change list during this visit. */
  function off(node, how) {
    for (const each of [node, partner(node)].filter(Boolean)) { if (how) each.setAttribute('data-lab-off', how); else each.removeAttribute('data-lab-off'); }
    // With the showing tab taken out, the first one still there is shown.
    if (how && node.closest('.technique-panel') && [node, partner(node)].some(each => each?.matches('.technique-tab.active'))) {
      const next = [...node.closest('.technique-panel').querySelectorAll('.technique-tab')].find(tab => !tab.hasAttribute('data-lab-off'));
      if (next) hub.quietly(() => next.click());
    }
    tidy();
  }
  // Moving: a thing changes places with a neighbour of its own shape. The list keeps where it ended up, as the neighbours on either side.
  function put(node, before, after) {
    const other = partner(node);
    if (before && before.parentElement === node.parentElement) { before.before(node); if (other && partner(before)) partner(before).before(other); }
    else if (after && after.parentElement === node.parentElement) { after.after(node); if (other && partner(after)) partner(after).after(other); }
    tidy();
  }

  /* Another kind. The part takes the look the page gives that kind, read from a part
     of that kind on this page, so a caution made here looks like the page's cautions.
     Only the look changes in this prototype; what a change of kind would do to the
     stored wording is not worked out. */
  // The sort of card, row or panel a part stands in; '' where its text stands free in a section.
  const FREE = ['h3', 'section-body', 'sub-tag', 'part-header', 'framework-heading', 'framework-text', 'anatomy-intro'];
  function around(item) {
    const component = item.component === 'added' ? item.piece?.items?.find(other => !other.added)?.component : item.component;
    return !component || FREE.includes(component) ? '' : component;
  }
  function dress(node, kind, place = '') {
    const sheet = doc().querySelector('style[data-lab-kinds]') || doc().head.appendChild(Object.assign(doc().createElement('style'), {textContent: ''}));
    sheet.setAttribute('data-lab-kinds', '');
    // In a card the look comes from the same sort of card: the titles of two sorts differ.
    const alike = item => item.base.kind.id === kind.id && item.kind === item.base.kind && !item.look && !item.added;
    const near = place && state.model.all.some(item => alike(item) && item.component === place), name = kind.id + (near ? '@' + place : '');
    if (!sheet.textContent.includes('"' + name + '"')) {
      const models = state.model.all.filter(item => alike(item) && (!near || item.component === place));
      const model = models.find(item => item.node.getBoundingClientRect().height) || models[0];
      if (model) {
        const style = doc().defaultView.getComputedStyle(model.node), sides = ['top', 'right', 'bottom', 'left'], corners = ['top-left', 'top-right', 'bottom-right', 'bottom-left'];
        const names = ['font-family', 'font-size', 'font-weight', 'font-style', 'line-height', 'letter-spacing', 'text-transform', 'text-align', 'color', 'background-color'];
        const frame = ['margin-top', 'margin-bottom',
          ...sides.flatMap(side => ['padding-' + side, 'border-' + side + '-width', 'border-' + side + '-style', 'border-' + side + '-color']), ...corners.map(corner => 'border-' + corner + '-radius')];
        const rules = keys => keys.map(key => key + ':' + style.getPropertyValue(key)).join(';');
        // Repeated so that it outweighs the page's own rules for the element; a style picked in the window still comes on top.
        sheet.textContent += 'html [data-lab-kind="' + name + '"][data-lab-kind][data-lab-kind][data-lab-kind]{' + rules(names) + '}'
          + 'html [data-lab-kind="' + name + '"][data-lab-kind][data-lab-kind]:not([data-lab-row]){' + rules(frame) + (style.display === 'inline' ? '' : ';display:block') + '}';
      }
    }
    // A title that is also a row, with its open and close sign at the end, stays a row with its own spacing.
    if (/flex|grid/.test(doc().defaultView.getComputedStyle(node).display)) node.setAttribute('data-lab-row', '');
    node.setAttribute('data-lab-kind', name);
  }
  function setKind(item, id) {
    const kind = kindOf(id) || item.base.kind;
    item.kind = kind;
    if (item.homeText && homeType[kind.id]) {
      item.node.removeAttribute('data-lab-kind');
      item.node.style.cssText = homeType[kind.id];
    } else {
      if (kind !== item.base.kind || item.made) dress(item.node, kind, around(item));
      else { item.node.removeAttribute('data-lab-kind'); item.node.removeAttribute('data-lab-row'); }
      item.node.style.cssText = '';
    }
    item.source = hub.format(item.node);
    if (item.look) hub.preview(item);
  }
  /* The types a part can be given, always in the same order. Text that stands free in a
     section can take any type the page has. Text in a card, row or panel only takes the
     types that kind of card already has: a section title does not fit in a card. Labels,
     buttons and drawings keep their type. */
  const TYPES = ['section-title', 'sub-heading', 'title', 'concept', 'body', 'caution', 'evidence', 'note', 'notice'];
  function typeChoices(item) {
    if (item.homeText) return TYPES.filter(id => homeType[id]).map(kindOf);
    const place = around(item), fixed = !TYPES.includes(item.base.kind.id);
    const fits = kind => kind === item.base.kind || kind === item.kind || (!fixed && state.model.all.some(other =>
      other.base.kind === kind && !other.added && (!place || other.component === place)));
    const choices = TYPES.map(kindOf).filter(fits);
    return choices.includes(item.base.kind) ? choices : [item.base.kind, ...choices];
  }
  function changeType(item,id) {
    if (item.slot || item.kind.id===id || !typeChoices(item).some(k=>k.id===id)) return;
    setKind(item,id);
    hub.record('kind', '', [{id: item.id, place: hub.placeOf(item)}], item.kind === item.base.kind ? null : {kind: item.kind.id});
    render();
  }
  /* Different for one bachelor. Common wording becomes that bachelor's own: what is
     typed from then on is shown to that bachelor only, and the others keep the Common
     wording. */
  function differ(item, on) { item.scope = on ? 'bachelor' : 'common'; item.differs = !!on; }
  /* Inside the wording: emphasis or a link on some of the words. The run of wording is
     cut in three, and the middle one is wrapped. The list keeps the three pieces as
     they stood, so that replaying does not depend on what was typed before. */
  function cut(item, op) {
    const node = item.live?.[op.run]; if (!node) return false;
    const wrap = doc().createElement(op.how === 'link' ? 'a' : 'strong'), middle = doc().createTextNode(op.parts[1]), rest = doc().createTextNode(op.parts[2]);
    if (op.how === 'link') { wrap.href = op.href; wrap.target = '_blank'; wrap.rel = 'noopener'; }
    wrap.setAttribute('data-lab-mark', op.how); wrap.append(middle);
    node.nodeValue = op.parts[0]; node.after(wrap, rest);
    const own = item.keys[op.run], runs = [[node, own], [middle, (op.how === 'link' ? 'Link' : 'Emphasis') + ' (added)'], [rest, own]].filter(([text]) => text.nodeValue.trim());
    item.live.splice(op.run, 1, ...runs.map(run => run[0])); item.keys.splice(op.run, 1, ...runs.map(run => run[1])); item.values.splice(op.run, 1, ...runs.map(run => run[0].nodeValue));
    if (item.words) item.words.splice(op.run, 1, ...runs.map(run => run[0].nodeValue.trim()));
    item.marked = true;
    return true;
  }
  function mark(item, run, start, end, how, href) {
    const value = item.live?.[run]?.nodeValue; if (value === undefined) return false;
    // The window shows the wording without the white space the page has around it.
    const lead = value.length - value.trimStart().length, parts = [value.slice(0, lead + start), value.slice(lead + start, lead + end), value.slice(lead + end)];
    if (!parts[1].trim()) return false;
    if (how === 'link') { if (!href) return false; if (!/^(https?:\/\/|mailto:)/i.test(href)) href = 'https://' + href.replace(/^[a-z]+:/i, ''); }
    const op = {run, how, href, parts};
    if (!cut(item, op)) return false;
    hub.record('inline', hub.whoOf(item), [{id: item.id, place: hub.placeOf(item)}], op, true);
    return true;
  }
  // The wording of a part as the page has it: no marks of this visit, nothing typed. The list is not touched.
  function plain(item) {
    if (item.marked) {
      for (const wrap of [...item.node.querySelectorAll('[data-lab-mark]')]) wrap.replaceWith(...wrap.childNodes);
      item.node.normalize();
      const run = hub.words(item.node);
      item.live = item.places.map(at => run[at]); item.keys = [...item.base.keys]; item.values = [...item.base.values]; item.marked = false;
    }
    item.live?.forEach((text, i) => { text.nodeValue = item.values[i]; }); item.words = undefined;
  }
  // Takes every mark made in this visit out of a part's wording, the Common ones and the bachelor's.
  function unmark(item) {
    plain(item);
    for (const who of ['', lab.bachelor().id]) hub.record('inline', who, [{id: item.id}], null);
  }
  // The wording of a part built again from what the list still holds for it: its marks in order, then what was typed.
  function again(item) {
    plain(item);
    const b = lab.bachelor().id, mine = state.ops.filter(op => op.chapter === state.chapter && op.targets.includes(item.id) && (!op.who || op.who === b));
    for (const op of mine) if (op.type === 'inline') cut(item, op);
    const typed = mine.find(op => op.type === 'words' && op.who === hub.whoOf(item));
    if (typed && item.live && typed.words.length === item.live.length) { item.words = [...typed.words]; item.live.forEach((text, i) => { text.nodeValue = hub.edge(item.values[i], item.words[i]); }); }
  }
  /* Common again: only what is the bachelor's is let go, its wording and the marks made
     in it. What is Common stays as it was, marks and wording included, for every
     bachelor (R13). Kind and style are Common too and stay. */
  function commonAgain(item) {
    const b = lab.bachelor().id;
    differ(item, false);
    for (const type of ['differ', 'words', 'inline']) hub.record(type, b, [{id: item.id}], null);
    again(item);
  }
  // Puts a part back as the page has it. The hub then restores what is left of wording and style.
  function restore(item) {
    if (item.differs) commonAgain(item);
    unmark(item);
    if (item.kind !== item.base.kind) setKind(item, null);
    hub.record('kind', '', [{id: item.id}], null);
  }
  function replay(ops) {
    const find = id => hub.items().find(item => item.id === id);
    for (const op of ops) {
      if (op.teamLayout) {
        // Only accept the same part, row and section targets the editor offers.
        const resolve = ref => {
          const node = nodeAt(ref), item = ref && find(ref.split('^')[0]);
          if (!node || !item) return null;
          const {part, unit, section} = levels(item);
          if (op.type==='off' && op.how==='deleted' && node.matches(BOX) && node.closest(SECTION) && node.contains(item.node)) return node;
          return [part, unit, section].includes(node) ? node : null;
        };
        const id = op.targets[0], node = resolve(id);
        let ok = false;
        if (op.type === 'add') {
          const from = resolve(op.of || op.after);
          const allowed = op.as === 'part' ? find(op.after) && OFFERED.includes(op.kind)
            : op.as === 'section' ? from?.matches('section') : from && !from.matches('section') && !from.matches(FIXED);
          ok = allowed && add(op);
        } else if (op.type === 'move' && node) {
          const row = alike(node), before = resolve(op.before), after = resolve(op.after);
          ok = row.includes(before) || row.includes(after);
          if (ok) put(node, row.includes(before) ? before : null, row.includes(after) ? after : null);
        } else if (op.type === 'off' && node) { off(node, op.how); ok = true; }
        else if (op.type === 'words') ok = find(id)?.added && find(id).live?.length === op.words.length;
        if (!ok && lab.readOnly) throw Error('Layout target unavailable');
        if (!ok) window.AIWiseLayouts?.invalid();
        continue;
      }
      if (op.type === 'add') add(op);
      else if (op.type === 'move') { const node = nodeAt(op.targets[0]); if (node) put(node, nodeAt(op.before), nodeAt(op.after)); }
      else if (op.type === 'off') { const node = nodeAt(op.targets[0]); if (node) off(node, op.how); }
      else if (op.type === 'kind') { const item = find(op.targets[0]); if (item) setKind(item, op.kind); }
      else if (op.type === 'differ') { const item = find(op.targets[0]); if (item) differ(item, true); }
      else if (op.type === 'inline') { const item = find(op.targets[0]); if (item) cut(item, op); }
    }
  }

  /* What does not fit any more. A row that was one line and now wraps, or a strip that
     has become wider than its space, is said in the status line: the question of what
     keeps a change from breaking its surroundings is open, and this only makes the
     break visible. */
  const lines = node => node.isConnected ? new Set(alike(node).filter(each => each.offsetHeight).map(each => Math.round(each.getBoundingClientRect().top))).size : 0;
  const measure = node => ({rows: lines(node), wide: node.parentElement.scrollWidth - node.parentElement.clientWidth > 1});
  function fits(node, before) {
    // The practice sample is a grid made to wrap.
    if (window.AIWisePractice) { hub.say(''); return; }
    const now = measure(node);
    if (before.rows === 1 && now.rows > 1) hub.say('This row was one line and now wraps onto a second: it no longer fits its space.', true);
    else if (!before.wide && now.wide) hub.say('This row is now wider than the space it has.', true);
    else hub.say('');
  }

  /* The panel. It lists, for the chosen part, what can be done at each level: the part,
     the repeated thing it belongs to, and its section. What cannot be done is shown
     too, with the reason, so an author sees what a part allows when choosing it. */
  const levels = item => {
    const unit = unitOf(item.node), section = item.node.closest('section');
    return {part: item.node, box: containers(item).box, unit, section, same: unit === item.node, name: unit ? nameOf(unit, item) : ''};
  };
  if (lab.readOnly) return {begin, replay};
  const button = (act, level, label, on = true, extra = '') => '<button type="button" data-act="' + act + '" data-level="' + level + '"' + (on ? '' : ' disabled') + extra + '>' + label + '</button>';
  const offNow = node => node.getAttribute('data-lab-off') || '';
  function render() {
    const item = hub.picked();
    if (!panel || panel.hidden) return;
    if (!item) { panel.innerHTML = '<div class="lab-actions-head"><h2>Actions</h2><button type="button" class="lab-close" data-close aria-label="Close">×</button></div><p class="lab-actions-note">Select a part on the page first.</p>'; return; }
    const at = levels(item), unit = at.unit, section = at.section, typeable = !!item.live && !item.example, b = lab.bachelor();
    const taking = (level, node) => button('hide', level, offNow(node) === 'hidden' ? 'Show again' : 'Hide', true, ' aria-pressed="' + (offNow(node) === 'hidden') + '"')
      + button('delete', level, 'Delete', true, ' title="Delete this item. Undo is available under Tools."');
    const moving = (level, node) => { const row = alike(node), i = row.indexOf(node); return button('earlier', level, 'Move earlier', i > 0) + button('later', level, 'Move later', i >= 0 && i < row.length - 1); };
    const kinds = OFFERED.map(kindOf).filter(kind => state.model.all.some(other => other.base.kind === kind && !other.added));
    let html = '<div class="lab-actions-head"><h2>Actions</h2><button type="button" class="lab-close" data-close aria-label="Close">×</button></div>'
      + '<p class="lab-actions-note">Delete asks for confirmation before removing the chosen part, card or section. Undo it under Tools in the side menu. Other actions remain candidates for discussion. ' + (window.AIWiseWorkspaceRecovery ? 'Recovery is stored in this browser only; nothing is shared or published.' : 'Nothing is saved in this prototype.') + '</p>';
    // The part itself.
    html += '<section><h3>This part <span>' + escape(item.kind.name) + '</span></h3>';
    if (item.slot) html += '<p class="lab-actions-why">This part differs by bachelor already. Its kind stays as it is in this prototype.</p>';
    else html += '<label class="lab-actions-field">Kind <select data-kind>' + typeChoices(item).map(kind => '<option value="' + kind.id + '"' + (kind === item.kind ? ' selected' : '') + '>' + escape(kind.name) + (kind === item.base.kind ? ' (as the page has it)' : '') + '</option>').join('') + '</select></label>'
      + (typeable && !window.AIWisePractice ? '<div class="lab-actions-row">' + button('differ', 'part', item.differs ? 'Common again' : 'Different for ' + escape(b.name), true, ' aria-pressed="' + !!item.differs + '"') + '</div>'
        + (item.differs ? '' : '<p class="lab-actions-why">The wording becomes ' + escape(b.name) + '’s own. The other bachelors keep the Common wording.</p>') : '');
    html += '<div class="lab-actions-row">' + taking('part', item.node) + '</div>';
    html += kinds.length ? '<p class="lab-actions-sub">Add a part after this one</p><div class="lab-actions-row">' + kinds.map(kind => button('part', 'part', escape(kind.name), true, ' data-kind-id="' + kind.id + '"')).join('') + '</div>' : '';
    html += '</section>';
    // The repeated thing it belongs to.
    if (unit) html += '<section><h3>This ' + escape(at.name) + ' <span>' + escape(titleOf(unit)) + '</span></h3>'
      + '<div class="lab-actions-row">' + button('copy', 'unit', 'Add another ' + escape(at.name) + ' after it') + '</div>'
      + '<div class="lab-actions-row">' + moving('unit', unit) + (at.same ? '' : taking('unit', unit)) + '</div>'
      // Options of an arrangement (options.js): the arrangements of this row side by side. Absent where that file has not arrived.
      + (lab.options?.available(item) ? '<div class="lab-actions-row">' + button('options', 'unit', 'Compare arrangements') + '</div>' : '') + '</section>';
    else html += '<section><h3>One more of the same</h3><p class="lab-actions-why">Not offered here. Either nothing of this shape repeats at this place, or it belongs to a drawing, a table or a stepper that the page counts when it loads.</p></section>';
    // Its section.
    if (!section) { panel.innerHTML = html; window.AIWisePad?.panel(panel,at); return; }
    const isSection = section.matches('.section');
    html += '<section><h3>This section <span>' + escape(clip(sectionOf(section)?.title || 'Opening', 48)) + '</span></h3>'
      + '<div class="lab-actions-row">' + button('section', 'section', 'Add a section after it') + '</div>'
      + (isSection ? '<div class="lab-actions-row">' + moving('section', section) + taking('section', section) + '</div>' : '<p class="lab-actions-why">The opening stays first. Use its corner control to delete it.</p>') + '</section>';
    panel.innerHTML = html;
    window.AIWisePad?.panel(panel,at);
  }
  /* The panel hangs below the floating controls, or above them where they sit low on
     the screen, or beside them where they stand upright, and moves with them. On a narrow screen, where the controls are bars,
     it hangs above the tools bar under the page and keeps to the right. */
  function place() {
    if (!panel || panel.hidden) return;
    // Where the controls float, the panel hangs from that pane; where they are bars, from the tools bar.
    const pane = tools.closest('.lab-dock'), float = pane && getComputedStyle(pane).position === 'fixed';
    const bar = float ? hub.dock?.() || pane.getBoundingClientRect() : tools.getBoundingClientRect(), wide = panel.offsetWidth;
    if (float && (bar.upright ?? bar.bottom - bar.top > bar.right - bar.left)) {
      // Beside an upright pane, on the side with more room, starting level with its top.
      const after = innerWidth - bar.right > bar.left;
      panel.style.maxHeight = innerHeight - 16 + 'px';
      panel.style.right = Math.max(8, after ? innerWidth - bar.right - 6 - wide : innerWidth - bar.left + 6) + 'px';
      panel.style.top = Math.max(8, Math.min(bar.top, innerHeight - panel.offsetHeight - 8)) + 'px'; panel.style.bottom = '';
      return;
    }
    const below = innerHeight - bar.bottom > bar.top;
    panel.style.right = (float ? Math.max(8, Math.min(innerWidth - bar.right, innerWidth - wide - 8)) : 8) + 'px';
    panel.style.top = below ? bar.bottom + 6 + 'px' : ''; panel.style.bottom = below ? '' : innerHeight - bar.top + 6 + 'px';
    // Above the bar it takes at most the lower part of the screen, so the page stays in view over it.
    panel.style.maxHeight = (below ? innerHeight - bar.bottom - 14 : Math.min(bar.top - 14, innerHeight * 0.6)) + 'px';
  }
  function toggle(open) {
    if (!panel) { panel = document.body.appendChild(Object.assign(document.createElement('div'), {id: 'lab-actions', className: 'lab-actions', hidden: true})); panel.setAttribute('role', 'region'); panel.setAttribute('aria-label', 'Actions'); listen(); }
    panel.hidden = !open; api.open = open; hint(null);
    tools.querySelector('[data-actions]')?.setAttribute('aria-expanded', String(open));
    render(); place();
    if (!open) window.AIWisePad?.panel(panel,null);
    if (open) panel.querySelector('button:not([data-close]):not(:disabled), select')?.focus();
  }
  /* Where something new will go is shown before the click: a label at the place, on
     the page. It is a filled label and not a line, so it neither touches the page's
     own lines nor lets wording show through. */
  function hint(target, text) {
    chip?.remove(); chip = null;
    if (!target || !target.getBoundingClientRect().height) return;
    const win = doc().defaultView, rect = target.getBoundingClientRect();
    chip = doc().body.appendChild(Object.assign(doc().createElement('div'), {textContent: '↓ ' + text}));
    chip.setAttribute('data-lab-insert', ''); chip.setAttribute('aria-hidden', 'true');
    chip.style.cssText = 'position:absolute;z-index:26;pointer-events:none;left:' + (rect.left + win.scrollX + 8) + 'px;top:' + (rect.bottom + win.scrollY - 13) + 'px;padding:4px 10px;border-radius:999px;background:#221f33;color:#fff;font:600 13px/1.4 -apple-system,BlinkMacSystemFont,system-ui,sans-serif;box-shadow:0 6px 18px rgba(45,35,80,.3)';
    target.scrollIntoView({block: 'nearest', behavior: 'instant'});
  }
  const destination = (act, at) => act === 'copy' ? [at.unit, 'New ' + at.name + ' here'] : act === 'part' ? [at.part, 'New part here'] : [at.section, 'New section here'];
  let pendingDelete = false;
  const deleteDialog = document.createElement('dialog');
  deleteDialog.className = 'lab-confirm'; deleteDialog.id = 'lab-confirm-delete';
  deleteDialog.setAttribute('role', 'alertdialog');
  deleteDialog.setAttribute('aria-labelledby', 'lab-confirm-title');
  deleteDialog.setAttribute('aria-describedby', 'lab-confirm-target lab-confirm-note');
  deleteDialog.innerHTML = '<form method="dialog"><h2 id="lab-confirm-title">Delete this item?</h2><p id="lab-confirm-target"></p><p id="lab-confirm-note">You can restore it with Undo.</p><div class="lab-confirm-buttons"><button value="cancel" autofocus>Cancel</button><button value="delete" class="lab-confirm-danger">Delete</button></div></form>';
  document.body.append(deleteDialog);
  function confirmDelete(label, level='part') {
    if (pendingDelete) return Promise.resolve(false);
    pendingDelete = true;
    const active = document.activeElement;
    const origin = active?.tagName === 'IFRAME' ? active.contentDocument?.activeElement : active;
    const kind=level==='section'?'section':level==='box'||level==='unit'?'box':'item';
    deleteDialog.querySelector('#lab-confirm-title').textContent='Delete this '+kind+'?';
    deleteDialog.querySelector('#lab-confirm-target').textContent = label;
    deleteDialog.querySelector('#lab-confirm-note').textContent =
      (kind==='item'?'':'This removes everything inside the '+kind+'. ') +
      (window.AIWisePractice ? 'Only the sample changes. Undo is available.' :
       'This layout is shared across courses in this language. Undo is available.');
    deleteDialog.returnValue = '';
    return new Promise(resolve => {
      deleteDialog.addEventListener('close', () => {
        pendingDelete = false;
        resolve(deleteDialog.returnValue === 'delete');
        queueMicrotask(() => (origin?.isConnected && origin.checkVisibility() ? origin : document.querySelector('#lab-mode'))?.focus({preventScroll: true}));
      }, {once: true});
      deleteDialog.showModal();
      deleteDialog.querySelector('[value="cancel"]').focus();
    });
  }
  lab.on('loading', () => { if (deleteDialog.open) deleteDialog.close('cancel'); });
  async function act(name, level, extra, confirmed = false) {
    const item = hub.picked(); if (!item) return;
    if (name === 'options') { lab.options?.open(item); return; }
    const at = levels(item), node = at[level], who = '', where = G.PAGES[state.chapter].label + (item.piece.section?.title ? ' · ' + item.piece.section.title : '');
    const what = level === 'part' ? item.kind.name.toLowerCase() : level === 'box' ? 'box' : level === 'unit' ? at.name : 'section', title = level === 'part' ? clip(item.text, 32) : level === 'box' ? titleOf(node) : level === 'unit' ? titleOf(at.unit) : clip(sectionOf(at.section)?.title || '', 32);
    const about = verb => ({chapter: state.chapter, section: item.piece.section?.id ?? '', item: item.id, scope: 'common', label: verb + ': ' + what + (title ? ' “' + title + '”' : ''), where});
    if (name === 'delete' && !confirmed && !(await confirmDelete(what + (title ? ' “' + title + '”' : ''), level))) return;
    if (hub.picked() !== item || !item.node.isConnected) return;
    hint(null);
    if (name === 'differ') {
      const b = lab.bachelor().id, place = {...hub.placeOf(item), course: state.course};
      if (item.differs) commonAgain(item);
      else {
        // What was typed as Common wording goes with the part: it is this bachelor's wording now, and Common is as the page has it.
        hub.record('words', '', [{id: item.id}], null); differ(item, true); state.bachelorChosen = true;
        hub.record('differ', b, [{id: item.id, place}], {});
        if (item.words) hub.record('words', b, [{id: item.id, place}], {words: [...item.words]});
      }
    } else if (name === 'hide' || name === 'delete') {
      const how = name === 'delete' ? 'deleted' : offNow(node) === 'hidden' ? '' : 'hidden';
      off(node, how);
      hub.record('off', who, [{id: refOf(node), place: about(name === 'delete' ? 'Deleted' : 'Hidden')}], how ? {how} : null);
      if (name === 'delete') hub.close(false);
    } else if (name === 'earlier' || name === 'later') {
      const row = alike(node), other = row[row.indexOf(node) + (name === 'later' ? 1 : -1)]; if (!other) return;
      const before = measure(node);
      if (name === 'later') put(node, null, other); else put(node, other, null);
      const now = alike(node), i = now.indexOf(node), ref = refOf(node), last = state.ops.at(-1);
      // Several steps with the same thing, one after another, are one move.
      if (last?.type === 'move' && last.chapter === state.chapter && last.targets[0] === ref) state.ops.pop();
      // Replay prefers "before". A later move lands immediately after the
      // chosen sibling, even if a different kind of block follows it.
      const beforeRef = name === 'later' && node.nextElementSibling !== now[i + 1] ? null : refOf(now[i + 1]);
      hub.record('move', who, [{id: ref, place: about('Moved')}], {before: beforeRef, after: refOf(now[i - 1])}, true);
      fits(node, before); node.scrollIntoView({block: 'nearest', behavior: 'instant'});
    } else if (name === 'copy' || name === 'part' || name === 'section') {
      /* One more of a part that was itself added in this visit (R14): it has no shape on
         the page to copy, so it is another part of its kind, after it. */
      const own = name === 'copy' && hub.items().find(part => part.made && part.node === at.unit), from = own || item;
      if (own) { name = 'part'; extra = own.kind.id; }
      const id = 'new-' + (++state.made), before = name === 'copy' ? measure(node) : null;
      const op = name === 'copy' ? {as: 'copy', of: refOf(at.unit), name: at.name} : name === 'part' ? {as: 'part', after: from.id, kind: extra} : {as: 'section', after: refOf(at.section)};
      const label = 'Added: ' + (name === 'copy' ? at.name + ' after “' + titleOf(at.unit) + '”' : name === 'part' ? kindOf(extra).name.toLowerCase() + ' after “' + clip(from.node.textContent.replace(/\s+/g, ' ').trim(), 28) + '”' : 'section after “' + clip(sectionOf(at.section)?.title || 'the opening', 28) + '”');
      const born = add({targets: [id], ...op});
      if (!born) { hub.say('This could not be added here.', true); return; }
      hub.record('add', who, [{id, place: {chapter: state.chapter, section: born.piece.section?.id ?? '', item: born.id, scope: 'common', label, where}}], op, true);
      if (before) fits(node, before); else hub.say('');
      hub.emit('structure');
      // The new part is shown and opened, so that it can be typed straight away.
      const tab = born.node.closest('.technique-pane:not(.active)') && partner(born.node.closest('.technique-pane'));
      if (tab) hub.quietly(() => tab.click());
      const card = born.node.closest('.fn-card:not(.open),.sl-card:not(.open)'); if (card && !born.node.getBoundingClientRect().height) card.classList.add('open');
      born.node.scrollIntoView({block: 'center', behavior: 'instant'});
      if (born.homeText && window.AIWisePopup) toggle(false);
      hub.select(born.index, true); render(); return;
    }
    hub.emit('structure'); hub.refresh(); render();
  }
  function listen() {
    panel.addEventListener('click', async event => {
      if (event.target.closest('[data-close]')) { toggle(false); tools.querySelector('[data-actions]')?.focus(); return; }
      const hit = event.target.closest('[data-act]'); if (!hit || hit.disabled) return;
      const name = hit.dataset.act, level = hit.dataset.level;
      await act(name, level, hit.dataset.kindId);
      // Focus stays on the action that was used, where it is still there.
      (panel.querySelector('[data-act="' + name + '"][data-level="' + level + '"]' + (hit.dataset.kindId ? '[data-kind-id="' + hit.dataset.kindId + '"]' : '') + ':not(:disabled)') || panel.querySelector('[data-close]'))?.focus();
    });
    panel.addEventListener('change', event => {
      const item = hub.picked(); if (!item || !event.target.matches('[data-kind]')) return;
      changeType(item,event.target.value);
      hub.refresh(); panel.querySelector('[data-kind]')?.focus();
    });
    const show = event => {
      const hit = event.target.closest?.('[data-act]'), item = hub.picked();
      if (!hit || !item || !['copy', 'part', 'section'].includes(hit.dataset.act)) return hint(null);
      hint(...destination(hit.dataset.act, levels(item)));
    };
    for (const type of ['mouseover', 'focusin']) panel.addEventListener(type, show);
    for (const type of ['mouseleave', 'focusout']) panel.addEventListener(type, () => hint(null));
  }
  tools.addEventListener('click', event => { if (event.target.closest('[data-actions]')) toggle(!api.open); });
  // Escape closes the panel before it closes anything else.
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && !document.querySelector('#lab-course-menu:popover-open') && api.open && !deleteDialog.open) { event.stopImmediatePropagation(); toggle(false); tools.querySelector('[data-actions]')?.focus(); } }, true);
  addEventListener('resize', place);
  // The panel hangs from the controls: it goes when they are put away.
  lab.on('dock', () => { if (api.open && tools.closest('.is-away')) toggle(false); else place(); });
  lab.on('select', () => { render(); place(); });
  lab.on('page', () => { chip = null; render(); place(); });
  lab.on('mode', () => { if (api.open && state.mode !== 'edit') toggle(false); });
  // The hidden things of this visit, on every page, for the list in the side menu.
  const hidden = () => state.ops.filter(op => op.type === 'off' && op.how === 'hidden');
  // From that list a hidden thing is shown again or deleted. On the page shown it happens at once; on another page when that page is read.
  async function decide(op, how) {
    if (how === 'deleted' && !(await confirmDelete(op.places[op.targets[0]].label.replace(/^Hidden: /, '')))) return;
    if (!state.ops.includes(op)) return;
    const id = op.targets[0], node = op.chapter === state.chapter ? nodeAt(id) : null, place = op.places[id];
    if (node) off(node, how);
    if (how) { op.how = how; place.label = place.label.replace(/^Hidden/, 'Deleted'); if (node && hub.picked() && node.contains(hub.picked().node)) hub.close(false); }
    else state.ops.splice(state.ops.indexOf(op), 1);
    hub.emit('edits'); hub.emit('structure'); hub.refresh(); render();
  }
  async function deletePart(index, level='part') {
    const item = hub.items()[index];
    if (state.mode !== 'edit' || state.editing || !item?.node.isConnected) return;
    const target = () => level==='part' ? item.node : containers(item)[level];
    const node = target();
    if (!node || node.closest('[data-lab-off="deleted"]') || !refOf(node)) return;
    const label = level==='part' ? item.kind.name.toLowerCase() : level;
    const text = node.getAttribute('aria-label') || node.innerText || node.textContent;
    if (!(await confirmDelete(label + ' “' + clip(text.trim().replace(/\s+/g,' '), 60) + '”',level))) return;
    if (state.mode !== 'edit' || hub.items()[index] !== item || !node.isConnected || target()!==node) return;
    hub.select(index);
    act('delete', level, undefined, true);
  }
  // For options.js: a thing's place in its row as the page was read, and its neighbours of the same shape, the deleted among them.
  const first = node => { const from = origin.get(node); return from?.parentElement ? [...from.parentElement.children].indexOf(from) : -1; };
  const rowOf = node => [...node.parentElement.children].filter(other => shape(other) === shape(node));
  const api = lab.actions = {layoutReplay: true, typeChoices, changeType, open: false, begin, replay, mark, restore, unitOf, levels, toggle, hidden, decide, deletePart, background, containers, refOf, nodeAt, titleOf, first, rowOf};
  }
})();
