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
  $('recovery-menu').addEventListener('beforetoggle', e => {
    const lab = window.AIWiseLab;
    if (e.newState !== 'open' || !lab?.state.model || !$('chapter-fields')) return;
    const {language, chapter} = lab.state;
    const root = './?lang=' + language + '#';
    $('chapter-fields').href = root + 'common/' + chapter;
    $('system-map').href = root + 'common/map';
    $('example-fields').hidden = chapter === 'c1';
    $('example-fields').href = root + 'studio/' + lab.bachelor().id + '/' + chapter;
  });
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
