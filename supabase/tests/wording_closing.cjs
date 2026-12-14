/* Disposable database: approvals accumulate; only Publish allocates a dated immutable version. */
const {PGlite}=require(process.env.PGLITE_MODULE||'@electric-sql/pglite');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const db=new PGlite();await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;
 create table auth.users(id uuid primary key,raw_user_meta_data jsonb default '{}',email text,email_confirmed_at timestamptz,created_at timestamptz default now(),deleted_at timestamptz,is_anonymous boolean default false);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema auth to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;`);
 const root=path.resolve(__dirname,'../..');for(const f of fs.readdirSync(path.join(root,'supabase/migrations')).filter(f=>f.endsWith('.sql')).sort())await db.exec(fs.readFileSync(path.join(root,'supabase/migrations',f),'utf8'));
 await require('./registered-examples.js')(db,root);
 const approval=(await db.query("select pg_get_functiondef('aiwise_private.approve_release(uuid)'::regprocedure) definition")).rows[0].definition;assert.match(approval,/delete from aiwise_private\.beta_draft_checks where updated_at <= stamp/i,'publication cleanup must include a cutoff predicate for safe-update protection');assert.doesNotMatch(approval,/delete from aiwise_private\.beta_draft_checks\s*;/i);
 const admin='11111111-1111-4111-8111-111111111111',member='22222222-2222-4222-8222-222222222222',legacy=crypto.randomUUID();
 for(const u of [admin,member])await db.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[u,u+'@example.test']);
 await db.query("insert into workspace_members(user_id,role,active) values($1,'admin',true),($2,'member',true)",[admin,member]);
 async function as(user,sql,args=[]){await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user||'']);await db.exec('set role '+(user?'authenticated':'anon'));return (await db.query(sql,args)).rows;}
 async function service(sql,args=[]){await db.exec('reset role;set role service_role');return (await db.query(sql,args)).rows;}
 const context=async()=>(await as(member,'select workspace_beta_review_context(null) c'))[0].c;
 const {buildRelease,readRegistry,SOURCE_FILES}=await import('../functions/aiwise-release/index.ts');const source=Object.fromEntries(SOURCE_FILES.map(f=>[f,fs.readFileSync(path.join(root,f),'utf8')]));
 for(const b of readRegistry(source['common/courses/registry.json']).bachelors)source[b.content]=fs.readFileSync(path.join(root,b.content),'utf8');
 const store='select workspace_store_release_candidate($1,$2,$3,$4,$5,$6,$7)';
 async function prepare(){const c=(await service('select workspace_release_candidate() c'))[0].c,id=crypto.randomUUID(),files=buildRelease(id,{id,number:null,content:c.content},'a'.repeat(40),'b'.repeat(40),source),args=[id,admin,'a'.repeat(40),'b'.repeat(40),files,c.content,c.fingerprint];await service(store,args);await service(store,args);return {id,args};}
 await db.exec('reset role;update aiwise_private.release_settings set enabled=true');
 for(const file of ['WORDING','WORDING'])await db.exec(fs.readFileSync(path.join(root,'supabase',file+'_SETUP.sql'),'utf8'));
 const rpc=async(user,p,fn='workspace_wording_closing')=>(await as(user,'select '+fn+'($1) result',[p]))[0].result;
 const area={scope:'psychology',locale:'en'},review=()=>rpc(admin,{...area,action:'review'});
 const key={chapter:'c2',locale:'en',scope:'common',item_key:'c2.block-0#Heading 1',block:'c2.block-0',base_hash:'a'.repeat(64)};
 const word=(user,p)=>rpc(user,{...key,...p},'workspace_wording');
 const {lease}=await word(member,{action:'acquire'});
 const row=await word(member,{action:'save',version:0,lease,request_id:crypto.randomUUID(),words:['Closing test']});
 const option=row.options[0].id;
 await assert.rejects(()=>rpc(member,{...area,action:'review'}));
 await assert.rejects(()=>rpc(null,{action:'archive'}));
 const stage=r=>rpc(admin,{...area,action:'stage',fingerprint:r.fingerprint,choices:{[r.items[0].id]:{choice:option,fields:['Heading 1']}}});
 const old=await review();
 await word(member,{action:'star',version:1,option_id:option,request_id:crypto.randomUUID()});
 await assert.rejects(()=>stage(old),/Review changed/);
 await stage(await review());
 const first=await prepare();
 assert.equal(first.args[5].find(x=>x.course==='common'&&x.chapter==='c2'&&x.locale==='en').slots['c2.block-0']['Heading 1'],'Closing test');
 await word(member,{action:'star',version:1,star_version:1,option_id:null,request_id:crypto.randomUUID()});
 const approve=id=>as(admin,'select workspace_approve_release($1)',[id]);
 await assert.rejects(()=>approve(first.id),/Wording changed/);
 const latest=await review();assert.ok(latest.pending_stale);
 await rpc(admin,{...area,action:'cancel',pending:latest.pending});
 assert.equal((await rpc(member,{action:'archive'})).length,0);
 await stage(await review());const next=await prepare();await approve(next.id);
 assert.equal((await rpc(member,{action:'status'})).overlay,true);
 const archive=await rpc(member,{action:'archive'});assert.equal(archive.length,1);
 assert.equal((await review()).items.length,0);
 assert.equal((await word(member,{action:'load'})).version,0);
 assert.equal((await context()).current_content.find(x=>x.course==='common'&&x.chapter==='c2').slots['c2.block-0']['Heading 1'],'Closing test');
 await word(member,{action:'release',lease});
 const edit=await word(admin,{action:'acquire'});
 const restore={action:'restore',archive:archive[0].id,item:archive[0].items[0].id,option,locale:'en',lease:edit.lease,request_id:crypto.randomUUID(),version:0,base_hash:'b'.repeat(64)};
 await assert.rejects(()=>rpc(member,restore));
 const restored=await rpc(admin,restore);assert.equal(restored.star,null);assert.notEqual(restored.options[0].id,option);
 console.log('PASS closing: stage, change detection, candidate generation, publish approval, archive, isolated admin restore');
 await db.close();process.exit(0);
})().catch(e=>{console.error(e.message,e.where,e.internalQuery,e.stack?.split('\n').slice(0,3));process.exit(1)});
