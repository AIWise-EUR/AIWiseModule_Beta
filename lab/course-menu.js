/* The course/language choices share the lab's controls rather than the OS menu. */
(() => {
  'use strict';
  const select = document.querySelector('#lab-course'), lab = window.AIWiseLab;
  const trigger = document.createElement('button');
  trigger.type = 'button'; trigger.id = 'lab-course-trigger'; trigger.className = 'lab-course-picker';
  trigger.setAttribute('aria-haspopup', 'listbox'); trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-controls', 'lab-course-menu');
  select.after(trigger); select.hidden = true; select.closest('label').htmlFor = trigger.id;
  const menu = document.createElement('div');
  menu.id = 'lab-course-menu'; menu.className = 'lab-course-menu'; menu.popover = 'auto';
  menu.setAttribute('role', 'listbox'); menu.setAttribute('aria-label', 'Course and language');
  document.body.append(menu); trigger.setAttribute('popovertarget', menu.id);
  const opened = () => menu.matches(':popover-open');
  const choices = () => [...menu.querySelectorAll('[role=option]')];
  const close = (focus = false) => { if (opened()) menu.hidePopover(); if (focus) trigger.focus(); };
  function sync() {
    trigger.textContent = select.selectedOptions[0]?.textContent || 'Choose course';
    trigger.setAttribute('aria-label', 'Course and language: ' + trigger.textContent);
    for (const option of choices()) option.setAttribute('aria-selected', String(option.dataset.value === select.value));
  }
  function build() {
    menu.replaceChildren();
    for (const group of select.querySelectorAll('optgroup')) {
      const section = document.createElement('div'), title = document.createElement('div');
      section.setAttribute('role', 'group'); section.setAttribute('aria-label', group.label);
      title.className = 'lab-course-heading'; title.textContent = group.label; section.append(title);
      for (const entry of group.children) {
        const option = document.createElement('button'); option.type = 'button'; option.tabIndex = -1;
        option.setAttribute('role', 'option'); option.dataset.value = entry.value; option.textContent = entry.textContent;
        section.append(option);
      }
      menu.append(section);
    }
    const registration = document.querySelector('#editor-tools [data-new-bachelor]');
    if (registration) {
      const add = document.createElement('button');
      add.type = 'button'; add.tabIndex = -1; add.setAttribute('role', 'option');
      add.dataset.newBachelor = registration.dataset.newBachelor;
      add.textContent = '+ Add new Bachelor ↗';
      add.setAttribute('aria-label', 'Add new Bachelor in Workspace (admin, opens a new tab)');
      menu.append(add);
    }
    sync();
  }
  function open() {
    if (!select.options.length) return;
    sync(); menu.showPopover(); trigger.setAttribute('aria-expanded', 'true');
    position();
    menu.scrollTop = 0;
    const current = choices().find(option => option.dataset.value === select.value) || choices()[0];
    current?.focus({preventScroll: true}); current?.scrollIntoView({block: 'nearest'});
  }
  function position() {
    const anchor = trigger.getBoundingClientRect(), dock = document.querySelector('#lab-dock');
    const gap = 8, margin = 12, width = Math.min(320, innerWidth - margin * 2);
    menu.style.width = width + 'px'; menu.style.maxHeight = Math.min(440, innerHeight - margin * 2) + 'px';
    let x = anchor.left, y;
    const side = dock.classList.contains('is-upright') && innerWidth > 700;
    if (side) {
      const box = dock.getBoundingClientRect();
      x = box.right + gap + width <= innerWidth - margin ? box.right + gap : box.left - gap - width;
      y = anchor.top;
    } else {
      const below = innerHeight - anchor.bottom - gap - margin, above = anchor.top - gap - margin;
      const down = below >= Math.min(menu.scrollHeight, 440) || below >= above;
      menu.style.maxHeight = Math.max(80, Math.min(440, down ? below : above)) + 'px';
      y = down ? anchor.bottom + gap : anchor.top - gap - menu.getBoundingClientRect().height;
    }
    menu.style.left = Math.max(margin, Math.min(x, innerWidth - width - margin)) + 'px';
    menu.style.top = Math.max(margin, Math.min(y, innerHeight - menu.getBoundingClientRect().height - margin)) + 'px';
  }
  trigger.addEventListener('click', event => { event.preventDefault(); opened() ? close(true) : open(); });
  trigger.addEventListener('keydown', event => {
    if (['ArrowDown', 'ArrowUp'].includes(event.key)) { event.preventDefault(); open(); }
  });
  menu.addEventListener('toggle', () => trigger.setAttribute('aria-expanded', String(opened())));
  menu.addEventListener('click', event => {
    const option = event.target.closest('[role=option]'); if (!option) return;
    if (option.dataset.newBachelor) {
      close(true);
      window.open(option.dataset.newBachelor, '_blank', 'noopener');
      return;
    }
    select.value = option.dataset.value; close(true); sync(); select.dispatchEvent(new Event('change', {bubbles: true}));
  });
  let search = '', lastKey = 0;
  menu.addEventListener('keydown', event => {
    const options = choices(), at = options.indexOf(document.activeElement); let next;
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(true); return; }
    if (event.key === 'Tab') { close(true); return; }
    if (event.key === 'ArrowDown') next = (at + 1) % options.length;
    if (event.key === 'ArrowUp') next = (at - 1 + options.length) % options.length;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = options.length - 1;
    if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && event.key !== ' ') {
      search = Date.now() - lastKey > 700 ? event.key : search + event.key; lastKey = Date.now();
      next = options.findIndex(option => option.textContent.toLowerCase().startsWith(search.toLowerCase()));
    }
    if (next >= 0) { event.preventDefault(); options[next].focus(); }
  });
  select.addEventListener('change', sync);
  new MutationObserver(build).observe(select, {childList: true, subtree: true});
  for (const type of ['page', 'loading', 'select']) lab.on(type, sync);
  lab.on('loading', () => close());
  lab.on('dock', () => {
    if (!opened()) return;
    // Reflow after recovery or a save must not cancel an in-progress choice.
    const dock = trigger.closest('.lab-dock');
    if (!dock?.classList.contains('pad') || dock.matches('.is-moving,.is-away')) close();
    else position();
  });
  addEventListener('resize', () => close()); addEventListener('blur', () => close());
  document.addEventListener('scroll', () => close(), {passive: true});
  build();
})();
