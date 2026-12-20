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
 for(const part of ['class="home-open" href="editor.html?mode=edit"','data-share-open','<dialog id="share-dialog"','class="share-links"','id="home-feed"']) assert.ok(home.includes(part),part);
 for(const gone of ['dash-hero','dash-tools','dash-activity','dash-share','home-greeting','editor-art.svg']) assert.ok(!home.includes(gone),gone);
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
