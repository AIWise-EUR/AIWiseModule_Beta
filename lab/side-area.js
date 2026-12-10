/* Prototype only. The side area (decision 13): a place beside the page for what is
   not navigation. In this stage it holds the priority view, with the places the
   author bookmarked, and a few tools. Comments are named but empty; they come in a
   later stage, and places where comments wait will then join the priority view.
   Everything listed here is held in memory by group-view.js and is gone on reload.
   See docs/lab-build-plan.md. */
(() => {
  'use strict';
  const lab = window.AIWiseLab, {state, escape} = lab;
  const side = document.querySelector('#lab-side'), opener = document.querySelector('#lab-side-open');
  const TABS = [['priority', 'Priority'], ['comments', 'Comments'], ['tools', 'Tools']];
  let tab = 'priority';
  const place = (item, index, extra = '') => '<li><button type="button" class="lab-place" data-go="' + index + '"><strong>' + escape(item.label) + '</strong><span>' + escape(item.where) + extra + '</span></button>';
  const hereLabel = () => {
    const here = lab.here();
    return here ? (lab.bookmarked(here) ? 'Remove the bookmark on this section: ' : 'Bookmark this section: ') + here.label : 'Bookmark this section';
  };
  function body() {
    if (tab === 'priority') return '<p class="lab-side-note">The places you marked to come back to. Places where comments are waiting will be listed here too, in a later stage.</p>'
      + '<button type="button" class="lab-side-action" data-here' + (lab.here() ? '' : ' disabled') + '>' + escape(hereLabel()) + '</button>'
      + (state.bookmarks.length ? '<ol class="lab-places">' + state.bookmarks.map((mark, index) => place(mark, index, mark.scope === 'bachelor' ? ' · differs by bachelor' : '')
        + '<button type="button" class="lab-remove" data-remove="' + index + '" aria-label="Remove bookmark: ' + escape(mark.label) + '">×</button></li>').join('') + '</ol>'
        : '<p class="lab-side-empty">No bookmarks yet. To bookmark one part, switch Edit mode on, select the part and press Bookmark.</p>');
    if (tab === 'comments') return '<p class="lab-side-empty">Comments on a part are not built yet. They come in a later stage of this prototype.</p>';
    const edits = [...state.edits.values()];
    // Marks belong to editing: while reading, the page is left unmarked and the switch says so.
    const reading = state.mode !== 'edit';
    return '<label class="lab-check"><input type="checkbox" data-audience' + (state.audience ? ' checked' : '') + (reading ? ' disabled' : '') + '> Mark the parts that differ by bachelor</label>'
      + '<p class="lab-side-note"><span class="lab-swatch is-bachelor"></span>Differs by bachelor. Every other part is Common and is shown to every bachelor.' + (reading ? ' Marks are shown while Edit mode is on.' : '') + '</p>'
      + '<h3>Changed in this visit</h3>'
      + (edits.length ? '<ol class="lab-places">' + edits.map((edit, index) => place(edit.place, index, edit.bachelor ? ' · ' + escape(edit.bachelor) : '') + '</li>').join('') + '</ol>'
        + '<button type="button" class="lab-side-action" data-undo>Undo all changes</button>'
        : '<p class="lab-side-empty">Nothing changed yet. What you type or style in Edit mode is listed here until the page is reloaded.</p>')
      + (state.check ? '<h3>Prototype check</h3><p class="lab-side-note" data-check' + (state.check.detail ? ' title="Different fields: ' + escape(state.check.detail) + '"' : '') + '>' + escape(state.check.text) + '.</p>' : '');
  }
  function render() {
    if (side.hidden) return;
    side.innerHTML = '<div class="lab-side-head"><div class="lab-tabs" role="group" aria-label="Side area">' + TABS.map(([id, label]) => '<button type="button" data-tab="' + id + '" aria-pressed="' + (id === tab) + '">' + label
      + (id === 'priority' && state.bookmarks.length ? ' <span class="lab-count">' + state.bookmarks.length + '</span>' : '') + '</button>').join('')
      + '</div><button type="button" class="lab-close" data-close aria-label="Close the side area">×</button></div><div class="lab-side-body">' + body() + '</div>';
  }
  function toggle(open) {
    side.hidden = !open; opener.setAttribute('aria-expanded', String(open));
    render();
    if (open) side.querySelector('[data-tab="' + tab + '"]')?.focus(); else opener.focus();
  }
  opener.addEventListener('click', () => toggle(side.hidden));
  side.addEventListener('click', event => {
    const hit = name => event.target.closest('[data-' + name + ']');
    if (hit('close')) return toggle(false);
    if (hit('tab')) { tab = hit('tab').dataset.tab; render(); side.querySelector('[data-tab="' + tab + '"]')?.focus(); return; }
    if (hit('here')) { const here = lab.here(); if (here) lab.bookmark(here); side.querySelector('[data-here]')?.focus(); return; }
    if (hit('remove')) { lab.bookmark(state.bookmarks[Number(hit('remove').dataset.remove)]); (side.querySelector('.lab-remove') || side.querySelector('[data-here]'))?.focus(); return; }
    if (hit('undo')) { lab.undoAll(); return; }
    if (hit('go')) { const at = Number(hit('go').dataset.go); lab.go(tab === 'priority' ? state.bookmarks[at] : [...state.edits.values()][at].place); }
  });
  side.addEventListener('change', event => { if (event.target.matches('[data-audience]')) lab.showAudience(event.target.checked); });
  for (const type of ['bookmarks', 'page']) lab.on(type, render);
  for (const type of ['edits', 'mode']) lab.on(type, () => { if (tab === 'tools') render(); });
  // The section being read changes while scrolling; only the one button that names it is rewritten, so focus stays where it is.
  lab.on('section', () => { const button = side.querySelector('[data-here]'); if (button) { button.textContent = hereLabel(); button.disabled = !lab.here(); } });
})();
