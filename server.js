import { snapshot } from "./dist/snapshot.js";
import http from "node:http";
import { readFile } from "node:fs/promises";
import { WebSocketServer } from "ws";
import { room } from "./dist/world.js";
const server = http.createServer(async (req, res) => {
  let path = req.url.split("?")[0];
  if (path === "/") path = "/index.html";
  if (path === "/mode" && !process.env.STATIC_PREVIEW) return res.end("socket");
  let mime = {
    html: "text/html",
    js: "text/javascript",
    png: "image/png",
    glb: "model/gltf-binary",
    mp3: "audio/mpeg",
    wav: "audio/wav",
    hdr: "application/octet-stream",
    svg: "image/svg+xml",
    css: "text/css",
    txt: "text/plain",
    woff2: "font/woff2",
  }[path.split(".").pop()];
  try {
    if (!mime || !/^\/[\w.-]+$/.test(path)) throw Error();
    let data = await readFile(new URL("./dist" + path, import.meta.url));
    res.setHeader("Content-Type", mime);
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end();
  }
});
const rooms = new Map();
new WebSocketServer({ server, maxPayload: 1024 }).on("connection", (ws) => {
  let g,
    p,
    timeout = setTimeout(() => ws.terminate(), 10000);
  ws.on("message", (data) => {
    try {
      let o = JSON.parse(data);
      if (p) {
        p.tap |= o & ~p.keys & 368;
        p.keys = o | 0;
        return;
      }
      if (!o || typeof o.name !== "string") return;
      let code = String(o.code);
      if (o.mode === "join") g = rooms.get(code);
      else {
        if (o.mode === "online")
          g = [...rooms.values()].find((r) => r.open && r.clients.size < 8);
        if (!g) {
          do {
            code = String(100000 + Math.floor(Math.random() * 900000));
          } while (rooms.has(code));
          g = Object.assign(room(code, o), {
            clients: new Set(),
            open: o.mode === "online",
          });
          rooms.set(code, g);
        }
      }
      if (!g || !(p = g.add(o))) return ws.close(4000, "Room missing or full");
      clearTimeout(timeout);
      g.fill();
      g.clients.add(ws);
      ws.send(JSON.stringify({ id: p.id }));
    } catch {
      ws.close(4000, "Invalid request");
    }
  });
  ws.on("close", () => {
    clearTimeout(timeout);
    if (p) {
      g.remove(p);
      g.clients.delete(ws);
    }
  });
});
let frame = 0;
setInterval(() => {
  frame++;
  for (let [code, g] of rooms) {
    if (!g.clients.size) {
      rooms.delete(code);
      continue;
    }
    g.tick(1 / 60);
    if (frame % 3) continue;
    let state = snapshot(g.state()),
      msg = JSON.stringify(state);
    for (let c of g.clients) if (c.bufferedAmount < 100000) c.send(msg);
    if (!state.remaining) {
      rooms.delete(code);
      for (let c of g.clients) c.close();
    }
  }
}, 1000 / 60);
server.listen(process.env.PORT || 3000, () =>
  console.log("http://localhost:" + server.address().port),
);
