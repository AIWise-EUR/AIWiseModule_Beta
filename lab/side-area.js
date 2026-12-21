/* Prototype only. The side menu (decision 13; named "Side area" until the owner
   renamed it on 2026-12-10): a pane over the left of the page for what is
   not navigation. In this stage it holds the priority view, with the places the
   author bookmarked, and a few tools. Comments are named but empty; they come in a
   later stage, and places where comments wait will then join the priority view.
   Everything listed here is held in memory by group-view.js and is gone on reload.
   See docs/lab-build-plan.md. */
(() => {
  'use strict';
  const lab = window.AIWiseLab, {state, escape} = lab;
  const side = document.querySelector('#lab-side'), opener = document.querySelector('#lab-side-open');
  // Team (stage 3) is drawn by together.js: who is here, my draft, proposals, and the role being tried.
  const TABS = window.AIWisePad ? [['priority','Bookmarks'],['tools','Tools']] : [['priority', 'Priority'], ['comments', 'Comments'], ['tools', 'Tools'], ...(!window.AIWiseWorkspaceRecovery ? [['team', 'Team']] : [])];
  let tab = 'priority';
  const place = (item, index, extra = '') => '<li><button type="button" class="lab-place" data-go="' + index + '"><strong>' + escape(item.label) + '</strong><span>' + escape(item.where) + extra + '</span></button>';
  const hereLabel = () => {
    const here = lab.here();
    return here ? (lab.bookmarked(here) ? 'Remove the bookmark on this section: ' : 'Bookmark this section: ') + here.label : 'Bookmark this section';
  };
  const hiddenNow = () => lab.actions?.hidden() || [];
  function body() {
    if (tab === 'priority') return '<p class="lab-side-note">Return to a saved item or section.</p>'
      + '<button type="button" class="lab-side-action" data-here' + (lab.here() ? '' : ' disabled') + '>' + escape(hereLabel()) + '</button>'
      + (state.bookmarks.length ? '<ol class="lab-places">' + state.bookmarks.map((mark, index) => place(mark, index, mark.scope === 'bachelor' ? ' · differs by bachelor' : '')
        + '<button type="button" class="lab-remove" data-remove="' + index + '" aria-label="Remove bookmark: ' + escape(mark.label) + '">×</button></li>').join('') + '</ol>'
        : '<p class="lab-side-empty">No bookmarks yet. To bookmark one part, switch Edit mode on, select the part and use its bookmark icon.</p>');
    if (tab === 'team') return lab.together ? lab.together.side() : '<p class="lab-side-empty">Working together is not loaded.</p>';
    if (tab === 'comments') return '<p class="lab-side-empty">Comments on a part are not built yet. They come in a later stage of this prototype.</p>';
    const edits = lab.changes();
    // Marks belong to editing: while reading, the page is left unmarked and the switch says so.
    const reading = state.mode !== 'edit';
    return (window.AIWisePractice ? '' : '<label class="lab-check"><input type="checkbox" data-audience' + (state.audience ? ' checked' : '') + (reading ? ' disabled' : '') + '> Mark the parts that differ by bachelor</label>'
      + '<p class="lab-side-note"><span class="lab-swatch is-bachelor"></span>Differs by bachelor. Every other part is Common and is shown to every bachelor.' + (reading ? ' Marks are shown while Edit mode is on.' : '') + '</p>')
      // Hidden items can also be deleted here; direct deletion is available in Actions.
      + (hiddenNow().length ? '<h3>Hidden</h3><p class="lab-side-note">Hidden parts stay for authors and are not shown to readers. Show one again, or delete it here.</p><ol class="lab-places lab-hidden">'
        + hiddenNow().map((op, index) => { const place = op.places[op.targets[0]], name = place.label.replace(/^Hidden: /, '');
          return '<li><div class="lab-hidden-item"><strong>' + escape(name) + '</strong><span>' + escape(place.where) + '</span><div class="lab-hidden-acts"><button type="button" data-hidden-show="' + index + '" aria-label="Show again: ' + escape(name) + '">Show again</button>'
            + '<button type="button" data-hidden-delete="' + index + '" aria-label="Delete: ' + escape(name) + '">Delete</button></div></div></li>'; }).join('') + '</ol>' : '')
      + '<h3>' + (window.AIWiseWorkspaceRecovery ? 'Current changes' : 'Changed in this visit') + '</h3>'
      + (edits.length ? '<ol class="lab-places">' + edits.map((edit, index) => place(edit.place, index, ' · ' + escape(edit.what.join(', ')) + (edit.who ? ' · ' + escape(edit.who) : ''))
        + '<button type="button" class="lab-remove" data-back="' + index + '" aria-label="Undo: ' + escape(edit.place.label) + '" title="Undo this change">↶</button></li>').join('') + '</ol>'
        + '<button type="button" class="lab-side-action" data-undo>Undo all changes</button>'
        : '<p class="lab-side-empty">Nothing changed yet. What you type, style, add, move or take out in Edit mode is listed here until the page is reloaded.</p>')
      + (state.check && !window.AIWisePractice ? '<h3>Prototype check</h3><p class="lab-side-note" data-check' + (state.check.detail ? ' title="Different fields: ' + escape(state.check.detail) + '"' : '') + '>' + escape(state.check.text) + '.</p>' : '');
  }
  function render() {
    if (side.hidden) return;
    side.innerHTML = '<div class="lab-side-head"><div class="lab-tabs" role="group" aria-label="Side menu">' + TABS.map(([id, label]) => '<button type="button" data-tab="' + id + '" aria-pressed="' + (id === tab) + '">' + label
      + (id === 'priority' && state.bookmarks.length ? ' <span class="lab-count">' + state.bookmarks.length + '</span>' : '') + '</button>').join('')
      + '</div><button type="button" class="lab-close" data-close aria-label="Close the side menu">×</button></div><div class="lab-side-body">' + body() + '</div>';
  }
  // The menu lies over the page, and so do the floating controls. Where they are in its way it stands clear of them:
  // beside an upright pane, under a flat one at the top, over a flat one at the bottom. On a narrow screen nothing floats.
  function clear() {
    side.style.left = side.style.top = side.style.bottom = '';
    const at = lab.hub?.dock?.(), main = side.parentElement.getBoundingClientRect();
    if (side.hidden || !at || at.left >= main.left + 12 + side.offsetWidth + 8) return;
    if (at.upright) side.style.left = at.right + 8 - main.left + 'px';
    else if (at.top + at.bottom < main.top + main.bottom) side.style.top = Math.max(12, at.bottom + 8 - main.top) + 'px';
    else side.style.bottom = Math.max(12, main.bottom - at.top + 8) + 'px';
  }
  function toggle(open) {
    side.hidden = !open; opener.setAttribute('aria-expanded', String(open));
    render(); clear();
    if (open) side.querySelector('[data-tab="' + tab + '"]')?.focus(); else opener.focus();
  }
  opener.addEventListener('click', () => toggle(side.hidden));
  side.addEventListener('click', event => {
    const hit = name => event.target.closest('[data-' + name + ']');
    if (hit('close')) return toggle(false);
    // Another tab: its contents come in with the lab's fade (group-view.css). The list is rewritten at other times too; only this is drawn.
    if (hit('tab')) { const changed = hit('tab').dataset.tab !== tab; tab = hit('tab').dataset.tab; render(); if (changed) side.querySelector('.lab-side-body')?.classList.add('is-fresh'); side.querySelector('[data-tab="' + tab + '"]')?.focus(); return; }
    if (tab === 'team') { const did = lab.together?.click(event); if (did) side.querySelector(did === 'role' ? '[data-role][aria-pressed=true]' : did === 'play' ? '[data-play]' : '[data-tab="team"]')?.focus({preventScroll: true}); if (did === 'play') side.querySelector('.lab-side-body').scrollTop = 0; return; }
    if (hit('here')) { const here = lab.here(); if (here) lab.bookmark(here); side.querySelector('[data-here]')?.focus(); return; }
    if (hit('remove')) { lab.bookmark(state.bookmarks[Number(hit('remove').dataset.remove)]); (side.querySelector('.lab-remove') || side.querySelector('[data-here]'))?.focus(); return; }
    if (hit('undo')) { lab.undoAll(); return; }
    for (const [name, how] of [['hidden-show', ''], ['hidden-delete', 'deleted']]) if (hit(name)) { lab.actions.decide(hiddenNow()[Number(hit(name).dataset[name === 'hidden-show' ? 'hiddenShow' : 'hiddenDelete'])], how); (side.querySelector('[data-hidden-show]') || side.querySelector('[data-audience]'))?.focus(); return; }
    if (hit('back')) { lab.undo(lab.changes()[Number(hit('back').dataset.back)]?.key); return; }
    if (hit('go')) { const at = Number(hit('go').dataset.go); lab.go(tab === 'priority' ? state.bookmarks[at] : lab.changes()[at].place); }
  });
  side.addEventListener('change', event => { if (event.target.matches('[data-audience]')) lab.showAudience(event.target.checked); });
  for (const type of ['bookmarks', 'page', 'loading']) lab.on(type, render);
  lab.on('dock', clear); addEventListener('resize', clear);
  for (const type of ['edits', 'mode']) lab.on(type, () => { if (tab === 'tools') render(); });
  // The Team tab follows what together.js holds, and stays where it was scrolled to.
  lab.on('team', () => { if (tab !== 'team') return; const body = side.querySelector('.lab-side-body'), top = body?.scrollTop; render(); if (tab === 'team' && top) side.querySelector('.lab-side-body').scrollTop = top; });
  // The section being read changes while scrolling; only the one button that names it is rewritten, so focus stays where it is.
  lab.on('section', () => { const button = side.querySelector('[data-here]'); if (button) { button.textContent = hereLabel(); button.disabled = !lab.here(); } });
})();
