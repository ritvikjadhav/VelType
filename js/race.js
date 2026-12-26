import { initMultiplayer } from "./multiplayer.js";

const $ = id => document.getElementById(id);
const input = $("typing"), game = $("game");
const POOL = "focus steady rhythm smooth bright motion control circuit energy drive balance forward swift power finish the and you make time road turn fast light quick open green river cloud learn write type speed shift gear track corner engine signal simple moment follow strong clear after before world small great".split(" ");
const LEVELS = [[20, 25, 30], [35, 42, 50], [60, 70, 80]];
const BOTS = [["Nova", "#c87945", -.62], ["Kite", "#4f7391", .62], ["Sable", "#8c5a7d", -.28]];
const SEG = 200, ROAD = 2000, CAM = 1100, DEPTH = .84, PZ = CAM * DEPTH, DRAW = 170, PER_CHAR = 2400;
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const cfg = { mode: "solo", level: 1, length: 30 };
const LANES = [-.62, .62, -.28];
let S, mp;

/* ---------- state ---------- */
function makeWords() {
  const words = [];
  while (words.length < cfg.length) { const w = POOL[Math.random() * POOL.length | 0]; if (w !== words.at(-1)) words.push(w); }
  return words;
}
function reset() {
  const words = makeWords();
  // A rival is {name, color, lane, chars, end}. Online players use the same shape, with chars sent by a server.
  const rivals = cfg.mode === "solo" ? BOTS.map(([name, color, lane], k) => ({ name, color, lane, wpm: LEVELS[cfg.level][k], row: [700, 1100, 2000][k], chars: 0, end: 0 })) : [];
  S = { phase: "menu", from: "", words, total: words.join("").length, i: 0, typed: "", done: 0, keys: 0, hits: 0, streak: 0,
    t: 0, cd: 3, pos: 0, vel: 0, pan: 0, shake: 0, rivals };
  input.value = ""; input.className = "";
  $("words").textContent = "Your text appears here when the race starts."; $("words").scrollTop = 0;
  show(); hud();
}
function show() {
  const p = S.phase, multi = cfg.mode === "multi";
  $("menu").hidden = p !== "menu" || multi;
  $("lobby").hidden = !multi || p !== "menu";
  $("over").hidden = p !== "over";
  $("count").hidden = p !== "count";
  $("pause").disabled = multi || !["count", "run", "paused"].includes(p);
  $("pause").textContent = p === "paused" ? "Resume" : "Pause";
  $("status").textContent = multi && p === "menu" ? "Lobby" : { menu: "On the grid", count: "Get ready", run: "Racing", paused: "Paused", over: "Finished" }[p];
  $("restart").disabled = multi;
  game.classList.toggle("in-lobby", p === "menu");
  $("again").textContent = multi ? "Back to lobby" : "Race again";
  document.querySelectorAll("[data-bot]").forEach(el => el.textContent = LEVELS[cfg.level][el.dataset.bot] + " WPM");
}
function start() {
  if (cfg.mode !== "solo") return;
  reset(); go();
}
function go() {
  S.phase = "count"; renderWords(); show();
  if (innerWidth <= 600) setFull(true); // phones: keep road and text above the keyboard
  input.focus({ preventScroll: true });
  if (!game.classList.contains("full")) game.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
}
function pause() {
  if (S.phase === "paused") { S.phase = S.from; input.focus({ preventScroll: true }); }
  else if (S.phase === "run" || S.phase === "count") { S.from = S.phase; S.phase = "paused"; }
  show();
}

/* ---------- online ---------- */
function race(words, rivals) {
  reset();
  // words arrive from another player, so accept plain letters only
  S.words = words.filter(w => typeof w === "string" && /^[a-z]+$/.test(w)); S.total = S.words.join("").length;
  S.rivals = rivals.map((r, k) => ({ ...r, lane: LANES[k] }));
  go();
}
function progress({ id, chars, end }) {
  const r = S.rivals.find(r => r.id === id); if (!r) return;
  r.target = Math.min(S.total, Math.max(0, +chars || 0));
  // ignore finish times faster than 250 WPM
 if (Number.isFinite(end) && end >= S.total * 12 / 250) { r.end = +end; r.chars = S.total; }
  if (S.phase === "over") title();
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
const ranking = () => [{ name: "You", color: "#2064d0", me: true, chars: mine(), end: S.phase === "over" ? S.t : 0 }, ...S.rivals]
  .sort((a, b) => (a.end || 1e9) - (b.end || 1e9) || b.chars - a.chars);
function hud() {
  $("pos").textContent = S.t && S.rivals.length ? ord(ranking().findIndex(r => r.me) + 1) : "–";
  $("wpm").textContent = wpm(); $("acc").textContent = acc() + "%"; $("time").textContent = clock(S.t);
  $("progress").style.width = mine() / S.total * 100 + "%";
}
function title() {
  const place = ranking().findIndex(r => r.me) + 1;
  $("title").textContent = place === 1 ? "You won" : `You finished ${ord(place)}`;
}
function finish() {
  S.phase = "over";
  if (cfg.mode === "multi") mp.progress(S.total, S.t);
  let best = 0;
  try { best = +localStorage.getItem("veltype-race-best") || 0; localStorage.setItem("veltype-race-best", Math.max(best, wpm())); } catch {}
  title();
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
  const multi = cfg.mode === "multi";
  if (multi && (S.phase === "run" || S.phase === "over")) S.rivals.forEach(r => { r.chars += ((r.end ? S.total : r.target) - r.chars) * Math.min(1, dt * 5); });
  if (S.phase === "run") {
    // online uses the real clock, so switching apps does not freeze your time
    S.t = multi ? (performance.now() - (S.began ||= performance.now())) / 1000 : S.t + dt;
    if (multi) mp.progress(mine());
    else S.rivals.forEach((b, k) => {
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
  S.shake *= Math.exp(-7 * dt);
}

/* ---------- controls ---------- */
document.querySelectorAll("[data-key]").forEach(set => set.addEventListener("click", e => {
  const b = e.target.closest("[data-v]"); if (!b) return;
  cfg[set.dataset.key] = set.dataset.key === "mode" ? b.dataset.v : +b.dataset.v;
  set.querySelectorAll("button").forEach(o => o.setAttribute("aria-pressed", o === b));
  mp.leave(); reset();
}));
$("start").onclick = start;
$("again").onclick = () => { if (cfg.mode === "multi") { reset(); mp.back(); } else start(); };
$("restart").onclick = () => S.phase === "menu" ? start() : reset();
$("pause").onclick = pause;
function setFull(on) {
  game.classList.toggle("full", on); $("full").textContent = on ? "Exit" : "Full screen";
  document.body.style.overflow = on ? "hidden" : "";
}
$("full").onclick = () => setFull(!game.classList.contains("full"));
const fit = () => document.documentElement.style.setProperty("--vh", (window.visualViewport?.height || innerHeight) + "px"); // stay above the phone keyboard
window.visualViewport?.addEventListener("resize", fit); fit();
addEventListener("keydown", e => {
  if (e.key === "Escape") { if (cfg.mode === "solo" && (S.phase === "run" || S.phase === "count" || S.phase === "paused")) pause(); else setFull(false); }
  if (e.key === "Enter" && e.target === input && (S.phase === "menu" || S.phase === "over")) start();
});
input.addEventListener("paste", e => e.preventDefault());
document.addEventListener("visibilitychange", () => { if (cfg.mode === "solo" && document.hidden && (S.phase === "run" || S.phase === "count")) pause(); });
let last = 0, road3d = null;
const view = $("road3d");
function use2D(error) { console.warn("3D unavailable, using 2D", error); road3d = null; view.hidden = true; $("gfx").textContent = "No 3D"; $("lobbyNote").textContent = $("words").textContent = "3D isn’t available on this device, but you can still type."; }
view.addEventListener("webglcontextlost", () => use2D("context lost"));
import("./road3d.js").then(m => { view.hidden = false; road3d = m.default(view); $("gfx").textContent = "3D"; }).catch(use2D);
reset();
mp = initMultiplayer({ words: makeWords, race, progress });
// open the lobby directly from an invite link
const invite = new URLSearchParams(location.search).get("room");
if (invite) { document.querySelector('[data-v="multi"]').click(); $("codeIn").value = invite.toUpperCase().slice(0, 6); }
requestAnimationFrame(function loop(now) {
  const dt = Math.min(.05, (now - (last || now)) / 1000); last = now;
  update(dt);
  if (road3d) { try { road3d(S, document.body.classList.contains("dark")); } catch (e) { use2D(e); } }
  requestAnimationFrame(loop);
});
