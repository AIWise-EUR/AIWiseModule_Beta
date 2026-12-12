/* Shared workspace navigation. Editor and review data remain independent. */
(() => {
  const profiler = document.body.classList.contains('profiler-page');
  const base = profiler ? '../' : '';
  let open = false, expanded = '', hoverTimer, leaveTimer;
  const icon = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/></svg>';
  const chevron = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m8 5 5 5-5 5"/></svg>';
  // Areas flagged with children open a floating list of their items beside their row; the current item is marked.
  // Under Courses, each bachelor opens the same list with that bachelor's courses.
  const paths = {
    home:'M3 10l9-7 9 7v11h-6v-7H9v7H3z',
    profiler:'M14 2H5v20h14V7l-5-5v6h5M8 12h7m-7 5h5',
    manager:'M2 5h8l2 3h10v12H2z',
    studio:'M14 5 4 15l-1 6 6-1L21 8l-5-5-2 2 5 5M14 21h7',
    common:'m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
    tower:'M3 15V4h18v16H3zM3 14h5l2 3h4l2-3h5',
    beta:'M2 12Q12-4 22 12Q12 28 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    published:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2c-6 6-6 14 0 20 6-6 6-14 0-20',
    courses:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
    add:'M12 4v16M4 12h16', drive:'M8 4h8l6 11-4 5H6l-4-5zM8 4l6 11m2-11L6 20m-4-5h20',
    code:'m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
    team:'M15 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M3 21a8 7 0 0 1 16 0M18 5q5 3 0 6m1 4q3 2 3 5',
    setup:'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0'
  };
  const glyph = id => `<svg class="sidebar-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[id]}"/></svg>`;
  const areas = [
    ['home', 'Workspace', `${base}#home`],
    ['profiler', 'Course Profiler', `${base}course-profiler/`],
    ['manager', 'Course Profiler Manager', `${base}#manager`, true],
    ['studio', 'Content Studio', `${base}#studio`, true],
    ['common', 'Common Studio', `${base}#common`],
    ['tower', 'Control Tower', `${base}#tower`],
    ['beta', 'AI-Wise Preview', `${base}#beta`, true],
    ['published', 'Published ↗', 'https://aiwise-eur.github.io/AI-Wise/']
  ];
  const commonItems = [['beta/c1', 'C1 · What is GenAI?'], ['beta/c2', 'C2 · GenAI and human cognition'], ['beta/c3', 'C3 · How to engage with GenAI']];
  const parents = ['manager', 'studio', 'beta'];
  let subitems = {};
  const sidebar = document.createElement('aside');
  sidebar.id = 'workspace-sidebar';
  sidebar.className = 'workspace-sidebar';
  sidebar.setAttribute('aria-label', 'Workspace sidebar');
  sidebar.dataset.expanded = '';
  sidebar.innerHTML = `<div class="sidebar-main"><div class="sidebar-heading"><a class="brand" href="${base}#home" aria-label="AI-Wise workspace home"><strong>AI-Wise</strong><span>Workspace</span></a><button type="button" class="sidebar-toggle" aria-label="Hide sidebar" aria-controls="workspace-sidebar">${icon}</button></div>
    <p class="sidebar-section-label">Workspaces</p><nav class="workspace-navigation" aria-label="Workspace areas">${areas.map(([id, name, href, children]) => `<div class="sidebar-area" data-area-row="${id}"><a href="${href}" data-area="${id}">${glyph(id)}<span>${name}</span></a>${children ? `<button type="button" class="sidebar-expand" aria-label="Show ${name} items" aria-expanded="false" aria-controls="workspace-sidebar-panel">${chevron}</button><div class="sidebar-subitems" data-subitems="${id}" role="group" aria-label="${name} items" hidden></div>` : ''}</div>`).join('')}</nav>
    <nav class="workspace-navigation sidebar-courses" aria-label="Courses"><a href="${base}#courses" data-area="courses">${glyph('courses')}<span>Courses</span></a><div id="sidebar-course-list"><p class="sidebar-course-status">Loading courses…</p></div><a class="sidebar-add-course" href="${base}#courses/new">${glyph('add')}<span>Add course</span></a></nav>
    <div class="sidebar-bottom"><section class="sidebar-resources" aria-labelledby="sidebar-resources-label"><p class="sidebar-section-label" id="sidebar-resources-label">Team links</p><nav class="workspace-navigation" aria-label="Team links"><a href="https://liveeur-my.sharepoint.com/:f:/r/personal/101467nli_eur_nl/Documents/AI-wise%20team?d=w292514f0d0f64428bc4aaaa57a8f1e6d&amp;csf=1&amp;web=1&amp;e=LGd3rN" target="_blank" rel="noopener noreferrer">${glyph('drive')}<span>Shared drive ↗</span></a><a href="https://github.com/AIWise-EUR" target="_blank" rel="noopener noreferrer">${glyph('code')}<span>Team GitHub ↗</span></a></nav></section><a class="sidebar-module" href="${base}../common/lobby.html">Open Beta module ↗</a><section class="sidebar-account" aria-labelledby="sidebar-account-label"><p class="sidebar-section-label" id="sidebar-account-label">Account</p><div data-account-slot></div><nav class="workspace-navigation sidebar-admin" aria-label="Account management"><div class="sidebar-area" data-area-row="team"><a href="${base}#team" data-area="team">${glyph('team')}<span>Team management</span></a></div><div class="sidebar-area" data-area-row="setup"><a href="${base}#setup" data-area="setup">${glyph('setup')}<span>Setup status</span></a></div></nav></section></div></div>
    <div class="sidebar-panel" id="workspace-sidebar-panel" role="group" aria-labelledby="sidebar-panel-title"><p class="sidebar-section-label" id="sidebar-panel-title"></p><div class="sidebar-panel-list"></div></div>`;
  const rail = document.createElement('div');
  rail.className = 'sidebar-rail';
  rail.innerHTML = `<button type="button" class="sidebar-toggle" aria-label="Show sidebar" title="Show sidebar" aria-controls="workspace-sidebar">${icon}</button>`;
  const backdrop = document.createElement('button');
  backdrop.className = 'sidebar-backdrop';
  backdrop.type = 'button';
  backdrop.tabIndex = -1;
  backdrop.setAttribute('aria-label', 'Close sidebar');
  document.body.prepend(sidebar, rail, backdrop);
  const show = rail.querySelector('button');
  const hide = sidebar.querySelector('.sidebar-toggle');
  const panel = sidebar.querySelector('.sidebar-panel');
  const panelTitle = sidebar.querySelector('#sidebar-panel-title');
  const panelList = sidebar.querySelector('.sidebar-panel-list');
  const locked = new Map();
  const visible = el => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  function paint() {
    document.body.classList.add('has-sidebar');
    document.body.classList.toggle('sidebar-expanded', open);
    sidebar.inert = !open;
    rail.inert = open;
    backdrop.inert = !open;
    show.setAttribute('aria-expanded', String(open));
    hide.setAttribute('aria-expanded', String(open));
    if (open) {
      sidebar.setAttribute('role', 'dialog');
      sidebar.setAttribute('aria-modal', 'true');
      for (const el of document.body.children) {
        if ([sidebar, rail, backdrop].includes(el) || locked.has(el)) continue;
        locked.set(el, el.inert);
        el.inert = true;
      }
    } else {
      sidebar.removeAttribute('role');
      sidebar.removeAttribute('aria-modal');
      locked.forEach((value, el) => { el.inert = value; });
      locked.clear();
    }
  }
  // The parent area of the current page, so the drawer opens with its items shown.
  const bachelorKey = id => 'bachelor:' + id;
  const isBachelor = id => id.startsWith('bachelor:');
  function currentParent() {
    if (profiler) return '';
    const [area = '', part, third] = location.hash.slice(1).split('/');
    if (area === 'courses' && third === 'manager') return 'manager';
    if (area === 'courses' && part && !third) { const course = window.AIWiseCourseRegistry.course(part); return course ? bachelorKey(course.bachelor) : ''; }
    if (area === 'profiler' && ['prompts', 'activities'].includes(part)) return 'manager';
    if (area === 'records') return parents.includes(part) ? part : '';
    return parents.includes(area) ? area : '';
  }
  function toggle(value, focus = true) {
    open = value;
    clearTimeout(hoverTimer); clearTimeout(leaveTimer);
    if (value) renderCourses();
    paint();
    setExpanded(value ? currentParent() : '');
    if (focus) (open ? hide : show).focus({preventScroll: true});
  }
  show.addEventListener('click', () => toggle(true));
  hide.addEventListener('click', () => toggle(false));
  backdrop.addEventListener('click', () => toggle(false));
  sidebar.addEventListener('click', event => {
    if (event.target.closest('a')) toggle(false);
  });
  // Block background gestures without hiding the scrollbar or resizing the page.
  backdrop.addEventListener('wheel', event => event.preventDefault(), {passive: false});
  backdrop.addEventListener('touchmove', event => event.preventDefault(), {passive: false});
  document.addEventListener('keydown', event => {
    if (!open) return;
    if (event.key === 'Escape') { event.preventDefault(); toggle(false); }
    if (event.key === 'Tab') {
      const links = [...sidebar.querySelectorAll('a, button')].filter(visible);
      const first = links[0], last = links.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  });
  function subitem([hash, label, title]) {
    const link = document.createElement('a');
    link.href = `${base}#${hash}`; link.dataset.sub = hash; link.textContent = label;
    if (title) link.title = title;
    return link;
  }
  function itemLinks(id) {
    return [...sidebar.querySelectorAll(`[data-subitems="${id}"] a, .sidebar-panel-list a`)].filter(visible);
  }
  function setExpanded(id, focus = false) {
    expanded = subitems[id] ? id : '';
    sidebar.dataset.expanded = expanded;
    sidebar.querySelectorAll('[data-area-row]').forEach(row => {
      const on = row.dataset.areaRow === expanded;
      row.classList.toggle('sidebar-row-open', on);
      row.querySelector('.sidebar-expand')?.setAttribute('aria-expanded', String(on));
      const inline = row.querySelector('.sidebar-subitems');
      if (inline) inline.hidden = !on;
    });
    const area = areas.find(entry => entry[0] === expanded);
    panelTitle.textContent = area ? area[1] : isBachelor(expanded) ? window.AIWiseCourseRegistry.scopeName(expanded.slice(9)) : '';
    panelList.replaceChildren(...(expanded ? subitems[expanded].map(subitem) : []));
    placePanel();
    markCurrent();
    if (focus && expanded) itemLinks(expanded)[0]?.focus({preventScroll: true});
  }
  // The item list floats beside the row that opened it, kept inside the window.
  function placePanel() {
    const row = expanded ? sidebar.querySelector(`[data-area-row="${expanded}"]`) : null;
    panel.style.marginTop = '';
    if (!row) return;
    const edge = 8, top = row.getBoundingClientRect().top - sidebar.getBoundingClientRect().top - panelList.offsetTop;
    panel.style.marginTop = Math.max(edge, Math.min(top, sidebar.clientHeight - panel.offsetHeight - edge)) + 'px';
  }
  sidebar.querySelector('.sidebar-main').addEventListener('scroll', placePanel, {passive: true});
  window.addEventListener('resize', placePanel);
  // With a mouse, the list follows the pointer: it closes shortly after the pointer leaves both the row and the list.
  function closeSoon(event) {
    if (event.pointerType !== 'mouse') return;
    clearTimeout(leaveTimer);
    leaveTimer = setTimeout(() => {
      if (panel.contains(document.activeElement)) document.activeElement.blur();
      setExpanded('');
    }, 250);
  }
  panel.addEventListener('pointerenter', () => clearTimeout(leaveTimer));
  panel.addEventListener('pointerleave', closeSoon);
  function hoverOpens(row, id) {
    row.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'mouse') return;
      clearTimeout(hoverTimer); clearTimeout(leaveTimer);
      hoverTimer = setTimeout(() => setExpanded(id), 150);
    });
    row.addEventListener('pointerleave', event => { clearTimeout(hoverTimer); if (expanded === id) closeSoon(event); });
  }
  sidebar.querySelectorAll('[data-area-row]').forEach(row => {
    const id = row.dataset.areaRow, link = row.querySelector('a'), button = row.querySelector('.sidebar-expand');
    if (!button) return;
    hoverOpens(row, id);
    link.addEventListener('focus', () => setExpanded(id));
    link.addEventListener('keydown', event => { if (event.key === 'ArrowRight') { event.preventDefault(); setExpanded(id, true); } });
    button.addEventListener('click', () => { clearTimeout(hoverTimer); setExpanded(expanded === id ? '' : id, expanded !== id); });
  });
  // A bachelor has no page of its own: its row only opens the list of its courses.
  function bachelorRow(bachelor) {
    const id = bachelorKey(bachelor.id), row = document.createElement('div');
    row.className = 'sidebar-area sidebar-bachelor'; row.dataset.areaRow = id;
    row.innerHTML = `<button type="button" class="sidebar-bachelor-name sidebar-expand" data-area="${id}" aria-expanded="false" aria-controls="workspace-sidebar-panel"><span></span>${chevron}</button><div class="sidebar-subitems" data-subitems="${id}" hidden></div>`;
    const button = row.querySelector('button');
    button.querySelector('span').textContent = bachelor.name;
    hoverOpens(row, id);
    button.addEventListener('keydown', event => { if (event.key === 'ArrowRight') { event.preventDefault(); setExpanded(id, true); } });
    button.addEventListener('click', () => { clearTimeout(hoverTimer); setExpanded(expanded === id ? '' : id, expanded !== id); });
    return row;
  }
  sidebar.addEventListener('keydown', event => {
    const item = event.target.closest('[data-sub]');
    if (!item) return;
    const links = itemLinks(expanded), index = links.indexOf(item);
    if (event.key === 'ArrowLeft') { event.preventDefault(); sidebar.querySelector(`[data-area="${expanded}"]`)?.focus({preventScroll: true}); }
    else if (event.key === 'ArrowDown' && links[index + 1]) { event.preventDefault(); links[index + 1].focus(); }
    else if (event.key === 'ArrowUp' && links[index - 1]) { event.preventDefault(); links[index - 1].focus(); }
  });
  function markCurrent() {
    const path = location.hash.slice(1);
    const [area = 'home', part, third] = path.split('/');
    const managerCourse = area === 'courses' && third === 'manager';
    const legacyManager = area === 'profiler' && ['prompts', 'activities'].includes(part);
    const active = profiler ? 'profiler' : area === 'records' ? part : managerCourse || legacyManager ? 'manager' : area || 'home';
    let subMatched = false;
    sidebar.querySelectorAll('[data-sub]').forEach(link => {
      const current = !profiler && link.dataset.sub === path;
      if (current) { link.setAttribute('aria-current', 'page'); subMatched = true; }
      else link.removeAttribute('aria-current');
    });
    sidebar.querySelectorAll('[data-area]').forEach(link => {
      const current = link.dataset.area === active;
      if (current && !subMatched) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
      link.classList.toggle('sidebar-parent-open', current && subMatched);
    });
    sidebar.querySelectorAll('[data-course-id]').forEach(link => {
      if (!profiler && area === 'courses' && !third && link.dataset.courseId === part) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    const bachelor = !profiler && area === 'courses' && part && !third ? window.AIWiseCourseRegistry.course(part)?.bachelor : '';
    sidebar.querySelectorAll('.sidebar-bachelor-name').forEach(button => button.classList.toggle('sidebar-parent-open', !!bachelor && button.dataset.area === bachelorKey(bachelor)));
    const add = sidebar.querySelector('.sidebar-add-course');
    if (!profiler && area === 'courses' && part === 'new') add.setAttribute('aria-current', 'page');
    else add.removeAttribute('aria-current');
  }
  function collectSubitems(courses) {
    subitems = {
      manager: courses.map(c => [`courses/${c.id}/manager`, c.short_name, c.full_name]),
      studio: window.AIWiseCourseRegistry.bachelors().map(b => [`studio/${b.id}`, b.name, b.name + ' examples']),
      beta: [...commonItems, ...courses.filter(c => c.connected).map(c => [`beta/${c.id}`, c.short_name, c.full_name])]
    };
    for (const bachelor of window.AIWiseCourseRegistry.bachelors())
      subitems[bachelorKey(bachelor.id)] = courses.filter(c => c.connected && c.bachelor === bachelor.id).map(c => [`courses/${c.id}`, c.name, c.full_name]);
    for (const id of Object.keys(subitems)) sidebar.querySelector(`[data-subitems="${id}"]`)?.replaceChildren(...subitems[id].map(subitem));
  }
  function renderCourses() {
    const container = document.getElementById('sidebar-course-list');
    try {
      const courses = window.AIWiseCourses.list();
      // Registered courses are reached through their bachelor; a course added in this browser has none and is listed directly.
      container.replaceChildren(...window.AIWiseCourseRegistry.bachelors().map(bachelorRow), ...courses.filter(course => !course.connected).map(course => {
        const link = document.createElement('a');
        link.href = `${base}#courses/${course.id}`;
        link.dataset.courseId = course.id; link.textContent = course.full_name;
        link.title = `${course.short_name} · ${course.full_name}`; return link;
      }));
      collectSubitems(courses);
    } catch {
      const message = document.createElement('p'); message.className = 'sidebar-course-status';
      message.textContent = 'Course list unavailable. Open Courses for details.'; container.replaceChildren(message);
      collectSubitems([]);
    }
    setExpanded(expanded);
  }
  window.AIWiseSidebar = {markCurrent, close(focus = true) { toggle(false, focus); }};
  window.AIWiseCourses.ready.then(renderCourses);
  window.addEventListener('aiwise:courses-changed', renderCourses);
  window.addEventListener('storage', event => { if (event.key === 'aiwise_workspace_courses_v1' || event.key === null) renderCourses(); });
  // The workspace router owns active state after its unsaved-change guard runs.
  paint();
  markCurrent();
})();
