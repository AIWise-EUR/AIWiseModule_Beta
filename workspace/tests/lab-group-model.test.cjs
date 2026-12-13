/* The lab prototype describes two visual groups using the editor's own catalogue.
   These checks fail when the source pages or the catalogue stop matching that
   description, so the prototype cannot quietly show the wrong parts. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {parseHTML}=require(process.env.LINKEDOM_MODULE||'linkedom');
const {loadRuntime}=require('../../checks/editor-target-audit.cjs');
const root=path.resolve(__dirname,'../..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
function model(id){
 const window={};vm.runInNewContext(read('lab/group-model.js'),{window});
 const pilot=window.AIWiseLabGroups.PILOTS[id],doc=parseHTML(read('common/'+pilot.file)).document;
 return window.AIWiseLabGroups.build(doc,loadRuntime().AIWiseCommonContent.catalog(doc,pilot.chapter),id);
}
const range=(from,to)=>Array.from({length:to-from+1},(_,i)=>from+i);
// Values built inside the sandbox belong to another realm; compare plain copies.
const plain=value=>JSON.parse(JSON.stringify(value));

test('the C2 comparison is three columns holding the thirteen existing blocks',()=>{
 const m=model('c2-comparison');
 assert.deepEqual(plain(m.parts.map(p=>p.name)),['Human leads','Both capable, depends on the task','GenAI leads on scale']);
 assert.deepEqual(plain(m.parts.map(p=>p.pieces.length-1)),[4,4,2]);
 assert.deepEqual(plain(m.blockPaths),range(18,30).map(n=>'c2.block-'+n));
 assert.ok(m.parts.flatMap(p=>p.pieces).every(p=>p.scope==='common'&&!p.partial));
 assert.equal(m.parts[0].pieces[1].name,'Perception');
 assert.deepEqual(plain(m.slots),[]);
});

test('each C3 technique joins its tab label, its panel and its bachelor example',()=>{
 const m=model('c3-techniques');
 assert.equal(m.parts.length,6);
 assert.deepEqual(plain(m.parts.map(p=>p.pieces.map(x=>x.role))),Array(6).fill(['Tab label','Explanation','Example']));
 m.parts.forEach((part,i)=>{
  const [label,body,example]=part.pieces;
  assert.equal(label.path,'c3.block-8');assert.deepEqual(plain(Object.keys(label.fields)),['Text '+(i+1)]);assert.equal(label.partial,true);
  assert.equal(body.path,'c3.block-'+(9+i));assert.equal(body.scope,'common');
  assert.equal(example.scope,'bachelor');assert.equal(example.renderer,'prompt-example');
 });
 assert.deepEqual(plain(m.slots),['clear_instruction','role','task_decomposition','few_shot','chain_of_thought','output_format'].map(k=>'c3.techniques.'+k));
 assert.equal(m.parts[1].name,'2 · Role / Persona');
});

test('every content field on C1 to C3 is given a kind of information',()=>{
 const window={};vm.runInNewContext(read('lab/group-model.js'),{window});
 const G=window.AIWiseLabGroups,C=loadRuntime().AIWiseCommonContent;let fields=0;
 for(const chapter of ['c1','c2','c3']){
  const doc=parseHTML(read('common/aiwise-'+chapter+'-final.html')).document;
  for(const block of C.catalog(doc,chapter).filter(b=>b.path.includes('.block-'))){
   const items=G.items(block);
   assert.deepEqual(plain(items.filter(item=>item.kind.id==='unclassified').map(item=>block.path+' '+item.text)),[]);
   // Every field belongs to exactly one item.
   assert.deepEqual(plain(items.flatMap(item=>item.keys)).sort(),Object.keys(block.fields).sort());
   fields+=Object.keys(block.fields).length;
  }
 }
 assert.ok(fields>500);
 assert.equal(new Set(G.KINDS.map(kind=>kind.id)).size,G.KINDS.length);
});

test('the parts of both groups are named by kind of information, not by what they say',()=>{
 const kinds=piece=>plain(piece.items.map(item=>item.kind.name));
 const c2=model('c2-comparison'),c3=model('c3-techniques');
 for(const part of c2.parts){
  assert.deepEqual(kinds(part.pieces[0]),['Marker','Group title']);
  part.pieces.slice(1).forEach(card=>assert.deepEqual(kinds(card),['Title','Body']));
 }
 for(const part of c3.parts)assert.deepEqual(plain(part.pieces.map(kinds)),[['Tab label'],['Concept','Title','Body','Caution','Evidence'],['Example']]);
 // The concept a title stands for ranks just above it, though the page prints it smaller.
 const [concept,title]=c3.parts[1].pieces[1].items;
 assert.equal(concept.text,'Perspective Assignment');assert.equal(title.text,'Role / Persona');
 assert.equal(concept.kind.level+1,title.kind.level);
 // Each item carries its wording field by field, so that it can be typed without losing emphasis.
 const body=c3.parts[1].pieces[1].items[2];
 assert.deepEqual(plain(body.keys),['Text 3','Emphasis 1','Text 4']);assert.equal(body.values.length,3);assert.equal(body.texts.length,3);
 assert.equal(body.values.join('').replace(/\s+/g,' ').trim(),body.text);
 // A caution is one item although the catalogue stores it as two fields.
 assert.deepEqual(plain(c3.parts[1].pieces[1].items[3].keys),['Emphasis 2','Text 5']);
 // The default format is taken from the same kind in components of the same kind, so both must be known page-wide.
 assert.equal(c2.all.filter(item=>item.kind.id==='body'&&item.component==='fn-card').length,10);
 assert.equal(c3.all.filter(item=>item.kind.id==='title'&&item.component==='technique-pane').length,12);
});

test('a whole page is every content block as Common wording and every bachelor slot as a part that differs by bachelor',()=>{
 const window={};vm.runInNewContext(read('lab/group-model.js'),{window});
 const G=window.AIWiseLabGroups,C=loadRuntime().AIWiseCommonContent,slots={home:0,c1:0,c2:3,c3:15},sections={c1:3,c2:3,c3:4};
 assert.deepEqual(plain(Object.keys(G.PAGES)),['home','c1','c2','c3']);
 for(const chapter of Object.keys(G.PAGES)){
  const doc=parseHTML(read('common/'+G.PAGES[chapter].file)).document,blocks=C.catalog(doc,chapter),m=G.page(doc,blocks,chapter);
  // The opening of the page comes first and has no address of its own; every other section has one.
  // The home page (lobby.html) has one named place, the guide video; the chapters number their sections.
  if(chapter==='home'){assert.deepEqual(plain(m.sections.map(s=>s.id).filter(Boolean)),['guide-video']);assert.equal(m.blockPaths.length,10);}
  else{assert.equal(m.sections[0].id,'');assert.deepEqual(plain(m.sections.slice(1).map(s=>s.id)),range(1,sections[chapter]).map(n=>'section-'+n));
  assert.ok(m.sections.every(s=>s.title));}
  assert.deepEqual(plain(m.blockPaths),plain(blocks.filter(b=>b.path.includes('.block-')).map(b=>b.path)));
  assert.equal(m.slots.length,slots[chapter]);
  assert.equal(m.pieces.length,m.blockPaths.length+m.slots.length);
  for(const piece of m.pieces){
   assert.equal(piece.scope,piece.slot?'bachelor':'common');
   assert.ok(piece.items.length>0&&piece.items.every(item=>item.kind.id!=='unclassified'),piece.path||piece.slot);
  }
  // Interface wording is not offered for editing.
  assert.ok(!m.blockPaths.some(p=>p.includes('.extra-')));
  // The same items that the two pilot groups are made of.
  assert.equal(m.all.length,m.pieces.filter(p=>p.path).reduce((n,p)=>n+p.items.length,0));
 }
 const c3doc=parseHTML(read('common/aiwise-c3-final.html')).document,c3=G.page(c3doc,C.catalog(c3doc,'c3'),'c3');
 assert.deepEqual(plain(c3.pieces.filter(p=>p.renderer==='prompt-example').map(p=>p.slot)),plain(model('c3-techniques').slots));
 assert.equal(c3.pieces.find(p=>p.slot==='c3.critique.read').renderer,'text');
 assert.throws(()=>G.page(c3doc,[],'map'),/Unknown page/);
});

test('the lab page loads no editor script and writes to no browser storage',()=>{
 const files=['lab/group-view.html','lab/group-view.js','lab/group-model.js','lab/contents.js','lab/side-area.js','lab/actions.js','lab/course-menu.js','lab/together.js','lab/options.js'].map(read).join('\n');
 // Every script the lab page loads is one of the files checked here.
 assert.deepEqual([...read('lab/group-view.html').matchAll(/<script src="([^"?]+)/g)].map(m=>'lab/'+m[1]).sort(),['lab/actions.js','lab/contents.js','lab/course-menu.js','lab/group-model.js','lab/group-view.js','lab/options.js','lab/side-area.js','lab/together.js']);
 for(const name of ['content-studio.js','studio-editing.js','common-studio.js','draft-storage.js','supabase-connection.js'])assert.ok(!files.includes(name),name);
 assert.ok(!/localStorage|sessionStorage|indexedDB/.test(files));
 assert.match(read('lab/group-view.js'),/fixed/);
});
