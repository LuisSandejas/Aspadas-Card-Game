// ─────────────────────────────────────────────────────────────────────────────
//  ASPADAS relay server: serves the built game (dist/) and relays messages
//  between players in the same room over WebSocket (/ws?room=CODE).
//  The host's browser runs the authoritative match; the server never sees
//  game logic, and per-player views are end-to-end encrypted (AES-GCM).
//
//    npm run build && npm start          → http://localhost:8080
//    PORT=3000 npm start
// ─────────────────────────────────────────────────────────────────────────────
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocketServer } from "ws";

const PORT = Number(process.env.PORT) || 8080;
const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..", "dist");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png", ".json": "application/json" };
const MAX_MSG = 64 * 1024;
const MAX_ROOM = 8;

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", "http://x");
    let path = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, "");
    if (path === "/" || path === "\\") path = "/index.html";
    const file = join(ROOT, path);
    if (!file.startsWith(ROOT)) throw new Error("bad path");
    const body = await readFile(file);
    res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream", "cache-control": "no-cache" });
    res.end(body);
  } catch {
    try {
      const body = await readFile(join(ROOT, "index.html"));
      res.writeHead(200, { "content-type": TYPES[".html"] });
      res.end(body);
    } catch {
      res.writeHead(404, { "content-type": "text/plain" });
      res.end("Build the game first: npm run build");
    }
  }
});

/** room code → set of sockets */
const rooms = new Map();
const wss = new WebSocketServer({ server, path: "/ws", maxPayload: MAX_MSG });

wss.on("connection", (ws, req) => {
  const room = (new URL(req.url ?? "", "http://x").searchParams.get("room") ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
  if (!room) return ws.close(1008, "room required");
  let set = rooms.get(room);
  if (!set) rooms.set(room, (set = new Set()));
  if (set.size >= MAX_ROOM) return ws.close(1013, "room full");
  set.add(ws);
  ws.isAlive = true;
  ws.on("pong", () => (ws.isAlive = true));
  ws.on("message", (data, isBinary) => {
    if (isBinary) return;
    for (const peer of set) if (peer !== ws && peer.readyState === 1) peer.send(data.toString());
  });
  ws.on("close", () => {
    set.delete(ws);
    if (!set.size) rooms.delete(room);
  });
});

// drop dead connections
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) {
      ws.terminate();
      continue;
    }
    ws.isAlive = false;
    ws.ping();
  }
}, 30000).unref();

server.listen(PORT, () => console.log(`ASPADAS → http://localhost:${PORT}  (relay at /ws)`));
