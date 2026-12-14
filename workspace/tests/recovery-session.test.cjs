const {test}=require('node:test'),assert=require('node:assert/strict');
const {decode,resetChapter}=require('../recovery-session.js');
const fixture=()=>({version:1,base:{},session:{chapter:'c2',course:'psychology.aws1',language:'en',made:0,options:[],visits:[['en',{ops:[],scopes:[],bookmarks:[]}]]}});
test('recovery format accepts both languages and inline edits',()=>{const d=fixture();d.session.visits[0][1].ops.push({type:'inline',chapter:'c2',targets:['c2.block-19#title'],places:{},run:0,how:'emphasis',parts:['a','b','c']});d.session.visits.push(['nl',{ops:[],scopes:[],bookmarks:[]}]);assert.equal(decode(JSON.stringify(d)).session.visits.length,2);});
test('unreadable, future-version and incomplete recovery copies are rejected without mutation',()=>{for(const raw of ['{bad',JSON.stringify({...fixture(),version:2}),JSON.stringify({...fixture(),session:{}}),'x'.repeat(4*1024*1024+1)])assert.throws(()=>decode(raw));});
test('invalid operation and duplicate language visits cannot be replayed',()=>{const d=fixture();d.session.visits[0][1].ops=[{type:'script',chapter:'c2',targets:[],places:{}}];assert.throws(()=>decode(JSON.stringify(d)));d.session.visits[0][1].ops=[];d.session.visits.push(d.session.visits[0]);assert.throws(()=>decode(JSON.stringify(d)));});

test('imported links and option identifiers cannot inject executable markup',()=>{const d=fixture();d.session.visits[0][1].ops=[{type:'inline',chapter:'c2',targets:['title'],places:{},run:0,how:'link',parts:['','click',''],href:'javascript:alert(1)'}];assert.throws(()=>decode(JSON.stringify(d)));});

test('chapter reset keeps other chapters, languages, Bachelor edits, bookmarks and base checks',()=>{
 const data=fixture(),en=data.session.visits[0][1];
 const edit=(chapter,who)=>({type:'words',chapter,who,targets:['title'],places:{},words:['edit']});
 en.ops=[edit('c2',''),edit('c2','psychology'),edit('c2','dpas'),edit('c3','')];
 en.scopes=['c2||a','c2|psychology|b','c2|dpas|c','c3||d'].map(k=>[k,true]);
 en.bookmarks=[{chapter:'c2'}];
 data.session.visits.push(['nl',structuredClone(en)]);
 data.session.options=['c2|en|a','c2|nl|a','c3|en|a'].map(k=>[k,{letters:[],refs:[],titles:[],options:[{id:1,ops:[]}],star:1}]);
 data.base={'en|psychology.aws1|c2':'old','nl|psychology.aws1|c2':'other','en|psychology.aws1|c3':'third'};
 const before=structuredClone(data);
 resetChapter(data,{...data.session,bachelor:'psychology'});
 assert.deepEqual(en.ops,before.session.visits[0][1].ops.slice(2));
 assert.deepEqual(en.scopes,before.session.visits[0][1].scopes.slice(2));
 assert.deepEqual(en.bookmarks,before.session.visits[0][1].bookmarks);
 assert.deepEqual(data.session.visits[1],before.session.visits[1]);
 assert.deepEqual(data.session.options,before.session.options.slice(1));
 assert.deepEqual(data.base,{'nl|psychology.aws1|c2':'other','en|psychology.aws1|c3':'third'});
 decode(JSON.stringify(data));
});
