/* The exchange format and the way an answer reaches the popup's fields. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {parseHTML}=require(process.env.LINKEDOM_MODULE||'linkedom'),dir=path.join(__dirname,'..');
const source=name=>fs.readFileSync(path.join(dir,name),'utf8');
const settle=()=>new Promise(r=>setTimeout(r,0));

// One block: a title, a sentence with a bold piece (the page has a space before it, none after it), and an example pair.
function fixture({locked=false,clipboard=true,scope='common'}={}){
 const dom=parseHTML('<html><body></body></html>'),{document}=dom,copied=[],opened=[],saved=[];
 dom.HTMLElement.prototype.showModal=function(){this.open=true;};dom.HTMLElement.prototype.close=function(){this.open=false;};
 dom.HTMLElement.prototype.select??=function(){};dom.HTMLElement.prototype.focus??=function(){};
 const page=document.createElement('div');page.innerHTML='<h3>Old title</h3><p>Ask <b>one question</b>, then check it.</p>';document.body.append(page);
 const [title,p]=page.children,bold=p.children[0];
 const live=(id,name,nodes)=>({id,scope:'common',kind:{name},live:nodes,values:nodes.map(n=>n.nodeValue)});
 const items=[live('t','Title',[title.firstChild]),live('b','Body',[p.firstChild,bold.firstChild,p.lastChild]),
  {id:'c3.example',scope,kind:{name:'Example'},example:[{key:'bad',value:'Line one\nline two'},{key:'good',value:'Better'}]}];
 const box=document.createElement('div');document.body.append(box);
 const draw=()=>{box.innerHTML='<section data-part><p class="label">Title</p><textarea data-item="0" data-word="0"></textarea></section><section data-part><p class="label">Body</p><div data-paragraph data-item="1"></div></section><section data-part><label>Weak prompt</label><textarea data-item="2" data-word="0"></textarea><label>Improved prompt</label><textarea data-item="2" data-word="1"></textarea></section><div class="save-row"></div>';
  const t=box.querySelectorAll('textarea');t[0].value='Old title';t[1].value='Line one\nline two';t[2].value='Better';
  window.AIWiseParagraph.mount(box.querySelector('[data-paragraph]'),items[1]);window.AIWiseDock.mount(box);};
 // linkedom has no defaultView of its own with a clipboard.
 const view={navigator:{clipboard:{writeText:async t=>{if(!clipboard)throw Error('denied');copied.push(t);}}},Event:dom.Event};
 Object.defineProperty(document,'defaultView',{value:view,configurable:true});
 const state={box,chapter:'c3',language:'en',model:{}};
 const window={open:url=>{const tab={opener:{}};opened.push({url,tab});return tab;},AIWiseKeys:{canType:()=>!locked},
  AIWiseLab:{state,bachelor:()=>({id:'psychology',name:'Psychology'}),G:{PAGES:{c3:{label:'C3'}}},clip:v=>v,on(){},
   hub:{items:()=>items,wholeOf:()=>({role:'Block',name:'Asking',section:{title:'Building your prompt'}}),originalWords:i=>i.example?i.example.map(f=>f.value):i.values.map(v=>v.trim())}}};
 box.addEventListener('input',e=>{const item=items[e.target.dataset.item];
  if(e.target.hasAttribute('data-paragraph'))item.words=window.AIWiseParagraph.read(e.target);
  else{item.words??=window.AIWiseLab.hub.originalWords(item);item.words[e.target.dataset.word]=e.target.value;}saved.push(item.id);});
 const sandbox={window,document};
 vm.runInNewContext(source('paragraph.js'),sandbox);vm.runInNewContext(source('ai-dock.js'),sandbox);draw();
 const press=name=>box.querySelector('[data-ai='+name+']').onclick(),dialog=()=>document.querySelector('#ai-dialog');
 const paste=text=>{press('paste');const a=dialog().querySelector('textarea');a.value=text;a.oninput();return dialog().querySelector('[data-note]').textContent;};
 return{window,document,box,items,state,copied,opened,saved,press,dialog,paste,draw,use:()=>dialog().querySelector('[data-use]')};
}
const answer=(code,lines)=>['AI-WISE BLOCK '+code,...lines,'[[end]]'].join('\n');
const now=['[[1]] Old title','[[2.1]] Ask','[[2.2]] one question','[[2.3]] , then check it.','[[3]] Line one\nline two','[[4]] Better'];
async function asked(options){const f=fixture(options);await f.press('copy');f.code=f.copied[0]?.match(/AI-WISE BLOCK ([a-z0-9-]+)/)[1];return f;}
const change=(...lines)=>now.map(line=>lines.find(l=>l.split(' ')[0]===line.split(' ')[0])||line);

test('the question holds every field, its meaning and an open request; ChatGPT opens only when asked for',async()=>{
 const f=await asked();assert.equal(f.opened.length,0);
 for(const line of now)assert.ok(f.copied[0].includes(line),line);
 assert.match(f.copied[0],/- 2\.1, 2\.2 \(bold\), 2\.3: one Body, cut into pieces/);assert.match(f.copied[0],/- 3: Weak prompt\n- 4: Improved prompt/);
 assert.match(f.copied[0],/Where: C3 · Building your prompt · Asking\nLanguage: English/);assert.ok(f.copied[0].endsWith('My request: '));
 await f.press('ask');assert.equal(f.opened[0].url,'https://chatgpt.com/');assert.equal(f.opened[0].tab.opener,null);
});
test('a refused clipboard shows the text for copying by hand and opens nothing',async()=>{
 const f=fixture({clipboard:false});await f.press('ask');assert.equal(f.opened.length,0);
 assert.ok(f.dialog().open);assert.match(f.dialog().querySelector('textarea').value,/My request: $/);
});
test('an answer is compared first and changes only what differs',async()=>{
 const f=await asked();f.paste('Sure!\n```\n'+answer(f.code,change('[[1]] New <b>title</b>','[[2.2]] a single question'))+'\n```\nHope this helps.');
 assert.deepEqual(f.saved,[]);assert.equal(f.dialog().querySelectorAll('section').length,2);assert.equal(f.dialog().querySelector('section b'),null);
 assert.match(f.dialog().textContent,/Ask a single question, then check it\./);
 f.use().onclick();assert.deepEqual(f.saved,['t','b']);assert.equal(f.dialog().open,false);
 assert.deepEqual([...f.items[0].words],['New <b>title</b>']);assert.deepEqual([...f.items[1].words],['Ask','a single question',', then check it.']);assert.equal(f.items[2].words,undefined);
});
test('the unchanged answer, lines in examples and an emptied piece are handled',async()=>{
 const f=await asked();assert.match(f.paste(answer(f.code,now)),/same as the present/);assert.ok(f.use().disabled);
 f.paste(answer(f.code,change('[[2.2]]','[[2.3]] and check it.','[[3]] One\n\nTwo')));f.use().onclick();
 assert.equal(f.items[2].words[0],'One\n\nTwo');assert.equal(f.items[1].words[1],'');
});
test('words moved across a cut without a space are not joined; a word the page splits itself stays joined',async()=>{
 const f=await asked();f.paste(answer(f.code,change('[[2.3]] and check it.')));assert.match(f.dialog().textContent,/one question and check it\./);
 f.use().onclick();assert.equal(f.items[1].words[2],' and check it.');
 const {propose}=f.window.AIWiseDock,pieces=['Pre','fix'].map((raw,i)=>({id:'1.'+(i+1),raw,text:raw,gap:''}));
 assert.equal(propose({pieces},{'1.1':'Suf','1.2':'fix'}).next,'Suffix');
});
test('damaged, incomplete and foreign answers are refused with a reason and nothing is put in',async()=>{
 const f=await asked();
 for(const [text,reason] of [['Hello',/BLOCK …” is missing/],[answer('c3-nl-abc',now),/another block/],[answer(f.code,now).replace('[[end]]',''),/cut off/],[answer(f.code,now.slice(1)),/Missing: \[\[1\]\]/],
  [answer(f.code,[...now,'[[9]] x']),/does not exist/],[answer(f.code,[...now,now[0]]),/twice/],[answer(f.code,change('[[1]]')),/title at \[\[1\]\] empty/],[answer(f.code,change('[[2.1]]','[[2.2]]','[[2.3]]')),/body at \[\[2\.1\]\] empty/],[f.copied[0],/contains the question/]]){
  assert.match(f.paste(text),reason);assert.ok(f.use().disabled);}
 assert.deepEqual(f.saved,[]);
});
test('of several versions the last is shown, and says so',async()=>{
 const f=await asked();assert.match(f.paste(answer(f.code,change('[[1]] First'))+'\n'+answer(f.code,change('[[1]] Second'))),/more than one version/);
 assert.match(f.dialog().textContent,/Second/);assert.doesNotMatch(f.dialog().querySelector('[data-changes]').textContent,/First/);
});
test('without the editing key, or after the block changed, nothing is put in',async()=>{
 const locked=await asked({locked:true});locked.paste(answer(locked.code,change('[[1]] New')));locked.use().onclick();assert.deepEqual(locked.saved,[]);assert.match(locked.dialog().textContent,/cannot edit this block/);
 const f=await asked();f.paste(answer(f.code,change('[[1]] New')));f.box.querySelector('textarea').value='Typed meanwhile';f.use().onclick();assert.deepEqual(f.saved,[]);assert.match(f.dialog().textContent,/changed in the meantime/);
});
test('the code follows the language and, for bachelor wording, the bachelor',async()=>{
 const f=await asked({scope:'bachelor'});assert.match(f.copied[0],/every bachelor; the example or bachelor part only to Psychology/);
 f.window.AIWiseLab.bachelor=()=>({id:'dpas',name:'DPAS'});assert.match(f.paste(answer(f.code,now)),/another block/);
 const g=await asked();g.state.language='nl';assert.match(g.paste(answer(g.code,now)),/another block/);
});
test('the editor loads the dock after the popup, and the popup works without it',()=>{
 const html=source('editor.html');assert.ok(html.indexOf('popup-save.js')<html.indexOf('ai-dock.js'));assert.match(source('popup-save.js'),/AIWiseDock\?\.mount/);
 const guide=fs.readFileSync(path.join(dir,'../docs/ai-guide.md'),'utf8');for(const mark of ['AI-WISE BLOCK','[[end]]','Ask ChatGPT','Paste answer'])assert.ok(guide.includes(mark),mark);
});
