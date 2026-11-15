const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const ROOT = __dirname;
const DATA = process.env.UNVEIL_DATA_DIR || path.join(ROOT, 'data');
const categories = new Set(['Heritage & Culture', 'Historical Architecture', 'Nature & Heritage', 'Street Food', 'Spiritual Heritage', 'Hidden Cafés']);
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png' };
let queue = Promise.resolve();
const fail = (message, status = 400) => Object.assign(new Error(message), { status });
async function read(name) {
  try {
    const rows = JSON.parse(await fs.readFile(path.join(DATA, name + '.json'), 'utf8'));
    if (!Array.isArray(rows)) throw Error('Invalid data');
    return rows;
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw fail('Saved data could not be read. Existing files have been preserved.', 500);
  }
}
function append(name, row) {
  const task = queue.then(async () => {
    const rows = await read(name);
    rows.push(row);
    await fs.mkdir(DATA, { recursive: true });
    const target = path.join(DATA, name + '.json');
    const temporary = target + '.tmp';
    await fs.writeFile(temporary, JSON.stringify(rows, null, 2) + '\n');
    await fs.rename(temporary, target);
    return row;
  });
  queue = task.catch(() => {});
  return task;
}
async function body(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 8 * 1024 * 1024) throw fail('Submission is too large.', 413);
    chunks.push(chunk);
  }
  let value;
  try { value = JSON.parse(Buffer.concat(chunks).toString()); } catch { throw fail('Send valid JSON.'); }
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw fail('Send a form object.');
  return value;
}
function text(value, min, max, label) {
  if (typeof value !== 'string' || value.trim().length < min || value.trim().length > max) throw fail(`${label} must contain ${min}–${max} characters.`);
  return value.trim();
}
function json(response, status, value) {
  response.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  response.end(JSON.stringify(value));
}
async function handle(request, response) {
  const url = new URL(request.url, 'http://localhost');
  const name = url.pathname === '/api/gems' ? 'gems' : url.pathname === '/api/comments' ? 'comments' : null;
  if (name) {
    if (request.method === 'GET') return json(response, 200, { [name]: await read(name) });
    if (request.method !== 'POST') return json(response, 405, { error: 'Use GET or POST.' });
    const input = await body(request);
    const row = { id: randomUUID(), createdAt: new Date().toISOString() };
    if (name === 'gems') {
      Object.assign(row, {
        title: text(input.title, 3, 80, 'Title'), location: text(input.location, 2, 120, 'Location'),
        description: text(input.description, 20, 1000, 'Description'), category: input.category, image: input.image ?? null
      });
      if (!categories.has(row.category)) throw fail('Select a valid category.');
      if (row.image !== null) {
        if (typeof row.image !== 'string' || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(row.image)) throw fail('Choose a JPG, PNG, or WEBP image.');
        if (Buffer.from(row.image.split(',')[1], 'base64').length > 5 * 1024 * 1024) throw fail('Image must be 5 MB or smaller.');
      }
    } else {
      Object.assign(row, { gemId: text(input.gemId, 1, 500, 'Gem ID'), text: text(input.text, 1, 1000, 'Comment'), author: 'You' });
    }
    await append(name, row);
    return json(response, 201, { [name === 'gems' ? 'gem' : 'comment']: row });
  }
  if (!['GET', 'HEAD'].includes(request.method)) throw fail('Method not allowed.', 405);
  let pathname;
  try { pathname = decodeURIComponent(url.pathname); } catch { throw fail('Invalid path.'); }
  if (pathname === '/') pathname = '/index.html';
  // Serve only public pages and assets; never expose database files or source/configuration.
  if (!(/^\/[a-zA-Z0-9_-]+\.html$/.test(pathname) || pathname === '/style.css' || pathname.startsWith('/assets/'))) throw fail('Not found.', 404);
  const file = path.resolve(ROOT, '.' + pathname);
  if (!file.startsWith(ROOT + path.sep) || pathname.split('/').some(part => part.startsWith('.'))) throw fail('Not found.', 404);
  let content;
  try { content = await fs.readFile(file); } catch { throw fail('Not found.', 404); }
  response.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream', 'X-Content-Type-Options': 'nosniff' });
  response.end(request.method === 'HEAD' ? undefined : content);
}
const server = http.createServer((request, response) => {
  handle(request, response).catch(error => {
    json(response, error.status || 500, { error: error.status ? error.message : 'Could not save your submission. Please try again.' });
  });
});
if (require.main === module) server.listen(Number(process.env.PORT) || 3000, '127.0.0.1', () => console.log('Unveil: http://localhost:' + server.address().port));
module.exports = { server };
