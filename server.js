const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const { randomUUID } = require("node:crypto");

const ROOT = __dirname;
const DATA_FILE = process.env.UNVEIL_GEMS_FILE || path.join(ROOT, "data", "gems.json");
const PORT = Number(process.env.PORT) || 3000;
const MIME_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp"
};

async function readGems() {
  try {
    const parsed = JSON.parse(await fs.readFile(DATA_FILE, "utf8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

async function writeGems(gems) {
  await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
  const temporaryFile = `${DATA_FILE}.tmp`;
  await fs.writeFile(temporaryFile, `${JSON.stringify(gems, null, 2)}\n`, "utf8");
  await fs.rename(temporaryFile, DATA_FILE);
}

function sendJson(response, statusCode, body) {
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  response.end(JSON.stringify(body));
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    request.on("data", chunk => {
      body += chunk;
      if (body.length > 32_768) {
        reject(Object.assign(new Error("Request body is too large."), { statusCode: 413 }));
        request.destroy();
      }
    });
    request.on("end", () => resolve(body));
    request.on("error", reject);
  });
}

function cleanText(value, maxLength) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function validCoordinate(value, min, max) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= min && number <= max ? number : null;
}

async function handleApi(request, response) {
  if (request.method === "GET") {
    sendJson(response, 200, { gems: await readGems() });
    return;
  }
  if (request.method !== "POST") {
    response.setHeader("Allow", "GET, POST");
    sendJson(response, 405, { error: "Use GET or POST for /api/gems." });
    return;
  }

  let input;
  try {
    input = JSON.parse(await readBody(request));
  } catch (error) {
    sendJson(response, error.statusCode || 400, { error: error.statusCode ? error.message : "Request body must be valid JSON." });
    return;
  }
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    sendJson(response, 400, { error: "Request body must be a gem object." });
    return;
  }

  const gem = {
    id: randomUUID(),
    title: cleanText(input.title || input.name, 120),
    location: cleanText(input.location || input.place, 180),
    category: cleanText(input.category, 80),
    description: cleanText(input.description, 1200),
    imageUrl: typeof input.imageUrl === "string" && /^https?:\/\//i.test(input.imageUrl) ? input.imageUrl.slice(0, 1000) : "",
    latitude: validCoordinate(input.latitude, -90, 90),
    longitude: validCoordinate(input.longitude, -180, 180),
    likes: 0,
    createdAt: new Date().toISOString()
  };
  if (!gem.title || !gem.location || !gem.category || !gem.description) {
    sendJson(response, 400, { error: "Title, location, category, and description are required." });
    return;
  }

  try {
    const gems = await readGems();
    gems.push(gem);
    await writeGems(gems);
    sendJson(response, 201, { gem });
  } catch (error) {
    console.error("Could not save a gem:", error.message);
    sendJson(response, 500, { error: "The gem could not be saved. Check the server data folder." });
  }
}

async function handleRequest(request, response) {
  const url = new URL(request.url, `http://${request.headers.host || "localhost"}`);
  if (url.pathname === "/api/gems") {
    await handleApi(request, response);
    return;
  }
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" });
    response.end("Method not allowed");
    return;
  }

  let pathname;
  try { pathname = decodeURIComponent(url.pathname); } catch {
    response.writeHead(400);
    response.end("Bad path");
    return;
  }
  if (pathname === "/") pathname = "/index.html";
  const filePath = path.resolve(ROOT, `.${pathname}`);
  if (!filePath.startsWith(`${ROOT}${path.sep}`)) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }
  try {
    const content = await fs.readFile(filePath);
    response.writeHead(200, {
      "Content-Type": MIME_TYPES[path.extname(filePath).toLowerCase()] || "application/octet-stream",
      "X-Content-Type-Options": "nosniff"
    });
    response.end(request.method === "HEAD" ? undefined : content);
  } catch (error) {
    response.writeHead(error.code === "ENOENT" ? 404 : 500, { "Content-Type": "text/plain; charset=utf-8" });
    response.end(error.code === "ENOENT" ? "Not found" : "Could not read file");
  }
}

const server = http.createServer((request, response) => {
  handleRequest(request, response).catch(error => {
    console.error("Request failed:", error.message);
    if (!response.headersSent) sendJson(response, 500, { error: "Internal server error." });
    else response.destroy();
  });
});

server.listen(PORT, () => console.log(`Unveil is running at http://localhost:${PORT}`));
