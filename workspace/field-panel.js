// Both the Editor and the release review use the same draft and leave guard.
(() => {
  const $ = id => document.getElementById(id);
  const dialog = $('field-dialog'), frame = $('field-frame'), confirm = $('field-confirm');
  if (dialog) {
    const host = () => frame.contentWindow?.AIWiseFieldHost;
    function open(title, params) {
      if (dialog.open) return;
      const url = new URL('field-editor.html', location.href);
      url.search = new URLSearchParams(params);
      $('field-title').textContent = title;
      frame.src = url.href;
      dialog.showModal();
    }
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
    window.AIWiseFields = {back,open};
  }
})();
