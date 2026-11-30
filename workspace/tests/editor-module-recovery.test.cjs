/* A page cached from before editor-targets.js existed can pair new editor scripts
   with old ones for a few minutes after a deployment. These checks cover the
   recovery paths in studio-editing.js and editor-targets.js. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {parseHTML}=require(process.env.LINKEDOM_MODULE||'linkedom');
const root=path.resolve(__dirname,'../..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
function context(){
 const {document}=parseHTML('<html><head></head><body><main><p id="p">Body text</p></main></body></html>');
 const window={};return {document,window,context:{document,window,URL,URLSearchParams,console,crypto,NodeFilter:{SHOW_TEXT:4}}};
}
const requested=document=>[...document.head.querySelectorAll('script')].map(node=>node.getAttribute('src'));

test('studio-editing.js requests the target definitions when a cached page did not load them',()=>{
 const c=context();
 vm.runInNewContext(read('workspace/studio-editing.js'),c.context);
 assert.deepEqual(requested(c.document),['editor-targets.js?v=editor-targets-v1']);
 assert.equal(typeof c.window.AIWiseStudioEditing.editText,'function');
});

test('studio-editing.js adds nothing when the target definitions are already present',()=>{
 const c=context();
 vm.runInNewContext(read('workspace/editor-targets.js'),c.context);
 vm.runInNewContext(read('workspace/studio-editing.js'),c.context);
 assert.deepEqual(requested(c.document),[]);
});

test('the recovery script address matches the one the Workspace page loads',()=>{
 const page=read('workspace/index.html');
 for(const src of ['editor-targets.js?v=editor-targets-v1','studio-editing.js?v=editor-targets-v1']){
  assert.ok(page.includes('src="'+src+'"'),src+' is loaded by index.html');
  assert.ok(read('workspace/content-studio.js').includes("'"+src+"'"),src+' is the recovery address in content-studio.js');
 }
});

test('Common fields are still described when a cached common-content.js has no textHost',()=>{
 const c=context();
 vm.runInNewContext(read('workspace/editor-targets.js'),c.context);
 const node=c.document.getElementById('p'),ref=node.firstChild;
 const block={path:'c1.block-0',node,fields:{'Text 1':ref.nodeValue},nodes:[ref]};
 c.window.AIWiseStudioBlocks={};
 const cached=c.window.AIWiseEditorTargets.commonField(block,'Text 1');
 c.window.AIWiseStudioBlocks={textHost:n=>n.parentElement};
 const current=c.window.AIWiseEditorTargets.commonField(block,'Text 1');
 assert.deepEqual(cached,current);
 assert.equal(cached.adapter,'html-text');assert.equal(cached.formatOffered,true);
});
