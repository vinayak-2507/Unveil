process.env.UNVEIL_GEM_STORE = 'json';
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');const os=require('node:os');const path=require('node:path');
let server,base,dir,owner,guest1,guest2,id;
const call=(route,payload,cookie='')=>fetch(base+route,{method:payload===undefined?'GET':'POST',headers:{'Content-Type':'application/json',Cookie:cookie},...(payload===undefined?{}:{body:JSON.stringify(payload)})});
async function account(n){const r=await call('/api/register',{name:'Explorer '+n,email:`crew${n}@example.test`,password:'Crew password 123'});assert.equal(r.status,201);return r.headers.get('set-cookie').split(';')[0];}
before(async()=>{dir=await fs.mkdtemp(path.join(os.tmpdir(),'unveil-crew-'));process.env.UNVEIL_DATA_DIR=dir;({server}=require('../server'));await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port;owner=await account(1);guest1=await account(2);guest2=await account(3);});
after(async()=>{await new Promise(r=>server.close(r));await fs.rm(dir,{recursive:true,force:true});});
const details={name:'Weekend crew',destination:'Delhi',description:'Explore heritage streets together.',category:'Heritage',startDate:'2027-02-01',endDate:'2027-02-02',memberLimit:2};
test('Crew creation requires an account and validates dates and capacity',async()=>{
 assert.equal((await call('/api/crews',details)).status,401);
 for(const input of [{...details,endDate:'2027-01-01'},{...details,startDate:'2027-02-30'},{...details,memberLimit:2.5},{...details,memberLimit:51}])assert.equal((await call('/api/crews',input,owner)).status,400);
 const response=await call('/api/crews',details,owner);assert.equal(response.status,201);const {crew}=await response.json();id=crew.id;assert.equal(crew.members,1);assert.equal(crew.joined,true);assert.equal(crew.memberIds,undefined);
});
test('Concurrent joins cannot overfill a crew; duplicate joins are idempotent',async()=>{
 const responses=await Promise.all([call(`/api/crews/${id}/membership`,{join:true},guest1),call(`/api/crews/${id}/membership`,{join:true},guest2)]);
 assert.deepEqual(responses.map(r=>r.status).sort(),[200,409]);
 const winner=responses[0].status===200?guest1:guest2;
 assert.equal((await call(`/api/crews/${id}/membership`,{join:true},winner)).status,200);
 const {crews}=await(await call('/api/crews',undefined,winner)).json();assert.equal(crews[0].members,2);assert.equal(crews[0].joined,true);
 assert.equal((await call(`/api/crews/${id}/membership`,{join:false},winner)).status,200);
 const disk=JSON.parse(await fs.readFile(path.join(dir,'crews.json')));assert.equal(disk[0].memberIds.length,1);
});
test('Membership remains saved after the server reopens and malformed actions fail',async()=>{
 await new Promise(r=>server.close(r));await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port;
 const {crews}=await(await call('/api/crews')).json();assert.equal(crews[0].members,1);assert.equal(crews[0].joined,false);
 assert.equal((await call(`/api/crews/${id}/membership`,{join:true})).status,401);
 assert.equal((await call(`/api/crews/${id}/membership`,{join:'yes'},owner)).status,400);
});
