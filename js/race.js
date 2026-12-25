/* VelType Race: pseudo-3D road + typing engine */
(() => {
"use strict";
const $ = id => document.getElementById(id);
const cv = $("road"), g = cv.getContext("2d"), input = $("typing");
const POOL = ("focus steady rhythm smooth bright motion control circuit energy drive balance forward swift power finish " +
  "the and you make time road turn fast light quick open green river cloud learn write type speed shift gear track " +
  "corner engine signal simple moment follow strong clear after before world small great").split(" ");
const LEVELS = [[20, 25, 30], [35, 42, 50], [60, 70, 80]];
const RIVALS = [["Nova", "#c87945"], ["Kite", "#4f7391"], ["Sable", "#8c5a7d"]];
const ME = "#3d7658";
const SEG = 200, ROAD = 2000, CAM = 1100, DEPTH = 0.84, PZ = CAM * DEPTH, DRAW = 160, PER_CHAR = 12 * SEG;
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
let W = 0, H = 0, S = {};

/* ---------- track ---------- */
const curveAt = i => Math.sin(i / 47) * Math.sin(i / 131) * 4.5;
const hillAt = i => Math.sin(i / 38) * 650 + Math.sin(i / 17) * 180;

/* ---------- race state ---------- */
function reset(phase = "menu") {
  const n = +$("length").value;
  const words = [];
  while (words.length < n) {
    const w = POOL[Math.random() * POOL.length | 0];
    if (w !== words[words.length - 1]) words.push(w);
  }
  const total = words.join("").length;
  S = { phase, words, total, i: 0, typed: "", done: 0, keys: 0, hits: 0, errors: 0, streak: 0,
    t: 0, cd: 3, pos: 0, speed: 0, shake: 0, from: "",
    bots: LEVELS[+$("level").value].map((wpm, k) => ({ name: RIVALS[k][0], color: RIVALS[k][1], wpm, chars: 0, end: 0, lane: [-.62, .62, -.3][k] })) };
  input.value = ""; input.classList.remove("wrong");
  $("rail").innerHTML = [ME, ...S.bots.map(b => b.color)].map(c => `<i style="background:${c}"></i>`).join("");
  show(); hud();
}
function show() {
  $("menu").hidden = S.phase !== "menu";
  $("lobby").hidden = S.phase !== "lobby";
  $("result").hidden = S.phase !== "over";
  $("count").hidden = S.phase !== "count";
  $("pause").hidden = !["count", "run", "paused"].includes(S.phase);
  $("pause").textContent = S.phase === "paused" ? "Resume" : "Pause";
}
function start() {
  reset("count"); renderWords();
  $("help").textContent = "Get ready.";
  input.focus({ preventScroll: true });
  $("stage").scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
}
function togglePause() {
  if (S.phase === "paused") { S.phase = S.from; input.focus({ preventScroll: true }); $("help").textContent = "Go."; }
  else if (S.phase === "run" || S.phase === "count") { S.from = S.phase; S.phase = "paused"; $("help").textContent = "Paused. Press Resume to continue."; }
  show();
}

/* ---------- typing ---------- */
function renderWords() {
  $("words").innerHTML = S.words.map((w, k) => k < S.i ? `<span class="done">${w}</span>`
    : k === S.i ? `<span class="now"><b>${w.slice(0, goodLen())}</b>${w.slice(goodLen())}</span>` : `<span>${w}</span>`).join("");
  const now = $("words").querySelector(".now");
  if (now) $("words").scrollTop = now.offsetTop;
}
function goodLen() {
  const w = S.words[S.i] || ""; let n = 0;
  while (n < S.typed.length && S.typed[n] === w[n]) n++;
  return n;
}
function onType() {
  if (S.phase !== "run") { input.value = ""; return; }
  const v = input.value.toLowerCase().replace(/\s/g, ""), w = S.words[S.i];
  const added = Math.max(0, v.length - S.typed.length), ok = w.startsWith(v);
  S.keys += added;
  if (ok) S.hits += added;
  else if (added) { S.errors++; S.streak = 0; S.shake = 1; }
  S.typed = v;
  input.classList.toggle("wrong", !ok);
  $("help").textContent = ok ? (S.streak >= 5 ? `${S.streak} clean words in a row.` : "Keep going.") : "Delete back to the last correct letter.";
  if (v === w) {
    S.done += w.length; S.i++; S.typed = ""; input.value = ""; S.streak++;
    if (S.i === S.words.length) finish();
  }
  renderWords(); hud();
}

/* ---------- standings ---------- */
const mine = () => S.done + (S.i < S.words.length ? goodLen() : 0);
function ranking() {
  return [{ name: "You", me: true, chars: mine(), end: S.phase === "over" ? S.t : 0 },
    ...S.bots].sort((a, b) => (a.end || 1e9) - (b.end || 1e9) || b.chars - a.chars);
}
const ord = n => n + (["st", "nd", "rd"][n - 1] || "th");
const clock = t => `${t / 60 | 0}:${(t % 60).toFixed(1).padStart(4, "0")}`;
const wpmNow = () => S.t > 1 ? Math.round(mine() / 5 / (S.t / 60)) : 0;
const accNow = () => S.keys ? Math.round(S.hits / S.keys * 100) : 100;
function hud() {
  $("pos").textContent = S.t ? ord(ranking().findIndex(r => r.me) + 1) : "–";
  $("wpm").textContent = wpmNow();
  $("acc").textContent = accNow() + "%";
  $("time").textContent = clock(S.t);
  [mine(), ...S.bots.map(b => b.chars)].forEach((c, k) => $("rail").children[k].style.bottom = c / S.total * 100 + "%");
}
function finish() {
  S.phase = "over";
  const list = ranking(), place = list.findIndex(r => r.me) + 1;
  $("resultTitle").textContent = place === 1 ? "You won" : `You finished ${ord(place)}`;
  let best = 0;
  try { best = +localStorage.getItem("veltype-race-best") || 0; localStorage.setItem("veltype-race-best", Math.max(best, wpmNow())); } catch (e) {}
  $("resultText").textContent = `${wpmNow()} WPM, ${accNow()}% accuracy, ${S.errors} mistakes.` + (wpmNow() > best ? " New best speed." : ` Best: ${best} WPM.`);
  $("board").innerHTML = list.map((r, k) => `<li class="${r.me ? "me" : ""}"><span>${k + 1}. ${r.name}</span><span>${r.end ? clock(r.end) : Math.round(r.chars / S.total * 100) + "%"}</span></li>`).join("");
  $("help").textContent = "Race finished.";
  show();
}

/* ---------- update ---------- */
function update(dt) {
  if (S.phase === "count") {
    S.cd -= dt;
    $("count").textContent = Math.ceil(S.cd) || "Go";
    if (S.cd <= 0) { S.phase = "run"; input.value = ""; $("help").textContent = "Go."; show(); }
  }
  if (S.phase === "run") {
    S.t += dt;
    S.bots.forEach((b, k) => {
      if (b.end) return;
      b.chars = b.wpm / 12 * (S.t + Math.sin(S.t * .7 + k * 2) * .5 - Math.sin(k * 2) * .5);
      if (b.chars >= S.total) { b.chars = S.total; b.end = S.t; }
    });
    hud();
  }
  if (S.phase !== "paused") {
    const next = S.pos + (mine() * PER_CHAR - S.pos) * Math.min(1, dt * 3);
    S.speed = (next - S.pos) / (dt || 1); S.pos = next;
    S.shake *= .88;
  }
}

/* ---------- drawing ---------- */
function quad(c, x1, y1, w1, x2, y2, w2) {
  g.fillStyle = c; g.beginPath();
  g.moveTo(x1 - w1, y1); g.lineTo(x1 + w1, y1); g.lineTo(x2 + w2, y2); g.lineTo(x2 - w2, y2); g.fill();
}
function box(x, y, w, h, r, c) { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); }
function car(x, y, w, color, name) {
  const u = w / 100;
  g.save(); g.translate(x, y); g.scale(u, u);
  g.fillStyle = "#0005"; g.beginPath(); g.ellipse(0, 0, 62, 10, 0, 0, 7); g.fill();
  box(-52, -28, 20, 28, 5, "#171815"); box(32, -28, 20, 28, 5, "#171815");
  const body = g.createLinearGradient(0, -52, 0, -8);
  body.addColorStop(0, color); body.addColorStop(1, "#202a23");
  g.fillStyle = color; g.beginPath(); // cabin
  g.moveTo(-34, -40); g.lineTo(-23, -64); g.quadraticCurveTo(0, -70, 23, -64); g.lineTo(34, -40); g.fill();
  g.fillStyle = "#24333a"; g.beginPath();
  g.moveTo(-27, -42); g.lineTo(-19, -59); g.lineTo(19, -59); g.lineTo(27, -42); g.fill();
  box(-50, -44, 100, 34, 11, body);
  box(-55, -52, 110, 7, 3, color); box(-37, -48, 6, 9, 1, "#202a23"); box(31, -48, 6, 9, 1, "#202a23");
  box(-44, -34, 25, 7, 3, "#ff5a45"); box(19, -34, 25, 7, 3, "#ff5a45");
  box(-13, -29, 26, 11, 2, "#f7f0df"); box(-34, -13, 12, 6, 3, "#111"); box(22, -13, 12, 6, 3, "#111");
  g.restore();
  if (name) {
    g.font = "700 12px Manrope, sans-serif"; g.textAlign = "center";
    const ty = y - 78 * u - 8, tw = g.measureText(name).width + 14;
    box(x - tw / 2, ty - 13, tw, 18, 5, "#fffdf7"); g.fillStyle = "#1c1c18"; g.fillText(name, x, ty);
  }
}
function scenery(n, x, y, s, side, night) {
  if (n % 90 === 45) { // billboard
    const w = 900 * s, h = 360 * s, bx = x + side * 500 * s - w / 2;
    box(bx + w * .15, y - h, w * .05, h, 0, "#6b5d45"); box(bx + w * .8, y - h, w * .05, h, 0, "#6b5d45");
    box(bx, y - h * 1.5, w, h * .8, h * .08, "#f7f0df");
    g.fillStyle = "#3d7658"; g.font = `800 ${Math.max(1, h * .3)}px Manrope, sans-serif`; g.textAlign = "center";
    g.fillText("VelType", bx + w / 2, y - h);
    return;
  }
  const h = (700 + (n * 37 % 300)) * s;
  box(x - 30 * s, y - h * .35, 60 * s, h * .35, 0, "#6e573c");
  [["#3f5c46", 0], ["#557458", .22], ["#6d8a66", .42]].forEach(([c, k]) => {
    g.fillStyle = night ? "#263a30" : c; g.beginPath();
    g.moveTo(x - (260 - k * 250) * s, y - h * (.25 + k)); g.lineTo(x, y - h * (.75 + k)); g.lineTo(x + (260 - k * 250) * s, y - h * (.25 + k)); g.fill();
  });
}
function draw() {
  const night = document.body.classList.contains("dark"), hz = H * .46;
  const sky = g.createLinearGradient(0, 0, 0, hz);
  sky.addColorStop(0, night ? "#141a22" : "#9fbfc4"); sky.addColorStop(1, night ? "#6a5560" : "#f3e6c8");
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  const base = Math.floor(S.pos / SEG), off = (S.pos % SEG) / SEG;
  g.fillStyle = night ? "#e9e4cf" : "#fff4cd"; g.beginPath(); g.arc(W * .74, H * .2, H * .06, 0, 7); g.fill();
  [[night ? "#3b3d4d" : "#a9b7a5", 60, .0006], [night ? "#2b3338" : "#84977d", 28, .0012]].forEach(([c, amp, p]) => {
    g.fillStyle = c; g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= W + 20; x += 20) g.lineTo(x, hz - amp * (.6 + .4 * Math.sin(x * .011 + S.pos * p * .02) * Math.cos(x * .027)));
    g.lineTo(W, H); g.fill();
  });
  g.fillStyle = night ? "#233028" : "#8fa274"; g.fillRect(0, hz, W, H - hz);

  const camY = hillAt(base + off) + CAM, camZ = S.pos;
  const sx = W / 2, sy = H / 2, kx = Math.max(W, H) / 2;
  const project = (worldX, worldY, z) => {
    const s = DEPTH / z;
    return { x: sx + s * worldX * kx, y: Math.round(hz - s * (worldY - camY) * sy), w: s * ROAD / 2 * kx, s: s * kx };
  };
  let x = 0, dx = -curveAt(base) * off * 2, maxY = H;
  const rows = [];
  for (let k = 0; k < DRAW; k++) {
    const n = base + k;
    const z1 = Math.max(1, n * SEG - camZ), z2 = (n + 1) * SEG - camZ;
    const a = project(x, hillAt(n), z1); x += dx; dx += curveAt(n) * 2;
    const b = project(x, hillAt(n + 1), z2);
    rows.push({ n, a, clip: maxY });
    if (z1 < PZ * .4 || b.y >= a.y || b.y >= maxY) continue;
    const alt = (n / 3 | 0) % 2;
    g.fillStyle = night ? (alt ? "#233028" : "#27352c") : (alt ? "#8fa274" : "#99ab7c");
    g.fillRect(0, b.y, W, a.y - b.y);
    quad(alt ? "#f7f0df" : "#b9573f", a.x, a.y, a.w * 1.14, b.x, b.y, b.w * 1.14);
    quad(night ? (alt ? "#353833" : "#383b36") : (alt ? "#585b54" : "#5d6059"), a.x, a.y, a.w, b.x, b.y, b.w);
    if (alt) [-.34, .34].forEach(l => quad("#f7f0dfcc", a.x + a.w * l, a.y, a.w * .012, b.x + b.w * l, b.y, b.w * .012));
    const goal = Math.round((S.total * PER_CHAR + PZ) / SEG);
    if (n >= goal && n < goal + 3) for (let c = 0; c < 10; c++)
      quad((c + n) % 2 ? "#fff" : "#111", a.x + a.w * (c * .2 - .9), a.y, a.w * .1, b.x + b.w * (c * .2 - .9), b.y, b.w * .1);
    maxY = b.y;
  }
  const goal = Math.round((S.total * PER_CHAR + PZ) / SEG);
  for (let k = rows.length - 1; k > 1; k--) {
    const { n, a, clip } = rows[k];
    g.save(); g.beginPath(); g.rect(0, 0, W, clip); g.clip();
    if (n % 9 === 0) [-1, 1].forEach(side => scenery(n, a.x + side * a.w * (1.55 + (n * 13 % 7) / 10), a.y, a.s, side, night));
    if (n === goal) {
      const h = 1100 * a.s;
      box(a.x - a.w * 1.2, a.y - h, a.w * .08, h, 0, "#263b32"); box(a.x + a.w * 1.12, a.y - h, a.w * .08, h, 0, "#263b32");
      box(a.x - a.w * 1.2, a.y - h, a.w * 2.4, h * .25, 0, "#263b32");
      g.fillStyle = "#fffdf7"; g.font = `800 ${Math.max(1, h * .17)}px Manrope, sans-serif`; g.textAlign = "center"; g.fillText("FINISH", a.x, a.y - h * .81);
    }
    S.bots.forEach(bot => {
      const z = bot.chars * PER_CHAR - S.pos + PZ;
      if (Math.floor((S.pos + z) / SEG) === n && z > PZ * .7) car(a.x + a.w * bot.lane, a.y, a.w * .34, bot.color, bot.name);
    });
    g.restore();
  }
  const pw = Math.min(W * .34, H * .34, 210);
  const jolt = calm ? 0 : Math.sin(performance.now() / 25) * S.shake * 6;
  const bob = calm ? 0 : Math.sin(performance.now() / 40) * Math.min(1.5, S.speed / 6000);
  if (!calm && S.streak >= 5 && S.speed > 2000) {
    g.strokeStyle = "#fff8"; g.lineWidth = 2; g.beginPath();
    for (let k = 0; k < 14; k++) { const lx = Math.random() * W, ly = hz + Math.random() * (H - hz); g.moveTo(lx, ly); g.lineTo(lx + (lx - sx) * .12, ly + (ly - hz) * .12); }
    g.stroke();
  }
  car(W / 2 + jolt, H - 18 + bob, pw, ME);
}

function resize() {
  const d = Math.min(devicePixelRatio || 1, 2);
  W = cv.clientWidth; H = cv.clientHeight;
  cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
}
let last = 0;
function loop(now) { // runs for the life of the page, so restarts never freeze
  const dt = Math.min(.1, (now - (last || now)) / 1000); last = now;
  update(dt); draw(); requestAnimationFrame(loop);
}

$("start").onclick = start;
$("again").onclick = start;
$("back").onclick = () => reset("menu");
$("pause").onclick = togglePause;
function mode(multi) {
  reset(multi ? "lobby" : "menu");
  $("soloTab").setAttribute("aria-pressed", !multi); $("multiTab").setAttribute("aria-pressed", multi);
  $("words").textContent = "Press Start race to see your text.";
}
$("soloTab").onclick = () => mode(false);
$("multiTab").onclick = () => mode(true);
input.addEventListener("input", onType);
input.addEventListener("paste", e => e.preventDefault());
document.addEventListener("visibilitychange", () => { if (document.hidden && (S.phase === "run" || S.phase === "count")) togglePause(); });
addEventListener("resize", resize);
reset(); resize(); requestAnimationFrame(loop);
})();
