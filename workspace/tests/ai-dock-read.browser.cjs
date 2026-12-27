/* The read command of the AI Dock against the real editor in Chrome: every page, language and
   bachelor. Local files and simulated team access only; nothing is sent to Supabase.
   PLAYWRIGHT_MODULE, LINKEDOM_MODULE and CHROMIUM_PATH as in the other browser checks. */
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {read}=require('../../tools/ai-dock/page.cjs'),{rows}=require('./ai-dock-content.cjs');
const root=path.resolve(__dirname,'../..'),registry=JSON.parse(fs.readFileSync(path.join(root,'common/courses/registry.json'),'utf8'));
const TYPES={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{
 const file=path.join(root,decodeURIComponent(new URL(req.url,'http://localhost').pathname));
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||fs.statSync(file).isDirectory())return res.writeHead(404).end();
 res.setHeader('Content-Type',TYPES[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);
});
const cases=['home','c1','c2','c3'].flatMap(chapter=>['en','nl'].flatMap(language=>registry.bachelors.map(({id})=>({chapter,language,bachelor:id}))));
// What the editor itself would send for every item it can save, and the code of every block.
const inEditor=()=>{
 const {state,hub}=AIWiseLab;
 return Promise.all([...new Set(hub.items().map(hub.wholeOf))].map(async block=>{
  const found=AIWiseDock.describe(block,()=>true);if(!found)return null;
  return {code:found.code,place:found.place,parts:await Promise.all(found.parts.map(async({item,at,pieces})=>({
   at,eligible:!!AIWiseWording.eligible(item),identity:await AIWiseWording.identity(state,item),words:hub.originalWords(item),pieces:pieces.map(({id,text,look})=>({id,text,look}))})))};
 })).then(all=>all.filter(Boolean));
};
(async()=>{
 await new Promise(ready=>server.listen(0,'127.0.0.1',ready));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
 let items=0;const wrong=[];
 async function check({chapter,language,bachelor}){
  const context=await browser.newContext({viewport:{width:1440,height:1000}}),name=[chapter,language,bachelor].join(' ');
  try{
   await context.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.pathname==='/rest/v1/workspace_beta_content')return route.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},
     body:JSON.stringify(rows(url.searchParams.get('course').slice(3),url.searchParams.get('locale').slice(3)))});
    if(url.origin!==origin)return route.abort();
    if(url.pathname==='/workspace/supabase-connection.js')return route.fulfill({contentType:'text/javascript',body:`
     window.AIWiseBackend={getClient:async()=>({rpc:(name,{p_request:r}={})=>({abortSignal:async()=>({data:r?.action==='capabilities'?{keys:0,home:1}:r?.action==='page'?[]:{version:0,star:null,options:[]}})})})};`});
    // The editor keeps this function to itself; the check needs the real one.
    if(url.pathname==='/workspace/wording-options.js'){
     const source=fs.readFileSync(path.join(root,'workspace/wording-options.js'),'utf8'),mark='api.eligible=eligible;';
     assert.ok(source.includes(mark));return route.fulfill({contentType:'text/javascript',body:source.replace(mark,mark+'api.identity=identity;')});
    }
    return route.continue();
   });
   const page=await context.newPage(),course=registry.courses.find(entry=>entry.bachelor===bachelor);
   await page.goto(`${origin}/workspace/editor.html?page=${chapter}&course=${bachelor}.${course.id}&lang=${language}`);
   await page.waitForFunction(([chapter,language])=>window.AIWiseLab?.state.model&&AIWiseLab.state.chapter===chapter&&AIWiseLab.state.language===language&&!document.querySelector('#lab-frame').hasAttribute('data-loading'),[chapter,language],{timeout:30000});
   const editor=await page.evaluate(inEditor),command=await read({chapter,language,bachelor,content:async(scope,locale)=>rows(scope,locale)});
   const strip=({code,place,parts})=>({code,place,parts:parts.map(({at,identity,words,pieces})=>({at,identity,words,pieces}))}),by=(a,b)=>a.code<b.code?-1:1;
   assert.ok(editor.length,'the editor shows blocks');
   assert.ok(editor.every(block=>block.parts.every(part=>part.eligible)),'every part read can be saved');
   assert.deepEqual(JSON.parse(JSON.stringify(command.blocks.map(strip).sort(by))),editor.map(strip).sort(by));
   items+=editor.reduce((sum,block)=>sum+block.parts.length,0);
  }catch(error){wrong.push(name);console.error('FAIL '+name+'\n'+String(error.message).slice(0,1500));}
  finally{await context.close();}
 }
 try{
  const queue=[...cases];
  await Promise.all(Array.from({length:4},async()=>{while(queue.length)await check(queue.shift());}));
 }finally{await browser.close();server.close();}
 assert.deepEqual(wrong,[]);
 console.log('PASS the read command equals the editor: '+cases.length+' pages, '+items+' parts');
})().catch(error=>{console.error(error);process.exitCode=1;});
