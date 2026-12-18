import { profiles } from "./riding.js";
import { extras } from "./fields.js";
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
    helmet: null,
    neon: null,
    decal: 0,
    history: "Off",
    map: 0,
    time: 5,
    lobby: "Instant",
    climate: "Cycle",
    level: "Medium",
    rule: "Arena",
    quality: navigator.maxTouchPoints ? "Medium" : "High",
    resolution: 1,
    post: "On",
    shake: "On",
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
  noticeTimer,
  feedTimer;
try {
  showroom($("studio"), opts);
  if (localStorage.getItem("bb-opt") === "On") opts.history = "On";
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
    '<p>Eliminate rivals for points. Air kills and revenge earn bonuses. Jump, drift or make close passes to charge your signature.</p><p>WASD / Arrow keys · Ride and steer<br>Space · Use a pickup or swing your sword<br>Q / E · Kick left or right every 30 seconds<br>Shift / Trick · Hold at speed to wheelie, brake for a stoppie or steer to drift<br>R · Activate charged signature<br>C · Chase, first person, wide or cinematic view<br>V · Cinematic camera<br>M · Toggle sound, including Hindi knockout lines</p><p>Ride through a ? box with an empty slot. Hold fire for automatic weapons. Red radar dots are rivals. Share your room code to invite friends.</p><button id="hearVoice">Preview Hindi voice</button><button class="yellow" id="solo">Practice with bots</button>',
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
  if (key === "rule")
    $("summary").textContent = {
      Arena: "Free for all with rotating power zones.",
      Zone: "Stay in the gold ring for 1 point every 3s. It moves every 30s.",
      Flags:
        "Bring their flag to your base for 5 points. Knockouts return flags.",
      Royale:
        "Stay in the shrinking circle. Last survivor wins. Late joiners spectate.",
      Race: "Follow gold checkpoints for 3 points each. First to 10 wins.",
      Teams: "Cyan vs red. Highest combined score wins.",
      Bounty: "Hunt the gold leader for +1. Lead for 30s to earn +1.",
      Stunt: "Trigger your signature for 3 extra points.",
    }[opts.rule];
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
  const spec = profiles[opts.bike];
  $("spec").innerHTML =
    "<small>" +
    spec.name +
    " · " +
    spec.duration +
    "s</small> " +
    spec.description +
    '<div class="stats">' +
    [
      ["Speed", spec.speed, 23],
      ["Launch", spec.accel, 13],
      ["Braking", spec.brake, 21],
      ["Steering", spec.steer, 1.15],
      ["Armour", spec.armor, 1.18],
      ["Dirt", spec.grip, 1],
    ]
      .map(
        ([key, n, max]) =>
          "<label>" +
          key +
          '<meter max="' +
          max +
          '" value="' +
          n +
          '"></meter></label>',
      )
      .join("") +
    "</div>";
  preview($("preview"), opts);
}
on("garage", () => {
  modal(
    "Garage",
    '<div id="preview"></div><div class="row"><button id="prev">❮</button><strong style="flex:4;text-align:center;font-size:24px" id="bikeName"></strong><button id="next">❯</button></div><div id="spec"></div><small>PAINT</small><div class="row" id="color"></div><small>HELMET</small><div class="row" id="helmet"></div><small>JET LIGHTS</small><div class="row" id="neon"></div><small>DECALS</small><div class="row" id="decal"></div><small>ACCESSORY</small><div class="row" id="gear"></div><button class="yellow" id="done">Done</button>',
  );
  choices("color", colors);
  choices(
    "helmet",
    ["Match", "White", "Red", "Gold"],
    [null, colors[5], colors[1], colors[2]],
  );
  choices(
    "neon",
    ["Match", "Ice", "Red", "Violet"],
    [null, colors[0], colors[1], colors[3]],
  );
  choices("decal", ["Clean", "Stripes", "Checks"], [0, 1, 2]);
  choices("gear", ["Stock", "Wing", "Bags", "Horns"], [0, 1, 2, 3]);
  showBike();
  for (let i of [-1, 1])
    on(i < 0 ? "prev" : "next", () => {
      opts.bike = (opts.bike + i + 10) % 10;
      showBike();
    });
  on("done", () => dlg.close());
});
on("settings", () => {
  modal(
    "Graphics",
    '<small>QUALITY</small><div class="row" id="quality"></div><small>RESOLUTION</small><div class="row" id="resolution"></div><small>CINEMATIC EFFECTS</small><div class="row" id="post"></div><small>IMPACT SHAKE</small><div class="row" id="shake"></div><small>SAVE CAREER ON THIS DEVICE</small><div class="row" id="history"></div><div id="career"></div><button class="yellow" id="apply">Done</button>',
  );
  choices("quality", ["Low", "Medium", "High", "Ultra"]);
  choices("resolution", ["60%", "80%", "100%"], [0.6, 0.8, 1]);
  choices("post", ["On", "Off"]);
  choices("shake", ["On", "Off"]);
  choices("history", ["On", "Off"]);
  $("career").innerHTML = careerSummary();
  on("apply", () => {
    try {
      localStorage.setItem("bb-opt", opts.history);
    } catch {}
    dlg.close();
  });
});
on("create", () => {
  modal(
    "Create room",
    '<small>ARENA</small><div id="map" class="row"></div><small>PRIVATE LOBBY</small><div id="lobby" class="row"></div><small>RULES</small><div id="rule" class="row"></div><p id="summary"></p><small>WEATHER</small><div id="climate" class="row"></div><small>BOT SKILL</small><div id="level" class="row"></div><small>ROUND LENGTH</small><div id="time" class="row"></div><p>Invite riders using the six-digit code shown under the match timer.</p><button class="yellow" id="start">Start match</button><button class="practice" id="local">Practice with bots</button>',
  );
  choices("lobby", ["Instant", "Vote"]);
  choices(
    "map",
    maps,
    maps.map((_, i) => i),
  );
  choices("level", ["Easy", "Medium", "Hard", "Expert"]);
  choices("climate", ["Cycle", "Clear", "Storm", "Night"]);
  choices("rule", [
    "Arena",
    "Bounty",
    "Zone",
    "Stunt",
    "Teams",
    "Flags",
    "Race",
    "Royale",
  ]);
  on("local", () => play("practice"));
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
  audio.nearby([], null);
  audio.speed(null);
  $("game").hidden = true;
  $("home").hidden = false;
  clearTimeout(feedTimer);
  $("notice").textContent = $("feed").textContent = "";
  dlg.oncancel = null;
  dlg.close();
}
on("exit", leave);
async function play(mode, code, resume = crypto.randomUUID?.()) {
  let lastRoom = code;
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
    { ...opts, mode, code, resume },
    (s) => {
      if (round !== token) return;
      if (s.id) {
        id = s.id;
        return;
      }
      lastRoom = s.code;
      if (s.lobby) {
        const humans = s.players.filter((p) => !p.bot),
          self = humans.find((p) => p.id === id);
        if (!dlg.open || !$("ready")) {
          modal(
            "Room " + esc(s.code),
            '<p>Share the code before you ready up. The map with the most votes wins.</p><button id="invite">Copy invite link</button><div id="votes" class="row">' +
              maps
                .map(
                  (m, i) => '<button data-map="' + i + '">' + m + "</button>",
                )
                .join("") +
              '</div><p id="members"></p><button class="yellow" id="ready">Ready</button>',
          );
          dlg.oncancel = leave;
          dlg.querySelector(".close").onclick = leave;
          for (const btn of $("votes").children)
            btn.onclick = () =>
              net.send(2048 + (Number(btn.dataset.map) << 12));
          on("invite", async () => {
            try {
              await navigator.clipboard.writeText(
                location.origin + location.pathname + "?room=" + s.code,
              );
              $("invite").textContent = "Link copied";
            } catch {
              $("invite").textContent = "Share room " + s.code;
            }
          });
          on("ready", () => net.send(1024));
        }
        for (const btn of $("votes").children)
          btn.classList.toggle(
            "selected",
            Number(btn.dataset.map) === self?.vote,
          );
        $("members").textContent = humans
          .map((p) => p.name + " / " + maps[p.vote] + (p.ready ? " ✓" : " …"))
          .join("  ·  ");
        $("ready").disabled = self?.ready;
        return;
      }
      if ($("ready")) dlg.innerHTML = "";
      if (!draw) {
        dlg.close();
        dlg.oncancel = null;
        $("game").hidden = false;
        $("home").hidden = true;
        try {
          draw = scene($("view"), s.map, opts);
        } catch (e) {
          console.error(e);
          leave();
          modal("Graphics error", "Enable WebGL 2 to play.");
          return;
        }
        last = performance.now();
        function loop(t) {
          if (token !== round || !draw) return;
          draw(
            state,
            me.out ? state.players.find((p) => !p.out) || me : me,
            cam,
            Math.min(0.1, (t - last) / 1000),
            $("tags"),
            keys,
          );
          last = t;
          requestAnimationFrame(loop);
        }
        requestAnimationFrame(loop);
      }
      const pending = state?.events || [];
      state = s;
      s.received = performance.now();
      let old = me?.item,
        wasDrift = me?.drift;
      me = s.players.find((p) => p.id === id);
      if (!me) return leave();
      if (me.item >= 0 && old !== me.item) {
        audio.tone(440, 1320, 0.25);
        const info = extras[me.item - 12];
        notice(
          items[me.item] +
            (info
              ? " " +
                (info[2] ? info[2] + "m " : "") +
                (info[3] ? info[3] + "s" : "")
              : ""),
        );
      }
      if (me.drift && !wasDrift) audio.effect("splash", 0.24);
      for (let e of s.events) {
        if (e.id && e.id !== id && e.type < 12) {
          const src = s.players.find((p) => p.id === e.id);
          if (src) audio.spatial(src, me, 220 + e.type * 30, 48);
        }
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
          clearTimeout(feedTimer);
          feedTimer = setTimeout(() => ($("feed").textContent = ""), 4800);
          $("feed").textContent =
            e.who +
            "  ›  " +
            e.target +
            (e.streak > 1 ? "  ×" + e.streak : "") +
            (e.bonus ? "  +" + e.bonus + " bonus" : "");
          audio.tone(115, 28, 0.48, "sine");
          if (e.kill === id) {
            notice("Yee mara " + e.target);
            audio.callout();
          }
          if (e.victim === id) notice("doomed by " + e.who);
        } else if (e.type >= 12) {
          if (e.id === id && e.type >= 24)
            notice(profiles[me.bike].name + " active");
          const src = s.players.find((p) => p.id === e.id);
          if (src)
            audio.spatial(src, me, 170 + e.type * 19, 110 + (e.type % 5) * 180);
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
      audio.nearby(s.players, me);
      audio.speed(me, s.remaining);
      hud();
      if (!state.remaining) {
        recordResult(s, me);
        let results =
          (["Flags", "Teams"].includes(s.rule)
            ? "<strong>" +
              esc($("clock").lastElementChild.textContent) +
              "</strong>"
            : "") +
          '<div class="podium">' +
          [...s.players]
            .sort((a, b) => b.score - a.score || a.deaths - b.deaths)
            .slice(0, 3)
            .map(
              (p, i) =>
                "<b>#" +
                (i + 1) +
                "<br>" +
                esc(p.name) +
                "<br>" +
                p.score +
                "</b>",
            )
            .join("") +
          "</div><p>" +
          me.kills +
          " knockouts · " +
          me.deaths +
          " deaths</p>" +
          $("board").innerHTML;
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
            (lastRoom ? '<button id="retry">Rejoin room</button>' : "") +
            '</p><button id="solo" class="yellow">Practice with bots</button>',
        );
        if ($("retry")) on("retry", () => play("join", lastRoom, resume));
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
let courses = maps.map((_, i) => layout(i));
function hud() {
  let { players, remaining, code, map } = state,
    rank = [...players].sort(
      (a, b) => b.score - a.score || a.deaths - b.deaths,
    );
  const teams = ["Teams", "Flags"].includes(state.rule),
    score = (i) =>
      players.filter((p) => p.team === i).reduce((a, p) => a + p.score, 0);
  const label =
    state.rule === "Race"
      ? "Gates " + me.gates + "/10"
      : teams
        ? "CYAN " + score(0) + " / " + score(1) + " RED"
        : state.rule;
  const signature = profiles[me.bike].name;
  const text = me.emp
    ? "EMP " + Math.ceil(me.emp) + "s"
    : me.special
      ? signature + " " + Math.ceil(me.special) + "s"
      : signature + " " + Math.floor(me.ult) + "%";
  for (const el of [$("ultimate"), $("charge")]) {
    el.textContent =
      (el.id === "charge" ? "R · " : "") +
      text +
      (me.show && !me.special ? " · " + me.trick : "");
    el.style.setProperty("--fill", me.ult + "%");
    el.classList.toggle("ready", me.ult >= 100 && !me.emp);
  }
  let t = Math.ceil(remaining);
  $("clock").innerHTML =
    Math.floor(t / 60) +
    ":" +
    String(t % 60).padStart(2, "0") +
    "<small>ROOM " +
    esc(me.out ? "SPECTATING" : code) +
    "</small><small>" +
    esc(label) +
    (state.zone ? " · " + esc(state.zone.kind) : "") +
    "</small>";
  $("board").innerHTML =
    "<small>RANK &nbsp; RIDER <span>PTS</span></small>" +
    rank
      .map(
        (p, i) =>
          '<div style="color:' +
          (p === me || p.id === state.bounty
            ? "#ffe539"
            : teams
              ? p.team
                ? "#ff7580"
                : "#69ebff"
              : "white") +
          '"><span>' +
          Number(p.score) +
          "</span>" +
          (i + 1) +
          " &nbsp; " +
          esc(p.name) +
          (teams ? (p.team ? " · RED" : " · CYAN") : p.bot ? " · AI" : "") +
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
    Math.ceil(me.hp) +
    " HP " +
    (me.ghost
      ? "GHOST"
      : me.reflect
        ? "REFLECT"
        : me.slide
          ? "SLIP"
          : me.ice
            ? "ICE"
            : me.guard
              ? "SHIELD"
              : "") +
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
  const marker = (p, color, r) => {
    c.beginPath();
    c.arc(90 + p.x * 0.72, 90 - p.z * 0.72, r, 0, 7);
    c.strokeStyle = color;
    c.lineWidth = 3;
    c.stroke();
  };
  if (state.ring) marker({ x: 0, z: 0 }, "#ff7722", state.ring * 0.72);
  for (const f of state.flags)
    marker(
      players.find((p) => p.id === f.carrier) || f,
      f.team ? "#ff4e6b" : "#47efff",
      10,
    );
  if (state.rule === "Race")
    marker(state.boxes[[0, 4, 27, 22, 12][me.gates % 5]], "gold", 11);
  if (state.zone) {
    const z = state.zone;
    c.beginPath();
    c.arc(90 + z.x * 0.72, 90 - z.z * 0.72, z.r * 0.72, 0, 7);
    c.strokeStyle =
      z.kind === "EMP" ? "#ff582f" : z.kind === "Control" ? "gold" : "#58ffcf";
    c.lineWidth = 3;
    c.stroke();
  }
  for (let p of [...players, ...(state.fields || []).filter((f) => f.t === 23)])
    if (!p.dead && !(p !== me && p.bike === 0 && p.special)) {
      c.fillStyle =
        p === me
          ? "cyan"
          : p.id === state.bounty
            ? "gold"
            : teams && me.team === p.team
              ? "#5dffc4"
              : "#ff3655";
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
  KeyR: 256,
  ShiftLeft: 512,
  ShiftRight: 512,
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

function career() {
  try {
    const c = JSON.parse(localStorage.getItem("bb-career"));
    if (c && Array.isArray(c.rounds)) return c;
  } catch {}
  return { xp: 0, kills: 0, matches: 0, rounds: [] };
}
function recordResult(s, p) {
  if (opts.history !== "On") return;
  const c = career();
  c.matches++;
  c.kills += p.kills;
  c.xp += 50 + p.kills * 15 + p.score * 3;
  c.rounds.unshift({ map: s.map, rule: s.rule, score: p.score });
  c.rounds.length = Math.min(c.rounds.length, 10);
  try {
    localStorage.setItem("bb-career", JSON.stringify(c));
  } catch {}
}
function careerSummary() {
  const c = career();
  return (
    "<p>Level " +
    (1 + Math.floor(c.xp / 500)) +
    " · " +
    esc(c.xp) +
    " XP · " +
    esc(c.kills) +
    " knockouts · " +
    esc(c.matches) +
    " rounds</p>" +
    (c.kills >= 10 ? "<small>Knockout artist</small> " : "") +
    (c.matches >= 5 ? "<small>Regular</small>" : "") +
    c.rounds
      .map(
        (r) =>
          "<div>" +
          esc(maps[r.map]) +
          " · " +
          esc(r.rule) +
          " · " +
          esc(r.score) +
          " pts</div>",
      )
      .join("")
  );
}

const invitedRoom = new URLSearchParams(location.search).get("room");
if (/^\d{6}$/.test(invitedRoom)) {
  $("join").onclick();
  $("code").value = invitedRoom;
}
