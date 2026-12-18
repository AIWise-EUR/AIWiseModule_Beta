/* Setup status checks against a simulated backend. The live project is not contacted. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {parseHTML}=require(process.env.LINKEDOM_MODULE||'linkedom');
const root=path.resolve(__dirname,'../..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const registry=JSON.parse(read('common/courses/registry.json'));
const page=read('workspace/index.html');
function load(){
 const {document}=parseHTML('<html><body><div id="room"></div></body></html>'),window={};
 vm.runInNewContext(read('workspace/setup-status.js'),{window,document,AbortController,setTimeout,clearTimeout,location:{pathname:'/workspace/'},navigator:{},fetch:()=>{throw Error('no network in tests');}});
 return {S:window.AIWiseSetupStatus,window,document};
}
const scripts=[...page.matchAll(/<script[^>]+src="([^"]+)"/g)].map(m=>m[1]);
const areas=['common/c1','common/c2','common/c3','common/map',...registry.bachelors.flatMap(b=>[b.id+'/c2',b.id+'/c3'])];
// A healthy project; each test overrides one part.
function healthy(overrides={}){
 const data={
  rpc:{workspace_final_review:{final_review:1,direct_approval:1},workspace_page_versions:{page_versions:1,separate_stars:1,home:1},workspace_wording_closing:{closing:1,overlay:true},workspace_wording:{wording_options:1,revisions:1,stars:1,keys:1,installer:2,home:1},workspace_studio_capabilities:{blocks:1,sat_phases:1,approval_merge:1,example_boxes:1,bidirectional_layout:1},workspace_github_status:true,workspace_release_status:true},
  rows:{workspace_content_scopes:[{id:'common',kind:'common',name:'Common',retired:false},...registry.bachelors.map(b=>({id:b.id,kind:'bachelor',name:b.name,retired:false}))],
   workspace_content_sources:[...areas,'common/home'].flatMap(a=>['en','nl'].map(locale=>{const [course,chapter]=a.split('/');return {course,chapter,locale};})),workspace_github_jobs:[]},
  invoke:{'workspace-courses':{ok:true,capability:'workspace-courses-v1',examples:true}},
  json:url=>url.includes('/actions/runs')?{workflow_runs:[{id:7,name:'pages build and deployment',status:'completed',conclusion:'success'}]}:{sha:'a'.repeat(40)},
  ...overrides};
 const answer=(group,name)=>{const v=data[group][name];if(v instanceof Error||v?.code||v?.status||v?.context)throw v;return v;};
 return {connection:async()=>{if(data.offline)throw Error('Supabase connection check failed (HTTP 503).');},
  rpc:async name=>answer('rpc',name),rows:async table=>answer('rows',table),invoke:async name=>answer('invoke',name),
  json:async url=>{const v=data.json(url);if(v instanceof Error)throw v;return v;},text:async()=>data.html??page,
  registry:()=>({bachelors:registry.bachelors}),page:()=>({url:'/workspace/',scripts:data.scripts??scripts})};
}
const flat=sections=>sections.flatMap(s=>s.results),find=(sections,code)=>flat(sections).find(r=>r.code===code||r.code.startsWith(code+'.'));

test('a healthy project reports every item ready, one per capability flag',async()=>{
 const {S}=load(),sections=await S.run(healthy());
 // Values come from another realm, so compare their serialized form.
 assert.equal(JSON.stringify(S.summary(sections)),JSON.stringify({total:19,ok:19,problem:0,unknown:0}));
 assert.equal(flat(sections).filter(r=>r.code.startsWith('capability.')).map(r=>r.code).join(),S.features.map(f=>'capability.'+f.flag).join());
});

test('the capability drift of 2026-11-04 is named per feature with its setup note',async()=>{
 const {S}=load(),sections=await S.run(healthy({rpc:{workspace_final_review:{final_review:1,direct_approval:1},workspace_page_versions:{page_versions:1,separate_stars:1,home:1},workspace_wording_closing:{closing:1,overlay:true},workspace_wording:{wording_options:1,revisions:1,stars:1,keys:1,installer:2,home:1},workspace_studio_capabilities:{blocks:1,sat_phases:1},workspace_github_status:true,workspace_release_status:true}}));
 const approval=find(sections,'capability.approval_merge');
 assert.equal(approval.code,'capability.approval_merge.absent');assert.equal(approval.status,'problem');
 assert.match(approval.detail,/older setup script/);assert.match(approval.detail,/Final review/);
 assert.match(approval.link.href,/supabase\/CONTROL_TOWER_APPROVAL_SETUP\.md$/);
 assert.equal(find(sections,'capability.blocks').status,'ok');
 assert.equal(S.summary(sections).problem,3);
});

test('a flag reported as 0 is distinguished from one missing from the report',async()=>{
 const {S}=load(),sections=await S.run(healthy({rpc:{workspace_final_review:{final_review:1,direct_approval:1},workspace_page_versions:{page_versions:1,separate_stars:1,home:1},workspace_wording_closing:{closing:1,overlay:true},workspace_wording:{wording_options:1,revisions:1,stars:1,keys:1,installer:2,home:1},workspace_studio_capabilities:{blocks:0,sat_phases:1,approval_merge:1,example_boxes:1,bidirectional_layout:1},workspace_github_status:true,workspace_release_status:true}}));
 assert.equal(find(sections,'capability.blocks').code,'capability.blocks.off');
});

test('every setup note a result can link to exists in the repository',()=>{
 const {S}=load(),source=read('workspace/setup-status.js');
 const notes=new Set([...S.features.map(f=>f.note),...[...source.matchAll(/note\('([A-Z_]+\.md)'\)/g)].map(m=>m[1])]);
 assert.ok(notes.size>=8);
 for(const file of notes)assert.ok(fs.existsSync(path.join(root,'supabase',file)),file+' exists');
 for(const file of [...source.matchAll(/record\('([a-z0-9-]+\.md)'\)/g)].map(m=>m[1]))assert.ok(fs.existsSync(path.join(root,'docs',file)),file+' exists');
});

test('a bachelor in the registry without a database content area is a problem, and so is the reverse',async()=>{
 const {S}=load(),io=healthy();
 const rows=await io.rows('workspace_content_scopes');
 let sections=await S.run(healthy({rows:{...{workspace_content_sources:await io.rows('workspace_content_sources'),workspace_github_jobs:[]},workspace_content_scopes:rows.filter(r=>r.id!=='dpas')}}));
 assert.equal(find(sections,'scopes').code,'scopes.mismatch');assert.match(find(sections,'scopes').detail,/In the registry but not the database: dpas = DPAS/);
 sections=await S.run(healthy({rows:{workspace_content_sources:await io.rows('workspace_content_sources'),workspace_github_jobs:[],workspace_content_scopes:[...rows,{id:'law',kind:'bachelor',name:'Law',retired:false}]}}));
 assert.match(find(sections,'scopes').detail,/In the database but not the registry: law = Law/);
});

test('missing source text names the exact area and language',async()=>{
 const {S}=load(),io=healthy(),sources=(await io.rows('workspace_content_sources')).filter(r=>!(r.course==='dpas'&&r.chapter==='c3'&&r.locale==='nl'));
 const sections=await S.run(healthy({rows:{workspace_content_scopes:await io.rows('workspace_content_scopes'),workspace_content_sources:sources,workspace_github_jobs:[]}}));
 assert.equal(find(sections,'catalogs').code,'catalogs.missing');assert.match(find(sections,'catalogs').detail,/dpas\/c3\/nl/);
});

test('an undeployed function, a refused account and a network failure are three different answers',async()=>{
 const {S}=load();
 const run=async error=>find(await S.run(healthy({invoke:{'workspace-courses':error}})),'course-registration');
 const missing=await run({context:{status:404}});
 assert.equal(missing.code,'course-registration.not-installed');assert.equal(missing.status,'problem');assert.match(missing.action,/Deploy the workspace-courses function/);
 const refused=await run({context:{status:403}});
 assert.equal(refused.code,'course-registration.no-access');assert.match(refused.action,/administrator access/);
 const offline=await run(Object.assign(new TypeError('Failed to fetch')));
 assert.equal(offline.code,'course-registration.unreachable');assert.equal(offline.status,'unknown');
});

test('a missing database function is "not installed"; it is never reported as ready',async()=>{
 const {S}=load(),sections=await S.run(healthy({rpc:{workspace_final_review:{final_review:1,direct_approval:1},workspace_page_versions:{page_versions:1,separate_stars:1,home:1},workspace_wording_closing:{closing:1,overlay:true},workspace_wording:{wording_options:1,revisions:1,stars:1,keys:1,installer:2,home:1},workspace_studio_capabilities:{code:'PGRST202'},workspace_github_status:{code:'42883'},workspace_release_status:true}}));
 assert.ok(flat(sections).filter(r=>r.code.startsWith('capability.')).every(r=>r.status==='problem'&&r.code.endsWith('.not-installed')));
 assert.equal(find(sections,'beta-sync').code,'beta-sync.not-installed');
});

test('failed Beta sync jobs and a switched-off sync are separate problems',async()=>{
 const {S}=load(),io=healthy(),base={workspace_content_scopes:await io.rows('workspace_content_scopes'),workspace_content_sources:await io.rows('workspace_content_sources')};
 let sections=await S.run(healthy({rows:{...base,workspace_github_jobs:[{submission_id:'x',status:'failed',error_code:'github_404'}]}}));
 assert.equal(find(sections,'beta-sync').code,'beta-sync.failed-jobs');assert.match(find(sections,'beta-sync').detail,/1 approved copy has not reached GitHub \(github_404\)/);
 sections=await S.run(healthy({rpc:{workspace_final_review:{final_review:1,direct_approval:1},workspace_page_versions:{page_versions:1,separate_stars:1,home:1},workspace_wording_closing:{closing:1,overlay:true},workspace_wording:{wording_options:1,revisions:1,stars:1,keys:1,installer:2,home:1},workspace_studio_capabilities:(await io.rpc('workspace_studio_capabilities')),workspace_github_status:false,workspace_release_status:false}}));
 assert.equal(find(sections,'beta-sync').code,'beta-sync.disabled');assert.equal(find(sections,'student-publishing').code,'student-publishing.disabled');
});

test('GitHub not answering leaves the Beta site unknown; a failed deployment is a problem',async()=>{
 const {S}=load();
 let sections=await S.run(healthy({json:()=>Object.assign(Error('HTTP 403'),{status:403})}));
 assert.equal(find(sections,'beta-site').status,'unknown');
 sections=await S.run(healthy({json:url=>url.includes('/actions/runs')?{workflow_runs:[{id:9,name:'pages build and deployment',status:'completed',conclusion:'failure'}]}:{sha:'b'.repeat(40)}}));
 assert.equal(find(sections,'beta-site').code,'beta-site.deploy-failed');assert.match(find(sections,'beta-site').link.href,/actions\/runs\/9$/);
 sections=await S.run(healthy({json:url=>url.includes('/actions/runs')?{workflow_runs:[{id:9,name:'pages build and deployment',status:'in_progress'}]}:{sha:'b'.repeat(40)}}));
 assert.equal(find(sections,'beta-site').code,'beta-site.deploying');
});

test('a tab opened before the latest deployment is told to reload',async()=>{
 const {S}=load(),sections=await S.run(healthy({scripts:scripts.map(s=>s.replace(/setup-status[.]js[?]v=[^&]+/,'setup-status.js?v=an-earlier-version'))}));
 assert.equal(find(sections,'page-version').code,'page-version.stale');assert.match(find(sections,'page-version').action,/reload/i);
});

test('one check that throws does not hide the others, and the report is plain text',async()=>{
 const {S}=load(),io=healthy();io.registry=()=>{throw Error('registry unavailable');};
 const sections=await S.run(io),s=S.summary(sections);
 assert.equal(s.total,19);assert.ok(s.ok>=9);
 const text=S.report(sections,'2026-11-30 12:00 UTC');
 assert.match(text,/^AI-Wise Workspace setup status · 2026-11-30 12:00 UTC/);assert.doesNotMatch(text,/<[a-z]/);
 assert.match(text,/\[Ready\] Boxes and text formatting \(capability\.blocks\)/);
});

test('the screen is for administrators only and offers no action that changes anything',()=>{
 const {S,window,document}=load();let drawn=0;
 window.AIWiseAuth={snapshot:()=>({status:'member',role:'member',user:{id:'m'}})};
 S.render(()=>drawn++);assert.equal(drawn,0);
 const source=read('workspace/setup-status.js');
 for(const word of ['.insert(','.update(','.delete(','.upsert(','workspace_retry','workspace_decide','workspace_approve','workspace_apply','workspace_set_'])assert.ok(!source.includes(word),word+' is not used');
 assert.ok(document.getElementById('room'));
});

test('the Workspace still routes when a cached page has not loaded this screen',()=>{
 const router=read('workspace/workspace.js');
 assert.ok(router.includes('window.AIWiseSetupStatus?.dispose()'));assert.ok(router.includes('window.AIWiseSetupStatus?.render(shell)'));
 assert.ok(!/AIWiseSetupStatus\.(render|dispose)/.test(router));
});

test('missing page versions identifies the unified installer',async()=>{
 const {S}=load(),io=healthy(),rpc=io.rpc;
 io.rpc=name=>name==='workspace_page_versions'?null:rpc(name);
 const sections=await S.run(io);
 assert.match(find(sections,'page-versions').action,/PAGE_VERSIONS_SETUP.sql/);
 // The home page item reads the same answer, so it reports the missing installer too.
 assert.equal(find(sections,'home-page').code,'home-page.layouts');
 assert.equal(S.summary(sections).problem,2);
});

test('the home page reports missing source text, then an earlier wording or page installer',async()=>{
 const {S}=load(),io=healthy();
 assert.equal(find(await S.run(io),'home-page').status,'ok');
 const rows=await io.rows('workspace_content_sources'),rpc=io.rpc;
 const without=healthy({rows:{workspace_content_scopes:await io.rows('workspace_content_scopes'),workspace_github_jobs:[],workspace_content_sources:rows.filter(r=>!(r.chapter==='home'&&r.locale==='nl'))}});
 assert.equal(find(await S.run(without),'home-page').code,'home-page.sources');
 io.rpc=async name=>name==='workspace_wording'?{wording_options:1,revisions:1,stars:1,keys:1,installer:2}:rpc(name);
 assert.equal(find(await S.run(io),'home-page').code,'home-page.wording');
 io.rpc=async name=>name==='workspace_page_versions'?{page_versions:1,separate_stars:1}:rpc(name);
 assert.equal(find(await S.run(io),'home-page').code,'home-page.layouts');
});

test('an installation with the older Final review reports the direct approval upgrade separately',async()=>{
 const {S}=load(),io=healthy(),rpc=io.rpc;
 io.rpc=name=>name==='workspace_final_review'?{final_review:1}:rpc(name);
 const sections=await S.run(io);
 assert.equal(find(sections,'final-review').status,'ok');
 assert.equal(find(sections,'direct-review').code,'direct-review.outdated');
});
