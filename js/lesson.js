// VelType lesson page
"use strict";
(() => {
  const $ = id => document.getElementById(id);
  const set = (id, v) => { const el = $(id); if (el) el.textContent = v; };
  const esc = v => String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const pad = n => String(n).padStart(2, "0");
  const KEY = "veltypeLessonProgress";
  const lesson = lessons.find(l => l.id === parseInt(new URLSearchParams(location.search).get("lesson"), 10)) || lessons[0];
  if (lesson.id > 1 && VT.load(KEY, {})[lesson.id - 1]?.completed !== true) return location.replace("learn.html");

  const display = $("typingDisplay"), tabs = $("exerciseTabs"), keys = document.createElement("textarea");
  const total = lesson.exercises.length;
  let index, text, chars, pos, errors, banked, started, ticker, nextUp, done, results = [];

  const seconds = () => (banked + (started ? Date.now() - started : 0)) / 1000;
  const score = (ok, bad, secs) => ({
    wpm: secs ? Math.round(ok * 12 / secs) : 0,
    accuracy: ok + bad ? Math.round(ok / (ok + bad) * 100) : 100
  });
  const status = (type, message) => { $("practiceStatus").className = `practice-status ${type}`.trim(); set("practiceMessage", message); };
  const focus = () => { if (!done) keys.focus({ preventScroll: true }); };
  const stats = () => {
    const s = score(pos, errors, seconds());
    set("wpm", s.wpm); set("accuracy", s.accuracy + "%"); set("errors", errors);
    set("characterCount", `${pos} / ${text.length}`);
    set("timer", `${pad(seconds() / 60 | 0)}:${pad(seconds() % 60 | 0)}`);
  };
  const progress = () => {
    const n = index + (done ? 1 : 0);
    set("exerciseProgress", `${n} / ${total}`);
    $("lessonProgressBar").style.width = n / total * 100 + "%";
  };
  const stop = () => {
    clearInterval(ticker);
    if (!started) return false;
    banked += Date.now() - started;
    started = 0;
    return true;
  };

  function load(i) {
    stop(); clearTimeout(nextUp);
    if (i === 0) results = [];
    index = i; text = lesson.exercises[i];
    pos = errors = banked = 0; done = false;
    display.hidden = false; $("completionCard").hidden = true;
    display.innerHTML = [...text].map((c, n) =>
      `<span class="char${n ? "" : " current"}"> ${c === " " ? "&nbsp;" : c === "\n" ? "↵" : esc(c)} </span>`).join(" ");
    chars = display.children;
    [...tabs.children].forEach((t, n) => { t.classList.toggle("active", n === i); t.disabled = n > i; });
    status("", "Waiting for input"); stats(); progress(); focus();
  }

  function type(key) {
    if (done) return;
    if (!started) { started = Date.now(); clearInterval(ticker); ticker = setInterval(stats, 250); }
    const char = chars[pos];
    if (key === text[pos]) {
      char.className = "char correct";
      if (++pos === text.length) return complete();
      chars[pos].classList.add("current");
      status("active", "Typing...");
    } else {
      errors++;
      const expected = { " ": "SPACE", "\n": "ENTER" }[text[pos]] || text[pos];
      status("error", `Expected "${expected}"`);
      for (const [el, name] of [[char, "wrong"], [display, "typing-error-pulse"]]) {
        el.classList.remove(name); void el.offsetWidth; el.classList.add(name);
      }
      setTimeout(() => char.classList.remove("wrong"), 260);
    }
    stats();
  }

  function complete() {
    stop(); done = true;
    results[index] = { ok: pos, errors, secs: Math.max(seconds(), 1) };
    tabs.children[index].classList.add("complete");
    status("active", "Exercise complete ✓"); stats(); progress();

    const sum = k => results.reduce((t, r) => t + (r?.[k] || 0), 0);
    const last = index === total - 1;
    const final = last ? score(sum("ok"), sum("errors"), sum("secs")) : score(pos, errors, results[index].secs);
    const saved = VT.load(KEY, {}), old = saved[lesson.id] || {}, now = new Date().toISOString();
    const count = Math.max(old.completedExercises || 0, index + 1);
    saved[lesson.id] = {
      ...old, ...final, errors: last ? sum("errors") : errors,
      lessonId: lesson.id, title: lesson.title, level: lesson.level,
      totalExercises: total, completedExercises: count, completed: count >= total,
      updatedAt: now, ...(last && { completedAt: now })
    };
    VT.save(KEY, saved);
    if (!last) return void (nextUp = setTimeout(load, 700, index + 1));

    set("finalWpm", final.wpm); set("finalAccuracy", final.accuracy + "%"); set("finalErrors", sum("errors"));
    set("completionText", final.accuracy >= 97 ? "Excellent control. Your accuracy is strong and your technique is ready for the next level."
      : final.accuracy >= 90 ? "Good work. Your foundation is developing well. Repeat the lesson when you want to make it cleaner."
      : "Keep practicing. Slow down slightly, focus on accuracy and build consistency before pushing speed.");
    display.hidden = true; $("completionCard").hidden = false;
    setTimeout(() => $("completionCard").scrollIntoView({ behavior: "smooth", block: "center" }), 80);
  }

  // page content
  set("lessonLevel", lesson.level); set("lessonNumber", `LESSON ${pad(lesson.id)}`);
  set("lessonTitle", lesson.title); set("practiceTitle", lesson.title); set("lessonDescription", lesson.description);
  set("lessonDifficulty", lesson.difficulty.toUpperCase()); set("lessonDuration", `${lesson.duration} MIN`);
  set("guideTitle", lesson.guideTitle);
  $("guideContent").innerHTML = `<div class="guide-grid"><div class="guide-copy"><h3>${esc(lesson.guideTitle)}</h3>
    <p>${esc(lesson.guideText)}</p><ul class="guide-list">${lesson.guideList.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>
    <div class="guide-visual"></div></div>`;
  tabs.innerHTML = lesson.exercises.map((_, i) =>
    `<button type="button" class="exercise-tab" aria-label="Exercise ${i + 1}">Exercise ${pad(i + 1)}</button>`).join(" ");
  [...tabs.children].forEach((t, i) => t.onclick = () => load(i));

  const link = (id, l) => { $(id).href = l ? `lesson.html?lesson=${l.id}` : "learn.html"; };
  const prev = lessons.find(l => l.id === lesson.id - 1), next = lessons.find(l => l.id === lesson.id + 1);
  link("previousLesson", prev); link("nextLesson", next); link("nextLessonBottom", next);
  set("previousTitle", prev?.title || "Learning path"); set("nextTitle", next?.title || "Finish learning");

  // input: key events on computers, input events on phone keyboards
  Object.assign(keys, { autocapitalize: "off", autocomplete: "off", spellcheck: false, ariaLabel: "Typing input" });
  keys.setAttribute("autocorrect", "off");
  keys.style.cssText = "position:absolute;opacity:0;width:1px;height:1px;font-size:16px";
  display.before(keys);
  const onKey = e => {
    if (e.isComposing || ((e.ctrlKey || e.metaKey) && !e.altKey)) return;
    if (["Backspace", "Delete"].includes(e.key)) { e.preventDefault(); set("practiceMessage", "Backspace is disabled during lessons."); }
    else if (e.key === "Enter" || e.key.length === 1) { e.preventDefault(); type(e.key === "Enter" ? "\n" : e.key); }
  };
  keys.onkeydown = display.onkeydown = onKey;
  keys.oninput = e => { if (!e.isComposing) { [...keys.value].forEach(type); keys.value = ""; } };
  keys.onpaste = keys.ondrop = e => e.preventDefault();
  display.onclick = focus;
  addEventListener("keydown", e => { if (e.key === "Escape" && stop() && !done) status("", "Paused"); });
  $("resetExercise").onclick = () => load(index);
  $("retryLesson").onclick = () => { load(0); document.querySelector(".practice-card").scrollIntoView({ behavior: "smooth" }); };
  load(0);
})();
