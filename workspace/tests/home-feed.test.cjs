const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
// Without the feed element the script only publishes its pure functions.
const window={};
vm.runInNewContext(read('home-feed.js'),{window,document:{getElementById:()=>null},Intl,URLSearchParams,Date,Promise,setTimeout});
const feed=window.AIWiseHomeFeed;
// Values made inside the script's own context are copied out before they are compared.
const plain=value=>JSON.parse(JSON.stringify(value));
const marked=(before,after)=>plain(feed.compare(before,after)).filter(part=>part[1]).map(part=>part[0]);

test('only the words that changed are marked, and the new wording is kept whole',()=>{
 assert.deepEqual(marked('List the visitor counts in each excerpt.','List the visitor counts in each excerpt and quote the corresponding sentence.'),[' and quote the corresponding sentence']);
 assert.deepEqual(marked('I reject an opening that sounds too strong.','I reject an opening that overstates the result.'),['overstates the result']);
 assert.deepEqual(marked('WAT JE EIGENLIJK DENKT','Een motivatiebrief schrijven'),['Een motivatiebrief schrijven']);
 assert.deepEqual(marked('Same text.','Same text.'),[]);
 assert.deepEqual(marked('één twee','één drie'),['drie'],'letters with accents stay inside their word');
 for(const [before,after] of [['a b c','a x c'],['','new text'],['old','']]) assert.equal(feed.compare(before,after).map(part=>part[0]).join(''),after);
});

test('each saved variation appears once, newest first, under the name of who saved it',()=>{
 const shared={item_key:'c2.block-3#Text 1',scope:'common',star:'o2',options:[{id:'o1',words:['first'],actor:'a',saved_at:'2026-12-18T09:00:00Z'},{id:'o2',words:['second'],actor:'b',saved_at:'2026-12-19T09:00:00Z'}]};
 const own={item_key:'c2.sat_example_title',scope:'dpas',star:null,options:[{id:'o3',words:['third'],actor:'gone',saved_at:'2026-12-20T09:00:00Z'}]};
 const pages=[{request:{chapter:'c2',locale:'nl',scope:'psychology'},rows:[shared]},{request:{chapter:'c2',locale:'nl',scope:'dpas'},rows:[shared,own]},{request:{chapter:'c3',locale:'en',scope:'dpas'},rows:null}];
 const list=plain(feed.entries(pages,[{id:'a',name:'Ann'},{id:'b',name:'Ben'}]));
 assert.deepEqual(list.map(entry=>[entry.id,entry.by,entry.scope,entry.chapter,entry.locale,entry.starred]),
  [['o3','Team member','dpas','c2','nl',false],['o2','Ben','common','c2','nl',true],['o1','Ann','common','c2','nl',false]]);
 assert.equal(list[0].key,'c2.sat_example_title');
});

test('every page of every bachelor is asked for once; Home only in English',()=>{
 const asked=plain(feed.requests(['psychology','dpas'])).map(r=>[r.chapter,r.locale,r.scope].join('/'));
 assert.equal(new Set(asked).size,asked.length);
 assert.deepEqual(asked.filter(a=>a.startsWith('home')),['home/en/common']);
 assert.deepEqual(asked.filter(a=>a.startsWith('c1')),['c1/en/common','c1/nl/common']);
 assert.equal(asked.filter(a=>/^c[23]/.test(a)).length,8);
});

test('times are shown in Netherlands time',()=>{
 const now=new Date('2026-12-20T13:00:00Z');
 assert.equal(feed.when('2026-12-20T09:18:00Z',now),'Today 10:18');
 assert.equal(feed.when('2026-12-19T23:30:00Z',now),'Today 00:30');
 assert.equal(feed.when('2026-12-19T15:40:00Z',now),'Yesterday 16:40');
 assert.equal(feed.when('2026-12-15T13:07:00Z',now),'15 Dec 14:07');
 assert.equal(feed.when('not a date',now),'');
});

test('the home screen carries the editor link, share links and the feed, and the history pages stay reachable',()=>{
 const html=read('index.html'), home=html.slice(html.indexOf('<section id="home"'),html.indexOf('<section id="room"'));
 for(const part of ['class="home-open" href="editor.html?mode=edit"','id="home-feed-filter"','class="feed-filter-panel"','data-share-open','<dialog id="share-dialog"','class="share-links"','id="home-feed"']) assert.ok(home.includes(part),part);
 for(const gone of ['dash-hero','dash-tools','dash-activity','dash-share','home-greeting','editor-art.svg']) assert.ok(!home.includes(gone),gone);
 const heading=home.slice(home.indexOf('<header class="home-heading">'),home.indexOf('</header>'));
 assert.ok(heading.includes('data-share-open')&&heading.indexOf('data-share-open')<heading.indexOf('class="home-open"'),'Share course links sits in the heading, before Open editor');
 assert.ok(heading.includes('<h1 id="home-title">AI-Wise Workspace</h1>'),'the home title is text only');
 assert.ok(html.includes('href="room-theme.css?v=1"')&&read('dashboard.css').includes('body:has(:is(#home,#room):not([hidden]))'),'every Workspace page uses the home palette');
 assert.ok(html.indexOf('lab/group-model.js')<html.indexOf('home-feed.js'),'the page model loads before the feed');
 const sidebar=read('sidebar.js');
 assert.ok(sidebar.includes('#history/all" data-area="history"') && sidebar.includes('#beta/current?publish=1"'));
});

test('the tips script runs without the tip row the home screen used to have',()=>{
 const dialog={addEventListener(){},setAttribute(){},classList:{remove(){},add(){}},close(){},open:false};
 const context={window:{addEventListener(){},AIWiseMotion:{cancel(){}}},matchMedia:()=>({matches:false,addEventListener(){}}),
  document:{querySelector:()=>null,getElementById:()=>null,createElement:()=>dialog,body:{appendChild(){}},addEventListener(){},hidden:false},
  localStorage:{getItem:()=>null},setTimeout,clearTimeout,queueMicrotask};
 context.window.AIWiseCourseRegistry={bachelors:()=>[]};context.window.AIWiseLanguage={draftKey:()=>'k',name:()=>'English'};
 vm.runInNewContext(read('overview.js'),context);
 context.window.AIWiseOverview.setHome(true);
 context.window.AIWiseOverview.setHome(false);
});

test('the share links open in a popup that Close, or a click beside it, closes',()=>{
 const heard={}, on=(name,store)=>({addEventListener:(type,run)=>{store[name+'.'+type]=run;}});
 const dialog={open:false,showModal(){this.open=true;},close(){this.open=false;},...on('dialog',heard),querySelector:()=>on('close',heard)};
 const document={querySelectorAll:()=>[],getElementById:id=>id==='share-dialog'?dialog:null,querySelector:()=>on('opener',heard)};
 vm.runInNewContext(read('share-links.js'),{document,window:{AIWiseCourseRegistry:{ready:new Promise(()=>{})}}});
 heard['opener.click']();assert.equal(dialog.open,true);
 heard['dialog.click']({target:{}});assert.equal(dialog.open,true,'a click inside keeps it open');
 heard['dialog.click']({target:dialog});assert.equal(dialog.open,false);
 heard['opener.click']();heard['close.click']();assert.equal(dialog.open,false);
});

test('no guide opens by itself on the home screen; the first welcome waits for the next area',async()=>{
 const {parseHTML}=require(process.env.LINKEDOM_MODULE||'linkedom'), settle=()=>new Promise(r=>setTimeout(r,0));
 const dom=parseHTML('<html><body><section id="home"><header class="home-heading"><h1>AI-Wise Workspace</h1></header></section><main id="room" hidden><div class="room-heading"><h1>Courses</h1></div></main></body></html>'),{document}=dom;
 dom.HTMLElement.prototype.showModal=function(){this.setAttribute('open','');};dom.HTMLElement.prototype.close=function(){this.removeAttribute('open');};
 const state={status:'member',role:'admin',user:{id:'one'}}, store=new Map(), events={}, location={pathname:'/workspace/',hash:'#home'};
 const window={AIWiseAuth:{snapshot:()=>state,subscribe:fn=>fn(state)},addEventListener:(name,fn)=>events[name]=fn};
 require('./registry.cjs')(window);
 const sandbox={window,document,location,localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)},MutationObserver:class{observe(){}},queueMicrotask,matchMedia:()=>({matches:true})};
 for(const file of ['tutorial-content.js','tutorials.js']) vm.runInNewContext(read(file),sandbox);
 await settle();
 assert.equal(document.querySelector('.aw-guide'),null,'nothing opens on the home screen');
 assert.equal(store.size,0,'and nothing is marked as seen');
 document.getElementById('home').setAttribute('hidden','');document.getElementById('room').removeAttribute('hidden');
 location.hash='#courses';events.hashchange();await settle();
 assert.match(document.querySelector('.aw-guide-count').textContent,/Welcome to your workspace/);
 assert.doesNotMatch(document.querySelector('.aw-guide').textContent,/dashboard/i);
 document.querySelector('.aw-guide-skip').click();
 document.getElementById('room').setAttribute('hidden','');document.getElementById('home').removeAttribute('hidden');
 location.hash='#home';events.hashchange();await settle();
 assert.equal(document.querySelector('.aw-guide'),null,'coming back to the home screen opens nothing');
});

test('the assistants\' notes come from the Log, newest first, as plain sentences',()=>{
 const sample=['## Log','','- **2026-12-17** (Codex) Prepared [direct approval](workspace-rebuild.md#direct-approval) and restricted `old` calls. Owner SQL pending.','',
  '- 2026-12-16 (Claude) Add a section on the home page makes a title and a paragraph','  instead of copying the section chosen. See [Workspace rebuild](workspace-rebuild.md).','',
  '- **2026-12-11** (Codex, owner-authorised rebuild) Preserved the old page. '+'A second sentence'+' that goes on and on'.repeat(12)+'.','- 2026-10-06 — Added fixed-course share links.','- A line with no date','','Not part of an entry.',
  '- **2026-12-17** (Claude) Later the same day.'].join('\n');
 assert.deepEqual(plain(feed.notes(sample)).map(note=>[note.day,note.by,note.text]),[
  ['2026-12-17','Claude','Later the same day.'],
  ['2026-12-17','Codex','Prepared direct approval and restricted old calls. Owner SQL pending.'],
  ['2026-12-16','Claude','Add a section on the home page makes a title and a paragraph instead of copying the section chosen.'],
  ['2026-12-11','Codex','Preserved the old page.']]);
 // The record the page reads: both assistants are there and nothing is left of the Markdown.
 const real=plain(feed.notes(fs.readFileSync(path.join(__dirname,'../../docs/course-structure.md'),'utf8')));
 assert.ok(real.length>100);
 for(const name of ['Claude','Codex']) assert.ok(real.filter(note=>note.by===name).length>30,name);
 for(const note of real) {assert.doesNotMatch(note.text,/\]\(|`/,note.text);assert.ok(note.text.length<=400,note.text);}
 assert.ok(real.every((note,i)=>!i || real[i-1].day>=note.day));
});

test('the filter includes the member directory, past contributors and both assistants',()=>{
 const list=[{actor:'b',by:'Ben'},{actor:'a',by:'Ann'},{actor:'b',by:'Ben'},{actor:'',by:'Team member'}];
 assert.deepEqual(plain(feed.choices(list)),{members:[{id:'a',name:'Ann'},{id:'b',name:'Ben'}],agents:['Claude','Codex']});
 assert.deepEqual(plain(feed.choices([])),{members:[],agents:['Claude','Codex']});
 const now=new Date('2026-12-20T13:00:00Z');
 assert.deepEqual(['2026-12-20','2026-12-19','2026-12-17','2025-11-04'].map(value=>feed.dayLabel(value,now)),['Today','Yesterday','17 Dec','4 Nov 2025']);
});

test('AI updates mixed into the feed go by day, after that day\'s saves',()=>{
 const saves=[{id:'s1',at:'2026-12-20T09:00:00Z'},{id:'s2',at:'2026-12-17T22:30:00Z'},{id:'s3',at:'2026-12-14T08:00:00Z'}];
 const notes=[{id:'n1',day:'2026-12-20'},{id:'n2',day:'2026-12-17'},{id:'n3',day:'2026-12-17'},{id:'n4',day:'2026-12-16'}];
 assert.deepEqual(plain(feed.mix(saves,notes)).map(row=>row.id),['s1','n1','s2','n2','n3','n4','s3']);
 assert.deepEqual(plain(feed.mix(saves,[])).map(row=>row.id),['s1','s2','s3']);
 assert.deepEqual(plain(feed.mix([],notes)).map(row=>row.id),['n1','n2','n3','n4']);
});

test('people who have never saved are selectable, with one option per id',()=>{
 const people=[{id:'a',name:'Anne'},{id:'b',name:'Ben'}];
 const saved=[{actor:'a',by:'old name'},{actor:'c',by:'Cal'}];
 assert.deepEqual(plain(feed.choices(saved,people).members),[...people,{id:'c',name:'Cal'}]);
 assert.deepEqual(plain(feed.choices([],people).members),people);
});

test('one card per Amsterdam calendar day after AI selection, including clock changes',()=>{
 const log=feed.notes('- **2026-03-29** (Claude) One.\n- **2026-03-29** (Codex) Two.\n- **2026-03-28** (Claude) Three.');
 const cards=feed.daily(log);
 assert.deepEqual(plain(cards.map(c=>c.items.map(n=>n.text))),[['Two.','One.'],['Three.']]);
 assert.equal(feed.daily(log.filter(n=>n.by==='Codex')).length,1);
 assert.equal(feed.dayLabel('2026-03-29',new Date('2026-03-29T22:15:00Z')),'Yesterday');
 assert.equal(feed.dayLabel('2026-10-24',new Date('2026-10-25T22:45:00Z')),'Yesterday');
 assert.deepEqual(plain(feed.mix([{id:'x',at:'2026-03-28T23:10:00Z'}],cards)).map(x=>x.day||x.id),['x','2026-03-29','2026-03-28']);
});

test('My page is detached from both entries while Account stays reachable',()=>{
 for(const file of ['index.html','course-profiler/index.html']){
  assert.doesNotMatch(read(file),/my-page\.(css|js)/);
  assert.match(read(file),/auth-ui\.js/);
 }
 assert.doesNotMatch(read('auth-ui.js'),/AIWiseMyPage|My page/);
});
