/* AI Dock: carries the wording of the open block to the person's own AI and back.
   Nothing is sent anywhere from here. The wording goes to the clipboard, and an answer
   comes back only when the person pastes it, compares it and puts it in. It then goes
   through the fields of the popup as if typed, so the editing key, Undo, recovery and
   Save work as for any other edit. The format is described in docs/ai-guide.md. */
(() => {
  'use strict';
  const GUIDE = 'https://github.com/AIWise-EUR/AIWiseModule_Beta/blob/development/docs/ai-guide.md';
  const CHATGPT = 'https://chatgpt.com/';
  const lab = () => window.AIWiseLab;
  const squash = value => String(value).replace(/\s+/g, ' ').trim();
  const LANGUAGE = {en: 'English', nl: 'Dutch'};

  // --- The exchange format. No page is needed for this part.

  // Ties an answer to the block it was asked for. Not a security measure.
  function codeOf(chapter, language, identity) {
    let hash = 0x811c9dc5;
    for (const letter of JSON.stringify(identity)) hash = Math.imul(hash ^ letter.codePointAt(0), 0x01000193) >>> 0;
    return chapter + '-' + language + '-' + hash.toString(36);
  }
  // `parts`: [{name, keepLines, pieces: [{id, text, look}]}]
  function question({code, place, language, audience, parts}) {
    const what = parts.map(({name, pieces}) => pieces.length === 1 ? '- ' + pieces[0].id + ': ' + name
      : '- ' + pieces.map(piece => piece.id + (piece.look ? ' (' + piece.look + ')' : '')).join(', ') + ': one ' + name + ', cut into pieces; read them together, in this order');
    return [
      'Help me with the wording of one block of AI-Wise, an online module that teaches university students what generative AI is and how to work with it.',
      '', 'Where: ' + place, 'Language: ' + language + '. Keep the wording in ' + language + ', but talk to me in the language I use.', 'Shown to: ' + audience,
      'Background and wording rules, if you can open it: ' + GUIDE,
      '', 'Wording now:', ...parts.flatMap(part => part.pieces.map(piece => '[[' + piece.id + ']] ' + piece.text)),
      '', 'What the lines are:', ...what,
      '', 'Rules:',
      '- Keep the meaning. Add no facts, numbers or sources. If a change alters what is claimed, tell me outside the code block.',
      '- Stay near the present length unless I ask otherwise.',
      '- Plain text only, no Markdown or HTML. Bold and links stay where the pieces are.',
      '- Give each version in one code block: first the line AI-WISE BLOCK ' + code + ', then every line above with its [[number]], changed or not, then [[end]] on a line of its own.',
      '- If I have not written a request below, ask me what I want first.',
      '', 'My request: '
    ].join('\n');
  }
  // Reads an answer. Returns {words: {id: text}, note} or {error}: an answer is used whole or not at all.
  function read(text, code, parts) {
    const source = String(text).replace(/\r\n?/g, '\n');
    if (!source.trim()) return {error: ''};
    if (source.includes('Wording now:') && source.includes('My request:')) return {error: 'This contains the question. Copy only the code block from the answer.'};
    const heads = [...source.matchAll(/AI-WISE BLOCK ([a-z0-9-]+)/g)];
    if (!heads.length) return {error: 'The line “AI-WISE BLOCK …” is missing. Copy the whole code block from the answer.'};
    const head = heads.at(-1);
    if (head[1] !== code) return {error: 'This answer belongs to another block, language or bachelor. Open that block, or ask again from here.'};
    const rest = source.slice(head.index + head[0].length), end = rest.search(/\[\[\s*end\s*\]\]/i);
    if (end < 0) return {error: 'The answer is cut off: [[end]] is missing. Copy the whole code block, or ask for it again.'};
    const body = rest.slice(0, end), marks = [...body.matchAll(/\[\[\s*(\d+(?:\.\d+)?)\s*\]\]/g)], words = {};
    const wanted = new Map(parts.flatMap(part => part.pieces.map(piece => [piece.id, part])));
    for (const [i, mark] of marks.entries()) {
      const id = mark[1], part = wanted.get(id);
      if (!part) return {error: 'Line [[' + id + ']] does not exist in this block. Ask your AI to keep the numbers as they were.'};
      if (id in words) return {error: 'Line [[' + id + ']] appears twice. Ask for one version per code block.'};
      const value = body.slice(mark.index + mark[0].length, marks[i + 1]?.index ?? body.length);
      words[id] = part.keepLines ? value.trim() : squash(value);
    }
    const missing = [...wanted.keys()].filter(id => !(id in words));
    if (missing.length) return {error: 'Missing: ' + missing.map(id => '[[' + id + ']]').join(', ') + '. Ask your AI to return every line.'};
    const empty = parts.find(part => part.pieces.some(piece => piece.text) && part.pieces.every(piece => !words[piece.id]));
    if (empty) return {error: 'The answer leaves the ' + empty.name.toLowerCase() + ' at [[' + empty.pieces[0].id + ']] empty. Ask for wording there.'};
    return {words, note: heads.length > 1 ? 'You pasted more than one version. This is the last one.' : ''};
  }
  // What one part becomes. A piece keeps its exact text if the answer did not change it. Words the
  // answer moved across a cut are kept apart where the page itself has no space at that cut.
  function propose(part, words) {
    const letter = /[\p{L}\p{N}]/u, last = text => letter.test(text.at(-1) || ''), first = text => letter.test(text[0] || '');
    let before = '', was = '';
    const values = part.pieces.map(piece => {
      const same = words[piece.id] === piece.text;
      let value = same ? piece.raw : words[piece.id];
      const joined = last(was) && first(piece.gap + piece.raw);
      if (part.pieces.length > 1 && !piece.gap && !joined && last(before) && first(value)) value = ' ' + value;
      before = value ? before + piece.gap + value : before;
      was = was + piece.gap + piece.raw;
      return value;
    });
    return {values, now: was, next: part.pieces.map((piece, i) => piece.gap + values[i]).join(''),
      changed: part.pieces.some((piece, i) => values[i] !== piece.raw)};
  }

  // --- The open block: only what its popup shows and lets a person type.

  function collect() {
    const {state, hub} = lab(), parts = [];
    let number = 0;
    for (const field of state.box?.querySelectorAll('textarea[data-item], [data-paragraph]') || []) {
      const item = hub.items()[field.dataset.item];
      if (!item) continue;
      const id = String(++number), label = field.previousElementSibling;
      if (field.hasAttribute('data-paragraph')) {
        // Read from the part, not the field: typing across bold text can merge the field's own pieces.
        const current = item.words || hub.originalWords(item);
        parts.push({item, field, name: item.kind.name, pieces: item.live.map((node, i) => {
          const gap = i && (/\s$/.test(item.values[i - 1]) || /^\s/.test(item.values[i])) ? ' ' : '', inside = tag => node.parentElement?.closest(tag);
          return {id: id + '.' + (i + 1), raw: current[i], gap, text: squash(current[i]), look: inside('a') ? 'link' : inside('strong,b') ? 'bold' : ''};
        })});
      } else {
        const example = !!item.example;
        parts.push({item, field, keepLines: example, name: example && label?.matches('label') ? label.textContent : item.kind.name,
          pieces: [{id, raw: field.value, gap: '', text: example ? field.value.trim() : squash(field.value), look: ''}]});
      }
    }
    if (!parts.length) return null;
    const bachelor = parts.some(part => part.item.scope === 'bachelor') ? lab().bachelor() : null, common = parts.some(part => part.item.scope !== 'bachelor');
    const block = hub.wholeOf(parts[0].item), section = block.section?.title;
    return {parts, model: state.model,
      code: codeOf(state.chapter, state.language, [bachelor?.id || '', parts.map(part => [part.item.id, part.pieces.length])]),
      place: [lab().G.PAGES[state.chapter].label, section, block.role === 'Block' ? lab().clip(block.name, 70) : ''].filter((value, i, all) => value && all.indexOf(value) === i).join(' · '),
      language: LANGUAGE[state.language] || state.language,
      audience: !bachelor ? 'every bachelor' : common ? 'every bachelor; the example or bachelor part only to ' + bachelor.name : bachelor.name + ' only'};
  }

  // --- The row in the popup and the dialog.

  const STYLE = `.ai-row { flex:none; display:flex; align-items:center; flex-wrap:wrap; gap:6px; padding:0 20px 12px; }
    .ai-row strong { font-size:13px; font-weight:600; margin-inline-end:4px; }
    .ai-row button { padding:7px 13px; background:var(--pill); border:1px solid transparent; border-radius:99px; font-size:13px; }
    .ai-row button:hover { background:#ddd7ed; }
    .ai-row p { flex:1 1 100%; margin:0; color:var(--muted); font-size:12px; }
    .ai-row p:empty { display:none; }
    @media (max-width: 480px) { .ai-row strong { display:none; } }
    @media (pointer: coarse) { .ai-row button { min-height:44px; } }`;
  let dialog;
  function open(title, intro) {
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.id = 'ai-dialog'; dialog.className = 'wording-dialog'; dialog.setAttribute('aria-labelledby', 'ai-dialog-title');
      document.body.append(dialog);
    }
    dialog.innerHTML = '<h2 id="ai-dialog-title"></h2><p id="ai-dialog-intro"></p><textarea rows="7" spellcheck="false" aria-labelledby="ai-dialog-title" aria-describedby="ai-dialog-intro" style="box-sizing:border-box;width:100%;padding:12px 14px;border:0;border-radius:16px;background:white;color:inherit;font:13px/1.5 ui-monospace,monospace;resize:vertical"></textarea><p data-note role="status"></p><div data-changes></div><div class="wording-buttons"><button type="button" data-close>Cancel</button></div>';
    dialog.querySelector('h2').textContent = title;
    dialog.querySelector('#ai-dialog-intro').textContent = intro;
    dialog.querySelector('[data-close]').onclick = () => dialog.close();
    dialog.showModal();
    return dialog.querySelector('textarea');
  }
  async function ask(view, say, go) {
    const block = collect();
    if (!block) return say('This block has no wording that can be typed here.');
    const text = question(block);
    try {
      await view.navigator.clipboard.writeText(text);
    } catch {
      const area = open('Copy this for your AI', 'The browser did not allow copying. Copy the text below yourself and paste it into your AI.');
      dialog.querySelector('[data-close]').textContent = 'Close';
      area.value = text; area.readOnly = true; area.focus(); area.select();
      return;
    }
    const tab = go ? window.open(CHATGPT, '_blank') : null;
    if (tab) tab.opener = null;
    say('Copied. ' + (tab ? 'Paste it into ChatGPT' : 'Paste it into your AI') + ', add your request, then come back with the answer.');
  }
  function paste(say) {
    const opened = collect();
    if (!opened) return say('This block has no wording that can be typed here.');
    const area = open('Paste the answer', 'Copy the code block from your AI’s answer and paste it here. You see the changes before anything is put in.');
    const note = dialog.querySelector('[data-note]'), list = dialog.querySelector('[data-changes]');
    const use = document.createElement('button');
    use.type = 'button'; use.textContent = 'Use this wording'; use.disabled = true; use.dataset.use = '';
    use.style.cssText = 'background:#221f33;color:white';
    dialog.querySelector('.wording-buttons').append(use);
    let ready = [];
    area.oninput = () => {
      const answer = read(area.value, opened.code, opened.parts);
      ready = answer.words ? opened.parts.map(part => ({part, ...propose(part, answer.words)})).filter(change => change.changed) : [];
      const rest = opened.parts.length - ready.length;
      note.textContent = answer.error ?? [answer.note, ready.length ? (rest ? rest + (rest === 1 ? ' part stays' : ' parts stay') + ' as now.' : '') : 'The answer is the same as the present wording.'].filter(Boolean).join(' ');
      list.replaceChildren(...ready.map(({part, now, next}) => {
        const section = document.createElement('section');
        for (const [tag, value] of [['strong', part.name], ['small', 'Now'], ['p', now || '(empty)'], ['small', 'New'], ['p', next || '(empty)']]) {
          const node = document.createElement(tag);
          node.textContent = value; if (tag === 'small') node.style.display = 'block';
          section.append(node);
        }
        return section;
      }));
      use.disabled = !ready.length;
    };
    use.onclick = () => {
      // The page, the block or the wording may have changed while the dialog was open.
      const now = collect(), shown = block => JSON.stringify(block.parts.map(part => part.pieces.map(piece => piece.raw)));
      if (!now || now.model !== opened.model || now.code !== opened.code || shown(now) !== shown(opened)) {
        note.textContent = 'The block changed in the meantime. Close this, check the block and paste again.'; use.disabled = true; return;
      }
      if (ready.some(({part}) => window.AIWiseKeys && !window.AIWiseKeys.canType(part.item))) {
        note.textContent = 'You cannot edit this block right now. Close this and choose Edit at the editing timer, then paste again. Keep the answer in your AI until then.'; return;
      }
      const count = ready.length;
      for (const {part, values} of ready) enter(part, values);
      dialog.close();
      say(count + (count === 1 ? ' part' : ' parts') + ' filled in. Check the page, then save.');
    };
    area.focus();
  }
  // Puts wording into a field the way typing does, so the popup's own handler takes it from there.
  function enter({item, field, pieces}, values) {
    if (field.hasAttribute('data-paragraph')) {
      field.replaceChildren(); window.AIWiseParagraph.mount(field, item);
      pieces.forEach((piece, i) => { field.children[i].textContent = piece.gap + values[i]; });
    }
    else field.value = values[0];
    field.dispatchEvent(new field.ownerDocument.defaultView.Event('input', {bubbles: true}));
  }
  // Called by popup-save.js each time the popup is drawn.
  function mount(box) {
    const doc = box.ownerDocument, row = doc.createElement('div');
    if (!box.querySelector('textarea[data-item], [data-paragraph]')) return;
    row.className = 'ai-row'; row.setAttribute('role', 'group'); row.setAttribute('aria-label', 'Your AI');
    row.innerHTML = '<style>' + STYLE + '</style><strong>Your AI</strong><button type="button" data-ai="ask" title="Copies this block’s wording and opens ChatGPT">Ask ChatGPT ↗</button><button type="button" data-ai="copy" title="Copies this block’s wording for Claude, Gemini or another AI">Copy</button><button type="button" data-ai="paste" title="Brings the answer back into this block">Paste answer</button><p role="status"></p>';
    const say = text => { row.querySelector('p').textContent = text; };
    row.querySelector('[data-ai=ask]').onclick = () => ask(doc.defaultView, say, true);
    row.querySelector('[data-ai=copy]').onclick = () => ask(doc.defaultView, say, false);
    row.querySelector('[data-ai=paste]').onclick = () => paste(say);
    box.insertBefore(row, box.querySelector('.save-row'));
  }
  lab()?.on('loading', () => { if (dialog?.open) dialog.close(); });
  window.AIWiseDock = Object.freeze({mount, question, read, propose, codeOf});
})();
