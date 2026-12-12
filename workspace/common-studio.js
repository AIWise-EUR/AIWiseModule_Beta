/* Shared module text adapter for the same editor used by Content Studio.
   Source markup and course slots are never rewritten by author-entered text. */
(() => {
  'use strict';
  const {chapters, names, catalog} = window.AIWiseCommonContent;
  const headingKeys = ['thinking', 'typing', 'processing'];
  function linkExampleHeadings(doc, open) {
    doc.querySelectorAll('.carousel-layer-label [data-copy-use]').forEach(label => {
      const key = label.dataset.copyUse;
      if (!headingKeys.includes(key) || label.parentElement.querySelector('[data-cs-shared-heading]')) return;
      const button = doc.createElement('button'); button.type = 'button';
      button.className = 'cs-edit-label cs-shared-heading-edit'; button.dataset.csSharedHeading = key;
      button.textContent = 'Edit shared heading';
      button.title = 'Shared by all examples in this chapter and language.';
      button.addEventListener('click', event => { event.stopPropagation(); open(key); });
      label.after(button);
    });
  }
  function apply(s, openEditor) {
    const doc = s.frame.contentDocument;
    window.AIWiseStudioBlocks?.restore(doc);
    if (!s.commonBlocks) {
      if(s.chapter==='map'){const style=doc.createElement('style');style.textContent='[data-cs-common-item]{cursor:pointer;outline:1px dashed #35617f;outline-offset:2px}[data-cs-common-item]:focus-visible{outline:3px solid #35617f}';doc.head.appendChild(style);}
      // Include current course examples for context, without adding them to the editable catalog.
      window.AIWiseCourseRenderer.fillSlots(s.source, doc);
      window.AIWiseCourseRenderer.toggleRequired(s.source, doc);
      s.commonBlocks = catalog(doc, s.chapter);
      if (s.commonBlocks.length !== s.items.length) throw Error('Common content changed');
      s.commonBlocks.forEach((block, index) => {
        const node = s.chapter === 'map' && block.node.hasAttribute('data-anatomy-copy') ? doc.querySelector('[data-id="'+block.node.getAttribute('data-anatomy-copy')+'"]') || block.node : block.node;
        block.target = node;
        if (s.fieldHost && !s.fieldHost.editable(block.path)) return;
        if (node.closest('[hidden]') || node.ownerDocument.head.contains(node)) return;
        node.id = node.id || 'cs-item-' + index;
        node.dataset.csCommonItem = index;
        node.classList.add('cs-editable'); node.tabIndex = 0;
        const edit = doc.createElement('button'); edit.type = 'button'; edit.className = 'cs-edit-label';
        edit.textContent = 'Edit'; edit.setAttribute('aria-label', 'Edit ' + block.title);
        edit.addEventListener('click', () => openEditor(s, index));
        // Keep carousel and tab layout intact: the edit action lives inside its own block.
        if (s.chapter !== 'map') { if (node.matches('.technique-pane,.critique-slide')) node.prepend(edit); else node.before(edit); }
        node.addEventListener('click', event => {
          if (event.target.closest('a,button,summary,[role="button"],[data-slot],.carousel-container')) return;
          // With editing on the page switched on, the parts of this block are chosen on the page instead.
          if (window.AIWisePageEditing?.owns(s, node)) return;
          event.stopPropagation(); openEditor(s, index);
        });
        node.addEventListener('keydown', event => { if (event.target===node&&(event.key === 'Enter' || event.key === ' ')&&!window.AIWisePageEditing?.owns(s, node)) { event.preventDefault(); openEditor(s,index); } });
      });
      // SVG <use> copies share text with their symbol. Open that existing owner,
      // keeping saved field identities and every rendered copy in sync.
      doc.querySelectorAll('.framework-card svg use').forEach(use => {
        const id = use.getAttribute('href') || use.getAttribute('xlink:href');
        const symbol = id?.startsWith('#') && doc.getElementById(id.slice(1));
        const index = symbol ? s.commonBlocks.findIndex(block => block.node.contains(symbol)) : -1;
        if (index < 0 || (s.fieldHost && !s.fieldHost.editable(s.items[index].path))) return;
        const button = doc.createElement('button'); button.type = 'button'; button.className = 'cs-edit-label';
        button.textContent = 'Edit shared diagram labels';
        button.addEventListener('click', event => { event.stopPropagation(); openEditor(s, index); });
        use.closest('svg').before(button);
      });
      if (s.openCourseSlot) doc.querySelectorAll('[data-slot^="c3.template_compare."]').forEach(node => {
        const button = doc.createElement('button'); button.type = 'button'; button.className = 'cs-edit-label';
        button.textContent = 'Edit course ' + (node.dataset.slot.endsWith('.md') ? 'Markdown' : 'XML') + ' example';
        button.addEventListener('click', event => { event.stopPropagation(); s.openCourseSlot(node.dataset.slot); });
        node.before(button);
      });
    }
    s.commonBlocks.forEach(block => {
      Object.keys(block.fields).forEach((key, i) => { block.nodes[i].nodeValue = s.values[block.path][key]; });
    });
    window.AIWiseStudioBlocks?.common(doc,s.values,s.commonBlocks);
    doc.querySelectorAll('[data-studio-box][data-review-common-key]').forEach(node => {
      const index = s.commonBlocks.findIndex(block => block.path === node.dataset.reviewCommonKey);
      if (index < 0 || (s.fieldHost && !s.fieldHost.editable(s.items[index].path))) return;
      const button = doc.createElement('button'); button.type = 'button'; button.className = 'cs-edit-label';
      button.textContent = 'Edit added box';
      button.addEventListener('click', event => { event.stopPropagation(); openEditor(s, index); });
      node.prepend(button);
    });
    window.AIWiseCommonContent.sync(doc);
    // Install after rendering, outside the navigation's catalogued text/attributes.
    // The same entry remains visible when the desktop navigation is collapsed.
    const navigation = s.commonBlocks.findIndex(block => block.node.hasAttribute('data-common-copy'));
    if (navigation >= 0 && !doc.querySelector('[data-cs-shared-labels]')) {
      const button = doc.createElement('button'); button.type = 'button'; button.className = 'cs-edit-label';
      button.dataset.csSharedLabels = '';
      button.textContent = s.chapter === 'map' ? 'Edit diagram annotations' : 'Edit shared headings & labels';
      button.addEventListener('click', event => { event.stopPropagation(); openEditor(s, navigation); });
      const anchor = doc.querySelector('.hero') || doc.querySelector('header');
      if (anchor) anchor.before(button); else doc.body.prepend(button);
    }
    linkExampleHeadings(doc, key => s.openSharedHeading?.(key));
    doc.documentElement.lang = s.locale || 'en';
    // Absent on a cached page from before this file existed; the editor works without it.
    window.AIWisePageEditing?.sync(s);
  }
  function upgradeDraft(saved,base) {
    if(saved?.scope!=='common'||(saved.locale||'en')!=='en'||!saved.slots||!saved.baseSlots)return null;
    const keys=Object.keys(saved.baseSlots);
    if(!keys.length||keys.length>=Object.keys(base).length||Object.keys(saved.slots).length!==keys.length)return null;
    for(const path of keys){
      if(!path.startsWith(saved.chapter+'.block-')||!base[path]||!saved.slots[path])return null;
      const fields=Object.keys(base[path]);
      if(fields.length!==Object.keys(saved.baseSlots[path]).length||fields.length!==Object.keys(saved.slots[path]).length||fields.some(key=>saved.baseSlots[path][key]!==base[path][key]||typeof saved.slots[path][key]!=='string'))return null;
    }
    return {...JSON.parse(JSON.stringify(base)),...saved.slots};
  }
  function syncTranslation(s) {
    if(s.layoutEnabled || !s.isCommon || s.locale!=='nl' || !s.englishApproved || s.blocked)return;
    const before=JSON.stringify(s.values);
    const result=window.AIWiseCommonContent.translation(s.englishApproved,s.values,s.translationSync,s.reviewedSource===s.englishRelease && !(s.translationNew&&!s.raw));
    if(s.translationNew&&!s.raw&&!s.translationSync)result.state.pending.forEach(item=>item.kind='translate');
    s.values=result.slots;s.translationSync=result.state;
    if(before!==JSON.stringify(s.values)){s.needsUpgrade=true;s.translationBackupNeeded=true;}
  }
  function translationField(s,wrap,id,english) {
    if(!s.translationSync)return;
    const status=document.createElement('p');status.className='cs-language-status';
    const button=document.createElement('button');button.type='button';button.className='button';button.textContent='Mark translation reviewed';
    const draw=()=>{const item=s.translationSync.pending.find(item=>item.id===id);status.textContent=item?.kind==='translate'?'Translation needed · English starting text':item?'Translation review needed':'Translation reviewed';button.hidden=!item;};
    button.onclick=()=>{s.translationSync.pending=s.translationSync.pending.filter(item=>item.id!==id);s.needsUpgrade=true;draw();s.refreshLanguageStatus();s.blockEditing?.controls();};
    wrap.append(status,button);
    if(typeof english==='string'){const detail=document.createElement('details'),summary=document.createElement('summary'),text=document.createElement('p');summary.textContent='Show approved English source';text.textContent=english;detail.append(summary,text);wrap.append(detail);}
    draw();
  }
  window.AIWiseCommonStudio = {chapters, names, catalog, apply, upgradeDraft, syncTranslation, translationField, headingKeys, linkExampleHeadings,
    target: (s, index) => s.commonBlocks?.[index]?.target || s.commonBlocks?.[index]?.node};
})();
