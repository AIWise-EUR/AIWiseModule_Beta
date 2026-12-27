/* The read command of the AI Dock without a browser: what it prints, what it leaves out and how
   it fails. That it equals the editor is checked in ai-dock-read.browser.cjs. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {read}=require('../../tools/ai-dock/page.cjs'),{main,print}=require('../../tools/ai-dock/cli.cjs'),{rows}=require('./ai-dock-content.cjs');
const root=path.resolve(__dirname,'../..'),content=async(scope,locale)=>rows(scope,locale);
const parts=page=>page.blocks.flatMap(block=>block.parts);
// What workspace/ai-dock.js makes of an answer, as in the editor.
function dock(){const window={};vm.runInNewContext(fs.readFileSync(path.join(root,'workspace/ai-dock.js'),'utf8'),{window,document:{querySelector:()=>null}});return window.AIWiseDock;}

test('every page gives wording with one id and hash per part',async()=>{
 for(const chapter of ['home','c1','c2','c3'])for(const language of ['en','nl']){
  const page=await read({chapter,language,bachelor:'psychology',content}),all=parts(page),keys=all.map(part=>part.identity.item_key+'|'+part.at);
  assert.ok(all.length>5,chapter+' '+language);
  assert.equal(new Set(keys).size,keys.length);
  assert.equal(new Set(page.blocks.map(block=>block.code)).size,page.blocks.length);
  for(const {identity} of all){
   assert.match(identity.base_hash,/^[a-f0-9]{64}$/);
   assert.deepEqual([identity.chapter,identity.locale],[chapter,language]);
   assert.ok(['common','psychology'].includes(identity.scope));
  }
 }
});

test('bachelor wording is only read when a bachelor is named, and is its own',async()=>{
 const shared=await read({chapter:'c3',content}),psychology=await read({chapter:'c3',bachelor:'psychology',content}),dpas=await read({chapter:'c3',bachelor:'dpas',content});
 assert.ok(parts(shared).every(part=>part.identity.scope==='common'));
 const own=page=>parts(page).filter(part=>part.identity.scope!=='common');
 assert.ok(own(psychology).length>5);
 assert.ok(own(psychology).every(part=>part.identity.scope==='psychology')&&own(dpas).every(part=>part.identity.scope==='dpas'));
 assert.notDeepEqual(own(psychology).map(part=>part.words),own(dpas).map(part=>part.words));
 const common=page=>parts(page).filter(part=>part.identity.scope==='common').map(part=>part.identity);
 assert.deepEqual(common(psychology),common(shared));
});

test('approved wording is read, not the source in the page file, and a change moves the hash',async()=>{
 const changed=async(scope,locale)=>{const found=rows(scope,locale),row=found.find(entry=>entry.chapter==='c2');if(scope==='common')row.slots['c2.block-19']=Object.fromEntries(Object.entries(row.slots['c2.block-19']).map(([key,value],i)=>[key,i?value:'Approved a moment ago']));return found;};
 const find=page=>parts(page).find(part=>part.identity.item_key.startsWith('c2.block-19#'));
 const before=find(await read({chapter:'c2',content})),after=find(await read({chapter:'c2',content:changed}));
 assert.equal(after.words[0],'Approved a moment ago');
 assert.equal(after.identity.item_key,before.identity.item_key);
 assert.notEqual(after.identity.base_hash,before.identity.base_hash);
});

test('blocks come in the order of the page',async()=>{
 const page=await read({chapter:'c1',content}),numbers=page.blocks.map(block=>Number(block.parts[0].identity.item_key.match(/block-(\d+)/)[1]));
 assert.deepEqual(numbers,[...numbers].sort((a,b)=>a-b));
});

test('what is printed can be read back by the editor’s Paste answer',async()=>{
 const page=await read({chapter:'c2',language:'nl',bachelor:'general',content}),text=print(page),D=dock();
 assert.match(text,/Unapproved team variations are not included/);
 for(const block of page.blocks){
  const start=text.indexOf('AI-WISE BLOCK '+block.code+'\n'),end=text.indexOf('[[end]]',start)+7;
  const answer=D.read(text.slice(start,end),block.code,block.parts);
  assert.equal(answer.error,undefined,block.place);
  for(const part of block.parts)for(const piece of part.pieces)assert.equal(answer.words[piece.id],piece.text);
 }
});

test('a failed connection is an error, never the page source or an old copy',async()=>{
 await assert.rejects(read({chapter:'c2',content:async()=>{throw Error('offline');}}),/approved wording could not be read \(offline\)/);
 // Common wording arrives, the bachelor's does not.
 await assert.rejects(read({chapter:'c2',bachelor:'dpas',content:async(scope,locale)=>{if(scope==='dpas')throw Error('offline');return rows(scope,locale);}}),/could not be read/);
 // Approved wording that no longer fits the page file, as with an old copy of the repository.
 await assert.rejects(read({chapter:'c2',content:async(scope,locale)=>rows(scope,locale).map(row=>row.chapter==='c2'&&scope==='common'?{...row,slots:{}}:row)}),/could not be read/);
});

test('wrong names are refused with the choices, and nothing but reading exists',async()=>{
 assert.match(await main([]),/Changes nothing/);
 await assert.rejects(main(['read']),/Name one page/);
 await assert.rejects(main(['read','c9']),/Choose home, c1, c2, c3/);
 await assert.rejects(main(['read','toString']),/Unknown page/);
 await assert.rejects(main(['read','c2','fr']),/en or nl/);
 await assert.rejects(main(['read','c2','--bachelor','law']),/psychology/);
 for(const command of ['save','star','login','approve'])await assert.rejects(main([command,'c2']),/Only read exists/);
 const source=['page.cjs','cli.cjs'].map(file=>fs.readFileSync(path.join(root,'tools/ai-dock',file),'utf8')).join('\n');
 assert.doesNotMatch(source,/workspace_wording\b|writeFile|method:/);
});
