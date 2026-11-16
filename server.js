
const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = 3000;
const ROOT = __dirname;
const DATA_FILE = path.join(ROOT, "crews.json");

if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, "[]");
}

const mimeTypes = {
    ".html": "text/html",
    ".css": "text/css",
    ".js": "application/javascript",
    ".json": "application/json",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".svg": "image/svg+xml"
};

const server = http.createServer((req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");

    if (req.method === "OPTIONS") {
        res.writeHead(204);
        return res.end();
    }

    if (req.url === "/api/crews" && req.method === "GET") {
        const crews = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
        res.writeHead(200, { "Content-Type": "application/json" });
        return res.end(JSON.stringify(crews));
    }

    if (req.url === "/api/crews" && req.method === "POST") {
        let body = "";

        req.on("data", chunk => {
            body += chunk;
            if (body.length > 100000) {
                req.destroy();
            }
        });

        req.on("end", () => {
            try {
                const crew = JSON.parse(body);

                if (!crew.name || !crew.destination || !crew.description ||
                    !crew.startDate || !crew.endDate ||
                    !Number.isInteger(crew.memberLimit) ||
                    crew.memberLimit < 2 || crew.memberLimit > 50) {
                    res.writeHead(400);
                    return res.end(JSON.stringify({ message: "Invalid crew details" }));
                }

                const crews = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
                crews.push(crew);

                fs.writeFileSync(DATA_FILE, JSON.stringify(crews, null, 2));

                res.writeHead(201, { "Content-Type": "application/json" });
                res.end(JSON.stringify({ message: "Crew saved successfully" }));
            } catch (error) {
                res.writeHead(400, { "Content-Type": "application/json" });
                res.end(JSON.stringify({ message: "Unable to save crew" }));
            }
        });

        return;
    }

    if (req.method !== "GET" && req.method !== "HEAD") {
        res.writeHead(405);
        return res.end("Method not allowed");
    }

    let requestedPath;

    try {
        requestedPath = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    } catch {
        res.writeHead(400);
        return res.end("Invalid URL");
    }

    if (requestedPath === "/") requestedPath = "/index.html";

    const filePath = path.resolve(ROOT, "." + requestedPath);

    if (!filePath.startsWith(ROOT + path.sep)) {
        res.writeHead(403);
        return res.end("Forbidden");
    }

    fs.readFile(filePath, (error, content) => {
        if (error) {
            res.writeHead(404);
            return res.end("File not found");
        }

        const contentType = mimeTypes[path.extname(filePath)] || "application/octet-stream";
        res.writeHead(200, { "Content-Type": contentType });

        if (req.method === "HEAD") return res.end();
        res.end(content);
    });
});

server.listen(PORT, () => {
    console.log(`Unveil server running at http://localhost:${PORT}`);
});
