// VelType dashboard
"use strict";
(() => {
  const $ = s => document.querySelector(s);
  const set = (s, v) => { const el = $(s); if (el) el.textContent = v; };
  const num = v => Number(v) || 0;
  const pad = n => String(n).padStart(2, "0");
  const TOTAL = 24;

  function render() {
    const tests = VT.list("veltypeTests");
    const wpm = tests.map(t => num(t.wpm)), acc = tests.map(t => num(t.accuracy));
    set("#bestWpm", Math.max(0, ...wpm));
    set("#bestAccuracy", Math.max(0, ...acc) + "%");
    set("#averageWpm", tests.length ? Math.round(wpm.reduce((a, b) => a + b, 0) / tests.length) : 0);
    set("#testsCompleted", tests.length);

    const lessons = VT.load("veltypeLessonProgress", {});
    const ids = Array.from({ length: TOTAL }, (_, i) => i + 1);
    const count = ids.filter(i => lessons[i]?.completed === true).length;
    const next = ids.find(i => lessons[i]?.completed !== true);
    const percent = Math.round(count / TOTAL * 100);
    set("#academyPercent", percent + "%");
    set("#academyLevel", percent >= 90 ? "Advanced" : percent >= 60 ? "Intermediate" : percent >= 30 ? "Developing" : "Foundation");
    set("#academyProgressText", next ? `Continue with Lesson ${pad(next)} to build your typing skills.` : "All 24 lessons completed. Excellent work.");
    set("#dashboardLessonsCompleted", count);
    const bar = $("#academyProgressBar"), ring = $(".academy-ring");
    if (bar) bar.style.width = percent + "%";
    if (ring) ring.style.background = `conic-gradient(var(--ink) 0 ${percent}%, var(--surface-alt) ${percent}% 100%)`;

    const history = $("#testHistory");
    if (!history) return;
    history.innerHTML = tests.length ? `<div class="history-list">${tests.slice(0, 6).map(t => `
      <div class="history-item">
        <div class="history-main"><strong>${num(t.wpm)} WPM</strong><span>${num(t.accuracy)}% accuracy</span></div>
        <div class="history-details"><span>${num(t.errors)} errors</span><span>${num(t.mode) || 30}s</span>
          <time>${new Date(num(t.timestamp) || Date.now()).toLocaleDateString("en", { day: "numeric", month: "short" })}</time></div>
      </div>`).join("")}</div>` : `
      <div class="empty-state"><div class="empty-mark">⌨</div><h3>No tests yet</h3>
        <p>Complete your first typing test and your results will appear here.</p>
        <a href="test.html" class="dashboard-button button-secondary">Take a Test <span>→</span></a></div>`;
  }

  const modal = $("#resetModal");
  const toggle = open => {
    modal.classList.toggle("is-visible", open);
    document.body.style.overflow = open ? "hidden" : "";
    if (open) modal.hidden = false;
    else setTimeout(() => modal.hidden = true, 220);
  };
  $("#resetProgress").onclick = () => { modal.hidden = false; requestAnimationFrame(() => toggle(true)); };
  $("#cancelReset").onclick = $(".reset-modal-backdrop").onclick = () => toggle(false);
  $("#confirmReset").onclick = () => {
    ["veltypeTests", "veltypeLessonProgress", "veltype-race-best"].forEach(k => localStorage.removeItem(k));
    toggle(false);
    render();
  };
  addEventListener("keydown", e => { if (e.key === "Escape") toggle(false); });
  addEventListener("storage", render);
  render();
})();
