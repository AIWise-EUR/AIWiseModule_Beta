/* Disposable database: the module's first page as Common content 'home', from install to a published release. */
const {PGlite}=require(process.env.PGLITE_MODULE||'@electric-sql/pglite');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const db=new PGlite();await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;
 create table auth.users(id uuid primary key,raw_user_meta_data jsonb default '{}',email text,email_confirmed_at timestamptz,created_at timestamptz default now(),deleted_at timestamptz,is_anonymous boolean default false);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema auth to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;`);
 const root=path.resolve(__dirname,'../..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
 for(const f of fs.readdirSync(path.join(root,'supabase/migrations')).filter(f=>f.endsWith('.sql')).sort())await db.exec(read('supabase/migrations/'+f));
 await require('./registered-examples.js')(db,root);
 const admin='11111111-1111-4111-8111-111111111111',member='22222222-2222-4222-8222-222222222222';
 for(const u of [admin,member])await db.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[u,u+'@example.test']);
 await db.query("insert into workspace_members(user_id,role,active) values($1,'admin',true),($2,'member',true)",[admin,member]);
 async function as(user,sql,args=[]){await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user||'']);await db.exec('set role '+(user?'authenticated':'anon'));return (await db.query(sql,args)).rows;}
 async function service(sql,args=[]){await db.exec('reset role;set role service_role');return (await db.query(sql,args)).rows;}
 const {buildRelease,readRegistry,SOURCE_FILES,DEST_FILES,HOME_FILES}=await import('../functions/aiwise-release/index.ts');
 const source=Object.fromEntries(SOURCE_FILES.map(f=>[f,read(f)]));
 for(const b of readRegistry(source['common/courses/registry.json']).bachelors)source[b.content]=read(b.content);
 const store='select workspace_store_release_candidate($1,$2,$3,$4,$5,$6,$7)';
 async function bundle(){const c=(await service('select workspace_release_candidate() c'))[0].c,id=crypto.randomUUID();return {id,c,files:buildRelease(id,{id,number:null,content:c.content},'a'.repeat(40),'b'.repeat(40),source)};}
 const args=b=>[b.id,admin,'a'.repeat(40),'b'.repeat(40),b.files,b.c.content,b.c.fingerprint];
 await db.exec('reset role;update aiwise_private.release_settings set enabled=true');
 await db.exec(read('supabase/WORDING_SETUP.sql'));

 // Before the installer: the new release function builds the eleven files the database already accepts.
 const before=await bundle();assert.deepEqual(Object.keys(before.files).sort(),DEST_FILES.slice().sort());
 await db.exec('reset role');await assert.rejects(()=>db.query("insert into workspace_content_sources(course,chapter,locale,slots) values('common','home','en','{}')"));

 // Install, twice, in the order of HOME_PAGE_SETUP.md.
 for(const file of ['HOME_PAGE','HOME_PAGE','WORDING','CHAPTER_OPTIONS','ARRANGEMENTS','ARRANGEMENTS','PAGE_VERSIONS','PAGE_VERSIONS'])await db.exec(read('supabase/'+file+'_SETUP.sql'));
 const rows=(await service("select locale,slots from workspace_content_sources where course='common' and chapter='home' order by locale"));
 assert.deepEqual(rows.map(r=>r.locale),['en','nl']);
 // The stored text has exactly the fields the page has, and the English is the page's own wording.
 const schema=require('../../pipelines/build-orientation-schema.cjs').home.slots;
 const shape=slots=>JSON.stringify(Object.keys(slots).sort().map(k=>[k,Object.keys(slots[k]).sort()]));
 for(const r of rows)assert.equal(shape(r.slots),shape(schema));
 assert.equal(rows[0].slots['home.block-0']['Heading 1'],'AI-Wise Module');
 assert.match(rows[1].slots['home.block-0']['Text 1'],/^Gebruik GenAI/);assert.equal(rows[1].slots['home.block-3']['Text 2'],rows[0].slots['home.block-3']['Text 2']);
 for(const [k,v] of Object.entries(rows[0].slots).filter(([k])=>k.includes('.block-')))for(const text of Object.values(v))assert.ok(read('common/lobby.html').replaceAll('&amp;','&').includes(text.trim()),k);
 await db.exec('reset role');await assert.rejects(()=>db.query("insert into workspace_content_sources(course,chapter,locale,slots) values('psychology','home','en','{}')"));

 // Thirteen files or eleven; never half a home page.
 const full=await bundle();assert.deepEqual(Object.keys(full.files).sort(),[...DEST_FILES,...HOME_FILES].sort());
 const half={...full,id:crypto.randomUUID()};half.files=Object.fromEntries(Object.entries(buildRelease(half.id,{id:half.id,number:null,content:full.c.content},'a'.repeat(40),'b'.repeat(40),source)).filter(([p])=>p!=='lobby-language.js'));
 await assert.rejects(()=>service(store,args(half)),/Incomplete release/);
 await assert.rejects(()=>service(store,args({...full,files:{...full.files,'evil.js':'x'}})),/Unsupported release file/);

 // A team member shares wording on the home page; Dutch stays closed.
 const rpc=async(user,p,fn='workspace_wording_closing')=>(await as(user,'select '+fn+'($1) result',[p]))[0].result;
 assert.equal((await rpc(member,{action:'capabilities'},'workspace_wording')).home,1);
 const key={chapter:'home',locale:'en',scope:'common',item_key:'home.block-0#Heading 1',block:'home.block-0',base_hash:'a'.repeat(64)};
 const word=(user,p)=>rpc(user,{...key,...p},'workspace_wording');
 const {lease}=await word(member,{action:'acquire'});
 const saved=await word(member,{action:'save',version:0,lease,request_id:crypto.randomUUID(),words:['AI-Wise Start']});
 const option=saved.options[0].id;
 await word(member,{action:'star',version:1,star_version:0,option_id:option,request_id:crypto.randomUUID()});
 assert.equal((await word(admin,{action:'page'})).length,1);
 const dutch={...key,locale:'nl'},nl=await rpc(member,{...dutch,action:'acquire'},'workspace_wording');
 await assert.rejects(()=>rpc(member,{...dutch,action:'save',version:0,lease:nl.lease,request_id:crypto.randomUUID(),words:['Start']},'workspace_wording'),/Dutch home page/);
 await assert.rejects(()=>rpc(member,{...key,chapter:'map',action:'page'},'workspace_wording'),/Invalid content area/);

 // Team layouts of the home page.
 // They are saved as page versions (2026-12-13); the earlier layout endpoint is closed to the browser.
 const layout=p=>as(member,'select workspace_page_versions($1) result',[p]).then(r=>r[0].result);
 await assert.rejects(()=>as(member,'select workspace_arrangement($1) result',[{action:'status'}]),/permission denied/);
 assert.equal((await layout({action:'status'})).home,1);
 const home={chapter:'home',locale:'en'},layoutFirst=await layout({...home,action:'load'});
 assert.deepEqual([layoutFirst.version,layoutFirst.options],[0,[]]);
 const layoutId=crypto.randomUUID(),ops=[{type:'off',target:'home.card^1',how:'hidden'}];
 // A page version of the home page holds a layout and no fields.
 await assert.rejects(()=>layout({...home,action:'save',request_id:crypto.randomUUID(),name:'With fields',version:0,base_hash:'a'.repeat(64),ops,fields:{common:{base:{},slots:{},maps:{},basis:'x'}}}),/Invalid page fields/);
 const layoutSaved=await layout({...home,action:'save',request_id:layoutId,name:'Two cards',version:0,base_hash:'a'.repeat(64),ops,fields:{}});
 assert.deepEqual(layoutSaved.options.map(o=>[o.name,o.count,o.areas]),[['Two cards',1,[]]]);
 const layoutStar=await layout({...home,action:'star',request_id:crypto.randomUUID(),option_id:layoutId,star_version:0});
 assert.equal(layoutStar.star,layoutId);
 assert.deepEqual((await layout({...home,action:'preview'})).ops,ops);

 // Closing: the chosen wording enters the release, and the release writes the first page.
 const area={scope:'psychology',locale:'en'},review=await rpc(admin,{...area,action:'review'});
 assert.deepEqual(review.items.map(i=>i.chapter+'/'+i.item_key),['home/home.block-0#Heading 1']);
 await rpc(admin,{...area,action:'stage',fingerprint:review.fingerprint,choices:{[review.items[0].id]:{choice:option,fields:['Heading 1']}}});
 const release=await bundle();
 assert.equal(release.c.content.find(x=>x.course==='common'&&x.chapter==='home'&&x.locale==='en').slots['home.block-0']['Heading 1'],'AI-Wise Start');
 assert.equal(release.c.content.some(x=>x.chapter==='home'&&x.locale==='nl'),false);
 assert.match(release.files['lobby.html'],/data-published-release=/);
 await service(store,args(release));await service(store,args(release));
 await as(admin,'select workspace_approve_release($1)',[release.id]);
 const approved=(await service("select slots,submission_id from workspace_beta_content where course='common' and chapter='home' and locale='en'"))[0];
 assert.equal(approved.slots['home.block-0']['Heading 1'],'AI-Wise Start');assert.ok(approved.submission_id);
 assert.equal((await rpc(admin,{...area,action:'review'})).items.length,0);
 console.log('PASS home page: install and replay, source text, release files, shared wording, Dutch closed, layouts, closing to approval');
 await db.close();process.exit(0);
})().catch(e=>{console.error(e.message,e.where,e.internalQuery,e.stack?.split('\n').slice(0,4));process.exit(1)});
