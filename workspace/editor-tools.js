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
    const label = $('status-label'), warning = status.dataset.warning === 'true', offline = team.dataset.state === 'error';
    const state = status.dataset.state || (warning ? 'error' : 'ready');
    if (label) label.textContent = ({saved:'Saved locally',saving:'Saving…',paused:'Recovery paused',error:'Check recovery'}[state] || 'Ready')
      + (offline && !warning ? ' · Team not connected' : '');
    // The mark differs in shape as well as colour, as it stands alone on a phone.
    $('status-open').dataset.mark = warning || offline ? 'warn' : state === 'saving' ? 'busy' : 'ok';
    $('local-detail').textContent = status.textContent;
    $('status-open').title = status.textContent + '\n' + team.textContent;
    header.classList.toggle('warning', status.dataset.warning === 'true');
  }
  const observer = new MutationObserver(updateStatus);
  for (const el of [status, team]) observer.observe(el, {childList:true, attributes:true});
  updateStatus();
  // Keep actionable results visible even when the toolbar is folded.
  const notice = $('editor-notice');
  let hideNotice, watchNotice;
  /* The notice takes the first corner where it covers neither the editing window nor the
     floating controls, and moves if one of them opens under it. In a window with no such
     corner it becomes a row of its own under the toolbar. */
  const shown = el => { const r = el?.getBoundingClientRect(); return r?.width && r.height ? r : null; };
  function placeNotice() {
    if (notice.classList.contains('in-row')) return;
    const lab = window.AIWiseLab, dock = $('lab-dock'), floats = dock && getComputedStyle(dock).position === 'fixed';
    const over = ['#lab-actions','#lab-side','#resolve-recovery', ...(floats ? ['#lab-dock'] : [])].map(s => shown(document.querySelector(s))).filter(Boolean);
    const box = lab?.state.editing && shown(lab.state.box), page = $('lab-frame').getBoundingClientRect();
    if (box) over.push({left:box.left + page.left, right:box.right + page.left, top:box.top + page.top, bottom:box.bottom + page.top});
    const w = notice.offsetWidth, h = notice.offsetHeight;
    const top = Math.max(header.getBoundingClientRect().bottom, floats ? 0 : shown(document.querySelector('.lab-bar'))?.bottom || 0) + 8;
    const bottom = (floats ? innerHeight : shown(document.querySelector('.lab-tools'))?.top || innerHeight) - h - 8;
    const spots = [[innerWidth - w - 12, top], [12, top], [innerWidth - w - 12, bottom], [12, bottom]];
    const covered = ([x, y]) => over.reduce((sum, r) => sum + Math.max(0, Math.min(x + w, r.right) - Math.max(x, r.left)) * Math.max(0, Math.min(y + h, r.bottom) - Math.max(y, r.top)), 0);
    const [x, y] = spots.reduce((best, spot) => covered(spot) < covered(best) ? spot : best);
    notice.style.left = x + 'px'; notice.style.top = y + 'px';
    notice.classList.toggle('in-row', covered([x, y]) > 0);
  }
  new MutationObserver(() => {
    const text = team.textContent;
    clearTimeout(hideNotice); clearInterval(watchNotice);
    notice.classList.remove('in-row');
    notice.hidden = !text || text.startsWith('Team wording loaded.');
    if (!notice.hidden) {
      notice.textContent = text;
      placeNotice();
      watchNotice = setInterval(placeNotice, 150);
      hideNotice = setTimeout(() => { notice.hidden = true; clearInterval(watchNotice); }, 6500);
    }
  }).observe(team, {childList:true});
  const release = $('review-link'), refresh = $('wording-reload'), frame = $('lab-frame');
  // The destination exposes review steps to administrators and the archive to members.
  async function reviewAccess() {
    try {
      const client = await window.AIWiseBackend.getClient();
      const {data} = await client.rpc('workspace_wording_closing',{p:{action:'status'}});
      if (data?.admin === true) {
        const final=await client.rpc('workspace_final_review',{p:{action:'status'}});
        if(final.data?.final_review===1 && document.getElementById('site-review')){
          release.dataset.unified='final';
          release.textContent='Final review';
          release.title='Review starred changes and check the full student site before publishing';
          return;
        }
      } else if (data?.admin === false) {
        release.dataset.archive = 'true';
        release.textContent = 'Archive ↗';
        release.title = 'Open the team archive in a new tab';
      }
    } catch { /* Keep review unavailable until the role and service are verified. */ }
    finally {
      if(!release.dataset.unified && !release.dataset.archive){
        release.textContent='Retry review access';
        release.title='Could not verify Final review access. Check your connection and Setup status.';
        release.onclick=e=>{e.preventDefault();release.onclick=null;release.dataset.pending='';reviewAccess();};
      }
      release.removeAttribute('data-pending');
    }
  }
  function loading() {
    const busy = frame.hasAttribute('data-loading');
    refresh.disabled = busy;
    frame.setAttribute('aria-busy', String(busy));
  }
  new MutationObserver(loading).observe(frame, {attributes:true,attributeFilter:['data-loading']});
  loading();
  document.addEventListener('DOMContentLoaded',()=>{
    if (release && window.AIWiseBackend) reviewAccess();
    else release?.removeAttribute('data-pending');
    const initial=new URL(location.href);
    const slot=initial.searchParams.get('slot');
    let draft=initial.searchParams.get('draftScope');
    const chapter=initial.searchParams.get('draftChapter');
    let pending=!draft && initial.searchParams.get('launch')==='1' && slot;
    // A link from the home feed names one part: go to it once its page is read.
    let spot=initial.searchParams.get('item');
    window.AIWiseLab?.on('page',state=>{
      if(spot && state.model && state.chapter===initial.searchParams.get('page') && state.course===initial.searchParams.get('course') &&
          state.language===(initial.searchParams.get('lang')==='nl'?'nl':'en')){
        const item=spot;spot=null;
        // A part on a step that is not showing: let the page's own step tab open it first.
        const node=state.model.pieces.flatMap(piece=>piece.items).find(part=>part.id===item)?.node;
        const slide=node?.closest('.critique-slide:not(.active)'), step=slide?.closest('.critique-stepper')?.querySelector('.critique-stepper-tab[data-step="'+slide.dataset.slide+'"]');
        if(step){
          // The steps slide sideways; without the glide the part is in place before the editor scrolls to it.
          const rail=slide.parentElement, glide=rail.style.transition;
          rail.style.transition='none';window.AIWiseLab.hub.quietly(()=>step.click());rail.getBoundingClientRect();rail.style.transition=glide;
        }
        const fold=node?.closest('details:not([open])');
        if(fold) fold.open=true;
        window.AIWiseLab.go({item});
      }
      if(draft && state.chapter===initial.searchParams.get('page') && state.course===initial.searchParams.get('course') &&
          state.language===initial.searchParams.get('lang') && (chapter==='map'?'c1':chapter)===state.chapter &&
          (draft==='common'||draft===state.course.split('.')[0])){
        const params={scope:draft,chapter,course:state.course,lang:state.language};
        if(slot && draft!=='common') params.slot=slot;
        draft=null;
        window.AIWiseFields.open('Saved fields · '+chapter.toUpperCase(),params);
      }
      if(pending && state.chapter===initial.searchParams.get('page') && state.course===initial.searchParams.get('course') &&
          slot.startsWith(state.chapter+'.') && ['c2.examples','c2.sat_example','c3.template_compare.md','c3.template_compare.xml','c3.amd_example','c3.full_example'].includes(slot)){
        pending=false;
        window.AIWiseFields?.openExample?.(slot);
      }
      if (release) release.href='closing.html?'+new URLSearchParams({course:state.course,lang:state.language,page:state.chapter});
    });
  });
  // Use the top layer so help stays visible beyond the scrolling menu.
  const recoveryMenu = $('recovery-menu');
  recoveryMenu.addEventListener('beforetoggle', event => {
    if (event.newState !== 'open') return;
    const files = $('tools-files');
    if (files) files.open = status.dataset.warning === 'true';
    recoveryMenu.scrollTop = 0;
  });
  const tip = document.createElement('div');
  tip.id = 'tool-hint';
  tip.popover = 'manual';
  tip.setAttribute('role', 'tooltip');
  document.body.append(tip);
  function hideHint() {
    if (tip.matches(':popover-open')) tip.hidePopover();
  }
  function showHint(button) {
    if (button !== refresh && !recoveryMenu.matches(':popover-open')) return;
    tip.textContent = button.getAttribute('aria-description') +
      (button.disabled ? ' ' + (button.dataset.why || 'Unavailable until the editor is ready.') : '');
    if (!tip.matches(':popover-open')) tip.showPopover();
    const menu = recoveryMenu.getBoundingClientRect(), row = button.getBoundingClientRect();
    const w = tip.offsetWidth, h = tip.offsetHeight;
    if (button === refresh) {
      tip.style.left = Math.max(8, Math.min(row.left + (row.width - w)/2, innerWidth - w - 8)) + 'px';
      tip.style.top = row.bottom + 9 + 'px';
      return;
    }
    let x = menu.right + 10, y = row.top + (row.height - h) / 2;
    if (x + w > innerWidth - 8) {
      x = menu.left - w - 10;
      if (x < 8) {
        x = (innerWidth - w) / 2;
        y = row.bottom + h + 16 <= innerHeight ? row.bottom + 8 : row.top - h - 8;
      }
    }
    tip.style.left = x + 'px';
    tip.style.top = Math.max(8, Math.min(y, innerHeight - h - 8)) + 'px';
  }
  for (const button of document.querySelectorAll('#recovery-menu button[aria-description], #wording-reload[aria-description]')) {
    button.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') showHint(button); });
    button.addEventListener('pointerleave', hideHint);
    button.addEventListener('focus', () => { if (button.matches(':focus-visible')) showHint(button); });
    button.addEventListener('blur', hideHint);
  }
  refresh.addEventListener('click', hideHint);
  document.addEventListener('keydown',e=>{ if(e.key==='Escape') hideHint(); });
  recoveryMenu.addEventListener('beforetoggle', hideHint);
  recoveryMenu.addEventListener('scroll', hideHint);
  recoveryMenu.addEventListener('toggle', hideHint, true);
  addEventListener('resize', hideHint);
  recoveryMenu.addEventListener('click', e => {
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
    pop.addEventListener('beforetoggle', e=>{ if(e.newState==='open') requestAnimationFrame(position); });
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
