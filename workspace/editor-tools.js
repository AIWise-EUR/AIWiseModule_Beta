(() => {
  const $ = id => document.getElementById(id);
  const fold = $('fold-tools'), header = fold.parentElement, tools = $('editor-tools');
  fold.onclick = () => {
    const folded = header.classList.toggle('folded');
    tools.inert = folded;
    fold.setAttribute('aria-expanded', String(!folded));
    fold.title = folded ? 'Show toolbar' : 'Hide toolbar';
    fold.setAttribute('aria-label', fold.title);
  };
  const status = $('recovery-status'), team = $('wording-status');
  function updateStatus() {
    $('local-detail').textContent = status.textContent;
    $('status-open').title = status.textContent + '\n' + team.textContent;
    header.classList.toggle('warning', status.dataset.warning === 'true');
  }
  const observer = new MutationObserver(updateStatus);
  for (const el of [status, team]) observer.observe(el, {childList:true, attributes:true});
  updateStatus();
  // Keep actionable results visible even when the toolbar is folded.
  const notice = $('editor-notice');
  let hideNotice;
  new MutationObserver(() => {
    const text = team.textContent;
    clearTimeout(hideNotice);
    notice.hidden = !text || text.startsWith('Team wording loaded.');
    if (!notice.hidden) {
      notice.textContent = text;
      hideNotice = setTimeout(() => { notice.hidden = true; }, 6500);
    }
  }).observe(team, {childList:true});
  const dialog = $('field-dialog'), frame = $('field-frame'), confirm = $('field-confirm');
  if (dialog) {
    const lab = () => window.AIWiseLab;
    const host = () => frame.contentWindow?.AIWiseFieldHost;
    const menu = $('recovery-menu');
    menu.addEventListener('beforetoggle', e => {
      if (e.newState !== 'open') return;
      const state = lab()?.state;
      $('example-fields').hidden = !state || state.chapter === 'c1';
      for (const id of ['chapter-fields','example-fields','system-map']) $(id).disabled = !state?.model;
    });
    function open(type, slot) {
      const {state, bachelor} = lab();
      if (!state.model || dialog.open) return;
      const scope = type === 'examples' ? bachelor().id : 'common';
      const chapter = type === 'map' ? 'map' : state.chapter;
      const url = new URL('field-editor.html', location.href);
      url.search = new URLSearchParams({scope,chapter,lang:state.language,course:state.course,slot:slot || ''});
      const title = type === 'map' ? 'System map' : chapter.toUpperCase() + ' · ' +
        (type === 'examples' ? bachelor().name + ' examples' : 'Shared text & navigation');
      $('field-title').textContent = title + ' · ' + state.language.toUpperCase();
      frame.src = url.href;
      dialog.showModal();
    }
    $('example-fields').onclick = () => open('examples');
    $('chapter-fields').onclick = () => open('shared');
    $('system-map').onclick = () => open('map');
    function finish() {
      dialog.close();
      frame.removeAttribute('src');
    }
    function back() {
      if (!dialog.open || confirm.open) return;
      const guard = host()?.leave();
      if (guard === 'busy') return;
      if (guard === 'dirty') confirm.showModal();
      else finish();
    }
    $('field-back').onclick = back;
    dialog.oncancel = e => { e.preventDefault(); back(); };
    confirm.querySelector('[data-stay]').onclick = () => confirm.close();
    confirm.querySelector('[data-discard]').onclick = () => { confirm.close(); finish(); };
    confirm.querySelector('[data-save]').onclick = async () => {
      confirm.close();
      const current = host();
      if (current && await current.save() && host() === current && current.leave() === 'clean') finish();
    };
    window.AIWiseFields = {back, openExample:slot => open('examples',slot)};
  }
  $('recovery-menu').addEventListener('click', e => {
    if (e.target.closest('button')) $('recovery-menu').hidePopover();
  });
  // Top-layer menus stay clear of the iframe and the dock's glass animation.
  for (const trigger of document.querySelectorAll('[popovertarget]:not([popovertargetaction])')) {
    const pop = trigger.popoverTargetElement;
    if (!pop) continue;
    const position = () => {
      if (!pop.matches(':popover-open')) return;
      const r = trigger.getBoundingClientRect();
      const below = innerHeight - r.bottom;
      pop.style.maxHeight = Math.max(below, r.top) - 16 + 'px';
      pop.style.left = Math.max(8, Math.min(innerWidth - pop.offsetWidth - 8, r.left + (r.width - pop.offsetWidth)/2)) + 'px';
      pop.style.top = (below >= pop.offsetHeight + 12 || below >= r.top ? r.bottom + 6 : r.top - pop.offsetHeight - 6) + 'px';
    };
    pop.addEventListener('toggle', position);
    addEventListener('resize', position);
    tools.addEventListener('scroll', position);
    pop.addEventListener('keydown', e => {
      if (e.key === 'Escape') e.stopPropagation();
    });
    trigger.addEventListener('keydown', e => {
      if (e.key === 'Escape' && pop.matches(':popover-open')) e.stopPropagation();
    });
  }
})();
