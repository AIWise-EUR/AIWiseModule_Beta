// Isolate the chapter form's preview and draft controls from the wording editor.
(() => {
  'use strict';
  const params = new URL(location.href).searchParams;
  const registry = window.AIWiseCourseRegistry, studio = window.AIWiseContentStudio;
  const scope = params.get('scope'), chapter = params.get('chapter'), slot = params.get('slot');
  const work = document.getElementById('field-work'), status = document.getElementById('field-status');
  let owner, form, revoked = false;
  const host = window.AIWiseFieldHost = {
    course: params.get('course'),
    slot, field: params.get('field'),
    example: params.has('example') ? Number(params.get('example')) : null,
    // Keep aligned with the scope check in CHAPTER_OPTIONS_SETUP.sql.
    editable(path) {
      if (scope === 'common') return chapter === 'map' || path.startsWith(chapter+'.extra-');
      return ['c2.examples','c2.sat_example','c3.amd_example','c3.template_compare.md',
        'c3.template_compare.xml','c3.full_example'].includes(path);
    },
    bind(actions) { form = actions; },
    leave() {
      if (document.querySelector('dialog:modal')) return 'busy';
      return form?.leave() || 'clean';
    },
    save() { return form?.save(); },
    submitted(id) {
      status.textContent = 'Chapter sent for review. ';
      const link = document.createElement('a');
      link.href = './#tower/request/' + encodeURIComponent(id);
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = 'View request ↗';
      status.append(link);
    }
  };
  function shell(area, title, help, body) {
    if (revoked) throw Error('Access changed.');
    work.innerHTML = '<div hidden>' + help + '</div>' + body;
    const editor = work.querySelector('.cs-editor');
    const panes = document.createElement('div');
    panes.className = 'field-panes';
    work.querySelector('#cs-studio').append(panes);
    panes.append(work.querySelector('.cs-preview'), editor);
    editor.querySelector('#cs-editor-help').textContent =
      'Save draft keeps a browser copy. Double-click sentences on the Editor page to change wording.';
    editor.querySelector('[data-cs-close]').textContent = 'Preview';
    if (chapter !== 'map' && !params.has('review')) {
      work.querySelector('[data-cs-submit]').hidden = true;
      editor.querySelector('#cs-editor-help').textContent = 'Save a page variation, then star it for your team. Submit for review from the editor.';
    }
    work.querySelector('[data-cs-edit]').textContent = 'Edit fields';
    work.querySelector('iframe').title = 'Chapter draft preview';
  }
  async function start() {
    await registry.ready;
    if (revoked) return;
    const course = registry.course(host.course);
    if (!course || (scope !== 'common' && course.bachelor !== scope) ||
        !(scope === 'common' ? ['c1','c2','c3','map'] : ['c2','c3']).includes(chapter) ||
        (slot && (!slot.startsWith(chapter+'.') || !host.editable(slot)))) throw Error('Invalid chapter or course.');
    status.textContent = '';
    await studio.render(shell, scope, chapter, slot || 0, null, host);
  }
  window.AIWiseAuth.subscribe(account => {
    if (revoked || account.status === 'checking') return;
    // Decision 44: every active team member edits here, not only administrators.
    if (account.status !== 'member' || (owner && owner !== account.user?.id)) {
      document.getElementById('chapter-options')?.close();
    }
    // A failed membership refresh is inconclusive. Keep the form in memory
    // until the same person reconnects or access is explicitly lost.
    if (['access-error','error','setup-needed'].includes(account.status)) {
      work.hidden = true;
      status.textContent = 'Could not verify access. Retry to continue editing. ';
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.textContent = 'Retry';
      retry.onclick = () => { retry.disabled = true; window.AIWiseAuth.refresh(); };
      status.append(retry);
      return;
    }
    if (account.status !== 'member' || !account.user?.id ||
        (owner && owner !== account.user.id)) {
      revoked = true;
      studio.dispose();
      form = null;
      work.replaceChildren();
      status.textContent = 'Team access required. Sign in from Workspace home and reopen this panel.';
      return;
    }
    if (work.hidden) {
      work.hidden = false;
      status.textContent = '';
    }
    if (owner) return;
    owner = account.user.id;
    start().catch(() => { status.textContent = 'Could not open the chapter. Close this panel and try again.'; });
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented || document.querySelector('dialog:modal')) return;
    event.preventDefault();
    if (window.frameElement?.id === 'field-frame') parent.AIWiseFields.back();
  });
})();
