// Map the page catalogue to the live frame before editor decorations or layout replay.
(() => {
  const examples = new Set(['c2.examples','c2.sat_example','c3.amd_example',
    'c3.template_compare.md','c3.template_compare.xml','c3.full_example']);
  const labels = [
    ['.fb-launcher,.fb-panel-title','feedback'],['.fb-submit','send-feedback'],
    ['.fb-close','close-feedback'],['.fb-label','feedback-question'],
    ['.fb-textarea','feedback-placeholder'],['.fb-success','feedback-thanks'],
    ['.acs-label','course'],['.acs-change','change'],['.acm-title','choose-course'],
    ['.acm-help','course-help'],['.template-copy','copy'],['[data-example-index]','example']
  ];
  function open({slot,field,example}) {
    const {state,bachelor}=window.AIWiseLab;
    if (!state.model) return;
    const shared=!examples.has(slot);
    const params={chapter:state.chapter,course:state.course,lang:state.language,
      scope:shared?'common':bachelor().id,slot};
    if (field) params.field=field;
    if (example>=0) params.example=example;
    const name=shared?'Shared label':bachelor().name+' · Example';
    window.AIWiseFields.open([state.chapter.toUpperCase(),name,state.language.toUpperCase()].join(' · '),params);
  }
  window.AIWiseFields.openExample=slot=>open({slot});
  function bind(state,model,blocks,swap) {
    if (state.chapter==='home') return;
    const doc=model.node.ownerDocument, win=doc.defaultView;
    const byNode=new WeakMap(), copies=new Map();
    model.directFields=[];
    for (const block of blocks) {
      if (!block.path.startsWith(state.chapter+'.extra-')) continue;
      const keys=Object.keys(block.fields);
      block.nodes.forEach((ref,i)=>{
        const source=ref.parentElement || ref.ownerElement;
        if (!source) return;
        const node=swap(source);
        if (!node) return;
        const address={slot:block.path,field:keys[i]};
        const text=ref.ownerElement ? node.getAttributeNode(ref.name)
          : node.childNodes[[...source.childNodes].indexOf(ref)];
        if(text && text.nodeValue===ref.nodeValue) model.directFields.push({...address,text});
        if (source.dataset.copy) copies.set(source.dataset.copy,address);
        if (!byNode.has(node)) byNode.set(node,address);
      });
    }
    function exampleField(box,el) {
      const phase=el.closest('[data-sat-phase]'), step=el.closest('[data-sat-step]');
      if (phase) {
        const base='phases.'+phase.dataset.satPhase;
        return step ? base+'.steps.'+step.dataset.satStep+(el.closest('.sat-step-name')?'.name':'.text') : base+'.label';
      }
      if (el.closest('.sat-example-note')) return 'note';
      if (box.dataset.slot==='c2.sat_example') return 'phases.0.label';
      const layer=el.closest('.carousel-layer');
      if(layer) return el.closest('em')?'typing_note':layer.querySelector('[data-copy-use]')?.dataset.copyUse;
      const row=el.closest('.amd-item');
      if(row) return 'items.'+[...box.querySelectorAll('.amd-item')].indexOf(row)+(el.closest('.amd-reason')?'.reason':'.text');
      if(box.dataset.slot==='c3.amd_example') return el.closest('p')?'intro':'title';
      if(el.matches('.heading,.comment,.tag')) {
        const md=box.dataset.slotType==='md-panel';
        const headers=[...box.querySelectorAll(md?'.heading':'.tag')];
        const index=headers.filter(n=>n===el || (n.compareDocumentPosition(el)&4)).length-1;
        const group=md?index:Math.floor(index/2);
        if (!el.matches('.comment')) return group+(md?'.heading':'.tag');
        let line=0;
        if(md) for(let n=el.previousElementSibling;n?.matches('.comment');n=n.previousElementSibling) line++;
        return group+'.lines.'+line;
      }
    }
    function target(el) {
      if (state.model!==model || state.mode!=='edit' || state.revealing ||
          el.closest('[data-lab-popup],[data-lab-team],[data-lab-delete], [data-lab-added]')) return;
      const use=el.closest('[data-copy-use],[data-copy-toggle],[data-copy-attr]');
      const key=use?.dataset.copyUse || (use?.dataset.copyToggle && 'subsections') ||
        use?.dataset.copyAttr?.split(':')[1] || labels.find(([sel])=>el.closest(sel))?.[1];
      if (copies.has(key)) return copies.get(key);
      const box=el.closest('[data-slot]');
      if (box && examples.has(box.dataset.slot)) {
        const card=el.closest('.carousel-card');
        return {slot:box.dataset.slot,field:exampleField(box,el),example:card?[...box.querySelectorAll('.carousel-card')].indexOf(card):-1};
      }
      for(let node=el;node && node!==doc.body;node=node.parentElement) {
        if (node.hasAttribute('data-lab-item')) return;
        if (byNode.has(node)) return byNode.get(node);
      }
    }
    // Stop links leaving the chapter on the first click. Disclosure controls
    // still respond to a single click, including the mobile contents list.
    win.addEventListener('click',event=>{
      if (!event.target.closest('a[href]') || !target(event.target)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    },true);
    function edit(event) {
      const hit=target(event.target);
      if (!hit || state.editing) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      open(hit);
    }
    win.addEventListener('dblclick',edit,true);
    win.addEventListener('keydown',e=>{
      if(e.key==='Enter' && !e.repeat && !e.target.closest('input,textarea,select,[contenteditable]')) edit(e);
    },true);
    const style=doc.createElement('style');
    style.textContent='[data-lab-edit] :is([data-copy-use],.side-nav-title,.home-link,[data-slot-type]){cursor:pointer;user-select:none;-webkit-user-select:none}';
    style.textContent+='[data-lab-edit] .sat-example-body:not(:has(.sat-phase))::before{content:"Double-click to edit the SAT example";display:block;padding:12px;border-radius:14px;background:#efedf8;color:#38354e;font-size:14px}';
    doc.head.append(style);
  }
  window.AIWiseDirectFields={bind};
})();
