const {PGlite}=require(process.env.PGLITE_MODULE||'@electric-sql/pglite');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const db=new PGlite(),root=path.resolve(__dirname,'../..');
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;
 create table auth.users(id uuid primary key,raw_user_meta_data jsonb default '{}',email text,email_confirmed_at timestamptz,created_at timestamptz default now(),deleted_at timestamptz,is_anonymous boolean default false);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema auth to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;`);
 for(const f of fs.readdirSync(path.join(root,'supabase/migrations')).filter(f=>f.endsWith('.sql')).sort())await db.exec(fs.readFileSync(path.join(root,'supabase/migrations',f),'utf8'));
 const sql=fs.readFileSync(path.join(root,'supabase/WORDING_SETUP.sql'),'utf8');await db.exec(sql);await db.exec(sql);
 const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222',pending='33333333-3333-4333-8333-333333333333';
 for(const id of [a,b,pending])await db.query("insert into auth.users(id,email_confirmed_at) values($1,now())",[id]);
 await db.query("insert into workspace_members(user_id,role,active) values($1,'admin',true),($2,'member',true)",[a,b]);
 async function as(user,query,args=[]){await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user||'']);await db.exec('set role '+(user?'authenticated':'anon'));return db.query(query,args);}
 const setup=fs.readFileSync(path.join(root,'supabase/ARRANGEMENTS_SETUP.sql'),'utf8');
 await db.exec(setup);
 const call=async(user,r)=>(await as(user,'select workspace_arrangement($1) result',[r])).rows[0].result;
 const page={chapter:'c2',locale:'en',base_hash:'a'.repeat(64)};
 const load={...page,action:'load'};
 const ops=[{type:'add',target:'new-1',as:'copy',of:'c2.card^1'},
  {type:'words',target:'new-1/0',words:['New title']},
  {type:'move',target:'new-1/0^1',before:'c2.card^1',after:null},
  {type:'off',target:'c2.card^1',how:'deleted'}];
 const save={...page,action:'save',ops,request_id:crypto.randomUUID(),version:0};
 for(const user of [null,pending])await assert.rejects(()=>call(user,load));
 assert.equal((await call(b,save)).star,null);
 assert.equal((await call(b,save)).version,1);
 await assert.rejects(()=>call(a,{...save,request_id:crypto.randomUUID()}),/Someone changed/);
 const star={...page,action:'star',version:1,star_version:0,option_id:save.request_id,request_id:crypto.randomUUID()};
 await assert.rejects(()=>call(a,{...star,base_hash:'b'.repeat(64)}));
 assert.equal((await call(b,{action:'status'})).separate_stars,1);
 const first=await call(a,star);
 assert.equal(first.star,save.request_id);
 assert.equal(first.version,1);assert.equal(first.star_version,1);
 assert.deepEqual(await call(a,star),first);
 await assert.rejects(()=>call(b,{...star,request_id:crypto.randomUUID(),option_id:null}),/moved the star/);
 await assert.rejects(()=>call(b,{...star,request_id:crypto.randomUUID(),star_version:undefined}),/Reload/);
 // B opened the list before A chose a star.
 const second=await call(b,{...save,request_id:crypto.randomUUID(),version:1});
 assert.equal(second.version,2);assert.equal(second.star_version,1);
 assert.equal(second.star,save.request_id);
 assert.deepEqual(second.options.map(o=>o.version),[2,1]);
 await db.exec('reset role');await db.exec(setup);
 assert.deepEqual((await call(b,load)).options[0].ops,ops);
 for(const different of [{locale:'nl'},{chapter:'c1'}])assert.equal((await call(b,{...load,...different})).version,0);
 for(const op of [{...ops[0],html:'unsafe'},{...ops[1],target:'c2.card'},ops[1],{...ops[3],how:'other'},{type:'inline'}])
  await assert.rejects(()=>call(a,{...save,version:2,request_id:crypto.randomUUID(),ops:[op]}));
 await assert.rejects(()=>as(b,'select * from aiwise_private.arrangement_events'));
 // A can still clear the original star from the list open before B saved.
 const clear={...star,star_version:1,option_id:null,request_id:crypto.randomUUID()};
 const cleared=await call(a,clear);
 assert.equal(cleared.star,null);assert.equal(cleared.version,2);assert.equal(cleared.star_version,2);
 assert.deepEqual(await call(a,clear),cleared);
 await assert.rejects(()=>call(b,{...star,version:2,star_version:1,request_id:crypto.randomUUID()}),/moved the star/);
 await db.exec('reset role');
 assert.deepEqual((await db.query('select version from aiwise_private.arrangement_events order by version')).rows.map(r=>r.version),[1,2,3,4]);
 console.log('PASS team arrangements');await db.close();
})().catch(e=>{console.error(e);process.exit(1);});
