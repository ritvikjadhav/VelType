// VelType typing test
"use strict";
(() => {
  const $ = id => document.getElementById(id);
  const passage = $("passage"), input = $("typingInput"), result = $("testResult");
  const modes = document.querySelectorAll(".mode-button");
  const passages = [
    "Success in typing does not come from rushing. It comes from accuracy, rhythm, consistency, and regular practice. Focus on every letter and let your speed improve naturally.",
    "Technology changes every day, but the ability to communicate clearly remains important. Good typing skills help you work faster, write better, and stay focused on your ideas.",
    "The fastest typists are not always the people who press the keys hardest. They understand rhythm and accuracy, allowing their fingers to move naturally across the keyboard.",
    "Learning to type properly is a small investment that can save hundreds of hours over time. Practice regularly, keep your hands relaxed, and concentrate on accuracy before speed.",
    "Every great skill begins with repetition. Your typing speed will improve when you practice consistently and learn from your mistakes instead of trying to become fast immediately."
  ];
  let limit = 30, text, chars, start, timer, done;

  const showTime = left => {
    const el = $("timer");
    el.textContent = left + "s";
    el.classList.toggle("timer-danger", left <= 5);
    el.classList.toggle("timer-warning", left > 5 && left <= 10);
  };
  const paint = value => chars.forEach((c, i) => {
    c.className = i < value.length ? (value[i] === text[i] ? "correct" : "wrong") : i === value.length ? "current" : "";
  });
  const restart = () => {
    clearInterval(timer);
    start = done = 0;
    input.value = "";
    result.hidden = true;
    result.classList.remove("show");
    text = passages[Math.random() * passages.length | 0];
    chars = [...text].map(ch => Object.assign(document.createElement("span"), { textContent: ch }));
    passage.replaceChildren(...chars);
    paint("");
    showTime(limit);
    input.focus({ preventScroll: true });
  };
  const finish = () => {
    if (done) return;
    done = 1;
    clearInterval(timer);
    const seconds = Math.max(1, Math.min(limit, Math.round((Date.now() - start) / 1000)));
    const typed = input.value.length;
    const correct = chars.filter(c => c.className === "correct").length;
    const wpm = n => Math.round(n * 12 / seconds);
    const test = {
      wpm: wpm(correct), rawWpm: wpm(typed), accuracy: typed ? Math.round(correct / typed * 100) : 100,
      errors: typed - correct, characters: typed, correctCharacters: correct,
      duration: seconds, mode: limit, date: new Date().toISOString(), timestamp: Date.now()
    };
    VT.save("veltypeTests", [test, ...VT.list("veltypeTests")].slice(0, 50));
    $("resultWpm").textContent = test.wpm;
    $("resultRawWpm").textContent = test.rawWpm;
    $("resultAccuracy").textContent = test.accuracy + "%";
    $("resultErrors").textContent = test.errors;
    result.hidden = false;
    input.blur();
    requestAnimationFrame(() => result.classList.add("show"));
    setTimeout(() => result.scrollIntoView({ behavior: "smooth" }), 150);
  };

  input.addEventListener("input", () => {
    if (done) return;
    input.value = input.value.slice(0, text.length);
    if (!start && input.value) {
      start = Date.now();
      timer = setInterval(() => {
        const elapsed = (Date.now() - start) / 1000;
        showTime(Math.max(0, limit - Math.floor(elapsed)));
        if (elapsed >= limit) finish();
      }, 100);
    }
    paint(input.value);
    if (input.value.length === text.length) finish();
  });
  input.addEventListener("keydown", e => { if (e.key === "Tab" || e.key.startsWith("Arrow")) e.preventDefault(); });
  ["paste", "drop"].forEach(t => input.addEventListener(t, e => e.preventDefault()));
  $("typingSurface").addEventListener("click", () => { if (!done) input.focus({ preventScroll: true }); });
  $("restartTest").onclick = $("resultRestart").onclick = restart;
  modes.forEach(button => button.onclick = () => {
    modes.forEach(b => b.classList.toggle("active", b === button));
    limit = +button.dataset.time;
    restart();
  });
  restart();
})();
