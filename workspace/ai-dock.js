/* AI Dock: carries the wording of the open block to the person's own AI and back.
   Nothing is sent anywhere from here. The wording goes to the clipboard, and an answer
   comes back only when the person pastes it, compares it and puts it in. It then goes
   through the fields of the popup as if typed, so the editing key, Undo, recovery and
   Save work as for any other edit. The format is described in docs/ai-guide.md.
   An AI that can write to GitHub may fill in a whole page instead: a file on the branch
   `ai-fill`, which is read here, compared, and put in block by block in the same way. */
(() => {
  'use strict';
  const GUIDE = 'https://github.com/AIWise-EUR/AIWiseModule_Beta/blob/development/docs/ai-guide.md';
  const CHATGPT = 'https://chatgpt.com/';
  const REPOSITORY = 'AIWise-EUR/AIWiseModule_Beta', BRANCH = 'ai-fill';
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
  const meaning = parts => parts.map(({name, pieces}) => pieces.length === 1 ? pieces[0].id + ': ' + name
    : pieces.map(piece => piece.id + (piece.look ? ' (' + piece.look + ')' : '')).join(', ') + ': one ' + name + ', cut into pieces; read them together, in this order');
  function question({code, place, language, audience, parts}) {
    return [
      'Help me with the wording of one block of AI-Wise, an online module that teaches university students what generative AI is and how to work with it.',
      '', 'Where: ' + place, 'Language: ' + language + '. Keep the wording in ' + language + ', but talk to me in the language I use.', 'Shown to: ' + audience,
      'Background and wording rules, if you can open it: ' + GUIDE,
      '', 'Wording now:', ...parts.flatMap(part => part.pieces.map(piece => '[[' + piece.id + ']] ' + piece.text)),
      '', 'What the lines are:', ...meaning(parts).map(line => '- ' + line),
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

  // --- The blocks of the page.

  // The parts of a block that can be typed, as far as `wanted` takes them, numbered in page order.
  function describe(block, wanted) {
    const {state, hub} = lab(), parts = [];
    let number = 0;
    for (const item of hub.partsOf(block)) {
      if (!wanted(item)) continue;
      const current = item.words || (item.example || item.live ? hub.originalWords(item) : []);
      if (item.example) {
        item.example.forEach((field, i) => parts.push({item, at: i, keepLines: true, name: field.key === 'bad' ? 'Weak prompt' : 'Improved prompt',
          pieces: [{id: String(++number), raw: current[i], gap: '', text: current[i].trim(), look: ''}]}));
      } else if (item.live?.length) {
        const id = String(++number), cut = item.live.length > 1;
        parts.push({item, at: 0, name: item.kind.name, pieces: item.live.map((node, i) => {
          const gap = i && (/\s$/.test(item.values[i - 1]) || /^\s/.test(item.values[i])) ? ' ' : '', inside = tag => node.parentElement?.closest(tag);
          return {id: cut ? id + '.' + (i + 1) : id, raw: current[i], gap, text: squash(current[i]), look: inside('a') ? 'link' : inside('strong,b') ? 'bold' : ''};
        })});
      }
    }
    if (!parts.length) return null;
    const bachelor = parts.some(part => part.item.scope === 'bachelor') ? lab().bachelor() : null, shared = parts.some(part => part.item.scope !== 'bachelor');
    const section = block.section?.title;
    return {parts, block, model: state.model,
      code: codeOf(state.chapter, state.language, [bachelor?.id || '', parts.map(part => [part.item.id, part.pieces.length])]),
      place: [lab().G.PAGES[state.chapter].label, section, block.role === 'Block' ? lab().clip(block.name, 70) : ''].filter((value, i, all) => value && all.indexOf(value) === i).join(' · '),
      language: LANGUAGE[state.language] || state.language,
      audience: !bachelor ? 'every bachelor' : shared ? 'every bachelor; the example or bachelor part only to ' + bachelor.name : bachelor.name + ' only'};
  }
  const fieldOf = ({item, at}) => lab().state.box?.querySelector('[data-paragraph][data-item="' + item.index + '"], textarea[data-item="' + item.index + '"][data-word="' + at + '"]');
  // The open block: only what its popup shows. A part that still asks for a bachelor has no field.
  function collect() {
    const {state, hub} = lab(), field = state.box?.querySelector('textarea[data-item], [data-paragraph]');
    return field ? describe(hub.wholeOf(hub.items()[field.dataset.item]), item => !!fieldOf({item, at: 0})) : null;
  }
  // Every block of the page with the wording all bachelors share. Bachelor wording is not in the files on GitHub.
  function pageBlocks() {
    const {hub} = lab();
    return [...new Set(hub.items().map(hub.wholeOf))].map(block => describe(block, item => item.scope !== 'bachelor' && !item.added)).filter(Boolean);
  }

  // --- A page filled in on GitHub. Two files with the same blocks: the one an AI edits, and the page as it was.

  function fillFile() {
    const {state, G} = lab();
    return ['# AI-Wise · ' + G.PAGES[state.chapter].label + ' · ' + (LANGUAGE[state.language] || state.language) + ' · wording shown to every bachelor',
      '# Change only the text after a [[number]]. Read AGENTS.md on this branch first.', '',
      ...pageBlocks().flatMap(block => ['# ' + block.place, '# ' + meaning(block.parts).join('; '), 'AI-WISE BLOCK ' + block.code,
        ...block.parts.flatMap(part => part.pieces.map(piece => '[[' + piece.id + ']] ' + piece.text)), '[[end]]', ''])].join('\n');
  }
  // {code: the text of that block}, or an error when a block is there twice.
  function blocksIn(text) {
    const source = String(text).replace(/\r\n?/g, '\n'), heads = [...source.matchAll(/^AI-WISE BLOCK ([a-z0-9-]+)/gm)], found = new Map();
    for (const [i, head] of heads.entries()) {
      if (found.has(head[1])) throw Error('The file on GitHub holds block ' + head[1] + ' twice.');
      found.set(head[1], source.slice(head.index, heads[i + 1]?.index ?? source.length));
    }
    return found;
  }
  /* What the AI changed, block by block. Only lines that differ from the page as it was count, so
     wording a colleague changed since then is never put back by a line the AI left alone. */
  function filled(blocks, fillText, originalText, savedOptions = () => []) {
    const fill = blocksIn(fillText), original = blocksIn(originalText), out = {blocks: [], problems: [], saved: 0, lost: 0};
    const known = new Set(blocks.map(block => block.code));
    for (const [code, text] of fill) if (!known.has(code) && text.trim() !== original.get(code)?.trim()) out.lost++;
    for (const block of blocks) {
      const now = fill.get(block.code), was = original.get(block.code);
      if (!now || !was) { if (now || was) out.problems.push({place: block.place, text: 'This block is missing from one of the two files.'}); continue; }
      const answer = read(now, block.code, block.parts), before = read(was, block.code, block.parts);
      if (answer.error || before.error) { out.problems.push({place: block.place, text: answer.error || before.error}); continue; }
      const changes = [];
      for (const part of block.parts) {
        if (part.pieces.every(piece => answer.words[piece.id] === before.words[piece.id])) continue;
        const change = {part, words: answer.words, ...propose(part, answer.words), moved: part.pieces.some(piece => piece.text !== before.words[piece.id])};
        if (!change.changed) continue;
        if (savedOptions(part.item).some(words => JSON.stringify(words.map(squash)) === JSON.stringify(change.values.map(squash)))) { out.saved++; continue; }
        changes.push(change);
      }
      if (changes.length) out.blocks.push({block, changes});
    }
    return out;
  }
  // GitHub allows a limited number of direct questions per hour from one address; the raw copy has no such limit but can be minutes old.
  async function fetchFile(path) {
    const get = (url, headers) => fetch(url, {headers, cache: 'no-store', signal: AbortSignal.timeout(12000)}).catch(() => null);
    const direct = await get('https://api.github.com/repos/' + REPOSITORY + '/contents/' + path + '?ref=' + BRANCH, {Accept: 'application/vnd.github.raw+json'});
    if (direct?.ok) return {text: await direct.text()};
    if (direct?.status === 404) return null;
    const copy = await get('https://raw.githubusercontent.com/' + REPOSITORY + '/' + BRANCH + '/' + path);
    if (copy?.ok) return {text: await copy.text(), old: true};
    if (copy?.status === 404) return null;
    throw Error('GitHub could not be reached. Try again in a few minutes.');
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
  function open(title, intro, field = true) {
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.id = 'ai-dialog'; dialog.className = 'wording-dialog'; dialog.setAttribute('aria-labelledby', 'ai-dialog-title');
      document.body.append(dialog);
    }
    dialog.innerHTML = '<h2 id="ai-dialog-title"></h2><p id="ai-dialog-intro"></p>' + (field ? '<textarea rows="7" spellcheck="false" aria-labelledby="ai-dialog-title" aria-describedby="ai-dialog-intro" style="box-sizing:border-box;width:100%;padding:12px 14px;border:0;border-radius:16px;background:white;color:inherit;font:13px/1.5 ui-monospace,monospace;resize:vertical"></textarea>' : '') + '<p data-note role="status"></p><div data-changes></div><div class="wording-buttons"><button type="button" data-close>Cancel</button></div>';
    dialog.querySelector('h2').textContent = title;
    dialog.querySelector('#ai-dialog-intro').textContent = intro;
    dialog.querySelector('[data-close]').onclick = () => dialog.close();
    dialog.showModal();
    return dialog.querySelector('textarea');
  }
  // Adds now and new of one part. Always as text: an answer is never read as page code.
  function compared(to, {part, now, next, moved}) {
    for (const [tag, value] of [['strong', part.name], ...(moved ? [['em', 'This wording has changed since the file was made. Compare before you use it.']] : []),
      ['small', 'Now'], ['p', now || '(empty)'], ['small', 'New'], ['p', next || '(empty)']]) {
      const node = document.createElement(tag);
      node.textContent = value; if (tag !== 'p') node.style.display = 'block';
      to.append(node);
    }
    return to;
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
      list.replaceChildren(...ready.map(change => compared(document.createElement('section'), change)));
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
  function enter(part, values) {
    const {item, at, pieces} = part, field = fieldOf(part), type = node => node.dispatchEvent(new node.ownerDocument.defaultView.Event('input', {bubbles: true}));
    if (field.hasAttribute('data-paragraph')) {
      field.replaceChildren(); window.AIWiseParagraph.mount(field, item);
      pieces.forEach((piece, i) => { field.children[i].textContent = piece.gap + values[i]; });
      type(field);
    } else values.forEach((value, i) => { const input = fieldOf({item, at: at + i}); input.value = value; type(input); });
  }

  // --- Loading what an AI filled in on GitHub.

  async function load() {
    const {state, G} = lab();
    if (state.editing || !state.model) {
      open('Load from GitHub', state.editing ? 'Finish the block you are editing first: save it or close its window.' : 'Wait until the page is ready.', false);
      return;
    }
    const model = state.model, file = state.chapter + '-' + state.language + '.txt', page = G.PAGES[state.chapter].label + ' · ' + (LANGUAGE[state.language] || state.language);
    open('Load from GitHub', page + '. Wording an AI filled in on GitHub, compared with the page. Nothing is saved until you save a block.', false);
    const view = dialog.firstChild, note = dialog.querySelector('[data-note]'), list = dialog.querySelector('[data-changes]');
    dialog.querySelector('[data-close]').textContent = 'Close';
    note.textContent = 'Reading the file…';
    let result, old;
    try {
      const [fill, original] = await Promise.all([fetchFile(file), fetchFile('original/' + file)]);
      // Closed, opened for something else, or another page in the meantime.
      if (dialog.firstChild !== view || !dialog.open || state.model !== model) return;
      if (!fill || !original) { note.textContent = 'There is no file for this page and language on GitHub yet.'; return; }
      const cards = window.AIWiseWording?.cards?.(model) || [];
      old = fill.old || original.old;
      result = filled(pageBlocks(), fill.text, original.text, item => cards.find(card => card.item === item)?.row.options.map(option => option.words) || []);
    } catch (error) { if (dialog.firstChild === view) note.textContent = error.message; return; }
    const count = result.blocks.length;
    note.textContent = [count ? count + (count === 1 ? ' block has' : ' blocks have') + ' new wording.' : 'No new wording for this page.',
      result.saved ? result.saved + (result.saved === 1 ? ' part is' : ' parts are') + ' already saved as a variation.' : '',
      result.lost ? result.lost + (result.lost === 1 ? ' changed block no longer matches' : ' changed blocks no longer match') + ' this page and cannot be used.' : '',
      old ? 'GitHub is busy: this copy can be a few minutes old.' : ''].filter(Boolean).join(' ');
    list.replaceChildren(...result.problems.map(problem => {
      const section = document.createElement('section'), title = document.createElement('strong'), text = document.createElement('p');
      title.textContent = problem.place; text.textContent = problem.text; section.append(title, text); return section;
    }), ...result.blocks.map(({block, changes}) => {
      const section = document.createElement('section'), title = document.createElement('h3'), button = document.createElement('button');
      title.textContent = block.place; title.style.cssText = 'margin:0 0 12px;font-size:15px';
      button.type = 'button'; button.textContent = 'Fill in this block'; button.dataset.fill = block.code; button.style.cssText = 'background:#221f33;color:white';
      button.onclick = () => { dialog.close(); fillIn(block, changes); };
      section.append(title); changes.forEach(change => compared(section, change)); section.append(button);
      return section;
    }));
  }
  // Opens the block as a double-click does, waits for the editing key, and types the wording in.
  async function fillIn(block, changes) {
    const {state, hub} = lab(), first = changes[0].part.item;
    if (state.model !== block.model) return;
    if (state.mode !== 'edit') lab().setMode('edit');
    lab().go({chapter: state.chapter, item: first.id, edit: true});
    const here = () => state.model === block.model && state.editing && hub.wholeOf(hub.picked()) === block.block;
    const say = text => { const line = here() && state.box.querySelector('.ai-row p'); if (line) line.textContent = text; };
    const raw = part => JSON.stringify(part.pieces.map(piece => piece.raw)), free = () => changes.every(({part}) => !window.AIWiseKeys || window.AIWiseKeys.canType(part.item));
    say('Waiting for editing access…');
    for (let wait = 0; here() && !free() && wait < 60; wait++) await new Promise(resolve => setTimeout(resolve, 200));
    if (!here()) return;
    if (!free()) return say('You cannot edit this block right now. Close it and load it from GitHub again later.');
    const now = collect();
    for (const {part} of changes) {
      const same = now?.parts.find(other => other.item === part.item && other.at === part.at);
      if (!same || raw(same) !== raw(part)) return say('The block changed in the meantime. Close it and load it from GitHub again.');
    }
    for (const {part, values} of changes) enter(part, values);
    say(changes.length + (changes.length === 1 ? ' part' : ' parts') + ' filled in from GitHub. Check the page, then save.');
  }
  document.querySelector('#ai-fill')?.addEventListener('click', load);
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
  window.AIWiseDock = Object.freeze({mount, question, read, propose, describe, codeOf, fillFile, filled});
})();
