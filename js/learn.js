// VelType learning path
"use strict";
(() => {
  const list = document.getElementById("levelList");
  const pad = n => String(n).padStart(2, "0");
  const esc = v => String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const levels = [
    ["Foundation", "Start here if you're new to touch typing.", "Beginner", 1, 4],
    ["Core Typing", "Build control across the full keyboard.", "Beginner", 5, 8],
    ["Accuracy", "Turn correct technique into reliable typing.", "Intermediate", 9, 14],
    ["Speed", "Build speed without losing control.", "Intermediate", 15, 18],
    ["Real World", "Apply typing skills to everyday computer work.", "Advanced", 19, 22],
    ["Advanced", "Push your speed, endurance and consistency.", "Advanced", 23, 24]
  ];

  function item(l, saved) {
    const done = saved[l.id]?.completed === true, open = l.id === 1 || saved[l.id - 1]?.completed === true;
    const tag = open ? "a" : "div";
    return `<${tag} class="lesson-item${done ? " completed" : ""}${open ? "" : " locked"}" ${open ? `href="lesson.html?lesson=${l.id}"` : 'aria-disabled="true"'}>
      <span class="lesson-number">${pad(l.id)}</span>
      <span class="lesson-content"><span class="lesson-title">${esc(l.title)}</span>
        <span class="lesson-description">${open ? esc(l.description) : `Complete Lesson ${pad(l.id - 1)} to unlock this lesson.`}</span>
        <span class="lesson-meta"><span>${l.duration} min</span> <span>${esc(l.difficulty)}</span> ${!open ? "<span>Locked</span>" : done ? "<span>Completed</span>" : ""}</span></span>
      <span class="lesson-arrow" aria-hidden="true">${!open ? "🔒" : done ? "✓" : "→"}</span></${tag}>`;
  }

  function render() {
    const saved = VT.load("veltypeLessonProgress", {});
    list.innerHTML = levels.map(([title, text, difficulty, from, to], i) => {
      const group = lessons.filter(l => l.id >= from && l.id <= to);
      const count = group.filter(l => saved[l.id]?.completed === true).length;
      const percent = Math.round(count / group.length * 100);
      return `<article class="level reveal" data-level="${i + 1}">
        <button class="level-trigger" type="button" aria-expanded="false" aria-controls="level-content-${i + 1}">
          <span class="level-number">${pad(i + 1)}</span>
          <span class="level-main">
            <span class="level-title-row"><span class="level-title">${title}</span> <span class="level-tag">${difficulty}</span></span>
            <span class="level-description">${text}</span>
            <span class="level-progress">
              <span class="level-progress-top"><span class="progress-count">${count}/${group.length}</span> <span class="progress-percent">${percent}%</span></span>
              <span class="progress-track"><span class="progress-fill" style="width:${percent}%"></span></span>
            </span>
          </span>
          <span class="level-arrow" aria-hidden="true">↓</span>
        </button>
        <div class="level-content" id="level-content-${i + 1}"><div class="level-content-inner"><div class="lesson-list">
          ${group.map(l => item(l, saved)).join("")}
        </div></div></div></article>`;
    }).join("");

    const observer = new IntersectionObserver(entries => entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add("visible"); observer.unobserve(e.target); }
    }), { threshold: .12, rootMargin: "0px 0px -40px" });
    document.querySelectorAll(".reveal").forEach(el => observer.observe(el));
  }

  // one open level at a time
  list.onclick = e => {
    const level = e.target.closest(".level-trigger")?.closest(".level");
    if (!level) return;
    const opening = !level.classList.contains("open");
    list.querySelectorAll(".level").forEach(other => {
      const open = other === level && opening;
      other.classList.toggle("open", open);
      other.querySelector(".level-trigger").setAttribute("aria-expanded", open);
      other.querySelectorAll(".lesson-item").forEach((el, i) => el.style.transitionDelay = `${open ? i * 60 : 0}ms`);
    });
  };
  addEventListener("storage", render);
  render();
})();
