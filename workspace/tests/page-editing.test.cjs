/* Editing on the page, first slice: what the switch hands over, and that typed wording
   reaches the editor's own text edit with the stored path and field. The real save,
   reload and submission are covered by page-editing.browser.cjs, which needs Chrome. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {parseHTML}=require(process.env.LINKEDOM_MODULE||'linkedom');
const {loadRuntime}=require('../../checks/editor-target-audit.cjs');
const root=path.resolve(__dirname,'../..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const plain=value=>JSON.parse(JSON.stringify(value));

function setup({chapter='c2',locale='en',isCommon=true}={}){
 const parent=parseHTML('<!doctype html><html><head></head><body><div id="cs-studio"><div class="cs-toolbar"><div class="cs-actions"><button data-cs-edit></button></div></div><p class="cs-status"></p><button data-cs-save></button></div></body></html>');
 const page=parseHTML(read('common/aiwise-'+(chapter==='c2'?'c2':'c3')+'-final.html')).document;
 const blocks=loadRuntime().AIWiseCommonContent.catalog(page,chapter==='c2'?'c2':'c3');
 // Common Studio marks every block as it draws the preview; the switch has to undo and restore exactly that.
 blocks.forEach(block=>{block.node.classList.add('cs-editable');block.node.setAttribute('tabindex','0');const edit=page.createElement('button');edit.className='cs-edit-label';block.node.before(edit);});
 const edits=[];
 const window={addEventListener(){},
  AIWiseStudioEditing:{slotTarget:(s,slot,keys)=>({slot,keys}),editText:(s,target,text)=>{edits.push([target.slot,target.keys[0],text]);s.values[target.slot][target.keys[0]]=text;window.AIWisePageEditing.sync(s);}}};
 const context={window,document:parent.document,AbortController,Promise,console};
 vm.runInNewContext(read('lab/group-model.js'),context);
 vm.runInNewContext(read('workspace/page-editing.js'),context);
 const s={isCommon,chapter,locale,ready:true,blocked:false,host:parent.document.getElementById('cs-studio'),frame:{contentDocument:page},abort:new AbortController(),
  commonBlocks:blocks,values:Object.fromEntries(blocks.map(block=>[block.path,{...block.fields}]))};
 return {api:window.AIWisePageEditing,s,page,parent:parent.document,blocks,edits,
  toggle:()=>parent.document.querySelector('[data-pe-switch]'),
  fire:(node,type)=>node.dispatchEvent(new parent.Event(type,{bubbles:true}))};
}

test('only Common wording in C2 in English is offered the switch',()=>{
 const {api}=setup();
 assert.equal(api.eligible({isCommon:true,chapter:'c2',locale:'en'}),true);
 for(const s of [{isCommon:true,chapter:'c3',locale:'en'},{isCommon:true,chapter:'c2',locale:'nl'},{isCommon:false,chapter:'c2',locale:'en'},null])assert.equal(api.eligible(s),false);
 const other=setup({chapter:'c3'});other.api.sync(other.s);
 assert.equal(other.toggle(),null);
});

test('white space around a field is kept apart from its wording',()=>{
 const {api}=setup();
 assert.deepEqual(plain(api.split('\n   Perception \n')),{raw:'\n   Perception \n',lead:'\n   ',text:'Perception',trail:' \n'});
 assert.deepEqual(plain(api.split('Two  words')),{raw:'Two  words',lead:'',text:'Two  words',trail:''});
 assert.equal(api.split('  ').text,'');
});

test('switched off, the editor is as it was',()=>{
 const {api,s,page,blocks,toggle}=setup();api.sync(s);
 assert.equal(toggle().getAttribute('aria-pressed'),'false');
 assert.equal(page.querySelectorAll('[data-pe-part]').length,0);
 assert.ok(blocks.every(block=>!api.owns(s,block.node)&&block.node.classList.contains('cs-editable')));
});

test('switched on, the thirteen blocks of the comparison are handed over and given back',()=>{
 const {api,s,page,blocks,toggle,fire}=setup();api.sync(s);fire(toggle(),'click');
 assert.equal(toggle().getAttribute('aria-pressed'),'true');
 const owned=blocks.filter(block=>api.owns(s,block.node));
 assert.deepEqual(plain(owned.map(block=>block.path)),Array.from({length:13},(_,i)=>'c2.block-'+(18+i)));
 assert.ok(owned.every(block=>!block.node.classList.contains('cs-editable')&&(block.node.hasAttribute('data-pe-part')||!block.node.hasAttribute('tabindex'))&&block.node.previousElementSibling.style.display==='none'));
 assert.ok(blocks.filter(block=>!owned.includes(block)).every(block=>block.node.classList.contains('cs-editable')));
 const parts=[...page.querySelectorAll('[data-pe-part]')];
 assert.ok(parts.length>=23&&parts.every(node=>page.querySelector('.comparison-grid').contains(node)));
 assert.equal(page.querySelectorAll('.fn-card-title[data-pe-part]').length,10);
 fire(toggle(),'click');
 assert.equal(page.querySelectorAll('[data-pe-part],[data-pe-layer]').length,0);
 assert.ok(blocks.every(block=>!api.owns(s,block.node)&&block.node.classList.contains('cs-editable')&&block.node.getAttribute('tabindex')==='0'&&block.node.previousElementSibling.style.display!=='none'));
});

test('typed wording goes to the editor’s text edit under the stored block and field',()=>{
 const {api,s,page,parent,blocks,edits,toggle,fire}=setup();api.sync(s);fire(toggle(),'click');
 const card=page.querySelector('.fn-card'),title=card.querySelector('.fn-card-title'),block=blocks.find(b=>b.node===card);
 const key=Object.keys(block.fields).find(k=>block.fields[k].trim()==='Perception'),before=block.fields[key];
 fire(title,'click');
 const host=parent.querySelector('[data-pe-window]');
 assert.ok(!host||host.hidden,'one click selects without opening the window');
 fire(title,'dblclick');
 const box=parent.querySelector('[data-pe-window]').shadowRoot.querySelector('.box'),field=box.querySelector('textarea');
 assert.equal(parent.querySelector('[data-pe-window]').hidden,false);
 assert.equal(box.querySelector('.kind').textContent,'Title');
 assert.equal(box.querySelectorAll('textarea').length,1);
 assert.equal(field.value,'Perception');
 field.value='Perceiving\nthe world';fire(field,'input');
 const stored=before.replace('Perception','Perceiving the world');
 assert.deepEqual(edits,[[block.path,key,stored]],'one edit, one line, white space kept');
 assert.equal(s.values[block.path][key],stored);
 assert.equal(box.querySelector('[data-undo]').hidden,false);
 fire(box.querySelector('[data-undo]'),'click');
 assert.equal(s.values[block.path][key],before);
 assert.equal(box.querySelector('[data-undo]').hidden,true);
 // Nothing here stores anything: saving is the editor's own Save draft.
 assert.doesNotMatch(read('workspace/page-editing.js'),/localStorage|indexedDB/);
});

test('a draft that needs review opens the review, not the window',()=>{
 const {api,s,page,parent,toggle,fire}=setup();let opened=0;s.blocked=true;s.recoveryUI={open:()=>opened++};
 api.sync(s);fire(toggle(),'click');fire(page.querySelector('.fn-card-title'),'dblclick');
 assert.equal(opened,1);
 const host=parent.querySelector('[data-pe-window]');assert.ok(!host||host.hidden);
});
