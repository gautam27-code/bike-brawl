import { phoneDisplay, touchControls } from "./mobile.js";
import { bikes, colors, items, icons, maps, layout } from "./world.js";
import { asset } from "./assets.js";
import { showroom } from "./showroom.js";
import { preview, scene } from "./scene.js";
import { connect } from "./net.js";
import * as audio from "./audio.js";
const $ = (id) => document.getElementById(id),
  on = (id, fn) => ($(id).onclick = fn),
  dlg = $("dialog");
let opts = {
    name: "Rider",
    bike: 0,
    color: colors[0],
    gear: 0,
    map: 0,
    time: 5,
  },
  net,
  state,
  id,
  me,
  draw,
  cam = 0,
  last = 0,
  token = 0,
  keys = 0,
  noticeTimer;
try {
  showroom($("studio"), opts);
} catch (e) {
  console.error(e);
}
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
function modal(title, content) {
  dlg.innerHTML =
    '<button class="close" aria-label="Close"><img src="x.svg"></button><h2>' +
    title +
    "</h2>" +
    content;
  dlg.querySelector(".close").onclick = () => dlg.close();
  if (!dlg.open) dlg.showModal();
}
document.addEventListener("click", (e) => {
  if (e.target.closest("button")) {
    audio.init();
    audio.tone();
  }
});
on("help", () => {
  modal(
    "How to play",
    '<p>Score one point per knockout. The highest score when time runs out wins.</p><p>WASD / Arrow keys · Ride and steer<br>Space · Use a pickup or swing your sword<br>Q / E · Kick left or right every 30 seconds<br>C · Chase, first person, wide or cinematic view<br>V · Cinematic camera<br>M · Toggle sound, including Hindi knockout lines</p><p>Ride through a ? box with an empty slot. Hold fire for automatic weapons. Red radar dots are rivals. Share your room code to invite friends.</p><button id="hearVoice">Preview Hindi voice</button><button class="yellow" id="solo">Practice with bots</button>',
  );
  on("hearVoice", () => {
    if (!audio.enabled) mute();
    audio.init();
    audio.callout();
  });
  on("solo", () => play("practice"));
});
function mute() {
  audio.toggle();
  for (let key of ["mute", "sound"])
    $(key).firstChild.src = audio.enabled ? "volume-2.svg" : "volume-x.svg";
}
on("sound", mute);
on("mute", mute);
on("full", () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement
        .requestFullscreen()
        .catch(() =>
          modal("Full screen", "Full screen is unavailable in this browser."),
        ),
);
function choices(key, list, values = list) {
  let box = $(key);
  box.innerHTML = list
    .map(
      (v, i) =>
        "<button " +
        (key === "color"
          ? 'aria-label="' + v + '" style="background:' + v + '"'
          : "") +
        ' class="' +
        (key === "color" ? "swatch " : "") +
        (opts[key] === values[i] ? "selected" : "") +
        '">' +
        (key === "color" ? "" : v) +
        "</button>",
    )
    .join("");
  Array.from(box.children).forEach(
    (b, i) =>
      (b.onclick = () => {
        opts[key] = values[i];
        choices(key, list, values);
        if ($("preview")) showBike();
      }),
  );
}
function showBike() {
  $("model").textContent = $("bikeName").textContent = bikes[opts.bike];
  preview($("preview"), opts);
}
on("garage", () => {
  modal(
    "Garage",
    '<div id="preview"></div><div class="row"><button id="prev">❮</button><strong style="flex:4;text-align:center;font-size:24px" id="bikeName"></strong><button id="next">❯</button></div><small>PAINT</small><div class="row" id="color"></div><small>ACCESSORY</small><div class="row" id="gear"></div><button class="yellow" id="done">Done</button>',
  );
  choices("color", colors);
  choices("gear", ["Stock", "Wing", "Bags", "Horns"], [0, 1, 2, 3]);
  showBike();
  for (let i of [-1, 1])
    on(i < 0 ? "prev" : "next", () => {
      opts.bike = (opts.bike + i + 10) % 10;
      showBike();
    });
  on("done", () => dlg.close());
});
on("create", () => {
  modal(
    "Create room",
    '<small>ARENA</small><div id="map" class="row"></div><small>ROUND LENGTH</small><div id="time" class="row"></div><p>Invite riders using the six-digit code shown under the match timer.</p><button class="yellow" id="start">Start match</button>',
  );
  choices("map", maps, [0, 1]);
  choices("time", ["3 min", "5 min", "10 min", "15 min"], [3, 5, 10, 15]);
  on("start", () => play("create"));
});
on("join", () => {
  modal(
    "Join room",
    '<form id="form"><input required pattern="[0-9]{6}" placeholder="Room ID" aria-label="Room ID" maxlength="6" inputmode="numeric" id="code"><button class="yellow">Join room</button></form>',
  );
  $("code").focus();
  $("form").onsubmit = (e) => {
    e.preventDefault();
    play("join", $("code").value);
  };
});
on("online", () => play("online"));
const display = phoneDisplay($("game"));
function leave() {
  releaseTouches();
  display.exit();
  token++;
  net?.stop();
  net = null;
  draw?.dispose();
  state = me = draw = null;
  keys = cam = 0;
  audio.speed(null);
  $("game").hidden = true;
  $("home").hidden = false;
  $("notice").textContent = "";
  dlg.oncancel = null;
  dlg.close();
}
on("exit", leave);
async function play(mode, code) {
  display.enter();
  audio.init();
  const motorReady = audio.preloadEngine(opts.bike);
  opts.name = $("nickname").value.trim() || "Rider";
  let round = ++token;
  modal("Connecting…", "<p>Loading 3D models and finding your arena…</p>");
  dlg.oncancel = leave;
  dlg.querySelector(".close").onclick = leave;
  try {
    const ids =
      mode === "join" || mode === "online"
        ? [opts.bike, 10]
        : [
            opts.bike,
            10,
            ...new Set(
              courses[opts.map].props
                .map((p) => p.kind)
                .filter(Number.isInteger),
            ),
          ];
    await Promise.all([...ids.map(asset), motorReady]);
    if (token !== round) return;
  } catch (e) {
    console.warn("Asset preload failed", e);
  }
  if (token !== round) return;
  net = connect(
    { ...opts, mode, code },
    (s) => {
      if (round !== token) return;
      if (s.id) {
        id = s.id;
        return;
      }
      if (!draw) {
        dlg.close();
        dlg.oncancel = null;
        $("game").hidden = false;
        $("home").hidden = true;
        try {
          draw = scene($("view"), s.map);
        } catch (e) {
          console.error(e);
          leave();
          modal("Graphics error", "Enable WebGL 2 to play.");
          return;
        }
        last = performance.now();
        function loop(t) {
          if (token !== round || !draw) return;
          draw(state, me, cam, Math.min(0.1, (t - last) / 1000), $("tags"));
          last = t;
          requestAnimationFrame(loop);
        }
        requestAnimationFrame(loop);
      }
      const pending = state?.events || [];
      state = s;
      let old = me?.item;
      me = s.players.find((p) => p.id === id);
      if (!me) return leave();
      if (me.item >= 0 && old !== me.item) {
        audio.tone(440, 1320, 0.25);
        notice(items[me.item]);
      }
      for (let e of s.events) {
        if (e.splash) {
          if (e.splash === id) {
            notice("Back on the road in 2s");
            audio.effect("splash", 1.2);
          }
        } else if (e.impact !== undefined) {
          audio.effect(
            "impact",
            0.83 / (1 + Math.hypot(me.x - e.x, me.z - e.z) / 9),
          );
        } else if (e.kill) {
          audio.tone(115, 28, 0.48, "sine");
          if (e.kill === id) {
            notice("Yee mara " + e.target);
            audio.callout();
          }
          if (e.victim === id) notice("doomed by " + e.who);
        } else if (e.id === id && [1, 3, 4, 11].includes(e.type)) {
          audio.effect("blast", e.type === 4 ? 0.49 : 1);
          audio.tone(160, 42, 0.17, "triangle", 0.61);
        } else if (e.id === id)
          audio.tone(
            [1400, 250, 120, 700, 170, 1100, 250, 850, 440, 100, 1800, 500][
              e.type
            ],
            e.type * 36 + 40,
            e.type === 4 ? 0.09 : 0.36,
            "sawtooth",
          );
      }
      // Keep undrawn impacts when network snapshots outpace the GPU.
      if (pending.length) s.events = pending.concat(s.events).slice(-96);
      audio.speed(me);
      hud();
      if (!state.remaining) {
        let results = $("board").innerHTML;
        leave();
        modal(
          "Final standings",
          results + '<button id="back" class="yellow">Back to lobby</button>',
        );
        on("back", () => dlg.close());
      }
    },
    (msg) => {
      if (round === token) {
        leave();
        modal(
          "Connection lost",
          "<p>" +
            esc(msg) +
            '</p><button id="solo" class="yellow">Practice with bots</button>',
        );
        on("solo", () => play("practice"));
      }
    },
  );
}
function notice(text) {
  $("notice").textContent = text;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => ($("notice").textContent = ""), 1800);
}
let courses = [layout(0), layout(1)];
function hud() {
  let { players, remaining, code, map } = state,
    rank = [...players].sort(
      (a, b) => b.score - a.score || a.deaths - b.deaths,
    );
  let t = Math.ceil(remaining);
  $("clock").innerHTML =
    Math.floor(t / 60) +
    ":" +
    String(t % 60).padStart(2, "0") +
    "<small>ROOM " +
    esc(code) +
    "</small>";
  $("board").innerHTML =
    "<small>RANK &nbsp; RIDER <span>PTS</span></small>" +
    rank
      .map(
        (p, i) =>
          '<div style="color:' +
          (p === me ? "#ffe539" : "white") +
          '"><span>' +
          Number(p.score) +
          "</span>" +
          (i + 1) +
          " &nbsp; " +
          esc(p.name) +
          (p.bot ? " · AI" : "") +
          " &nbsp; </div>",
      )
      .join("");
  $("tags").innerHTML = players
    .map(
      (p) =>
        "<b hidden>#" +
        (rank.indexOf(p) + 1) +
        " " +
        esc(p.name) +
        '<i style="width:' +
        Math.max(0, Math.min(100, +p.hp)) +
        '%"></i></b>',
    )
    .join("");
  $("speed").innerHTML =
    Math.round(Math.abs(me.v) * 3.6) +
    " km/h<small>♥ " +
    Number(me.hp) +
    " HP " +
    (me.ice ? "ICE" : me.guard ? "SHIELD" : "") +
    "</small>";
  $("power").innerHTML =
    (me.item < 0
      ? "? &nbsp; Find a box"
      : '<img src="' +
        icons[me.item] +
        '.svg">' +
        esc(items[me.item]) +
        " × " +
        Number(me.ammo)) +
    ($("game").classList.contains("mobile")
      ? "<br><small>KICK "
      : "<br><small>Q / E · KICK ") +
    (me.kick ? Math.ceil(me.kick) + "s" : "READY") +
    "</small>";
  let c = $("radar").getContext("2d");
  c.fillStyle = "#14112d";
  c.fillRect(0, 0, 180, 180);
  c.fillStyle = "#44405f";
  c.lineWidth = 7;
  for (let path of courses[map].paths) {
    c.strokeStyle = path.high ? "#a28858" : "#58586d";
    c.beginPath();
    for (let p of path.pts) c.lineTo(90 + p.x * 0.72, 90 - p.z * 0.72);
    c.stroke();
  }
  for (let b of state.boxes)
    if (!b.t) {
      c.fillStyle = "#ffd400";
      c.fillRect(88 + b.x * 0.72, 88 - b.z * 0.72, 4, 4);
    }
  for (let p of players)
    if (!p.dead) {
      c.fillStyle = p === me ? "cyan" : "#ff3655";
      c.beginPath();
      c.arc(90 + p.x * 0.72, 90 - p.z * 0.72, p === me ? 7 : 5, 0, 7);
      c.fill();
      if (p === me) {
        c.save();
        c.translate(90 + p.x * 0.72, 90 - p.z * 0.72);
        c.rotate(p.a);
        c.fillRect(-2, -15, 4, 12);
        c.restore();
      }
    }
  try {
    localStorage.setItem(
      "bike-brawl-match",
      JSON.stringify({
        code,
        score: me.score,
        deaths: me.deaths,
        rank: rank.indexOf(me) + 1,
      }),
    );
  } catch {}
}
let codes = {
  KeyW: 1,
  ArrowUp: 1,
  KeyS: 2,
  ArrowDown: 2,
  KeyA: 4,
  ArrowLeft: 4,
  KeyD: 8,
  ArrowRight: 8,
  Space: 16,
  KeyQ: 32,
  KeyE: 64,
};
function input(k, down) {
  if (!state) return;
  if (k === 128) {
    if (down) {
      cam = (cam + 1) % 4;
      notice(["Chase", "First person", "Wide", "Cinematic"][cam]);
    }
    return;
  }
  keys = down ? keys | k : keys & ~k;
  net.send(keys);
}
window.onkeydown = (e) => {
  if (!state || e.repeat) return;
  if (e.code === "KeyM") mute();
  if (e.code === "KeyV") {
    cam = cam === 3 ? 0 : 3;
    notice(cam === 3 ? "Cinematic" : "Chase");
  }
  if (e.code === "KeyC") input(128, true);
  if (codes[e.code]) {
    e.preventDefault();
    input(codes[e.code], true);
  }
};
window.onkeyup = (e) => {
  if (codes[e.code]) input(codes[e.code], false);
};
const releaseTouches = touchControls($("touch"), input);
on("camMobile", () => input(128, true));
window.onblur = () => {
  releaseTouches();
  keys = 0;
  net?.send(0);
};
document.addEventListener("visibilitychange", () => {
  if (document.hidden) window.onblur();
});
