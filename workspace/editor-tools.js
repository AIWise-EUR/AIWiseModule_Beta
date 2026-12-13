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
  const release = $('review-link');
  document.addEventListener('DOMContentLoaded',()=>{
    window.AIWiseLab?.on('page',state=>{
      if (release) release.href='closing.html?'+new URLSearchParams({course:state.course,lang:state.language,page:state.chapter});
    });
  });
  if (window.AIWiseFields) {
    const lab = () => window.AIWiseLab;
    const menu = $('recovery-menu');
    menu.addEventListener('beforetoggle', e => {
      if (e.newState !== 'open') return;
      const state = lab()?.state;
      // The home page has no bachelor examples, and its few labels have no panel yet.
      $('example-fields').hidden = !state || ['c1','home'].includes(state.chapter);
      $('chapter-fields').hidden = state?.chapter === 'home';
      for (const id of ['chapter-fields','example-fields','system-map']) $(id).disabled = !state?.model;
    });
    function open(type, slot) {
      const {state, bachelor} = lab();
      if (!state.model) return;
      const scope = type === 'examples' ? bachelor().id : 'common';
      const chapter = type === 'map' ? 'map' : state.chapter;
      const title = type === 'map' ? 'System map' : chapter.toUpperCase() + ' · ' +
        (type === 'examples' ? bachelor().name + ' examples' : 'Navigation & labels');
      window.AIWiseFields.open(title + ' · ' + state.language.toUpperCase(),
        {scope,chapter,lang:state.language,course:state.course,slot:slot || ''});
    }
    $('example-fields').onclick = () => open('examples');
    $('chapter-fields').onclick = () => open('shared');
    $('system-map').onclick = () => open('map');
    window.AIWiseFields.openExample = slot => open('examples',slot);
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
