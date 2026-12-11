const {test}=require('node:test'),assert=require('node:assert/strict');
const {decode}=require('../recovery-session.js');
const fixture=()=>({version:1,base:{},session:{chapter:'c2',course:'psychology.aws1',language:'en',made:0,options:[],visits:[['en',{ops:[],scopes:[],bookmarks:[]}]]}});
test('recovery format accepts both languages and inline edits',()=>{const d=fixture();d.session.visits[0][1].ops.push({type:'inline',chapter:'c2',targets:['c2.block-19#title'],places:{},run:0,how:'emphasis',parts:['a','b','c']});d.session.visits.push(['nl',{ops:[],scopes:[],bookmarks:[]}]);assert.equal(decode(JSON.stringify(d)).session.visits.length,2);});
test('unreadable, future-version and incomplete recovery copies are rejected without mutation',()=>{for(const raw of ['{bad',JSON.stringify({...fixture(),version:2}),JSON.stringify({...fixture(),session:{}}),'x'.repeat(4*1024*1024+1)])assert.throws(()=>decode(raw));});
test('invalid operation and duplicate language visits cannot be replayed',()=>{const d=fixture();d.session.visits[0][1].ops=[{type:'script',chapter:'c2',targets:[],places:{}}];assert.throws(()=>decode(JSON.stringify(d)));d.session.visits[0][1].ops=[];d.session.visits.push(d.session.visits[0]);assert.throws(()=>decode(JSON.stringify(d)));});

test('imported links and option identifiers cannot inject executable markup',()=>{const d=fixture();d.session.visits[0][1].ops=[{type:'inline',chapter:'c2',targets:['title'],places:{},run:0,how:'link',parts:['','click',''],href:'javascript:alert(1)'}];assert.throws(()=>decode(JSON.stringify(d)));});
