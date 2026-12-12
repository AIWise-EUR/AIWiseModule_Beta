// Show inline text as one editable paragraph. Only text goes back into the
// original fields, in catalogue order. Never copy the editing DOM into the page.
(() => {
  const runs = new WeakMap(), edits = new WeakMap();
  function mount(field, item) {
    const parts = item.live.map((node, run) => {
      const span = field.ownerDocument.createElement('span');
      const parent = node.parentElement;
      if (parent.closest('strong,b')) span.classList.add('bold');
      if (parent.closest('em,i')) span.classList.add('italic');
      if (parent.closest('a')) span.classList.add('link');
      // Source templates keep their own spacing outside each field.
      const gap = run && (/\s$/.test(item.values[run-1]) || /^\s/.test(item.values[run])) ? ' ' : '';
      span.textContent = gap + (item.words?.[run] ?? item.values[run].trim());
      field.append(span);
      return {span, gap, text:span.textContent};
    });
    runs.set(field, parts);
    field.onbeforeinput = e => {
      const range = bounds(field);
      edits.set(field, range);
      if (['insertParagraph','insertLineBreak'].includes(e.inputType)) e.preventDefault();
      // The space between two runs belongs to the template and stays on the page. A caret
      // delete that would remove only that space is refused, so the field never shows words
      // joined that the page keeps apart.
      if (range && range.start === range.end && /^delete/.test(e.inputType)) {
        const at = e.inputType.endsWith('Backward') ? range.start - 1 : e.inputType.endsWith('Forward') ? range.start : -1;
        let pos = 0;
        for (const p of runs.get(field)) {
          if (p.gap && at === pos && /^\s/.test(p.text) && !/^\s\s/.test(p.text)) { e.preventDefault(); break; }
          pos += p.text.length;
        }
      }
    };
    field.ondrop = e => e.preventDefault();
  }
  // Browsers can remove or merge spans when a selection crosses a style
  // boundary. Map the replacement to the first affected run, keeping the
  // untouched prefix and suffix in their own runs (including empty slots).
  function read(field) {
    const parts = runs.get(field);
    const edit = edits.get(field);
    edits.delete(field);
    const before = parts.map(p => p.text).join(''), after = field.textContent;
    if (parts.length === field.children.length && parts.every(p => p.span.parentNode === field) &&
        parts.map(p => p.span.textContent).join('') === after) {
      for (const p of parts) p.text = p.span.textContent;
    } else {
      let start = 0, suffix = 0;
      const max = Math.min(before.length, after.length);
      // Identical characters at both ends (especially punctuation) must
      // not migrate across styles when an entire selection was replaced.
      const prefixLimit = edit ? Math.min(max,edit.start) : max;
      while (start < prefixLimit && before[start] === after[start]) start++;
      const suffixLimit = edit ? Math.min(max-start,before.length-edit.end) : max-start;
      while (suffix < suffixLimit && before.at(-1-suffix) === after.at(-1-suffix)) suffix++;
      let pos = 0, inserted = false;
      for (const p of parts) {
        const end = pos + p.text.length;
        const add = !inserted && (start < end || end === before.length);
        p.text = p.text.slice(0, Math.max(0,start-pos)) +
          (add ? after.slice(start,after.length-suffix) : '') +
          p.text.slice(Math.max(0,before.length-suffix-pos));
        inserted ||= add;
        pos = end;
      }
    }
    return parts.map(p => p.gap && /^\s/.test(p.text) ? p.text.slice(1) : p.text);
  }
  function bounds(field) {
    const root = field.getRootNode();
    const sel = root.getSelection?.() || field.ownerDocument.getSelection();
    if (!sel?.rangeCount || !field.contains(sel.anchorNode) || !field.contains(sel.focusNode)) return null;
    const offset = (node, at) => {
      const range = field.ownerDocument.createRange();
      range.selectNodeContents(field);
      range.setEnd(node, at);
      return range.toString().length;
    };
    const a = offset(sel.anchorNode, sel.anchorOffset), b = offset(sel.focusNode, sel.focusOffset);
    return {start: Math.min(a,b), end: Math.max(a,b)};
  }
  function selection(field) {
    const range = bounds(field);
    if (!range || range.start === range.end) return [];
    let pos = 0;
    return runs.get(field).flatMap(({text}, run) => {
      const base = pos + text.length - text.trimStart().length;
      pos += text.length;
      const start = Math.max(0,range.start-base), end = Math.min(text.trim().length,range.end-base);
      return end > start ? [{run,start,end}] : [];
    });
  }
  window.AIWiseParagraph = {mount, read, selection};
})();
