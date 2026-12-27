/* Reads one module page the way the Workspace editor does, without a browser.
   The page's own scripts run on the page's own HTML, so approved wording, bachelor
   examples and added boxes arrive by the same code as on Beta. The items are then
   built as `analyse` in lab/group-view.js builds them, and named and hashed as
   `identity` in workspace/wording-options.js does. A later save is only accepted for
   the same id and hash; workspace/tests/ai-dock-read.browser.cjs compares them with
   the real editor in Chrome.
   Nothing is written, here or on the server. */
'use strict';
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), {createHash} = require('node:crypto');

const ROOT = path.resolve(__dirname, '../..'), ORIGIN = 'https://ai-dock.invalid/';
const LANGUAGES = {en: 'English', nl: 'Dutch'};
const local = file => fs.readFileSync(path.join(ROOT, file), 'utf8');
const registry = () => JSON.parse(local('common/courses/registry.json'));

function parser() {
  try { return require(process.env.LINKEDOM_MODULE || 'linkedom').parseHTML; } catch (error) {
    if (error.code !== 'MODULE_NOT_FOUND') throw error;
    throw Error('One package is missing. Run once, from the repository folder: npm ci --prefix tools/ai-dock');
  }
}

// Approved wording is public: the Beta site reads it with the same public key.
async function approved(scope, language) {
  const window = {};
  vm.runInNewContext(local('workspace/supabase-config.js'), {window});
  const {url, publishableKey} = window.AIWiseSupabaseConfig, address = new URL('/rest/v1/workspace_beta_content', url);
  address.search = new URLSearchParams({select: '*', course: 'eq.' + scope, locale: 'eq.' + language});
  const response = await fetch(address, {headers: {apikey: publishableKey}, signal: AbortSignal.timeout(12000)});
  if (!response.ok) throw Error('HTTP ' + response.status);
  return response.json();
}

// `content(scope, language)` returns the approved rows; tests pass their own.
async function openPage({file, course, language, content}) {
  const {document, Event, CustomEvent} = parser()(local('common/' + file));
  const location = new URL('common/' + file, ORIGIN), failures = [], stored = new Map();
  location.search = new URLSearchParams({course, fixed: '1', lang: language});
  const answer = (status, body) => ({ok: status === 200, status, json: async () => JSON.parse(body)});
  const window = {
    document, location, Event, CustomEvent, URL, URLSearchParams, AbortController, setTimeout, clearTimeout,
    NodeFilter: {SHOW_ELEMENT: 1, SHOW_TEXT: 4},
    localStorage: {getItem: key => stored.get(key) ?? null, setItem: (key, value) => stored.set(key, String(value)), removeItem: key => stored.delete(key)},
    console: {log() {}, info() {}, warn() {}, error() {}},
    addEventListener() {}, removeEventListener() {},
    async fetch(address) {
      const url = new URL(address, location);
      if (url.pathname === '/rest/v1/workspace_beta_content') try {
        return answer(200, JSON.stringify(await content(url.searchParams.get('course').slice(3), url.searchParams.get('locale').slice(3))));
      } catch (error) { failures.push(error); throw error; }
      // The deployed copy the page falls back to may be old; an AI should not work from it unnoticed.
      if (url.origin + '/' !== ORIGIN || url.pathname.startsWith('/content/approved/')) throw Error('Not available here.');
      return answer(200, local(decodeURIComponent(url.pathname.slice(1))));
    }
  };
  window.window = window.self = window.parent = window;
  vm.createContext(window);
  const run = (script, attributes = []) => {
    Object.defineProperty(document, 'currentScript', {configurable: true, value: {src: new URL(script, ORIGIN).href, hasAttribute: name => attributes.includes(name), getAttribute: () => null}});
    vm.runInContext(local(script), window, {filename: script});
    Object.defineProperty(document, 'currentScript', {configurable: true, value: null});
  };
  if (file === 'lobby.html') run('common/lobby-language.js');
  ['pipelines/content-language.js', 'workspace/supabase-config.js', 'pipelines/beta-content.js', 'pipelines/common-content.js', 'pipelines/course-loader.js'].forEach(script => run(script));
  document.dispatchEvent(new Event('DOMContentLoaded'));
  await Promise.allSettled([window.AIWiseCommonReady, window.AIWiseCourseReady]);
  if (failures.length) throw Error('The approved wording could not be read (' + failures[0].message + '). Check the connection and try again.');
  const problem = document.querySelector('[data-language-notice][role=alert], #aiwise-beta-error, #aiwise-course-unavailable');
  if (problem) throw Error('The page could not be read: ' + problem.textContent.trim());
  run('lab/group-model.js');
  return {window, document, notices: [...document.querySelectorAll('[data-language-notice]')].map(node => node.textContent.trim())};
}

const words = node => {
  const out = [], walker = node.ownerDocument.createTreeWalker(node, 4);
  while (walker.nextNode()) if (walker.currentNode.nodeValue.trim()) out.push(walker.currentNode);
  return out;
};
const originalWords = item => item.example ? item.example.map(field => field.value) : (item.values || []).map(value => value.trim());

// The same steps as `analyse` in lab/group-view.js, up to the point where team wording is added.
function itemsOf({window, document}, chapter) {
  const copy = document.cloneNode(true), G = window.AIWiseLabGroups;
  const model = G.page(copy, window.AIWiseCommonContent.catalog(copy, chapter), chapter);
  const position = node => { const out = []; for (; node.parentElement; node = node.parentElement) out.unshift([...node.parentElement.children].indexOf(node)); return out; };
  const swap = node => position(node).reduce((at, index) => at?.children[index], document.documentElement);
  const valueAt = slot => slot.split('.').reduce((value, key) => value?.[key], window.AIWISE_COURSE);
  model.sections.forEach(section => { section.node = swap(section.node); });
  model.pieces.forEach(piece => {
    piece.node = swap(piece.node); piece.id = piece.path || piece.slot;
    piece.items.forEach(item => Object.assign(item, {piece, scope: piece.scope, id: item.slot || item.path + '#' + item.keys[0]}));
  });
  model.items = model.pieces.flatMap(piece => piece.items);
  model.items.forEach((item, index) => {
    const before = item.texts && words(item.node), places = item.texts?.map(text => before.indexOf(text));
    item.index = index; item.node = swap(item.node);
    if (!item.node) throw Error('The page and its copy no longer correspond.');
    const run = words(item.node);
    item.live = places?.every((at, i) => run[at]?.nodeValue === item.values[i]) ? places.map(at => run[at]) : null;
    if (item.piece.renderer === 'prompt-example') item.example = ['bad', 'good'].map(key => ({key, value: String(valueAt(item.slot)?.[key] ?? '')}));
    if (item.piece.renderer === 'text' && run.length === 1) { item.live = run; item.values = [run[0].nodeValue]; item.keys = ['Text']; }
    // An example field that is configured but empty can be typed too.
    if (item.piece.renderer === 'text' && !item.live?.length && !item.node.hasChildNodes() && valueAt(item.slot) === '') {
      item.live = [item.node.appendChild(document.createTextNode(''))]; item.values = ['']; item.keys = ['Text'];
    }
  });
  return model;
}

function identity(item, {chapter, language, bachelor}) {
  // `base.keys` in the editor: an example has none, whatever its fields are.
  const hash = createHash('sha256').update(JSON.stringify([item.id, item.keys, originalWords(item)])).digest('hex');
  return {chapter, locale: language, scope: item.scope === 'bachelor' ? bachelor : 'common', item_key: item.id, base_hash: hash};
}

/* {place, language, notices, blocks: [{code, place, audience, parts: [{name, identity, pieces}]}]}.
   Without a bachelor only the wording every bachelor shares is given. */
async function read({chapter, language = 'en', bachelor = '', content = approved}) {
  const {bachelors, courses} = registry();
  if (!Object.hasOwn(LANGUAGES, language)) throw Error('Unknown language: ' + language + '. Choose en or nl.');
  if (bachelor && !bachelors.some(entry => entry.id === bachelor)) throw Error('Unknown bachelor: ' + bachelor + '. Choose ' + bachelors.map(entry => entry.id).join(', ') + '.');
  const names = {};
  vm.runInNewContext(local('lab/group-model.js'), {window: names});
  const pages = names.AIWiseLabGroups.PAGES;
  if (!Object.hasOwn(pages, chapter)) throw Error('Unknown page: ' + chapter + '. Choose ' + Object.keys(pages).join(', ') + '.');
  const course = courses.find(entry => !bachelor || entry.bachelor === bachelor);
  if (!course) throw Error('No course is registered for ' + bachelor + '.');
  const page = await openPage({file: pages[chapter].file, course: course.bachelor + '.' + course.id, language, content});
  const model = itemsOf(page, chapter), {window} = page;
  // The order of the page itself: the parser's own comparison is wrong for nodes at different depths.
  const order = new Map([...page.document.querySelectorAll('*')].map((node, index) => [node, index])), inOrder = (a, b) => order.get(a) - order.get(b);
  const wholeOf = item => item.piece.role === 'Block' ? item.piece : model.pieces.find(piece => piece.role === 'Block' && piece.node.contains(item.node)) || item.piece;
  const partsOf = block => model.items.filter(item => item.piece === block || (item.slot && block.node.contains(item.node))).sort((a, b) => inOrder(a.node, b.node));
  const clip = (value, length = 70) => value.length > length ? value.slice(0, length).trimEnd() + '…' : value;
  // workspace/ai-dock.js numbers the lines and names the block; it asks the editor for these.
  window.AIWiseLab = {state: {chapter, language, model}, G: window.AIWiseLabGroups, clip, on() {},
    bachelor: () => bachelors.find(entry => entry.id === course.bachelor), hub: {wholeOf, partsOf, originalWords}};
  vm.runInContext(local('workspace/ai-dock.js'), window, {filename: 'workspace/ai-dock.js'});
  const seen = item => bachelor || item.scope === 'common';
  const blocks = [...new Set(model.items.map(wholeOf))].map(block => window.AIWiseDock.describe(block, seen)).filter(Boolean);
  // The model lists bachelor parts that stand outside every block last.
  blocks.sort((a, b) => inOrder(a.block.node, b.block.node));
  return {place: pages[chapter].label, chapter, language, bachelor, notices: page.notices,
    blocks: blocks.map(({code, place, audience, parts}) => ({code, place, audience,
      parts: parts.map(({item, at, name, pieces}) => ({name, at, identity: identity(item, {chapter, language, bachelor}), words: originalWords(item),
        pieces: pieces.map(({id, text, look}) => ({id, text, look}))}))}))};
}

module.exports = {read, LANGUAGES};
