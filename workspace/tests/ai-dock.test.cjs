/* The exchange format and the way an answer reaches the popup's fields. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {parseHTML}=require(process.env.LINKEDOM_MODULE||'linkedom'),dir=path.join(__dirname,'..');
const source=name=>fs.readFileSync(path.join(dir,name),'utf8');
const settle=()=>new Promise(r=>setTimeout(r,0));

// One block: a title, a sentence with a bold piece (the page has a space before it, none after it), and an example pair.
function fixture({locked=false,clipboard=true,scope='common',files={},status=200,options=[]}={}){
 const dom=parseHTML('<html><body><button id="ai-fill"></button></body></html>'),{document}=dom,copied=[],opened=[],saved=[];
 dom.HTMLElement.prototype.showModal=function(){this.open=true;};dom.HTMLElement.prototype.close=function(){this.open=false;};
 dom.HTMLElement.prototype.select??=function(){};dom.HTMLElement.prototype.focus??=function(){};
 const page=document.createElement('div');page.innerHTML='<h3>Old title</h3><p>Ask <b>one question</b>, then check it.</p>';document.body.append(page);
 const [title,p]=page.children,bold=p.children[0];
 const live=(id,name,nodes)=>({id,scope:'common',kind:{name},live:nodes,values:nodes.map(n=>n.nodeValue)});
 const items=[live('t','Title',[title.firstChild]),live('b','Body',[p.firstChild,bold.firstChild,p.lastChild]),
  {id:'c3.example',scope,kind:{name:'Example'},example:[{key:'bad',value:'Line one\nline two'},{key:'good',value:'Better'}]}];
 items.forEach((item,i)=>{item.index=i;});
 const block={role:'Block',name:'Asking',section:{title:'Building your prompt'}};
 const box=document.createElement('div');document.body.append(box);
 const draw=()=>{box.innerHTML='<section data-part><p class="label">Title</p><textarea data-item="0" data-word="0"></textarea></section><section data-part><p class="label">Body</p><div data-paragraph data-item="1"></div></section><section data-part><label>Weak prompt</label><textarea data-item="2" data-word="0"></textarea><label>Improved prompt</label><textarea data-item="2" data-word="1"></textarea></section><div class="save-row"></div>';
  const t=box.querySelectorAll('textarea');t[0].value='Old title';t[1].value='Line one\nline two';t[2].value='Better';
  window.AIWiseParagraph.mount(box.querySelector('[data-paragraph]'),items[1]);window.AIWiseDock.mount(box);};
 // linkedom has no defaultView of its own with a clipboard.
 const view={navigator:{clipboard:{writeText:async t=>{if(!clipboard)throw Error('denied');copied.push(t);}}},Event:dom.Event};
 Object.defineProperty(document,'defaultView',{value:view,configurable:true});
 const state={box,chapter:'c3',language:'en',mode:'read',model:{}},lock={on:locked},asked=[];
 const window={open:url=>{const tab={opener:{}};opened.push({url,tab});return tab;},AIWiseKeys:{canType:()=>!lock.on},AIWiseWording:{cards:()=>[{item:items[0],row:{options:options.map(words=>({words}))}}]},
  AIWiseLab:{state,setMode:mode=>{state.mode=mode;},go:place=>{state.picked=items.find(i=>i.id===place.item);state.editing=place.edit;draw();},bachelor:()=>({id:'psychology',name:'Psychology'}),G:{PAGES:{c3:{label:'C3'}}},clip:v=>v,on(){},
   hub:{items:()=>items,picked:()=>state.picked,partsOf:()=>items,wholeOf:()=>block,originalWords:i=>i.example?i.example.map(f=>f.value):i.values.map(v=>v.trim())}}};
 box.addEventListener('input',e=>{const item=items[e.target.dataset.item];
  if(e.target.hasAttribute('data-paragraph'))item.words=window.AIWiseParagraph.read(e.target);
  else{item.words??=window.AIWiseLab.hub.originalWords(item);item.words[e.target.dataset.word]=e.target.value;}saved.push(item.id);});
 const fetch=async(url,{headers}={})=>{asked.push(url);const path=url.match(/(?:contents|ai-fill)\/([^?]+)/)[1],direct=url.includes('api.github.com');return {ok:path in files&&(status===200||!direct),status:direct&&status!==200?status:path in files?200:404,text:async()=>files[path]};};
 const sandbox={window,document,fetch,AbortSignal,setTimeout:(fn,ms)=>setTimeout(fn,Math.min(ms,1))};
 vm.runInNewContext(source('paragraph.js'),sandbox);vm.runInNewContext(source('ai-dock.js'),sandbox);draw();
 const press=name=>box.querySelector('[data-ai='+name+']').onclick(),dialog=()=>document.querySelector('#ai-dialog');
 const paste=text=>{press('paste');const a=dialog().querySelector('textarea');a.value=text;a.oninput();return dialog().querySelector('[data-note]').textContent;};
 const type=(i,value)=>{const field=box.querySelectorAll('textarea')[i];field.value=value;field.dispatchEvent(new dom.Event('input',{bubbles:true}));};
 const load=async()=>{document.querySelector('#ai-fill').click();for(let i=0;i<5;i++)await settle();return dialog()?.querySelector('[data-note]').textContent;};
 return{window,document,lock,asked,type,load,files,box,items,state,copied,opened,saved,press,dialog,paste,draw,use:()=>dialog().querySelector('[data-use]')};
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
 const f=await asked();f.paste(answer(f.code,change('[[1]] New')));f.type(0,'Typed meanwhile');f.saved.length=0;f.use().onclick();assert.deepEqual(f.saved,[]);assert.match(f.dialog().textContent,/changed in the meantime/);
});
test('the code follows the language and, for bachelor wording, the bachelor',async()=>{
 const f=await asked({scope:'bachelor'});assert.match(f.copied[0],/every bachelor; the example or bachelor part only to Psychology/);
 f.window.AIWiseLab.bachelor=()=>({id:'dpas',name:'DPAS'});assert.match(f.paste(answer(f.code,now)),/another block/);
 const g=await asked();g.state.language='nl';assert.match(g.paste(answer(g.code,now)),/another block/);
});
// The files on GitHub: wording every bachelor shares, as the page was and as the AI left it.
async function onGitHub(change=text=>text,options={}){
 const files={},f=fixture({scope:'bachelor',files,...options});files['original/c3-en.txt']=f.window.AIWiseDock.fillFile();files['c3-en.txt']=change(files['original/c3-en.txt']);f.state.editing=false;return f;}
test('the file holds the shared wording with its meaning, and an untouched file asks for nothing',async()=>{
 const f=await onGitHub(),text=f.files['c3-en.txt'];
 assert.match(text,/# C3 · Building your prompt · Asking\n# 1: Title; 2\.1, 2\.2 \(bold\), 2\.3: one Body.*\nAI-WISE BLOCK c3-en-\w+\n\[\[1\]\] Old title\n\[\[2\.1\]\] Ask\n/);
 assert.doesNotMatch(text,/Line one/);assert.match(await f.load(),/No new wording/);assert.equal(f.dialog().querySelectorAll('section').length,0);
});
test('a filled block is compared, opened and typed in; only changed parts are touched',async()=>{
 const f=await onGitHub(t=>t.replace('[[1]] Old title','[[1]] Clear <i>title</i>'));assert.match(await f.load(),/^1 block has new wording/);
 assert.equal(f.dialog().querySelector('section i'),null);assert.deepEqual(f.saved,[]);
 f.dialog().querySelector('[data-fill]').onclick();for(let i=0;i<5;i++)await settle();
 assert.equal(f.state.mode,'edit');assert.deepEqual(f.saved,['t']);assert.equal(f.items[0].words[0],'Clear <i>title</i>');assert.match(f.box.querySelector('.ai-row p').textContent,/1 part filled in from GitHub/);
});
test('a line the AI left alone never puts back older wording; a changed line on newer wording is marked',async()=>{
 const f=await onGitHub(t=>t.replace('one question','a single question'));f.items[0].words=['Newer title'];await f.load();
 const shown=f.dialog().querySelector('[data-changes]').textContent;assert.match(shown,/a single question/);assert.doesNotMatch(shown,/title/);assert.doesNotMatch(shown,/has changed since/);
 const g=await onGitHub(t=>t.replace('Old title','AI title'));g.items[0].words=['Newer title'];await g.load();assert.match(g.dialog().textContent,/has changed since the file was made.*Newer title.*AI title/s);
});
test('wording already saved as a variation is not offered again',async()=>{
 const f=await onGitHub(t=>t.replace('Old title','AI title'),{options:[['AI title']]});assert.match(await f.load(),/No new wording.*1 part is already saved/);
});
test('damaged blocks are named while the others stay usable; unknown and double blocks are reported',async()=>{
 const f=await onGitHub(t=>t.replace('[[1]] Old title\n',''));await f.load();assert.match(f.dialog().querySelector('section').textContent,/Missing: \[\[1\]\]/);assert.equal(f.dialog().querySelector('[data-fill]'),null);
 const g=await onGitHub(t=>t+'\nAI-WISE BLOCK c3-en-old\n[[1]] x\n[[end]]\n');assert.match(await g.load(),/1 changed block no longer matches/);
 const h=await onGitHub(t=>t+t);assert.match(await h.load(),/twice/);
});
test('a missing file, a busy GitHub and an open block are explained',async()=>{
 const f=await onGitHub();delete f.files['c3-en.txt'];assert.match(await f.load(),/no file for this page/);assert.equal(f.asked.length,2);
 const g=await onGitHub(t=>t.replace('Old title','AI title'),{status:403});assert.match(await g.load(),/1 block has new wording.*minutes old/);assert.ok(g.asked.some(url=>url.startsWith('https://raw.githubusercontent.com/AIWise-EUR/AIWiseModule_Beta/ai-fill/c3-en.txt')));
 const h=await onGitHub();h.state.editing=true;await h.load();assert.match(h.dialog().textContent,/Finish the block/);assert.equal(h.asked.length,0);
});
test('without the editing key a loaded block is opened but not filled',async()=>{
 const f=await onGitHub(t=>t.replace('Old title','AI title'),{locked:true});await f.load();f.dialog().querySelector('[data-fill]').onclick();await new Promise(r=>setTimeout(r,300));
 assert.deepEqual(f.saved,[]);assert.match(f.box.querySelector('.ai-row p').textContent,/cannot edit this block/);
});
test('the editor loads the dock after the popup, and the popup works without it',()=>{
 const html=source('editor.html');assert.ok(html.indexOf('popup-save.js')<html.indexOf('ai-dock.js'));assert.match(source('popup-save.js'),/AIWiseDock\?\.mount/);assert.match(html,/id="ai-fill"/);
 const guide=fs.readFileSync(path.join(dir,'../docs/ai-guide.md'),'utf8');for(const mark of ['AI-WISE BLOCK','[[end]]','Ask ChatGPT','Paste answer'])assert.ok(guide.includes(mark),mark);
});
