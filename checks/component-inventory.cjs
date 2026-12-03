/* Read-only inventory of the kinds of component on the four Common module pages.
   It groups the blocks the editor already catalogues (the same `chapter.block-N` and
   `chapter.extra-N` paths) by the markup they are made of. It writes nothing and
   introduces no identifiers. Record: docs/component-inventory.md

     cd ~/.cache/aiwise-test-deps && LINKEDOM_MODULE="$PWD/node_modules/linkedom" \
       ~/.deno/bin/deno run --no-prompt --allow-read --allow-env <repo>/checks/component-inventory.cjs

   Add --details for every block, --markdown for the tables used in the record.
   Exits 1 when a block matches no family below, which means the pages gained markup
   this file does not describe yet. */
const fs=require('node:fs'),path=require('node:path');
const {parseHTML}=require(process.env.LINKEDOM_MODULE||'linkedom');
const {loadRuntime}=require('./editor-target-audit.cjs');
const root=path.resolve(__dirname,'..'),read=file=>fs.readFileSync(path.join(root,file),'utf8');

/* The grouping is a proposal, not something the pages declare. First match wins.
   `items` counts the repeated parts held inside one block. */
const CONTENT=[
 {id:'page-title',name:'Page title',match:'h2'},
 {id:'page-lead',name:'Page lead',match:'.hero-lead'},
 {id:'section-title',name:'Section title',match:'h3'},
 {id:'sub-title',name:'Sub-heading',match:'.part-header,.sub-tag,.framework-heading'},
 {id:'body-text',name:'Body text',match:'.section-body,.framework-text',items:'p'},
 {id:'quote',name:'Quote',match:'.hero-quote'},
 {id:'notice',name:'Notice',match:'.essb-notice,.framing-box,.flow-connector'},
 {id:'column-header',name:'Column header',match:'.sl-col-header,.comparison-col-header'},
 {id:'card',name:'Card (title and body)',match:'.sl-card,.fn-card,.result-card,.framework-transition-block'},
 {id:'card-diagram',name:'Card with diagram',match:'.framework-card'},
 {id:'card-list',name:'Card with checklist',match:'.checklist-card',items:'li'},
 {id:'card-set',name:'Card set kept as one block',match:'.dual-cards,.principles-grid',items:'.dual-card,.principle-card'},
 {id:'row-set',name:'Row set kept as one block',match:'.gradient-rows,.chain-layout',items:'.gradient-row,.chain-node'},
 {id:'figure',name:'Figure or diagram',match:'.figure-box,.sat-framework'},
 {id:'step-bar',name:'Step bar',match:'.cycle-bar',items:'.cycle-step'},
 {id:'tab-labels',name:'Tab or step labels',match:'.technique-tabs,.critique-stepper-bar',items:'.technique-tab,.critique-stepper-tab'},
 {id:'tab-panel',name:'Tab or step panel',match:'.technique-pane,.critique-slide'},
 {id:'collapsible',name:'Collapsible example frame',match:'details.sat-example'},
 {id:'table',name:'Table',match:'table',items:'tbody tr'},
 {id:'prompt-template',name:'Prompt template',match:'.template-block',items:'.tpl-label'},
 {id:'code-compare',name:'Code comparison frame',match:'.code-compare',items:'.code-panel'},
 {id:'sources',name:'Sources',match:'.sources,.sources-block'}
];
const INTERFACE=[
 {id:'shared-labels',name:'Shared labels (navigation, controls, feedback)',match:'[data-common-copy]'},
 {id:'map-entry',name:'System map entry',match:'[data-anatomy-copy]'},
 {id:'map-interface',name:'System map toolbar and legend',match:'.toolbar-title,.tb-btn,.tb-hint,.leg-row,.leg-section'},
 {id:'site-navigation',name:'Site header and navigation',match:'header,.mobile-core-nav,.side-nav'},
 {id:'tag',name:'Page and section tags',match:'.hero-tag,.section-tag'},
 {id:'marker',name:'Numbers, arrows and icons',match:'.technique-num,.cst-num,.cycle-step-num,.cycle-arrow,.sl-col-icon'},
 {id:'control-label',name:'Button and link labels',match:'button,a.next-btn,.template-copy-label,.essb-notice-hint'},
 {id:'next-bar',name:'Next-page bar text',match:'.next-bar-text h4,.next-bar-text p'},
 {id:'page-meta',name:'Page title and accessibility text',match:'title,iframe,svg'}
];
const signature=node=>'<'+node.tagName.toLowerCase()+String(node.getAttribute('class')||'').trim().split(/\s+/).filter(Boolean).map(c=>'.'+c).join('')+'>';
const tally=(items,key)=>{const out={};for(const item of items){const k=typeof key==='function'?key(item):item[key];out[k]=(out[k]||0)+1;}return out;};

function buildInventory(){
 const runtime=loadRuntime(),C=runtime.AIWiseCommonContent,blocks=[],slots=[],unassigned=[];
 for(const chapter of C.chapters){
  const file=`common/${chapter==='map'?'aiwise-c1-anatomy-2d':'aiwise-'+chapter+'-final'}.html`,doc=parseHTML(read(file)).document;
  const tops=new Map();
  for(const b of C.catalog(doc,chapter)){
   const node=b.node,layer=b.path.includes('.extra-')?'interface':'content';
   const family=(layer==='content'?CONTENT:INTERFACE).find(f=>node.matches(f.match));
   // The top-level child of the section the block sits in. Several blocks under one
   // such child are parts of one visual group that the editor addresses separately.
   const section=node.closest('section'),hero=section?.querySelector('.hero-inner');
   let top=node;const stop=hero?.contains(node)?hero:section;
   while(stop&&top.parentElement&&top.parentElement!==stop)top=top.parentElement;
   const row={path:b.path,chapter,layer,family:family?.id||null,signature:signature(node),fields:Object.keys(b.fields).length,
    fieldKinds:tally(Object.keys(b.fields),k=>k.replace(/ \d+$/,'')),items:family?.items?node.querySelectorAll(family.items).length:null,
    section:section?(section.id||'hero'):null,
    group:stop&&top!==node?chapter+' '+(section.id||'hero')+' '+signature(top)+' #'+(tops.get(top)??tops.set(top,tops.size+1).get(top)):null,title:b.title};
   if(!family)unassigned.push(row);
   blocks.push(row);
  }
  for(const node of doc.querySelectorAll('[data-slot]'))slots.push({slot:node.dataset.slot,chapter,renderer:node.dataset.slotType||'text',signature:signature(node)});
 }
 const content=blocks.filter(b=>b.layer==='content'),iface=blocks.filter(b=>b.layer==='interface');
 const table=(families,rows)=>families.map(f=>{const own=rows.filter(b=>b.family===f.id);return {id:f.id,name:f.name,blocks:own.length,fields:own.reduce((n,b)=>n+b.fields,0),
   byChapter:tally(own,'chapter'),markup:tally(own,'signature'),items:f.items?own.reduce((n,b)=>n+b.items,0):null};});
 const groups={};
 for(const b of content)if(b.group)(groups[b.group]=groups[b.group]||[]).push(b.path);
 return {schema:1,basis:'the four Common source pages in this repository; no approved, draft or live data',
  summary:{blocks:blocks.length,contentBlocks:content.length,interfaceBlocks:iface.length,fields:blocks.reduce((n,b)=>n+b.fields,0),
   byChapter:Object.fromEntries(C.chapters.map(ch=>[ch,{content:content.filter(b=>b.chapter===ch).length,interface:iface.filter(b=>b.chapter===ch).length}])),
   contentFamilies:CONTENT.length,distinctContentMarkup:Object.keys(tally(content,'signature')).length,
   courseSlots:slots.length,courseSlotsByRenderer:tally(slots,'renderer'),
   addableBoxTemplates:Array.from(runtime.AIWiseStudioBlocks.templates),unassigned:unassigned.length},
  content:table(CONTENT,content),interface:table(INTERFACE,iface),
  // One visual group that the editor addresses as several blocks.
  splitGroups:Object.entries(groups).filter(([,paths])=>paths.length>1).map(([group,paths])=>({group,blocks:paths.length,first:paths[0],last:paths[paths.length-1]})),
  // One block that holds many separately worded parts.
  largeBlocks:content.filter(b=>b.fields>=8).map(b=>({path:b.path,family:b.family,signature:b.signature,fields:b.fields,items:b.items})),
  slots,unassigned,blocks};
}
function markdown(report){
 const chapters=['c1','c2','c3','map'],line=cells=>'| '+cells.join(' | ')+' |';
 const rows=list=>[line(['Family','Blocks','Fields','C1','C2','C3','Map','Markup']),line(['---','---:','---:','---:','---:','---:','---:','---']),
  ...list.map(f=>line([f.name,f.blocks,f.fields,...chapters.map(ch=>f.byChapter[ch]||0),Object.entries(f.markup).map(([m,n])=>'`'+m.slice(1,-1)+'` '+n).join(', ')]))];
 return ['### Content','',...rows(report.content),'','### Interface','',...rows(report.interface)].join('\n');
}
module.exports={buildInventory,CONTENT,INTERFACE};
if(require.main===module){
 const report=buildInventory();
 console.log(process.argv.includes('--markdown')?markdown(report):JSON.stringify(process.argv.includes('--details')?report:{...report,blocks:undefined},null,1));
 if(report.unassigned.length)process.exitCode=1;
}
