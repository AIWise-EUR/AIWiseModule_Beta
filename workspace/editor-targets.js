/* Read-only descriptions of existing editor targets. No migration, storage writes
   or new authorization policy. Validation here is for audits, not draft loading. */
(() => {
 'use strict';
 const actors=['self','ai','team'],actions=['adopt','modify','discard'];
 const exampleFields=['title','thinking','typing_note','typing','processing'];
 const pairedTitles=new Set(['c2.sat_example_title','c3.full_example_title']);
 const families={text:{shape:'text',role:'text'},carousel:{shape:'list',role:'example-card'},
  'sat-example':{shape:'record',role:'sat-example'},'prompt-example':{shape:'record',role:'prompt-comparison'},
  'amd-example':{shape:'record',role:'decision-example'},'md-panel':{shape:'list',role:'markdown-template'},'xml-panel':{shape:'list',role:'xml-template'}};
 function capabilities(s){
  const language=s.locale==='en'||!!s.layoutEnabled;
  return {boxTools:!!s.blocksEnabled&&language,examplePlacement:!!s.exampleBoxesEnabled&&language,
   exampleText:!!s.blocksEnabled&&!!s.exampleBoxesEnabled&&language&&!s.blocked&&!s.layoutProblem,
   satPanel:language,satStructure:language&&!!s.blocksEnabled&&!!s.satPhasesEnabled&&!s.blocked,
   legacyTranslation:!!s.isCommon&&s.locale==='nl'&&!s.layoutEnabled};
 }
 function listRule(slot,keys){
  if(slot==='c2.examples'&&!keys.length)return {mode:'variable',min:1,max:50,operations:['add','duplicate','up','down','remove'],identity:'position-with-layout-map'};
  if(slot==='c2.sat_example'&&keys.join('.')==='phases')return {mode:'variable',min:0,max:50,operations:['add-self-ai','add-self-team','remove'],identity:'position-with-layout-map'};
  return {mode:'fixed',operations:[],identity:'position'};
 }
 function commonField(block,key){
  const ref=block?.nodes[Object.keys(block.fields).indexOf(key)];
  if(!ref)throw Error('Common field missing from source: '+block?.path+'/'+key);
  // textHost is absent from a cached common-content.js; its parent lookup is the earlier behavior.
  const host=(window.AIWiseStudioBlocks.textHost||(node=>node?.parentElement||null))(ref);
  const adapter=ref.nodeType!==3?'attribute':host?.closest('svg')?'svg-text':host?.closest('title')?'page-title':block.node.hasAttribute('data-anatomy-copy')?'map-copy':'html-text';
  return {shape:'text',storage:'slot-string',role:block.node.hasAttribute('data-common-copy')?'shared-label':key.startsWith('Heading')?'heading':adapter==='attribute'?'attribute':adapter==='map-copy'?'map-annotation':'copy',
   adapter,owner:'common',wording:'per-language',structure:'source-defined',control:key.startsWith('Heading')?'input':'textarea',
   choices:null,formatOffered:!!host&&['html-text','map-copy'].includes(adapter),formatRendering:adapter==='map-copy'?'copy-consumer-specific':adapter==='html-text'?'inline':'plain',
   entry:'common-item',formatGate:'boxTools'};
 }
 function courseField(slot,keys,value){
  const name=keys.at(-1)||(pairedTitles.has(slot)?'title':'Text');
  // Preserve the legacy value-dependent XML tag chooser, including its blank option.
  const choices=name==='actor'?actors:name==='tag'&&(slot==='c3.amd_example'||actions.includes(value))?actions:null;
  return {shape:choices?'enum':'text',storage:'slot-string',role:name,adapter:'course-renderer',owner:'bachelor',
   placement:slot==='c2.examples'?'example':slot==='c2.sat_example'&&keys[0]==='phases'?'sat-phase':'slot',
   wording:['actor','tag'].includes(name)?'shared-structural-value':'per-language',
   control:choices?'select':['title','typing_note','heading','tag','name','label'].includes(name)?'input':'textarea',
   choices:choices?(value===''?['',...choices]:[...choices]):null,formatOffered:!choices,optional:name==='typing_note',identity:'slot-and-path',
   entry:slot==='c2.examples'?'example-item':slot==='c2.sat_example'&&keys[0]==='phases'?'sat-details-or-legacy-fields':'course-item',formatGate:'boxTools'};
 }
 function field(s,slot,keys,value){
  return s.isCommon?commonField(s.commonBlocks?.find(b=>b.path===slot),keys[0]):courseField(slot,keys,value);
 }
 function omitEmptyNote(s,item,path,text){
  const base=item.example===undefined?s.base[item.path]:s.base[item.path]?.[item.example];
  return path.at(-1)==='typing_note'&&!text&&!Object.hasOwn(base??{},'typing_note');
 }
 // Explicit allowed shapes, independent of the input's own keys. Recursing over
 // arbitrary strings is not proof that the editor exposes those strings.
 const text={kind:'text'},choice=(values)=>({kind:'choice',values}),record=(fields,optional=[])=>({kind:'record',fields,optional}),list=(item,min=0,max=Infinity)=>({kind:'list',item,min,max});
 const example=record({title:text,thinking:text,typing_note:text,typing:text,processing:text},['typing_note']);
 const phase=record({label:text,steps:list(record({actor:choice(actors),name:text,text}),4,4)});
 const xml=list(record({tag:text,lines:list(text)}));
 const schemas={
  'c2.examples':list(example,1,50),'c2.sat_example_title':text,'c2.sat_example':record({phases:list(phase,0,50),note:text}),
  'c3.amd_example':record({title:text,intro:text,items:list(record({text,tag:choice(['',...actions]),reason:text}))}),
  'c3.template_compare.md':list(record({heading:text,lines:list(text)})),
  'c3.template_compare.xml':xml,'c3.full_example':xml,'c3.full_example_title':text
 };
 for(const name of ['clear_instruction','role','task_decomposition','few_shot','chain_of_thought','output_format'])schemas['c3.techniques.'+name]=record(name==='few_shot'?{good:text}:{bad:text,good:text});
 for(const name of ['read','question','verify','decide'])schemas['c3.critique.'+name]=text;
 function validateCourseValue(slot,value,{base}={}){
  const issues=[],schema=schemas[slot],issue=(kind,keys,extra={})=>issues.push({kind,slot,keys,...extra});
  if(!schema)return [{kind:'unknown-course-slot',slot,keys:[]}];
  function walk(rule,v,keys,previous){
   if(rule.kind==='text'||rule.kind==='choice'){
    if(typeof v!=='string'||v.length>100000)issue('invalid-text',keys);
    else if(rule.kind==='choice'&&!rule.values.includes(v))issue('invalid-choice',keys,{value:v,allowed:[...rule.values]});
    return;
   }
   if(rule.kind==='list'){
    if(!Array.isArray(v)){issue('invalid-list',keys);return;}
    if(v.length<rule.min||v.length>rule.max)issue('invalid-list-length',keys,{length:v.length});
    if(Array.isArray(previous)&&listRule(slot,keys).mode==='fixed'&&v.length!==previous.length)issue('fixed-list-length-changed',keys);
    v.forEach((child,i)=>walk(rule.item,child,[...keys,String(i)],previous?.[i]));return;
   }
   if(!v||typeof v!=='object'||Array.isArray(v)){issue('invalid-record',keys);return;}
   for(const key of Object.keys(v))if(!Object.hasOwn(rule.fields,key))issue('unknown-field',[...keys,key]);
   for(const [key,child] of Object.entries(rule.fields)){
    if(!Object.hasOwn(v,key)){if(!rule.optional.includes(key))issue('missing-field',[...keys,key]);}
    else walk(child,v[key],[...keys,key],previous?.[key]);
   }
  }
  walk(schema,value,[],base);return issues;
 }
 window.AIWiseEditorTargets={families,exampleFields,capabilities,listRule,commonField,courseField,field,omitEmptyNote,validateCourseValue};
})();
