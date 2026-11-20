const {test,before,after}=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs/promises');const os=require('node:os');const path=require('node:path');
const {MongoMemoryServer}=require('mongodb-memory-server-core');const {MongoClient}=require('mongodb');
let mongo,server,root,base,owner,other,gemId,client,initialize;
const httpFetch=global.fetch;
const call=(route,payload,cookie='',method=payload===undefined?'GET':'POST')=>httpFetch(base+route,{method,headers:{'Content-Type':'application/json',Cookie:cookie},...(payload===undefined?{}:{body:JSON.stringify(payload)})});
const gem={title:'Mongo courtyard',location:'Delhi',category:'Heritage & Culture',description:'A quiet courtyard with beautiful historic carvings.',image:null,latitude:0,longitude:0};
async function register(n){const r=await call('/api/register',{name:'Mongo Explorer '+n,email:`mongo${n}@example.test`,password:'Mongo password 123'});assert.equal(r.status,201);return r.headers.get('set-cookie').split(';')[0];}
before(async()=>{
 root=await fs.mkdtemp(path.join(os.tmpdir(),'unveil-third-'));process.env.UNVEIL_DATA_DIR=root;process.env.UNVEIL_GEM_STORE='mongo';
 await fs.mkdir(path.join(root,'mongo'));
 mongo=await MongoMemoryServer.create({binary:{downloadDir:path.join(__dirname,'..','.local','bin')},instance:{storageEngine:'wiredTiger',dbPath:path.join(root,'mongo')}});
 process.env.MONGO_URI=mongo.getUri('unveil');process.env.MONGO_DB='unveil';
 ({server,initialize}=require('../server'));await initialize();await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port;
 client=new MongoClient(process.env.MONGO_URI);await client.connect();owner=await register(1);other=await register(2);
}, {timeout:120000});
after(async()=>{if(server)await new Promise(r=>server.close(r));await require('../lib/gems').close();await client?.close();await mongo?.stop();if(root)await fs.rm(root,{recursive:true,force:true});});
test('Express creates Gems in a real MongoDB collection, not JSON',async()=>{
 const r=await call('/api/gems',gem,owner);assert.equal(r.status,201);const body=await r.json();gemId=body.gem.id;
 const record=await client.db('unveil').collection('gems').findOne({id:gemId});assert.equal(record.title,gem.title);assert.ok(record._id);assert.equal(record.latitude,0);
 await assert.rejects(fs.access(path.join(root,'gems.json')));
 assert.equal((await(await call('/api/gems/'+gemId)).json()).gem.title,gem.title);
});
test('Only the creator can update or delete; protected metadata cannot be overwritten',async()=>{
 assert.equal((await call('/api/gems',gem)).status,401);
 assert.equal((await call('/api/gems/'+gemId,gem,other,'PUT')).status,403);
 assert.equal((await call('/api/gems/'+gemId,undefined,other,'DELETE')).status,403);
 const before=await(await call('/api/gems/'+gemId)).json();
 const r=await call('/api/gems/'+gemId,{...gem,title:'Updated courtyard',authorId:'forged',createdAt:'fake'},owner,'PUT');assert.equal(r.status,200);
 const after=(await r.json()).gem;assert.equal(after.title,'Updated courtyard');assert.equal(after.authorId,before.gem.authorId);assert.equal(after.createdAt,before.gem.createdAt);
 assert.equal((await call('/api/gems/'+gemId,{...gem,title:'x'},owner,'PUT')).status,400);
});
test('JSON drafts are private to their author and persist on disk',async()=>{
 assert.equal((await call('/api/discover/drafts')).status,401);
 assert.equal((await call('/api/discover/drafts',{title:'Unfinished plan'},owner)).status,201);
 assert.equal((await(await call('/api/discover/drafts',undefined,owner)).json()).drafts.length,1);
 assert.equal((await(await call('/api/discover/drafts',undefined,other)).json()).drafts.length,0);
 const rows=JSON.parse(await fs.readFile(path.join(root,'discover-drafts.json')));assert.equal(rows[0].title,'Unfinished plan');
});
test('MongoDB data survives server reconnection, and deletion is permanent',async()=>{
 await new Promise(r=>server.close(r));await require('../lib/gems').close();await initialize();await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port;
 assert.equal((await call('/api/gems/'+gemId)).status,200);
 assert.equal((await call('/api/gems/'+gemId,undefined,owner,'DELETE')).status,200);
 assert.equal(await client.db('unveil').collection('gems').countDocuments({id:gemId}),0);
 assert.equal((await call('/api/gems/'+gemId)).status,404);
});
test('Legacy JSON imports are idempotent, preserve originals, and do not resurrect deleted Gems',async()=>{
 const account=(await(await call('/api/session',undefined,owner)).json()).user;
 const legacy={...gem,id:'legacy-test-gem',createdAt:new Date().toISOString(),authorId:account.id,author:account.name};
 const text=JSON.stringify([legacy]);await fs.writeFile(path.join(root,'gems.json'),text);await initialize();await initialize();
 assert.equal(await client.db('unveil').collection('gems').countDocuments({id:legacy.id}),1);
 await call('/api/gems/'+legacy.id,undefined,owner,'DELETE');await initialize();
 assert.equal(await client.db('unveil').collection('gems').countDocuments({id:legacy.id}),0);assert.equal(await fs.readFile(path.join(root,'gems.json'),'utf8'),text);
});
test('Weather displays upstream data and handles not-found and provider failures',async()=>{
 const original=global.fetch;
 try{
  global.fetch=async url=>new Response(JSON.stringify(String(url).includes('geocoding')?{results:[{name:'Delhi',country:'India',latitude:28.6,longitude:77.2}]}:{current:{temperature_2m:22,wind_speed_10m:5,time:'2026-11-20T10:00'},current_units:{temperature_2m:'°C',wind_speed_10m:'km/h'},timezone:'Asia/Kolkata'}),{headers:{'Content-Type':'application/json'}});
  const r=await call('/api/discover/weather?city=Delhi');assert.equal(r.status,200);assert.equal((await r.json()).current.temperature_2m,22);
  global.fetch=async()=>new Response(JSON.stringify({results:[]}),{headers:{'Content-Type':'application/json'}});assert.equal((await call('/api/discover/weather?city=Unknown-city')).status,404);
  global.fetch=async()=>{throw new Error('Offline');};assert.equal((await call('/api/discover/weather?city=Mumbai')).status,502);
 }finally{global.fetch=original;}
});

test('Published Gems persist across an actual MongoDB process restart',async()=>{
 const response=await call('/api/gems',{...gem,title:'Persistent after Mongo restart'},owner);assert.equal(response.status,201);const saved=(await response.json()).gem;
 await require('../lib/gems').close();await client.close();await mongo.stop({doCleanup:false});
 assert.equal((await call('/api/gems')).status,503);
 mongo=await MongoMemoryServer.create({binary:{downloadDir:path.join(__dirname,'..','.local','bin')},instance:{storageEngine:'wiredTiger',dbPath:path.join(root,'mongo')}});
 process.env.MONGO_URI=mongo.getUri('unveil');client=new MongoClient(process.env.MONGO_URI);await client.connect();await initialize();
 assert.equal((await(await call('/api/gems/'+saved.id)).json()).gem.title,'Persistent after Mongo restart');
 assert.equal(await client.db('unveil').collection('gems').countDocuments({id:'legacy-test-gem'}),0);
});
