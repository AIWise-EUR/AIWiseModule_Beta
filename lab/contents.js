/* Prototype only. The contents bar above the page: the whole table of contents of C1
   to C3 at once (decision 13), each entry a way to get to that place. The same list
   is what the map shows in this stage: where you are, and a way there (decision 3).
   Who is editing where and where proposals wait come later; see docs/lab-build-plan.md.
   Titles are not kept here. Which sections exist is read from the three page files,
   and their names from the page shown: its own chapter list names all three pages,
   and the page itself names every section it has. */
(() => {
  'use strict';
  const lab = window.AIWiseLab, {state, G, escape} = lab;
  const bar = document.querySelector('.lab-contents'), map = document.querySelector('#lab-map'), opener = document.querySelector('#lab-map-open');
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
  const entry = (chapter, section, label, current) => '<button type="button" data-chapter="' + chapter + '" data-section="' + escape(section) + '"' + (current ? ' aria-current="' + current + '"' : '') + '>' + escape(label) + '</button>';
  function render() {
    bar.innerHTML = '<ol class="lab-toc">' + Object.entries(toc).map(([id, page]) => '<li class="lab-chapter"' + (id === state.chapter ? ' data-current' : '') + '>'
      + entry(id, '', page.title, id === state.chapter ? (state.section ? 'page' : 'location') : '')
      + (page.sections.length ? '<ol>' + page.sections.map(section => '<li>' + entry(id, section.id, section.title, id === state.chapter && section.id === state.section ? 'location' : '') + '</li>').join('') + '</ol>' : '')
      + '</li>').join('') + '</ol>';
    // On a narrow screen the row scrolls sideways; the place being read is brought into it.
    const now = bar.querySelector('[aria-current=location]');
    if (now && bar.scrollWidth > bar.clientWidth) { const a = now.getBoundingClientRect(), b = bar.getBoundingClientRect(); if (a.left < b.left + 12 || a.right > b.right - 12) bar.scrollLeft += a.left - b.left - 12; }
    if (map.open) draw();
  }
  function draw() {
    map.innerHTML = '<div class="lab-map-head"><h2 id="lab-map-title">Map</h2><button type="button" class="lab-close" data-close aria-label="Close">×</button></div>'
      + '<p class="lab-map-note">“Map” is a working name. In this stage it shows where you are and takes you to a place. Who is editing where, and where proposals are waiting, come in a later stage.</p>'
      + '<div class="lab-map-grid">' + Object.entries(toc).map(([id, page]) => {
        const here = section => id === state.chapter && section === state.section;
        const place = (section, label) => '<li><button type="button" data-chapter="' + id + '" data-section="' + escape(section) + '"' + (here(section) ? ' aria-current="location"' : '') + '><span>' + escape(label) + '</span>' + (here(section) ? '<em>You are here</em>' : '') + '</button></li>';
        return '<section><h3>' + escape(page.title) + '</h3><ul>' + place('', 'Opening') + page.sections.map(section => place(section.id, section.title)).join('') + '</ul></section>';
      }).join('') + '</div>';
  }
  const follow = event => {
    const button = event.target.closest('[data-chapter]');
    if (button) lab.go({chapter: button.dataset.chapter, section: button.dataset.section});
    return button;
  };
  bar.addEventListener('click', follow);
  opener.addEventListener('click', () => { draw(); map.showModal(); });
  map.addEventListener('click', event => { if (event.target === map || event.target.closest('[data-close]') || follow(event)) map.close(); });
  for (const type of ['page', 'structure']) lab.on(type, () => { read(); render(); });
  // The sections each page file has, so that all three pages are listed in full before they are opened.
  Object.keys(G.PAGES).forEach(id => fetch('../common/' + G.PAGES[id].file).then(response => response.ok ? response.text() : '').then(html => {
    if (toc[id].read || !html) return;
    const known = new Map(toc[id].sections.map(section => [section.id, section.title]));
    toc[id].sections = [...new DOMParser().parseFromString(html, 'text/html').querySelectorAll('section.section[id]')].map(node => ({id: node.id, title: known.get(node.id) || text(node.querySelector('h3'))}));
    render();
  }).catch(() => {}));
  lab.on('section', render);
  render();
})();
