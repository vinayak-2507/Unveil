const {test}=require('node:test');const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');const fs=require('node:fs');const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'..','discover.html'),'utf8');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const seed={id:'owned-gem',authorId:'owner',author:'Owner',title:'Saved courtyard',location:'Delhi',category:'Heritage & Culture',description:'A heritage courtyard with beautiful historic carvings.',image:null,latitude:0,longitude:0,createdAt:'2026-11-20T01:00:00.000Z'};
function setup(){
 const dom=new JSDOM(html,{url:'http://localhost:3000/discover.html',runScripts:'outside-only',pretendToBeVisual:true});
 const window=dom.window;let gems=[{...seed},{...seed,id:'other-gem',authorId:'someone-else',title:'Another explorer courtyard'}];const requests=[];
 window.AbortSignal=AbortSignal;
 window.Unveil={user:{id:'owner'},ready:Promise.resolve({id:'owner'}),notice(){}};
 window.fetch=async(url,options={})=>{
  const method=options.method||'GET';const payload=options.body?JSON.parse(options.body):undefined;requests.push({url,method,payload});let data;
  if(url==='/api/gems'&&method==='GET')data={gems};
  else if(url==='/api/comments')data={comments:[]};
  else if(method==='PUT'){const row={...gems.find(g=>url.endsWith(g.id)),...payload};gems=gems.map(g=>g.id===row.id?row:g);data={gem:row};}
  else if(method==='DELETE'){gems=gems.filter(g=>!url.endsWith(g.id));data={deleted:true};}
  else if(method==='POST'){const row={...payload,id:'new-gem',authorId:'owner',createdAt:new Date().toISOString()};gems.push(row);data={gem:row};}
  else throw Error('Unexpected request '+url);
  return new Response(JSON.stringify(data),{headers:{'Content-Type':'application/json'}});
 };
 window.eval(fs.readFileSync(path.join(__dirname,'..','assets/js/app.js'),'utf8'));
 return {window,document:window.document,requests,close:()=>window.close()};
}
test('Discover exposes management only for owned published Gems and edits with PUT',async()=>{
 const ctx=setup();try{
  await tick();const {document:d,window:w,requests}=ctx;
  assert.equal(d.querySelectorAll('.gem-manage').length,1);
  d.querySelector('.gem-manage button').click();assert.equal(d.getElementById('gem-title').value,seed.title);
  d.getElementById('gem-title').value='Edited courtyard';d.getElementById('gem-form').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await tick();
  const update=requests.find(r=>r.method==='PUT');assert.equal(update.url,'/api/gems/owned-gem');assert.equal(update.payload.latitude,0);assert.equal(update.payload.title,'Edited courtyard');
  assert.match(d.querySelector('[data-gem-id="owned-gem"]').textContent,/Edited courtyard/);
 }finally{ctx.close();}
});
test('Draft continuation resets editing and publishes using POST',async()=>{
 const ctx=setup();try{
  await tick();const {document:d,window:w,requests}=ctx;w.Unveil.editGem(seed);
  w.Unveil.restoreGemDraft({title:'New draft courtyard',location:'Delhi',category:seed.category,description:seed.description});
  d.getElementById('gem-form').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await tick();
  assert.ok(requests.some(r=>r.url==='/api/gems'&&r.method==='POST'));assert.equal(requests.filter(r=>r.method==='PUT').length,0);
 }finally{ctx.close();}
});
test('Deleting requires confirmation and removes the published card after success',async()=>{
 const ctx=setup();try{
  await tick();const {document:d,requests}=ctx;d.querySelectorAll('.gem-manage button')[1].click();
  assert.equal(requests.filter(r=>r.method==='DELETE').length,0);assert.ok(d.getElementById('delete-gem-modal').classList.contains('is-open'));
  d.getElementById('confirm-delete-gem').click();await tick();assert.equal(requests.filter(r=>r.method==='DELETE').length,1);assert.equal(d.querySelector('[data-gem-id="owned-gem"]'),null);
 }finally{ctx.close();}
});
test('Draft save/load and weather render provider results through the UI',async()=>{
 const ctx=setup();try{
  const {window:w,document:d}=ctx;let saved;
  w.Unveil.api=async(url,payload)=>{
   if(url==='/api/discover/drafts'&&payload){saved=payload;return{draft:payload};}
   if(url==='/api/discover/drafts')return{drafts:[{title:'Partial courtyard',location:'Delhi'}]};
   return {place:'Delhi',country:'India',current:{temperature_2m:22,wind_speed_10m:5,time:'2026-11-20T10:00'},units:{temperature_2m:'°C',wind_speed_10m:'km/h'},timezone:'Asia/Kolkata'};
  };
  w.eval(fs.readFileSync(path.join(__dirname,'..','assets/js/discover-tools.js'),'utf8'));
  d.getElementById('gem-title').value='Partial courtyard';d.getElementById('save-gem-draft').click();await tick();assert.equal(saved.title,'Partial courtyard');assert.match(d.getElementById('discover-drafts').textContent,/Continue Draft/);
  d.getElementById('discover-weather-form').dispatchEvent(new w.Event('submit',{cancelable:true}));await tick();assert.match(d.getElementById('weather-result').textContent,/22°C/);
 }finally{ctx.close();}
});
