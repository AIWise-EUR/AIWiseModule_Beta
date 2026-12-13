/* Prototype only. Describes two visual groups on the Common pages in terms of the
   blocks and slots the editor already has, and names the kind of information each
   piece of wording is. Reads a document; changes nothing and defines no identifiers.
   See lab/README.md. */
(() => {
  'use strict';
  const text = node => (node?.textContent || '').replace(/\s+/g, ' ').trim();
  const PILOTS = {
    'c2-comparison': {chapter: 'c2', file: 'aiwise-c2-final.html', label: 'C2 · Functional comparison', group: '.comparison-grid', partName: 'column'},
    'c3-techniques': {chapter: 'c3', file: 'aiwise-c3-final.html', label: 'C3 · Prompt techniques', group: '.technique-panel:not(.proactive-panel)', partName: 'technique'}
  };
  /* Kinds of information: what a piece of wording is, whatever it says. This table is
     a proposal; the pages declare none of it. For each catalogue field the nearest
     element at or above the wording that matches a rule decides, and the first rule
     that matches that element wins. Headings carry a level, 1 being the highest.
     Rank follows what the information is, not how large the page prints it: the
     concept a title stands for ranks just above that title, although it is set in
     smaller type over it (owner, 2026-12-04). */
  const KINDS = [
    {id: 'page-title', name: 'Page title', plural: 'page titles', group: 'Heading', level: 1, match: 'h2,.hero-title'},
    {id: 'section-title', name: 'Section title', plural: 'section titles', group: 'Heading', level: 2, match: 'h3'},
    {id: 'sub-heading', name: 'Sub-heading', plural: 'sub-headings', group: 'Heading', level: 3, match: '.part-header,.sub-tag,.framework-heading,.section-label'},
    {id: 'group-title', name: 'Group title', plural: 'group titles', group: 'Heading', level: 4, match: '.comparison-col-header,.sl-col-header'},
    {id: 'concept', name: 'Concept', plural: 'concepts', group: 'Heading', level: 5, match: '.technique-pane-subtitle'},
    {id: 'title', name: 'Title', plural: 'titles', group: 'Heading', level: 6, match: '.sl-item-title,.fn-card-title,.gradient-row-title,.chain-node-label,.result-card-title,.framework-card-title,.framework-transition-title,.technique-pane-title,.critique-slide-title,.checklist-card-title,.principle-card-title,.dual-card-label,.code-panel-header,.sat-framework-title,.card-title'},
    {id: 'subtitle', name: 'Subtitle', plural: 'subtitles', group: 'Label', match: '.sat-subtitle'},
    {id: 'tab-label', name: 'Tab label', plural: 'tab labels', group: 'Label', match: '.technique-tab-label'},
    {id: 'step-label', name: 'Step label', plural: 'step labels', group: 'Label', match: '.cst-label,.cst-sub,.cycle-step'},
    {id: 'field-label', name: 'Field label', plural: 'field labels', group: 'Label', match: '.tpl-label'},
    {id: 'tag', name: 'Tag', plural: 'tags', group: 'Label', match: '.amd-tag,.sat-example-tag,.card-tag'},
    {id: 'marker', name: 'Marker', plural: 'markers', group: 'Other', match: '.comparison-col-icon,.gradient-indicator,.framework-card-num'},
    {id: 'control', name: 'Button or link', plural: 'buttons and links', group: 'Other', match: 'button,a,.card-arrow'},
    {id: 'diagram-label', name: 'Diagram label', plural: 'diagram labels', group: 'Other', match: 'text,tspan'},
    {id: 'lead', name: 'Lead', plural: 'leads', group: 'Body', match: '.hero-lead'},
    {id: 'quote', name: 'Quote', plural: 'quotes', group: 'Body', match: '.hero-quote-text'},
    {id: 'attribution', name: 'Attribution', plural: 'attributions', group: 'Supporting', match: '.hero-quote-attr'},
    {id: 'caution', name: 'Caution', plural: 'cautions', group: 'Supporting', match: '.technique-warn'},
    {id: 'evidence', name: 'Evidence', plural: 'evidence notes', group: 'Supporting', match: '.technique-evidence'},
    {id: 'note', name: 'Note', plural: 'notes', group: 'Supporting', match: '.sl-mechanism,.checklist-source,.card-footer,.last-updated,.site-footer span,video'},
    {id: 'example', name: 'Example', plural: 'examples', group: 'Supporting', match: '.critique-example,.ex-inline'},
    {id: 'caption', name: 'Caption', plural: 'captions', group: 'Supporting', match: '.figure-caption'},
    {id: 'source', name: 'Source', plural: 'sources', group: 'Supporting', match: '.sources p,.sources-list p,.sources,.sources-list'},
    {id: 'notice', name: 'Notice', plural: 'notices', group: 'Supporting', match: '.essb-notice-text,.flow-connector-text,.framing-box p,.framing-box'},
    {id: 'template-line', name: 'Template line', plural: 'template lines', group: 'Body', match: '.tpl-fill'},
    {id: 'table-heading', name: 'Table heading', plural: 'table headings', group: 'Body', match: 'th'},
    {id: 'table-cell', name: 'Table cell', plural: 'table cells', group: 'Body', match: 'td'},
    {id: 'list-item', name: 'List item', plural: 'list items', group: 'Body', match: 'li'},
    {id: 'body', name: 'Body', plural: 'body texts', group: 'Body', match: 'p,.section-body,.sl-item-body,.fn-card-body,.gradient-row-desc,.chain-node-desc,.result-card-desc,.technique-body,.principle-card-body'}
  ];
  const UNCLASSIFIED = {id: 'unclassified', name: 'Unclassified', plural: 'unclassified parts', group: 'Other'};
  const EXAMPLE = KINDS.find(kind => kind.id === 'example');
  // Which kind of component a block is: its first class name, as the pages have no other name for it.
  const component = node => String(node.getAttribute('class') || '').trim().split(/\s+/)[0] || node.tagName.toLowerCase();
  // One block's wording as items: one per element that carries a kind, with the catalogue fields it holds.
  function items(block) {
    const out = [], keys = Object.keys(block.fields);
    block.nodes.forEach((wording, i) => {
      let node = wording.parentElement, kind;
      for (; node; node = node === block.node ? null : node.parentElement) if ((kind = KINDS.find(k => node.matches(k.match)))) break;
      if (!kind) { node = wording.parentElement; kind = UNCLASSIFIED; }
      const same = out.find(item => item.node === node);
      // `texts` are the pieces of wording themselves and `values` what they say, one per catalogue field.
      if (same) { same.keys.push(keys[i]); same.texts.push(wording); same.values.push(wording.nodeValue); }
      else out.push({kind, node, path: block.path, component: component(block.node), keys: [keys[i]], texts: [wording], values: [wording.nodeValue]});
    });
    out.forEach(item => { item.text = item.keys.map(key => block.fields[key]).join('').replace(/\s+/g, ' ').trim(); });
    return out;
  }
  function build(doc, blocks, id) {
    const pilot = PILOTS[id];
    if (!pilot) throw Error('Unknown pilot: ' + id);
    const group = doc.querySelector(pilot.group);
    if (!group) throw Error('The page no longer contains ' + pilot.group + '.');
    const blockOf = node => {
      const block = blocks.find(b => b.node === node);
      if (!block) throw Error('The editor catalogue has no block for ' + (node?.className || 'a part of this group') + '.');
      return block;
    };
    // Every content block on the page is read once, so a part can be compared with the same kind elsewhere.
    const read = new Map(blocks.filter(b => b.path.includes('.block-')).map(b => [b, items(b)]));
    // A piece that is Common wording: one existing block, or some of its fields.
    const common = (role, node, block, keys = Object.keys(block.fields)) => ({role, node, scope: 'common', path: block.path,
      fields: Object.fromEntries(keys.map(key => [key, block.fields[key]])), partial: keys.length !== Object.keys(block.fields).length,
      items: read.get(block).filter(item => item.keys.some(key => keys.includes(key)))});
    let parts;
    if (id === 'c2-comparison') {
      parts = [...group.querySelectorAll('.comparison-col')].map(col => {
        const head = col.querySelector('.comparison-col-header'), headBlock = blockOf(head);
        const name = Object.values(headBlock.fields).map(v => v.trim()).sort((a, b) => b.length - a.length)[0];
        return {name, node: col, pieces: [{...common('Column heading', head, headBlock), name},
          ...[...col.querySelectorAll('.fn-card')].map(card => ({...common('Card', card, blockOf(card)), name: text(card.querySelector('.fn-card-title'))}))]};
      });
    } else {
      const tabs = group.querySelector('.technique-tabs'), tabsBlock = blockOf(tabs), keys = Object.keys(tabsBlock.fields);
      const tabNodes = [...tabs.querySelectorAll('.technique-tab')];
      if (tabNodes.length !== keys.length) throw Error('Tab labels and catalogue fields no longer correspond.');
      parts = tabNodes.map((tab, i) => {
        const pane = group.querySelector('.technique-pane[data-pane="' + tab.dataset.tab + '"]'), slot = pane?.querySelector('[data-slot]');
        if (!pane) throw Error('Technique ' + tab.dataset.tab + ' has no panel.');
        const name = tabsBlock.fields[keys[i]].trim();
        const pieces = [{...common('Tab label', tab, tabsBlock, [keys[i]]), name}, {...common('Explanation', pane, blockOf(pane)), name: text(pane.querySelector('.technique-pane-subtitle'))}];
        if (slot) pieces.push({role: 'Example', name: 'Example prompt', node: slot, scope: 'bachelor', slot: slot.dataset.slot, renderer: slot.dataset.slotType || 'text', value: text(slot),
          items: [{kind: EXAMPLE, node: slot, slot: slot.dataset.slot, component: 'slot', keys: [], text: text(slot)}]});
        return {name: tab.dataset.tab + ' · ' + name, node: pane, tab, pieces};
      });
    }
    const pieces = parts.flatMap(part => part.pieces);
    return {id, chapter: pilot.chapter, label: pilot.label, partName: pilot.partName, node: group, parts, all: [...read.values()].flat(),
      blockPaths: [...new Set(pieces.filter(p => p.path).map(p => p.path))], slots: pieces.filter(p => p.slot).map(p => p.slot)};
  }
  // The module pages, in reading order. Home is the first page of the module (lobby.html).
  const PAGES = {
    home: {file: 'lobby.html', label: 'Home'},
    c1: {file: 'aiwise-c1-final.html', label: 'C1'},
    c2: {file: 'aiwise-c2-final.html', label: 'C2'},
    c3: {file: 'aiwise-c3-final.html', label: 'C3'}
  };
  /* A whole page, for the lab's edit mode: every content block is a piece of Common
     wording, and every bachelor slot is a piece that differs by bachelor. Interface
     wording (the catalogue's extra blocks) is left out, as it is in `build`. A slot
     holding plain text takes the kind of the element it sits in; a slot with its own
     renderer is an example. */
  function page(doc, blocks, chapter) {
    if (!PAGES[chapter]) throw Error('Unknown page: ' + chapter);
    const sections = [...doc.querySelectorAll('section.hero, section.section')].map(node => ({id: node.id || '', node, title: text(node.querySelector('h2,h3'))}));
    const sectionOf = node => sections.find(section => section.node.contains(node)) || null;
    const pieces = blocks.filter(b => b.path.includes('.block-')).map(block => ({role: 'Block', name: block.title, node: block.node, scope: 'common',
      path: block.path, section: sectionOf(block.node), items: items(block)}));
    const all = pieces.flatMap(piece => piece.items);
    doc.querySelectorAll('[data-slot^="' + chapter + '."]').forEach(node => {
      const renderer = node.dataset.slotType || 'text';
      let kind = EXAMPLE;
      if (renderer === 'text') for (let up = node; up && !up.matches('section,body'); up = up.parentElement) {
        const found = KINDS.find(k => up.matches(k.match));
        if (found) { kind = found; break; }
      }
      pieces.push({role: 'Bachelor part', name: node.dataset.slot, node, scope: 'bachelor', slot: node.dataset.slot, renderer, section: sectionOf(node), value: text(node),
        items: [{kind, node, slot: node.dataset.slot, component: 'slot', keys: [], text: text(node)}]});
    });
    return {chapter, node: doc.body, sections, pieces, all,
      blockPaths: pieces.filter(p => p.path).map(p => p.path), slots: pieces.filter(p => p.slot).map(p => p.slot)};
  }
  window.AIWiseLabGroups = Object.freeze({PILOTS, PAGES, KINDS, items, build, page});
})();
