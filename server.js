const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID, randomBytes, scrypt: scryptCallback, timingSafeEqual } = require('node:crypto');
const { promisify } = require('node:util');
const scrypt = promisify(scryptCallback);
const sessions = new Map();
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
function transaction(operation) {
  const task = queue.then(operation);
  queue = task.catch(() => {});
  return task;
}
async function write(name, rows) {
  await fs.mkdir(DATA, { recursive: true });
  const target = path.join(DATA, name + ".json");
  await fs.writeFile(target + ".tmp", JSON.stringify(rows, null, 2) + "\n");
  await fs.rename(target + ".tmp", target);
}
function append(name, row) {
  return transaction(async () => {
    const rows = await read(name);
    rows.push(row);
    await write(name, rows);
    return row;
  });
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
function publicUser(user) {
  return user ? { id: user.id, name: user.name, email: user.email, location: user.location || '', bio: user.bio || '', createdAt: user.createdAt } : null;
}
function token(request) { return /(?:^|; )unveil_session=([a-f0-9]+)/.exec(request.headers.cookie || '')?.[1]; }
async function currentUser(request) {
  const session = sessions.get(token(request));
  if (!session || session.expires < Date.now()) { sessions.delete(token(request)); return null; }
  return (await read('users')).find(user => user.id === session.id) || null;
}
function startSession(response, user) {
  for (const [key, session] of sessions) if (session.expires < Date.now()) sessions.delete(key);
  const value = randomBytes(32).toString('hex');
  sessions.set(value, { id: user.id, expires: Date.now() + 86400000 });
  response.setHeader('Set-Cookie', `unveil_session=${value}; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400`);
}
async function authentication(request, response, route) {
  if (route === '/api/session' && request.method === 'GET') return json(response, 200, { user: publicUser(await currentUser(request)) });
  if (request.method !== 'POST') throw fail('Use POST.', 405);
  if (route === '/api/logout') {
    sessions.delete(token(request));
    response.setHeader('Set-Cookie', 'unveil_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');
    return json(response, 200, { message: 'Logged out.' });
  }
  const input = await body(request);
  if (route === '/api/profile') {
    const user = await currentUser(request);
    if (!user) throw fail('Please log in to edit your profile.', 401);
    const updated = { ...user, name: text(input.name, 2, 80, 'Name'), location: text(input.location || '', 0, 120, 'Location'), bio: text(input.bio || '', 0, 500, 'Bio') };
    await transaction(async () => {
      const users = await read('users');
      await write('users', users.map(row => row.id === user.id ? updated : row));
    });
    return json(response, 200, { user: publicUser(updated) });
  }
  const email = text(input.email, 3, 254, 'Email').toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw fail('Enter a valid email address.');
  if (typeof input.password !== 'string' || input.password.length < 8 || input.password.length > 128) throw fail('Password must contain 8–128 characters.');
  const password = input.password;
  if (route === '/api/register' || route === '/register') {
    const salt = randomBytes(16).toString('hex');
    const passwordHash = (await scrypt(password, salt, 64)).toString('hex');
    const user = { id: randomUUID(), name: text(input.name || input.fullName, 2, 80, 'Name'), email, salt, passwordHash, createdAt: new Date().toISOString() };
    await transaction(async () => {
      const users = await read('users');
      if (users.some(row => row.email === email)) throw fail('An account with this email already exists. Log in instead.', 409);
      users.push(user);
      await write('users', users);
    });
    startSession(response, user);
    return json(response, 201, { user: publicUser(user) });
  }
  const user = (await read('users')).find(row => row.email === email);
  const actual = await scrypt(password, user?.salt || 'invalid-account', 64);
  if (!user || !timingSafeEqual(actual, Buffer.from(user.passwordHash, 'hex'))) throw fail('Invalid email or password.', 401);
  startSession(response, user);
  return json(response, 200, { user: publicUser(user) });
}
function crewMembers(crew) {
  return Array.isArray(crew.memberIds) ? [...new Set(crew.memberIds)] : (crew.authorId ? [crew.authorId] : []);
}
function publicCrew(crew, user) {
  const { memberIds, ...fields } = crew;
  const members = crewMembers(crew);
  return { ...fields, members: members.length, memberLimit: crew.memberLimit || 50, joined: Boolean(user && members.includes(user.id)) };
}
function validDate(value, label) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw fail(`Enter a valid ${label}.`);
  const date = new Date(value + 'T00:00:00Z');
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw fail(`Enter a valid ${label}.`);
  return value;
}
async function crewMembership(request, response, id) {
  if (request.method !== 'POST') throw fail('Use POST.', 405);
  const user = await currentUser(request);
  if (!user) throw fail('Log in to join or leave a crew.', 401);
  const input = await body(request);
  if (typeof input.join !== 'boolean') throw fail('Specify whether to join or leave.');
  const result = await transaction(async () => {
    const crews = await read('crews');
    const crew = crews.find(row => row.id === id);
    if (!crew) throw fail('This crew was not found.', 404);
    const members = crewMembers(crew);
    const index = members.indexOf(user.id);
    if (input.join && index < 0) {
      if (members.length >= (crew.memberLimit || 50)) throw fail('This crew is full.', 409);
      members.push(user.id);
    } else if (!input.join && index >= 0) members.splice(index, 1);
    crew.memberIds = members;
    await write('crews', crews);
    return publicCrew(crew, user);
  });
  return json(response, 200, { crew: result });
}
async function handle(request, response) {
  const url = new URL(request.url, 'http://localhost');
  if (request.method === 'POST' && request.headers.origin && request.headers.origin !== `http://${request.headers.host}`) throw fail('Open the form on the Unveil website.', 403);
  if (['/api/session', '/api/register', '/api/login', '/api/logout', '/api/profile', '/register', '/login'].includes(url.pathname)) return authentication(request, response, url.pathname);
  if (url.pathname === '/api/stats' && request.method === 'GET') {
    const [gems, users] = await Promise.all([read('gems'), read('users')]);
    return json(response, 200, { gems: gems.length, explorers: users.length, cities: new Set(gems.map(gem => gem.location.trim().toLowerCase())).size });
  }
  const membership = /^\/api\/crews\/([a-f0-9-]+)\/membership$/.exec(url.pathname);
  if (membership) return crewMembership(request, response, membership[1]);
  const name = ({ '/api/gems': 'gems', '/api/comments': 'comments', '/api/guides': 'guides', '/api/crews': 'crews' })[url.pathname];
  if (name) {
    if (request.method === 'GET') {
      const rows = await read(name);
      const user = name === 'crews' ? await currentUser(request) : null;
      return json(response, 200, { [name]: name === 'crews' ? rows.map(crew => publicCrew(crew, user)) : rows });
    }
    if (request.method !== 'POST') return json(response, 405, { error: 'Use GET or POST.' });
    const input = await body(request);
    const user = await currentUser(request);
    const row = { id: randomUUID(), createdAt: new Date().toISOString(), authorId: user?.id || null, author: user?.name || 'Traveler' };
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
      for (const [key, min, max] of [['latitude', -90, 90], ['longitude', -180, 180]]) {
        const value = input[key];
        if (value === undefined || value === null || value === '') row[key] = null;
        else if (!Number.isFinite(Number(value)) || Number(value) < min || Number(value) > max) throw fail('Enter valid map coordinates.');
        else row[key] = Number(value);
      }
    } else if (name === 'guides') {
      Object.assign(row, { title: text(input.title, 3, 80, 'Guide title'), destination: text(input.destination, 2, 120, 'Destination'), description: text(input.description, 20, 1000, 'Description'), duration: text(input.duration, 1, 30, 'Duration'), category: input.category, budget: input.budget, tags: text(input.tags || '', 0, 120, 'Tags'), type: input.type || 'Personal Guide' });
      if (!['Food', 'Culture', 'Nature', 'Heritage', 'Architecture', 'Shopping', 'Adventure'].includes(row.category)) throw fail('Choose a guide category.');
      if (!['2 Days', '3 Days', '4 Days', '5 Days'].includes(row.duration)) throw fail('Choose a trip duration.');
      if (!['Budget', 'Moderate', 'Luxury'].includes(row.budget)) throw fail('Choose a budget.');
    } else if (name === 'crews') {
      if (!user) throw fail('Log in to create a crew.', 401);
      Object.assign(row, {
        name: text(input.name, 3, 80, 'Crew name'),
        description: text(input.description, 10, 1000, 'Description'),
        category: input.category || 'Travel',
        destination: text(input.destination || input.location, 2, 120, 'Destination'),
        startDate: validDate(input.startDate, 'start date'),
        endDate: validDate(input.endDate, 'end date'),
        memberLimit: input.memberLimit,
        memberIds: [user.id]
      });
      row.location = row.destination;
      if (row.endDate < row.startDate) throw fail('End date cannot be before start date.');
      if (!Number.isInteger(row.memberLimit) || row.memberLimit < 2 || row.memberLimit > 50) throw fail('Maximum members must be an integer from 2 to 50.');
      if (!['Travel', 'Food', 'Heritage', 'Nature', 'Photography'].includes(row.category)) throw fail('Choose a crew category.');
    } else {
      Object.assign(row, { gemId: text(input.gemId, 1, 500, 'Gem ID'), text: text(input.text, 1, 1000, 'Comment') });
    }
    await append(name, row);
    return json(response, 201, { [({gems: 'gem', comments: 'comment', guides: 'guide', crews: 'crew'})[name]]: name === 'crews' ? publicCrew(row, user) : row });
  }
  if (!['GET', 'HEAD'].includes(request.method)) throw fail('Method not allowed.', 405);
  let pathname;
  try { pathname = decodeURIComponent(url.pathname); } catch { throw fail('Invalid path.'); }
  if (['/', '/login.html', '/register.html'].includes(pathname)) pathname = '/index.html';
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
