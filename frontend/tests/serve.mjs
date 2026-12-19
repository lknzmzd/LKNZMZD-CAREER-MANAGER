// Serve the built assets under the same global headers as Pages, without an API.
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { extname, join } from "node:path";

const mime = { ".txt": "text/plain", ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const headers = Object.fromEntries(readFileSync("dist/_headers", "utf8").trim().split("\n").slice(1).map(line => {
  const idx = line.indexOf(":");
  return [line.slice(0, idx).trim(), line.slice(idx + 1).trim()];
}));
createServer((req, res) => {
  const path = req.url === "/" ? "/index.html" : req.url;
  if (/^\/(index\.html|assets\/[\w.-]+)$/.test(path) && mime[extname(path)]) {
    try {
      const file = readFileSync(join("dist", path));
      res.writeHead(200, { ...headers, "Content-Type": mime[extname(path)] });
      res.end(file);
      return;
    } catch { /* Missing asset */ }
  }
  res.writeHead(404);
  res.end();
}).listen(4180, "127.0.0.1");
