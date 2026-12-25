(() => {
"use strict";
const $ = id => document.getElementById(id);
const cv = $("road"), g = cv.getContext("2d"), input = $("typing"), game = $("game");
const POOL = "focus steady rhythm smooth bright motion control circuit energy drive balance forward swift power finish the and you make time road turn fast light quick open green river cloud learn write type speed shift gear track corner engine signal simple moment follow strong clear after before world small great".split(" ");
const LEVELS = [[20, 25, 30], [35, 42, 50], [60, 70, 80]];
const BOTS = [["Nova", "#c87945", -.62], ["Kite", "#4f7391", .62], ["Sable", "#8c5a7d", -.28]];
const SEG = 200, ROAD = 2000, CAM = 1100, DEPTH = .84, PZ = CAM * DEPTH, DRAW = 170, PER_CHAR = 2400;
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const cfg = { mode: "solo", level: 1, length: 30 };
let W = 0, H = 0, S;

/* ---------- state ---------- */
function reset() {
  const words = [];
  while (words.length < cfg.length) { const w = POOL[Math.random() * POOL.length | 0]; if (w !== words.at(-1)) words.push(w); }
  // A rival is {name, color, lane, chars, end}. Online players use the same shape, with chars sent by a server.
  const rivals = cfg.mode === "solo" ? BOTS.map(([name, color, lane], k) => ({ name, color, lane, wpm: LEVELS[cfg.level][k], row: [700, 1100, 2000][k], chars: 0, end: 0 })) : [];
  S = { phase: "menu", from: "", words, total: words.join("").length, i: 0, typed: "", done: 0, keys: 0, hits: 0, streak: 0,
    t: 0, cd: 3, pos: 0, vel: 0, pan: 0, shake: 0, rivals };
  input.value = ""; input.className = "";
  $("words").textContent = "Your text appears here when the race starts."; $("words").scrollTop = 0;
  $("entry").hidden = false; $("room").hidden = true; $("ready").setAttribute("aria-pressed", false);
  board(); show(); hud();
}
function show() {
  const p = S.phase, multi = cfg.mode === "multi";
  $("menu").hidden = p !== "menu" || multi;
  $("lobby").hidden = !multi;
  $("over").hidden = p !== "over";
  $("count").hidden = p !== "count";
  $("pause").disabled = !["count", "run", "paused"].includes(p);
  $("pause").textContent = p === "paused" ? "Resume" : "Pause";
  $("status").textContent = multi ? "LOBBY" : { menu: "ON THE GRID", count: "GET READY", run: "RACING", paused: "PAUSED", over: "FINISHED" }[p];
}
function start() {
  if (cfg.mode !== "solo") return;
  reset(); S.phase = "count"; renderWords(); show();
  input.focus({ preventScroll: true });
  if (!game.classList.contains("full")) game.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
}
function pause() {
  if (S.phase === "paused") { S.phase = S.from; input.focus({ preventScroll: true }); }
  else if (S.phase === "run" || S.phase === "count") { S.from = S.phase; S.phase = "paused"; }
  show();
}

/* ---------- typing ---------- */
const goodLen = () => { const w = S.words[S.i] || ""; let n = 0; while (n < S.typed.length && S.typed[n] === w[n]) n++; return n; };
const mine = () => S.done + goodLen();
function renderWords() {
  $("words").innerHTML = S.words.map((w, k) => k < S.i ? `<span class="done">${w}</span>` : k === S.i ? `<span class="now"><i>${w.slice(0, goodLen())}</i>${w.slice(goodLen())}</span>` : `<span>${w}</span>`).join("");
  const n = $("words").querySelector(".now"); if (n) $("words").scrollTop = n.offsetTop;
}
input.addEventListener("input", () => {
  if (S.phase !== "run") { input.value = ""; return; }
  const v = input.value.toLowerCase().replace(/\s/g, ""), w = S.words[S.i];
  const added = Math.max(0, v.length - S.typed.length), ok = w.startsWith(v);
  S.keys += added;
  if (ok) S.hits += added; else if (added) { S.streak = 0; S.shake = 1; }
  S.typed = v; input.className = ok ? "" : "wrong";
  if (v === w) { S.done += w.length; S.i++; S.streak++; S.typed = ""; input.value = ""; if (S.i === S.words.length) finish(); }
  renderWords(); hud();
});

/* ---------- standings ---------- */
const wpm = () => S.t > 1 ? Math.round(mine() * 12 / S.t) : 0;
const acc = () => S.keys ? Math.round(S.hits / S.keys * 100) : 100;
const clock = t => `${t / 60 | 0}:${(t % 60).toFixed(1).padStart(4, "0")}`;
const ord = n => n + (["st", "nd", "rd"][n - 1] || "th");
const ranking = () => [{ name: "You", color: "#3d7658", me: true, chars: mine(), end: S.phase === "over" ? S.t : 0 }, ...S.rivals]
  .sort((a, b) => (a.end || 1e9) - (b.end || 1e9) || b.chars - a.chars);
let order = "";
function board() {
  const multi = cfg.mode === "multi", list = ranking(), key = multi + list.map(r => r.name).join() + $("ready").ariaPressed;
  $("sideTitle").textContent = multi ? "RACERS IN ROOM" : "LIVE STANDINGS";
  if (key !== order || !$("board").children.length) { // rebuild only when places change, so bars glide
    order = key;
    $("board").innerHTML = list.map(r => `<li class="${r.me ? "me" : ""}"><i style="background:${r.color}"></i><span>${r.name}</span><small></small><u><b style="background:${r.color}"></b></u></li>`).join("")
      + (multi ? '<li class="empty"><i></i><span>Open seat</span></li>'.repeat(3) : "");
  }
  list.forEach((r, k) => {
    const li = $("board").children[k], p = r.chars / S.total;
    li.querySelector("small").textContent = multi ? ($("ready").ariaPressed === "true" ? "Ready" : "Not ready") : r.end ? clock(r.end) : Math.round(p * 100) + "%";
    li.querySelector("b").style.transform = `scaleX(${p})`;
  });
}
function hud() {
  $("pos").textContent = S.t && S.rivals.length ? ord(ranking().findIndex(r => r.me) + 1) : "–";
  $("wpm").textContent = wpm(); $("acc").textContent = acc() + "%"; $("time").textContent = clock(S.t);
  board();
}
function finish() {
  S.phase = "over";
  const place = ranking().findIndex(r => r.me) + 1;
  let best = 0;
  try { best = +localStorage.getItem("veltype-race-best") || 0; localStorage.setItem("veltype-race-best", Math.max(best, wpm())); } catch {}
  $("title").textContent = place === 1 ? "You won" : `You finished ${ord(place)}`;
  $("summary").textContent = `${wpm()} WPM with ${acc()}% accuracy in ${clock(S.t)}. ` + (wpm() > best ? "That is your new best." : `Your best is ${best} WPM.`);
  input.blur(); show();
}

/* ---------- simulation ---------- */
let sinceHud = 0;
function update(dt) {
  if (S.phase === "count") {
    S.cd -= dt; $("count").textContent = Math.ceil(S.cd) || "Go";
    if (S.cd <= 0) { S.phase = "run"; input.value = ""; show(); }
  }
  if (S.phase === "paused") return;
  if (S.phase === "run") {
    S.t += dt;
    S.rivals.forEach((b, k) => {
      if (b.end) return;
      b.chars = b.wpm / 12 * (S.t + (Math.sin(S.t * .7 + k * 2) - Math.sin(k * 2)) * .5);
      if (b.chars >= S.total) { b.chars = S.total; b.end = S.t; }
    });
    if ((sinceHud += dt) > .1) { sinceHud = 0; hud(); }
  }
  // Critically damped spring: speed builds and eases off with no jerk on each keystroke.
  const k = 3.6;
  S.vel += (k * k * (mine() * PER_CHAR - S.pos) - 2 * k * S.vel) * dt;
  S.pos = Math.max(0, S.pos + S.vel * dt);
  S.pan += curveAt(S.pos / SEG) * S.vel * dt * .00012;
  S.shake *= Math.exp(-7 * dt);
}

/* ---------- drawing ---------- */
const curveAt = i => Math.sin(i / 47) * Math.sin(i / 131) * 4;
const hillAt = i => Math.sin(i / 38) * 600 + Math.sin(i / 17) * 140;
const poly = (c, p) => { g.fillStyle = c; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.fill(); };
const strip = (c, a, b, from, to) => poly(c, [a.x + a.w * from, a.y + .7, a.x + a.w * to, a.y + .7, b.x + b.w * to, b.y, b.x + b.w * from, b.y]);
const box = (x, y, w, h, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
const oval = (x, y, rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
function label(text, x, y, size, color) { g.fillStyle = color; g.font = `800 ${Math.max(1, size)}px Manrope, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, x, y); }
function car(x, y, w, color, lean, name) {
  g.save(); g.translate(x, y); g.scale(w / 120, w / 120); g.rotate(lean * .04);
  oval(0, 0, 72, 11, "#0006");
  box(-59, -31, 24, 31, 7, "#14150f"); box(35, -31, 24, 31, 7, "#14150f");
  poly(color, [-38, -46, -24, -73, 24, -73, 38, -46]);
  poly("#1f2f36", [-31, -48, -20, -68, 20, -68, 31, -48]);
  poly("#ffffff40", [-20, -68, -4, -68, -18, -48, -31, -48]);
  poly(color, [-55, -49, 55, -49, 62, -26, 56, -12, -56, -12, -62, -26]);
  poly("#ffffff30", [-55, -49, 55, -49, 57, -43, -57, -43]);
  poly("#00000055", [-61, -24, 61, -24, 56, -12, -56, -12]);
  box(-48, -59, 7, 12, 2, "#14150f"); box(41, -59, 7, 12, 2, "#14150f"); box(-64, -64, 128, 8, 4, color);
  box(-52, -40, 104, 10, 5, "#261313"); box(-49, -38, 28, 6, 3, "#ff5a45"); box(21, -38, 28, 6, 3, "#ff5a45");
  box(-14, -28, 28, 12, 2, "#f7f0df"); label("VT", 0, -21.5, 9, "#1c1c18");
  oval(-30, -12, 8, 4, "#0b0b09"); oval(30, -12, 8, 4, "#0b0b09");
  g.restore();
  if (name) { const s = Math.min(13, Math.max(9, w * .14)), ty = y - w * .75; box(x - s * 2.2, ty - s * .8, s * 4.4, s * 1.6, 5, "#fffdf7"); label(name, x, ty, s, "#1c1c18"); }
}
function prop(n, x, y, s, side, dark) {
  if (n % 96 === 48) {
    const w = 1000 * s, h = 420 * s, bx = x + side * 400 * s - w / 2;
    box(bx + w * .16, y - h, w * .04, h, 0, "#5b503d"); box(bx + w * .8, y - h, w * .04, h, 0, "#5b503d");
    box(bx, y - h * 1.7, w, h, h * .08, "#1c1c18"); label("VelType", bx + w / 2, y - h * 1.2, h * .36, "#faf7ee");
    return;
  }
  const h = (750 + n * 37 % 350) * s;
  oval(x, y, 190 * s, 35 * s, "#0002"); box(x - 28 * s, y - h * .35, 56 * s, h * .35, 0, "#6e573c");
  if (n % 2) ["#3f5c46", "#557458", "#6d8a66"].forEach((c, k) => poly(dark ? "#24372c" : c, [x - (270 - k * 60) * s, y - h * (.22 + k * .23), x, y - h * (.75 + k * .23), x + (270 - k * 60) * s, y - h * (.22 + k * .23)]));
  else [[0, .55, 250], [-130, .46, 170], [140, .5, 180]].forEach(([dx, dy, r], k) => oval(x + dx * s, y - h * dy, r * s, r * s, dark ? "#263b2e" : ["#5f7d58", "#537050", "#6c8960"][k]));
}
function draw(now) {
  const dark = document.body.classList.contains("dark"), hz = H * .44, cx = W / 2, kx = Math.min(Math.max(W, H) / 2, W * .72);
  const sky = g.createLinearGradient(0, 0, 0, hz);
  (dark ? ["#10151d", "#3a3548", "#9a6a57"] : ["#8fb3bb", "#cfd8c8", "#f6e3bd"]).forEach((c, k) => sky.addColorStop(k / 2, c));
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  oval(cx + W * .24 - S.pan * 8 % 40, hz - H * .13, H * .07, H * .07, dark ? "#eee6cf" : "#fff6d6");
  (dark ? ["#444157", "#303a3d", "#26332c"] : ["#b4c1b2", "#93a78f", "#7d946f"]).forEach((c, layer) => {
    const p = [0, H];
    for (let x = 0; x <= W + 16; x += 16) { const u = x + S.pan * (14 + layer * 22) + layer * 300; p.push(x, hz - (3 - layer) * H * .028 * (1 + .6 * Math.sin(u * .011) * Math.cos(u * .027)) + layer * 4); }
    poly(c, [...p, W, H]);
  });
  const G = dark ? ["#202c24", "#243128"] : ["#8da071", "#96a879"];
  g.fillStyle = G[0]; g.fillRect(0, hz, W, H - hz);

  const at = S.pos / SEG, base = Math.floor(at), off = at - base, camY = hillAt(at) + CAM;
  const project = (wx, wy, z) => { const s = DEPTH / z; return { x: cx + s * wx * kx, y: hz - s * (wy - camY) * H / 2, w: s * ROAD / 2 * kx, s: s * kx }; };
  const goal = Math.round((S.total * PER_CHAR + PZ) / SEG), rows = [];
  let x = 0, dx = -curveAt(base) * off, maxY = H + 80;
  for (let k = 0; k < DRAW; k++) {
    const n = base + k, z1 = Math.max(40, n * SEG - S.pos), z2 = (n + 1) * SEG - S.pos;
    const a = project(x, hillAt(n), z1); x += dx; dx += curveAt(n) * 2;
    const b = project(x, hillAt(n + 1), Math.max(41, z2));
    rows.push({ n, a, b, z1, z2, clip: maxY });
    if (b.y >= a.y || b.y >= maxY) continue;
    const alt = (n >> 2) % 2;
    g.fillStyle = G[alt]; g.fillRect(0, b.y, W, a.y - b.y + .7);
    strip(alt ? "#f7f0df" : "#b9573f", a, b, -1.13, 1.13);
    strip(dark ? (alt ? "#34362f" : "#363831") : (alt ? "#5a5d55" : "#5d6058"), a, b, -1, 1);
    [-.95, .93].forEach(l => strip("#f7f0dfaa", a, b, l, l + .02));
    if (alt) [-.34, .32].forEach(l => strip("#f7f0dfdd", a, b, l, l + .022));
    if (n >= goal && n < goal + 3) for (let c = 0; c < 10; c++) strip((c + n) % 2 ? "#fff" : "#111", a, b, c * .2 - 1, c * .2 - .8);
    g.globalAlpha = (k / DRAW) ** 3; strip(dark ? "#4a3f4a" : "#e8dcba", a, b, -W, W); g.globalAlpha = 1; // haze
    maxY = b.y;
  }
  const pw = Math.min(W * .34, H * .38, 230);
  for (let k = rows.length - 1; k >= 0; k--) {
    const { n, a, b, z1, z2, clip } = rows[k];
    g.save(); g.beginPath(); g.rect(0, 0, W, clip); g.clip();
    if (n % 8 === 0 && z1 > 300) { const side = (n / 8) % 2 ? 1 : -1; [side, -side].forEach((d, j) => prop(n + j, a.x + d * a.w * (1.5 + (n * 13 + j * 7) % 9 / 10), a.y, a.s, d, dark)); }
    if (n === goal) {
      const h = 1200 * a.s;
      [-1.2, 1.12].forEach(l => box(a.x + a.w * l, a.y - h, a.w * .08, h, 0, "#1c1c18"));
      box(a.x - a.w * 1.2, a.y - h, a.w * 2.4, h * .24, 0, "#1c1c18"); label("FINISH", a.x, a.y - h * .88, h * .16, "#faf7ee");
    }
    S.rivals.forEach(r => { // placed between segment edges, so rivals slide instead of hopping
      const z = r.chars * PER_CHAR - S.pos + PZ + (r.row || 0) * Math.max(0, 1 - S.t / 4), t = (z - z1) / (z2 - z1);
      if (t >= 0 && t < 1 && z > PZ * .7) { const s = DEPTH / z * kx, m = (z - z1) / z * (z2 / (z2 - z1)); car(a.x + (b.x - a.x) * m + s * ROAD / 2 * r.lane, a.y + (b.y - a.y) * m, pw * PZ / z, r.color, 0, r.name); }
    });
    g.restore();
  }
  const boost = S.streak >= 5 && S.vel > 3000;
  const px = cx + (calm ? 0 : Math.sin(now / 25) * S.shake * 6), py = H - 16 + (calm ? 0 : Math.sin(now / 45) * Math.min(1.2, S.vel / 7000));
  if (boost && !calm) {
    [-.25, .25].forEach(o => oval(px + o * pw, py - pw * .1, pw * .05, pw * (.09 + Math.random() * .05), "#ffc45acc"));
    g.strokeStyle = "#ffffff66"; g.lineWidth = 2; g.beginPath();
    for (let k = 0; k < 16; k++) { const lx = k % 2 ? Math.random() * W * .2 : W - Math.random() * W * .2, ly = hz + Math.random() * (H - hz); g.moveTo(lx, ly); g.lineTo(lx + (lx - cx) * .12, ly + (ly - hz) * .12); }
    g.stroke();
  }
  car(px, py, pw, "#3d7658", Math.max(-1, Math.min(1, curveAt(at) / 3)));
}

/* ---------- controls ---------- */
document.querySelectorAll("[data-key]").forEach(set => set.addEventListener("click", e => {
  const b = e.target.closest("[data-v]"); if (!b) return;
  cfg[set.dataset.key] = set.dataset.key === "mode" ? b.dataset.v : +b.dataset.v;
  set.querySelectorAll("button").forEach(o => o.setAttribute("aria-pressed", o === b));
  reset();
}));
$("start").onclick = $("again").onclick = start;
$("restart").onclick = () => S.phase === "menu" ? start() : reset();
$("pause").onclick = pause;
$("create").onclick = () => { $("entry").hidden = true; $("room").hidden = false; };
$("leave").onclick = reset;
$("ready").onclick = () => { $("ready").setAttribute("aria-pressed", $("ready").ariaPressed !== "true"); board(); };
function setFull(on) {
  game.classList.toggle("full", on); $("full").textContent = on ? "Exit" : "Full screen";
  document.body.style.overflow = on ? "hidden" : "";
}
$("full").onclick = () => setFull(!game.classList.contains("full"));
const fit = () => document.documentElement.style.setProperty("--vh", (window.visualViewport?.height || innerHeight) + "px"); // stay above the phone keyboard
window.visualViewport?.addEventListener("resize", fit); fit();
addEventListener("keydown", e => {
  if (e.key === "Escape") { if (S.phase === "run" || S.phase === "count" || S.phase === "paused") pause(); else setFull(false); }
  if (e.key === "Enter" && e.target === input && (S.phase === "menu" || S.phase === "over")) start();
});
input.addEventListener("paste", e => e.preventDefault());
document.addEventListener("visibilitychange", () => { if (document.hidden && (S.phase === "run" || S.phase === "count")) pause(); });
new ResizeObserver(() => {
  const d = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight;
  cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
  if (S) draw(performance.now());
}).observe(cv);
let last = 0, road3d = null;
const view = $("road3d");
function use2D(error) { console.warn("3D unavailable, using 2D", error); road3d = null; view.hidden = true; $("gfx").textContent = "2D"; }
view.addEventListener("webglcontextlost", () => use2D("context lost"));
import("../road3d.js").then(m => { view.hidden = false; road3d = m.default(view); $("gfx").textContent = "3D"; }).catch(use2D);
reset();
requestAnimationFrame(function loop(now) {
  const dt = Math.min(.05, (now - (last || now)) / 1000); last = now;
  update(dt);
  if (road3d) { try { road3d(S, document.body.classList.contains("dark")); } catch (e) { use2D(e); } }
  else if (W && H) draw(now);
  requestAnimationFrame(loop);
});
})();
