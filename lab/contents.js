/* Prototype only. The map: the whole table of contents of C1 to C3 at once, where you
   are, and a way to each place (decision 3). Until 2026-12-10 the same list also stood
   as a bar above the page (decision 13). The owner took the bar out: the page has its
   own list of the three pages on the right, and a second one above it is not needed.
   Getting around is now the page's own list, and this map for the whole at once.
   Who is editing where and where proposals wait come later; see docs/lab-build-plan.md.
   Titles are not kept here. Which sections exist is read from the three page files,
   and their names from the page shown: its own chapter list names all three pages,
   and the page itself names every section it has.
   Two forms (owner, 2026-12-10). Where the lab's controls lie flat, the map is a
   dialog over the page. Where they stand upright by a side, its titles are shown in a
   small pane beside the controls instead ("세로 모양일때 맵의 제목은 옆으로 새 창
   팝업해서 거기서 디스플레이해"), made as an homage to the Dynamic Island of a phone
   ("아이폰 다이나믹 아일랜드를 오마주해"): it grows out of the Map button with a
   spring, its titles appear when it has its shape, and it goes back into the button. */
(() => {
  'use strict';
  const lab = window.AIWiseLab, {state, G, escape} = lab;
  const map = document.querySelector('#lab-map'), opener = document.querySelector('#lab-map-open');
  const text = node => (node?.textContent || '').replace(/\s+/g, ' ').trim();
  const toc = Object.fromEntries(Object.keys(G.PAGES).map(id => [id, {title: G.PAGES[id].label, sections: []}]));
  function read() {
    const model = state.model; if (!model) return;
    const short = new Map();
    model.node.ownerDocument.querySelectorAll('#coreNavDesktop .core-nav-block').forEach(block => {
      const subs = [...block.querySelectorAll('.core-nav-sub')], id = subs[0]?.dataset.block;
      if (!toc[id]) return;
      toc[id].title = text(block.querySelector('.core-nav-block-title')) || toc[id].title;
      // A page not opened yet takes the names the shown page lists for it.
      if (id !== state.chapter && !toc[id].read) subs.forEach(sub => { const known = toc[id].sections.find(section => section.id === sub.dataset.section); if (known) known.title = text(sub); else toc[id].sections.push({id: sub.dataset.section, title: text(sub)}); });
      if (id === state.chapter) subs.forEach(sub => short.set(sub.dataset.section, text(sub)));
    });
    // The page shown: every section it has, under the short name the page uses where it has one. Its opening is reached by the page title.
    // A section deleted in this visit is left out; a hidden one says so. A section added in this visit is listed where it stands.
    toc[state.chapter].sections = model.sections.filter(section => section.id && section.off !== 'deleted').map(section => ({id: section.id, title: (short.get(section.id) || section.title) + (section.off === 'hidden' ? ' (hidden)' : '')}));
    toc[state.chapter].read = true;
  }
  const render = () => { if (map.open) draw(); };
  function draw() {
    map.innerHTML = '<div class="lab-map-head"><h2 id="lab-map-title">Map</h2><button type="button" class="lab-close" data-close aria-label="Close">×</button></div>'
      + '<p class="lab-map-note">“Map” is a working name. It shows where you are, who is editing where and where proposals are waiting, and takes you there. The colleagues are samples.</p>'
      + '<div class="lab-map-grid">' + Object.entries(toc).map(([id, page]) => {
        const here = section => id === state.chapter && section === state.section;
        // Stage 3 (together.js): who has a block open in this section, and how many proposals wait in it.
        const marks = section => { const now = lab.together?.at(id, section); return now && (now.people.length || now.waiting) ? '<small class="lab-map-marks">' + now.people.map(name => '<i class="is-who">' + escape(name) + '</i>').join('') + (now.waiting ? '<i class="is-wait">' + now.waiting + (now.waiting === 1 ? ' proposal' : ' proposals') + '</i>' : '') + '</small>' : ''; };
        const place = (section, label) => '<li><button type="button" data-chapter="' + id + '" data-section="' + escape(section) + '"' + (here(section) ? ' aria-current="location"' : '') + '><span>' + escape(label) + '</span>' + (here(section) ? '<em>You are here</em>' : '') + marks(section) + '</button></li>';
        return '<section><h3>' + escape(page.title) + '</h3><ul>' + place('', 'Opening') + page.sections.map(section => place(section.id, section.title)).join('') + '</ul></section>';
      }).join('') + '</div>' + (lab.together?.mapRows() || '');
  }
  const follow = event => {
    const button = event.target.closest('[data-chapter]');
    if (button) lab.go({chapter: button.dataset.chapter, section: button.dataset.section});
    return button;
  };
  /* The island. It is the same list in the same element, shown without taking the page
     away: beside the pane on the side with more room, level with its top. Its motion is
     a transform, so it is drawn at the screen's own rate. It closes on the Map button,
     its own close button, Escape, a title, a click anywhere else, and when the controls
     are moved flat or put away. */
  const SPRING = {duration: 460, easing: CSS.supports('transition-timing-function', 'linear(0, 1)') ? 'linear(0, .22 8%, .62 20%, .96 33%, 1.08 43%, 1.09 50%, 1.04 63%, 1 80%, 1)' : 'cubic-bezier(.3, 1.4, .5, 1)'};
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pane = () => { const at = lab.hub.dock?.(); return at?.upright ? at : null; };
  const island = () => map.open && map.classList.contains('is-beside');
  let moving = null, closing = false;
  function stand() {
    const at = pane(); if (!at) return false;
    const wide = map.offsetWidth, after = innerWidth - at.right >= at.left;
    map.style.left = Math.max(8, after ? Math.min(at.right + 8, innerWidth - wide - 8) : at.left - 8 - wide) + 'px';
    map.style.top = Math.max(8, Math.min(at.top, innerHeight - map.offsetHeight - 8)) + 'px';
    return true;
  }
  // The island folded into the Map button, as a transform of its full shape.
  function folded() {
    const button = opener.getBoundingClientRect(), full = {left: map.offsetLeft, top: map.offsetTop, width: map.offsetWidth, height: map.offsetHeight};
    return 'translate(' + (button.left + button.width / 2 - full.left - full.width / 2) + 'px,' + (button.top + button.height / 2 - full.top - full.height / 2) + 'px) scale(' + button.width / full.width + ',' + button.height / full.height + ')';
  }
  function ended() { moving?.cancel(); moving = null; closing = false; if (map.open) map.close(); map.classList.remove('is-beside'); map.style.left = map.style.top = ''; opener.removeAttribute('aria-expanded'); }
  function open() {
    if (closing) ended();
    draw();
    if (!pane()) { map.showModal(); return; }
    if (lab.actions?.open) lab.actions.toggle(false);
    map.classList.add('is-beside'); map.show(); stand(); opener.setAttribute('aria-expanded', 'true');
    if (calm()) return;
    moving = map.animate([{transform: folded(), opacity: .5}, {opacity: 1, offset: .3}, {transform: 'none', opacity: 1}], SPRING);
    // The titles appear once the island has most of its shape.
    for (const part of map.children) part.animate([{opacity: 0}, {opacity: 0, offset: .3}, {opacity: 1}], {duration: SPRING.duration, easing: 'ease-out'});
  }
  function shut(atOnce) {
    if (!map.open) return;
    if (!island()) { map.close(); return; }
    if (atOnce || calm()) { ended(); return; }
    if (closing) return;
    closing = true; opener.setAttribute('aria-expanded', 'false'); moving?.cancel();
    for (const part of map.children) part.animate([{opacity: 1}, {opacity: 0}], {duration: 110, fill: 'forwards'});
    moving = map.animate([{transform: 'none', opacity: 1}, {opacity: 1, offset: .7}, {transform: folded(), opacity: .4}], {duration: 260, easing: 'cubic-bezier(.5, 0, .7, .4)'});
    moving.onfinish = ended;
  }
  opener.addEventListener('click', () => { if (island() && !closing) shut(); else open(); });
  // A block with proposals waiting opens them side by side in the map's place, and the map comes back when that is closed:
  // deciding happens from here (decision 3). Two panes of glass are not laid one over the other.
  map.addEventListener('click', event => { const waiting = event.target.closest('[data-proposals]'); if (waiting) { event.stopImmediatePropagation(); const key = waiting.dataset.proposals; shut(true); lab.together.openKey(key, () => { open(); map.querySelector('[data-proposals="' + key + '"], [data-close]')?.focus(); }); } });
  map.addEventListener('click', event => { if ((event.target === map && !island()) || event.target.closest('[data-close]') || follow(event)) shut(); });
  // The controls can be moved with the island open: it goes along. Another control of theirs closes it.
  const controls = document.querySelector('#lab-dock');
  document.addEventListener('pointerdown', event => { if (island() && !map.contains(event.target) && !controls?.contains(event.target)) shut(); });
  controls?.addEventListener('click', event => { const control = event.target.closest('button, select'); if (island() && control && control !== opener && !control.classList.contains('lab-grip')) shut(); });
  // A click in the page takes the focus out of the lab's own window.
  addEventListener('blur', () => { if (island()) shut(); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && !document.querySelector('#lab-course-menu:popover-open') && island() && !document.querySelector('.lab-confirm[open]')) { event.stopImmediatePropagation(); shut(); opener.focus(); } }, true);
  lab.on('dock', () => { if (island() && !closing && !stand()) shut(true); });
  for (const type of ['page', 'structure']) lab.on(type, () => { read(); render(); });
  // The sections each page file has, so that all three pages are listed in full before they are opened.
  Object.keys(G.PAGES).forEach(id => fetch('../common/' + G.PAGES[id].file).then(response => response.ok ? response.text() : '').then(html => {
    if (toc[id].read || !html) return;
    const known = new Map(toc[id].sections.map(section => [section.id, section.title]));
    toc[id].sections = [...new DOMParser().parseFromString(html, 'text/html').querySelectorAll('section.section[id]')].map(node => ({id: node.id, title: known.get(node.id) || text(node.querySelector('h3') || node.querySelector('h2'))}));
    render();
  }).catch(() => {}));
  lab.on('section', render); lab.on('team', render);
  render();
})();
