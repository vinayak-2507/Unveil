process.env.UNVEIL_GEM_STORE = 'json';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
let server, base, directory;
before(async () => {
  directory = await fs.mkdtemp(path.join(os.tmpdir(), 'unveil-test-'));
  process.env.UNVEIL_DATA_DIR = directory;
  ({ server } = require('../server'));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  base = 'http://127.0.0.1:' + server.address().port;
});
after(async () => {
  await new Promise(resolve => server.close(resolve));
  await fs.rm(directory, { recursive: true, force: true });
});
const gem = { title: 'Quiet courtyard', location: 'Delhi', category: 'Heritage & Culture', description: 'A quiet historic courtyard with beautiful carvings.', image: null };
const post = (route, payload) => fetch(base + route, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
test('invalid submissions do not create files; backend enforces every field', async () => {
  for (const invalid of [{}, { ...gem, title: 'x' }, { ...gem, category: 'fake' }, { ...gem, description: 'short' }, { ...gem, image: 'javascript:alert(1)' }]) {
    assert.equal((await post('/api/gems', invalid)).status, 400);
  }
  assert.equal((await post('/api/comments', { gemId: 'test', text: ' ' })).status, 400);
  assert.deepEqual(await fs.readdir(directory), []);
});
test('concurrent submissions are saved once each and survive reopening the server', async () => {
  const responses = await Promise.all(Array.from({ length: 8 }, () => post('/api/gems', gem)));
  assert.ok(responses.every(response => response.status === 201));
  const disk = JSON.parse(await fs.readFile(path.join(directory, 'gems.json')));
  assert.equal(disk.length, 8);
  assert.equal(new Set(disk.map(item => item.id)).size, 8);
  await new Promise(resolve => server.close(resolve));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  base = 'http://127.0.0.1:' + server.address().port;
  const result = await (await fetch(base + '/api/gems')).json();
  assert.deepEqual(result.gems, disk);
});
test('comments save to their own JSON file with the correct gem ID', async () => {
  const response = await post('/api/comments', { gemId: 'static-123', text: '<script>example</script>' });
  assert.equal(response.status, 201);
  const { comment } = await response.json();
  const saved = JSON.parse(await fs.readFile(path.join(directory, 'comments.json')));
  assert.deepEqual(saved, [comment]);
  assert.equal(comment.gemId, 'static-123');
});
test('corrupted existing data is preserved and save failures are reported', async () => {
  const file = path.join(directory, 'gems.json');
  await fs.writeFile(file, '{broken');
  assert.equal((await fetch(base + '/api/gems')).status, 500);
  assert.equal((await post('/api/gems', gem)).status, 500);
  assert.equal(await fs.readFile(file, 'utf8'), '{broken');
});
test('pages and assets load, while private project files stay inaccessible', async () => {
  for (const route of ['/', '/discover.html', '/style.css', '/assets/js/app.js']) assert.equal((await fetch(base + route)).status, 200);
  for (const route of ['/server.js', '/package.json', '/data/gems.json', '/.git/config']) assert.equal((await fetch(base + route)).status, 404);
});
