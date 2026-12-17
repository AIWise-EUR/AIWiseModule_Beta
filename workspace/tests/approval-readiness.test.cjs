const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../review-records.js'),'utf8');
test('review records expose only reads and clear stale results on access failure',async()=>{
 let role='admin';
 const response=data=>({abortSignal:async()=>({data})});
 const row={course:'common',chapter:'c1',status:'approved',summary:'Original',decision_reason:'Reviewed',decided_at:'2026-01-01'};
 const window={dispatchEvent(){},AIWiseAuth:{snapshot:()=>({status:'member',role:'admin'}),subscribe(){}},
  AIWiseBackend:{getClient:async()=>({
   rpc(name){assert.equal(name,'workspace_role');return response(role);},
   from(name){assert.equal(name,'workspace_submissions');return {select:()=>({order:()=>response([row])})};}
  })}};
 vm.runInNewContext(source,{window,Event,AbortController,setTimeout,clearTimeout});
 const api=window.AIWiseReviewRecords;
 assert.deepEqual(Object.keys(api).sort(),['refresh','snapshot']);
 assert.equal((await api.refresh()).rows[0].decision.reason,'Reviewed');
 role='member';
 assert.equal((await api.refresh()).loaded,false);
 assert.equal(api.snapshot().rows.length,0);
});
