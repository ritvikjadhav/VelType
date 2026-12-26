import { createClient } from "@supabase/supabase-js";

// the publishable key is meant to be public; never put a secret key here
const db = createClient("https://pbavjqacsygqqqiqptio.supabase.co", "sb_publishable_2O0ps71dV3nekBrxUuGrcQ_u3JtYtBM");
const CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", COLORS = ["#c87945", "#4f7391", "#8c5a7d"];

export function initMultiplayer(game) {
  const $ = id => document.getElementById(id);
  const myId = Math.random().toString(36).slice(2, 10);
  let channel = null, players = [], ready = {}, me = null, sent = 0, lastChars = -1, joinTimer;

  const note = text => $("lobbyNote").textContent = text;
  const isHost = () => players[0]?.id === myId;
  const send = (event, payload) => channel?.send({ type: "broadcast", event, payload: { id: myId, ...payload } });

  function draw() {
    $("seats").replaceChildren(...[0, 1, 2, 3].map(i => {
      const p = players[i], li = document.createElement("li"), b = document.createElement("b"), s = document.createElement("small");
      b.textContent = p ? p.name + (p.id === myId ? " (you)" : "") : "Open seat";
      s.textContent = !p ? "Waiting" : i === 0 ? "Host" : ready[p.id] ? "Ready" : "Not ready";
      if (p) li.style.setProperty("--c", p.id === myId ? "#2064d0" : COLORS[i % 3]); else li.className = "open";
      li.append(b, s); return li;
    }));
    const waiting = players.slice(1).some(p => !ready[p.id]);
    $("ready").hidden = isHost();
    $("ready").textContent = ready[myId] ? "Ready" : "I’m ready";
    $("ready").setAttribute("aria-pressed", !!ready[myId]);
    $("startMp").hidden = !isHost();
    $("startMp").disabled = players.length < 2 || waiting;
    $("startMp").textContent = players.length < 2 ? "Waiting for a friend" : waiting ? "Waiting for ready" : "Start race";
  }

  function leave(message = "Create a room or join with a code.") {
    clearTimeout(joinTimer);
    if (channel) db.removeChannel(channel);
    channel = null; players = []; ready = {}; me = null;
    $("entry").hidden = false; $("room").hidden = true; note(message);
  }

  function enter(code, hosting) {
    const name = $("nick").value.trim().slice(0, 10);
    if (!name) { note("Type a nickname first."); $("nick").focus(); return; }
    if (!/^[A-Z2-9]{6}$/.test(code)) { note("Room codes have 6 letters or numbers."); return; }
    leave("Connecting…"); $("entry").hidden = true;
    me = { id: myId, name, at: hosting ? 0 : Date.now() };
    channel = db.channel("room-" + code, { config: { presence: { key: myId } } });
    let found = hosting;

    channel.on("presence", { event: "sync" }, () => {
      players = Object.values(channel.presenceState()).map(v => v[0])
 .filter(p => typeof p?.id === "string" && typeof p.name === "string" && p.at >= 0)
 .map(p => ({ ...p, name: p.name.slice(0, 10) })).sort((a, b) => a.at - b.at);
      // names label the cars, so keep them unique
      const seen = {}; players.forEach(p => { seen[p.name] = (seen[p.name] || 0) + 1; if (seen[p.name] > 1) p.name += " " + seen[p.name]; });
      if (!players.some(p => p.id === myId)) return;
      if (players.findIndex(p => p.id === myId) > 3) return leave("That room is full.");
      if (players.length > 1) found = true;
      if (!found) return;
      clearTimeout(joinTimer);
      $("room").hidden = false; $("code").textContent = code; note("Share the link with up to 3 friends."); draw();
    });
    channel.on("presence", { event: "join" }, () => { if (ready[myId]) send("ready", { ready: true }); });
    channel.on("broadcast", { event: "ready" }, ({ payload }) => { ready[payload.id] = payload.ready; draw(); });
    channel.on("broadcast", { event: "start" }, ({ payload }) => { if (payload.id === players[0]?.id) begin(payload); });
    channel.on("broadcast", { event: "progress" }, ({ payload }) => game.progress(payload));
    channel.subscribe(async status => {
      if (status === "SUBSCRIBED") {
        await channel.track(me);
        if (!found) joinTimer = setTimeout(() => leave("No room found with that code."), 4000);
      }
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") leave("Could not connect. Try again.");
    });
  }

  function begin({ words, ids }) {
    if (!Array.isArray(ids) || !ids.includes(myId)) return;
 if (!Array.isArray(words) || !words.length || words.length > 50 || !words.every(w => typeof w === "string" && /^[a-z]+$/.test(w))) return;
    lastChars = -1; ready = {};
    const rivals = players.map((p, i) => ({ id: p.id, name: p.name, color: COLORS[i % 3] }))
      .filter(p => p.id !== myId && ids.includes(p.id)).map(p => ({ ...p, chars: 0, target: 0, end: 0 }));
    game.race(words, rivals); draw();
  }

  const code = () => Array.from({ length: 6 }, () => CHARS[Math.random() * CHARS.length | 0]).join("");
  $("create").onclick = () => enter(code(), true);
  $("join").onclick = () => enter($("codeIn").value.trim().toUpperCase(), false);
  $("leave").onclick = () => leave();
  $("ready").onclick = () => { ready[myId] = !ready[myId]; send("ready", { ready: ready[myId] }); draw(); };
  $("startMp").onclick = () => {
    const payload = { words: game.words(), ids: players.slice(0, 4).map(p => p.id) };
    send("start", payload); begin(payload);
  };
  $("copy").onclick = async () => {
    const link = `${location.origin}${location.pathname}?room=${$("code").textContent}`;
    try { await navigator.clipboard.writeText(link); $("copy").textContent = "Link copied"; }
    catch { note(link); }
  };

  return {
    leave,
    back() { draw(); },
    // at most 2 updates a second, to stay inside the free plan's limits
    progress(chars, end) {
      const now = performance.now();
      if (!end && (now - sent < 500 || chars === lastChars)) return;
      sent = now; lastChars = chars; send("progress", { chars, end });
    }
  };
}
