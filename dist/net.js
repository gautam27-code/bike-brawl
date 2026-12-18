import { snapshot } from "./snapshot.js";
import { room } from "./world.js";
export function connect(opts, receive, error) {
  let done = false,
    peer,
    ws,
    remote,
    local,
    loop,
    attempt = 0,
    links = new Map();
  let timeout = setTimeout(
    () => fail("Connection timed out. Try again."),
    14000,
  );
  function stop() {
    done = true;
    clearTimeout(timeout);
    clearInterval(loop);
    ws?.close();
    peer?.destroy();
  }
  function fail(msg) {
    if (!done) {
      stop();
      error(msg);
    }
  }
  function accept(data) {
    if (done) return;
    if (data.players) clearTimeout(timeout);
    receive(data);
  }
  function simulate(code) {
    let g = room(code, opts);
    local = g.add(opts);
    g.fill();
    accept({ id: local.id });
    peer?.on("connection", (c) => {
      let p;
      c.on("data", (o) => {
        if (p) {
          p.tap |= o & ~p.keys & 368;
          p.keys = o | 0;
          return;
        }
        if (!o || typeof o.name !== "string" || !(p = g.add(o)))
          return c.send({ error: "Room full" });
        links.set(c, p);
        c.send({ id: p.id });
      });
      c.on("close", () => {
        links.delete(c);
        if (p) g.remove(p);
      });
    });
    loop = setInterval(() => {
      for (let i = 0; i < 3; i++) g.tick(1 / 60);
      let s = links.size ? snapshot(g.state()) : g.state();
      for (let c of links.keys()) if (c.open && c.bufferSize < 4) c.send(s);
      accept(structuredClone(s));
      if (!s.remaining) clearInterval(loop);
    }, 50);
  }
  function start() {
    let prefix = "bikebrawl-6b24083b-v7-",
      online = opts.mode === "online",
      join = opts.mode === "join";
    let code = join
      ? opts.code
      : online
        ? String(700000 + attempt)
        : String(Math.floor(100000 + Math.random() * 599999));
    let host = !join;
    function open() {
      let instance = (peer = new Peer(host ? prefix + code : undefined, {
        debug: 0,
      }));
      instance.on("error", (e) => {
        if (done || instance !== peer) return;
        if (host && e.type === "unavailable-id") {
          instance.destroy();
          if (online) {
            host = false;
            open();
          } else start();
          return;
        }
        if (local && e.type === "webrtc") return;
        fail(
          e.type === "peer-unavailable"
            ? "Room not found"
            : "Could not connect to multiplayer. Try Practice.",
        );
      });
      instance.on("open", () => {
        if (done) return;
        if (host) return simulate(code);
        let c = (remote = peer.connect(prefix + code, { reliable: true }));
        c.on("open", () => c.send(opts));
        c.on("data", (s) => {
          if (s.error) {
            if (online && attempt++ < 20) {
              peer = null;
              instance.destroy();
              start();
            } else fail(s.error);
          } else accept(s);
        });
        c.on("close", () => {
          if (instance === peer) fail("Host left the room");
        });
      });
    }
    open();
  }
  async function begin() {
    if (opts.mode === "practice") return simulate("SOLO");
    if (location.hostname.endsWith(".github.io")) return start();
    let mode = await fetch("mode")
      .then((r) => r.text())
      .catch(() => "");
    if (done) return;
    if (mode !== "socket") return start();
    ws = new WebSocket(
      (location.protocol === "https:" ? "wss://" : "ws://") + location.host,
    );
    ws.onopen = () => ws.send(JSON.stringify(opts));
    ws.onmessage = (e) => accept(JSON.parse(e.data));
    ws.onclose = (e) => fail(e.reason || "Connection closed");
  }
  begin().catch(() => fail("Unable to start multiplayer"));
  return {
    stop,
    send(k) {
      if (local) {
        local.tap |= k & ~local.keys & 368;
        local.keys = k;
      } else if (remote?.open) remote.send(k);
      else if (ws?.readyState === 1) ws.send(String(k));
    },
  };
}
