// Use the editor's structural replay only. The release contains no editing session or team credentials.
window.AIWiseApprovedLayout = async function(chapter,layout) {
  const G=window.AIWiseLabGroups;
  const copy=document.cloneNode(true);
  const model=G.page(copy,window.AIWiseCommonContent.catalog(copy,chapter),chapter);
  function live(node) {
    const path=[];
    for (;node!==copy.body;node=node.parentElement) path.push([...node.parentElement.children].indexOf(node));
    return path.reverse().reduce((n,i)=>n.children[i],document.body);
  }
  function words(node) {
    const out=[],walker=node.ownerDocument.createTreeWalker(node,4);
    while(walker.nextNode()) if(walker.currentNode.nodeValue.trim()) out.push(walker.currentNode);
    return out;
  }
  model.node=document.body;
  model.sections.forEach(s=>s.node=live(s.node));
  model.items=model.pieces.flatMap(piece=>{
    piece.node=live(piece.node);
    for(const item of piece.items) {
      item.piece=piece;
      item.id=item.slot||item.path+'#'+item.keys[0];
      const runs=words(item.node);
      item.places=item.texts?.map(t=>runs.indexOf(t));
      item.node=live(item.node);
      if(piece.renderer==='text' && words(item.node).length===1) item.keys=['Text'];
      item.base={kind:item.kind,keys:item.keys};
    }
    return piece.items;
  });
  const shape=model.items.map(i=>[i.id,i.base.keys,i.node.tagName]);
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(shape)));
  if(Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')!==layout.base_hash)
    throw Error('The approved layout no longer matches this page.');
  const hub={
    items:()=>model.items,words,quietly:fn=>fn(),
    wholeOf:item=>item.piece,
    adoptPiece(piece){model.pieces.push(piece);return piece;},
    adopt(item,piece){
      item.piece=piece;
      item.base={kind:item.kind,keys:item.keys};
      model.items.push(item);model.all.push(item);piece.items.push(item);
    }
  };
  const engine=window.AIWiseLayoutEngine({readOnly:true,G,state:{chapter,model},hub});
  engine.begin(document.body);
  const ops=layout.ops.map(op=>({...op,targets:[op.target],teamLayout:true}));
  engine.replay(ops);
  for(const op of ops) if(op.type==='words') {
    const item=model.items.find(i=>i.id===op.target && i.added);
    item.live.forEach((t,i)=>t.nodeValue=op.words[i]);
  }
  const style=document.createElement('style');
  style.textContent='[data-lab-off],html[data-general] .content:has(.card-accent[data-lab-off]),.video-cta-section:has(.video-cta-link[data-lab-off]),body:has(#guide-video[data-lab-off]) .video-cta-section{display:none!important}';
  document.head.append(style);
};
