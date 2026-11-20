process.env.UNVEIL_GEM_STORE = 'json';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
let server, base, directory, cookie, user;
const call = (route, payload, session = cookie) => fetch(base + route, { method: payload === undefined ? 'GET' : 'POST', headers: { 'Content-Type': 'application/json', ...(session ? { Cookie: session } : {}) }, ...(payload === undefined ? {} : { body: JSON.stringify(payload) }) });
before(async () => {
  directory = await fs.mkdtemp(path.join(os.tmpdir(), 'unveil-integration-')); process.env.UNVEIL_DATA_DIR = directory;
  ({ server } = require('../server')); await new Promise(resolve => server.listen(0, '127.0.0.1', resolve)); base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => { await new Promise(resolve => server.close(resolve)); await fs.rm(directory, { recursive: true, force: true }); });
test('registration creates a hashed account and HttpOnly server session', async () => {
  const response = await call('/api/register', { name: 'Demo Explorer', email: 'demo@example.test', password: 'Demo password 123' }, '');
  assert.equal(response.status, 201); cookie = response.headers.get('set-cookie').split(';')[0]; assert.match(response.headers.get('set-cookie'), /HttpOnly/);
  ({ user } = await response.json()); assert.equal(user.passwordHash, undefined);
  const disk = JSON.parse(await fs.readFile(path.join(directory, 'users.json'))); assert.notEqual(disk[0].passwordHash, 'Demo password 123'); assert.equal(disk[0].password, undefined);
  assert.equal((await (await call('/api/session')).json()).user.id, user.id);
  assert.equal((await call('/api/register', { name: 'Duplicate', email: 'DEMO@example.test', password: 'Demo password 123' })).status, 409);
});
test('Gems, Guides, comments and crews use the same account and persist JSON', async () => {
  const cases = [
    ['/api/gems', 'gem', {title:'A hidden courtyard',location:'Delhi',category:'Heritage & Culture',description:'An ancient courtyard worth a quiet morning visit.',latitude:28.6,longitude:77.2}],
    ['/api/guides', 'guide', {title:'A Delhi weekend',destination:'Delhi',category:'Heritage',duration:'2 Days',budget:'Moderate',description:'Explore old streets, architecture and local food.'}],
    ['/api/comments', 'comment', {gemId:'static-123',text:'A useful place to explore.'}],
    ['/api/crews', 'crew', {name:'Weekend Explorers',category:'Travel',description:'Local weekend trips',location:'Delhi',startDate:'2027-01-10',endDate:'2027-01-12',memberLimit:6}]
  ];
  for (const [route, key, payload] of cases) {
    const response = await call(route,payload); assert.equal(response.status,201); const row=(await response.json())[key]; assert.equal(row.authorId,user.id); assert.equal(row.author,'Demo Explorer');
    const rows=JSON.parse(await fs.readFile(path.join(directory,route.split('/').pop()+'.json')));assert.equal(rows[0].id,row.id);
  }
});
test('invalid Guides, crews, map coordinates and cross-origin writes are rejected', async () => {
  assert.equal((await call('/api/guides',{title:'Bad guide'})).status,400);
  assert.equal((await call('/api/crews',{name:'xx',category:'Fake'})).status,400);
  assert.equal((await call('/api/gems',{title:'Example gem',location:'Delhi',category:'Heritage & Culture',description:'This is a valid description for testing.',latitude:100})).status,400);
  assert.equal((await fetch(base+'/api/logout',{method:'POST',headers:{Origin:'https://other.example'}})).status,403);
});
test('profile saves, logout invalidates the session, login restores it', async () => {
  assert.equal((await call('/api/profile',{name:'Updated Explorer',location:'Delhi',bio:'Heritage walks'})).status,200);
  assert.equal((await call('/api/profile',{name:'Nobody'},'')).status,401);
  assert.equal((await call('/api/logout',{})).status,200); assert.equal((await (await call('/api/session')).json()).user,null);
  assert.equal((await call('/api/login',{email:'demo@example.test',password:'Wrong password'},'')).status,401);
  const response=await call('/api/login',{email:'demo@example.test',password:'Demo password 123'},'');assert.equal(response.status,200);
  assert.equal((await response.json()).user.name,'Updated Explorer');
});
test('all pages and imported assets load; account JSON is never public', async () => {
  for (const page of ['index','discover','explore','guides','profile','leaderboard','crew','login','register']) assert.equal((await call('/'+page+'.html')).status,200);
  for (const route of ['/assets/js/site.js','/assets/js/explore-live.js','/assets/css/explore-integration.css']) assert.equal((await call(route)).status,200);
  assert.equal((await call('/data/users.json')).status,404);
  const stats=await (await call('/api/stats')).json(); assert.equal(stats.gems,1); assert.equal(stats.explorers,1); assert.equal(stats.cities,1);
});
