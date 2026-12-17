// Exercise the real save dialog and its RPC boundary with no live account.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {parseHTML}=require(process.env.LINKEDOM_MODULE||'linkedom');
const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'../wording-options.js'),'utf8');

function fixture(){
  const {document,window:dom}=parseHTML('<html><body data-recovery-ready><div id="lab-frame"></div><p id="wording-status"></p><button id="wording-reload"></button><dialog id="wording-dialog"></dialog></body></html>');
  const dialog=document.querySelector('dialog'), get=s=>dialog.querySelector(s);
  dialog.showModal=()=>{dialog.open=true;};
  dialog.close=()=>{dialog.open=false;dialog.dispatchEvent(new dom.Event('close'));};
  const items=['title','body'].map(id=>({id,live:[1],kind:{name:id},words:[id+' – café & <text>'],values:['original']}));
  const state={model:{},chapter:'c2',language:'en',editing:true};
  const calls=[],discarded=[],events={};
  const lab={state,on:(name,fn)=>events[name]=fn,hub:{picked:()=>items[0],wholeOf:()=>1,reload:()=>events.page()}};
  const server={save:async()=>({data:{options:[]}})};
  const window={
    AIWiseLab:lab,
    AIWiseKeys:{enter(){},access:()=>({lease:'mine'}),recovered:()=>false,discard:i=>discarded.push(i.id)},
    AIWiseBackend:{getClient:async()=>({rpc:(name,{p_request:r})=>({abortSignal:async()=>{
      assert.equal(name,'workspace_wording');
      if(r.action==='load')return {data:{version:0,options:[]}};
      calls.push(r);
      return server.save(r);
    }})})}
  };
  require('node:vm').runInNewContext(source,{window,document,crypto,TextEncoder,AbortController,setTimeout,clearTimeout});
  window.AIWiseWording.start();
  return {state,dialog,get,calls,discarded,server,open:()=>window.AIWiseWording.saveParts(items),
    click:name=>get('[data-'+name+']').click(),status:()=>document.querySelector('#wording-status').textContent};
}

async function until(ready){
  for(let n=0;n<100;n++){
    if(ready())return;
    await new Promise(resolve=>setTimeout(resolve,5));
  }
  assert.fail('Save dialog did not reach the expected state');
}

test('Two quick saves, then a failed second part: keep the body and retry only that part',async()=>{
  const f=fixture();
  await f.open();
  let release;
  f.server.save=()=>new Promise(resolve=>{release=resolve;});
  f.click('new');f.click('new');
  await until(()=>release);
  assert.equal(f.calls.length,1);
  assert.ok(f.get('[data-new]').disabled);
  assert.deepEqual(f.discarded,[]);
  release({data:{options:[]}});
  await until(()=>f.get('h2').textContent.endsWith('2 of 2')&&!f.get('[data-new]').disabled);
  f.server.save=async()=>{throw Error('Connection lost');};
  f.click('new');
  await until(()=>f.get('[data-info]').textContent.includes('Connection lost'));
  assert.deepEqual(f.discarded,['title']);
  assert.ok(f.dialog.open && f.get('[data-new]').disabled);
  assert.match(f.get('[data-local]').textContent,/body – café & <text>/);
  assert.doesNotMatch(f.status(),/Saved 2/);
  f.server.save=async()=>({data:{options:[]}});
  f.click('refresh');
  await until(()=>!f.get('[data-new]').disabled);
  assert.equal(f.calls.length,2,'refresh does not submit');
  f.click('new');
  await until(()=>!f.dialog.open);
  assert.deepEqual(f.calls.map(r=>[r.action,r.item_key,r.words[0]]),[
    ['save','title','title – café & <text>'],['save','body','body – café & <text>'],['save','body','body – café & <text>']]);
  assert.deepEqual(f.discarded,['title','body']);
  assert.match(f.status(),/Saved 2 of 2/);
});

test('Late confirmation after switching languages cannot clear the active edit',async()=>{
  const f=fixture();
  await f.open();
  let release;
  f.server.save=()=>new Promise(resolve=>{release=resolve;});
  f.click('new');
  await until(()=>release);
  f.state.language='nl';
  f.state.model={};
  release({data:{options:[]}});
  await until(()=>!f.get('[data-close]').disabled);
  assert.equal(f.calls[0].locale,'en');
  assert.deepEqual(f.discarded,[]);
  assert.equal(f.calls.length,1);
  assert.doesNotMatch(f.status(),/Saved/);
});
