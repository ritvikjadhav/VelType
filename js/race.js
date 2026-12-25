
(() => {
  "use strict";

  /* =====================================================
     VELTYPE RACE — 2.5D ARCADE ENGINE
     ===================================================== */

  const $ = (id) => document.getElementById(id);

  const canvas = $("raceCanvas");
  if (!canvas) return;

  const ctx = canvas.getContext("2d");

  const el = {
    input: $("raceInput"),
    start: $("startButton"),
    pause: $("pauseButton"),
    restart: $("restartButton"),

    status: $("raceStatus"),
    time: $("timeValue"),
    wpm: $("wpmValue"),
    accuracy: $("accuracyValue"),
    boost: $("boostValue"),

    playerProgress: $("youProgress"),
    botProgress: $("botProgress"),
    distance: $("distanceLabel"),

    wordTrack: $("wordTrack"),
    help: $("raceHelp"),

    countdown: $("countdownOverlay"),
    countdownNumber: $("countdownNumber"),

    finish: $("finishOverlay"),
    finishTitle: $("finishTitle"),
    finishSummary: $("finishSummary")
  };

  const WORDS = [
    "speed", "focus", "drive", "swift",
    "power", "motion", "racing", "velocity",
    "engine", "rhythm", "control", "turbo",
    "moment", "energy", "perfect", "vision",
    "stream", "flight", "master", "victory"
  ];

  const BOT_WPM = 38;
  const TOTAL_WORDS = WORDS.length;
  const ROAD_COLOR = "#55544c";

  const COLORS = {
    sky: "#e9d7b8",
    skyLight: "#f5e8cf",
    hill: "#a9aa84",
    hillDark: "#858c68",
    grass: "#a8a27c",
    road: ROAD_COLOR,
    roadLine: "#e8dfc9",
    player: "#3d7658",
    playerDark: "#28513e",
    bot: "#c87945",
    botDark: "#94512d",
    ink: "#292922",
    gate: "#fffdf7"
  };

  const state = {
    mode: "ready",
    wordIndex: 0,

    startedAt: 0,
    elapsed: 0,

    correctChars: 0,
    totalChars: 0,
    errors: 0,

    typed: "",
    botProgress: 0,
    playerProgress: 0,

    boost: 0,
    countdownTimer: null,

    lastFrame: 0,
    animationTime: 0,
    roadOffset: 0,

    width: 0,
    height: 0,
    dpr: 1
  };


  /* =====================================================
     CANVAS SETUP
     ===================================================== */

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();

    state.width = Math.max(1, rect.width);
    state.height = Math.max(1, rect.height);
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(state.width * state.dpr);
    canvas.height = Math.round(state.height * state.dpr);

    ctx.setTransform(
      state.dpr,
      0,
      0,
      state.dpr,
      0,
      0
    );

    draw();
  }

  window.addEventListener("resize", resizeCanvas);


  /* =====================================================
     HELPERS
     ===================================================== */

  const clamp = (value, min, max) =>
    Math.max(min, Math.min(max, value));

  const lerp = (a, b, amount) =>
    a + (b - a) * amount;

  const random = (min, max) =>
    min + Math.random() * (max - min);

  function roundRect(x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);

    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r);
    ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + width, y, r);
    ctx.closePath();
  }


  /* =====================================================
     SCENE — SKY
     ===================================================== */

  function drawSky() {
    const gradient = ctx.createLinearGradient(
      0, 0, 0, state.height
    );

    gradient.addColorStop(0, COLORS.skyLight);
    gradient.addColorStop(0.65, COLORS.sky);
    gradient.addColorStop(1, "#d9c9a8");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, state.width, state.height);

    const sunX = state.width * 0.78;
    const sunY = state.height * 0.23;

    ctx.fillStyle = "rgba(255, 249, 224, 0.7)";
    ctx.beginPath();
    ctx.arc(sunX, sunY, 32, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(255, 249, 224, 0.2)";
    ctx.beginPath();
    ctx.arc(sunX, sunY, 48, 0, Math.PI * 2);
    ctx.fill();
  }


  /* =====================================================
     SCENE — DISTANT HILLS
     ===================================================== */

  function drawHills() {
    const w = state.width;
    const h = state.height;
    const horizon = h * 0.43;

    ctx.fillStyle = COLORS.hill;

    ctx.beginPath();
    ctx.moveTo(0, horizon + 25);

    for (let x = 0; x <= w + 20; x += 20) {
      const y =
        horizon +
        Math.sin(x * 0.009) * 15 +
        Math.sin(x * 0.021) * 8;

      ctx.lineTo(x, y);
    }

    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = COLORS.hillDark;

    ctx.beginPath();
    ctx.moveTo(0, horizon + 38);

    for (let x = 0; x <= w + 20; x += 20) {
      const y =
        horizon +
        22 +
        Math.sin(x * 0.012 + 2) * 13;

      ctx.lineTo(x, y);
    }

    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
  }


  /* =====================================================
     SCENE — SMALL BUILDINGS
     ===================================================== */

  function drawBuildings() {
    const h = state.height;
    const horizon = h * 0.43;

    const buildings = [
      { x: 0.08, width: 22, height: 32 },
      { x: 0.17, width: 30, height: 43 },
      { x: 0.29, width: 24, height: 28 },
      { x: 0.69, width: 28, height: 35 },
      { x: 0.82, width: 25, height: 42 },
      { x: 0.91, width: 33, height: 30 }
    ];

    buildings.forEach((building, index) => {
      const x = state.width * building.x;
      const y = horizon - building.height + 14;

      ctx.fillStyle = index % 2
        ? "#c4ad8b"
        : "#b69d7d";

      ctx.fillRect(
        x,
        y,
        building.width,
        building.height
      );

      ctx.fillStyle = "#8c806c";

      ctx.fillRect(
        x + 5,
        y + 9,
        5,
        7
      );

      ctx.fillRect(
        x + 15,
        y + 9,
        5,
        7
      );
    });
  }


  /* =====================================================
     ROAD GEOMETRY
     ===================================================== */

  function roadWidthAt(progress) {
    const p = clamp(progress, 0, 1);

    return lerp(
      state.width * 0.12,
      state.width * 0.86,
      p
    );
  }

  function roadCenterAt(progress) {
    const p = clamp(progress, 0, 1);

    return (
      state.width / 2 +
      Math.sin(p * 2.4 + state.animationTime * 0.00012) *
        state.width * 0.025
    );
  }

  function roadYAt(progress) {
    return lerp(
      state.height * 0.44,
      state.height * 1.08,
      progress
    );
  }


  /* =====================================================
     ROAD
     ===================================================== */

  function drawRoad() {
    const w = state.width;
    const h = state.height;

    const horizon = h * 0.44;
    const roadBottom = h * 1.1;

    const topWidth = w * 0.12;
    const bottomWidth = w * 0.88;

    const centerTop = w / 2;
    const centerBottom = w / 2;

    ctx.fillStyle = COLORS.grass;
    ctx.fillRect(0, horizon, w, h - horizon);

    // Road surface
    ctx.fillStyle = COLORS.road;

    ctx.beginPath();
    ctx.moveTo(centerTop - topWidth / 2, horizon);
    ctx.lineTo(centerTop + topWidth / 2, horizon);
    ctx.lineTo(centerBottom + bottomWidth / 2, roadBottom);
    ctx.lineTo(centerBottom - bottomWidth / 2, roadBottom);
    ctx.closePath();
    ctx.fill();

    // Road edges
    ctx.strokeStyle = "#f2e8d2";
    ctx.lineWidth = 3;

    ctx.beginPath();
    ctx.moveTo(centerTop - topWidth / 2, horizon);
    ctx.lineTo(centerBottom - bottomWidth / 2, roadBottom);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(centerTop + topWidth / 2, horizon);
    ctx.lineTo(centerBottom + bottomWidth / 2, roadBottom);
    ctx.stroke();

    // Centre divider
    ctx.strokeStyle = COLORS.roadLine;
    ctx.lineWidth = 2;
    ctx.setLineDash([22, 20]);

    ctx.lineDashOffset = -state.roadOffset;

    ctx.beginPath();
    ctx.moveTo(centerTop, horizon);
    ctx.lineTo(centerBottom, roadBottom);
    ctx.stroke();

    ctx.setLineDash([]);

    // Road perspective stripes
    for (let i = 0; i < 12; i++) {
      const p = ((i / 12) + (state.roadOffset / 150)) % 1;
      const y = roadYAt(p);
      const width = roadWidthAt(p);

      ctx.strokeStyle = `rgba(255,255,255,${0.025 + p * 0.04})`;
      ctx.lineWidth = 1 + p * 2;

      ctx.beginPath();
      ctx.moveTo(state.width / 2 - width / 2, y);
      ctx.lineTo(state.width / 2 + width / 2, y);
      ctx.stroke();
    }
  }


  /* =====================================================
     ROAD CURBS
     ===================================================== */

  function drawCurbs() {
    const h = state.height;
    const w = state.width;

    for (let i = 0; i < 16; i++) {
      const p = ((i / 16) + (state.roadOffset / 180)) % 1;

      const y = roadYAt(p);
      const width = roadWidthAt(p);
      const center = roadCenterAt(p);

      const blockWidth = 5 + p * 13;
      const blockHeight = 3 + p * 7;

      ctx.fillStyle = i % 2 === 0
        ? "#f6e8cb"
        : COLORS.bot;

      ctx.fillRect(
        center - width / 2 - blockWidth,
        y,
        blockWidth,
        blockHeight
      );

      ctx.fillRect(
        center + width / 2,
        y,
        blockWidth,
        blockHeight
      );
    }
  }


  /* =====================================================
     SCENERY — TREES
     ===================================================== */

  function drawTrees() {
    const h = state.height;

    for (let i = 0; i < 14; i++) {
      const p = ((i / 14) + (state.roadOffset / 210)) % 1;

      const y = roadYAt(p);
      const roadWidth = roadWidthAt(p);
      const center = roadCenterAt(p);

      const size = 7 + p * 28;

      const side = i % 2 === 0 ? -1 : 1;

      const x =
        center +
        side * (roadWidth / 2 + size * 1.4);

      // Tree trunk
      ctx.fillStyle = "#735b42";

      ctx.fillRect(
        x - size * 0.08,
        y - size * 0.5,
        size * 0.16,
        size * 0.65
      );

      // Tree leaves
      ctx.fillStyle = i % 3 === 0
        ? "#687e59"
        : "#81916a";

      ctx.beginPath();
      ctx.arc(
        x,
        y - size * 0.75,
        size * 0.48,
        0,
        Math.PI * 2
      );

      ctx.fill();
    }
  }


  /* =====================================================
     WORD GATE
     ===================================================== */

  function drawGate() {
    const p = 0.36;
    const center = roadCenterAt(p);
    const y = roadYAt(p);
    const width = roadWidthAt(p);

    const gateWidth = width * 0.72;
    const gateHeight = 24 + p * 10;

    const currentWord =
      WORDS[state.wordIndex] || "FINISH";

    const x = center - gateWidth / 2;

    // Gate support
    ctx.fillStyle = "#7d715b";

    ctx.fillRect(
      x,
      y - gateHeight,
      5,
      gateHeight
    );

    ctx.fillRect(
      x + gateWidth - 5,
      y - gateHeight,
      5,
      gateHeight
    );

    // Gate board
    ctx.fillStyle = COLORS.gate;

    roundRect(
      x,
      y - gateHeight - 25,
      gateWidth,
      28,
      6
    );

    ctx.fill();

    ctx.strokeStyle = "rgba(28,28,24,0.12)";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Gate text
    ctx.fillStyle = COLORS.ink;
    ctx.font = `500 ${Math.max(10, gateWidth * 0.075)}px "DM Mono", monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    ctx.fillText(
      currentWord.toUpperCase(),
      center,
      y - gateHeight - 11
    );
  }


  /* =====================================================
     CAR DRAWING
     ===================================================== */

  function drawCar(x, y, scale, color, darkColor, isPlayer) {
    ctx.save();

    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Car shadow
    ctx.fillStyle = "rgba(20,20,16,0.25)";

    ctx.beginPath();
    ctx.ellipse(0, 5, 37, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Wheels
    ctx.fillStyle = "#24241f";

    roundRect(-32, -17, 12, 32, 4);
    ctx.fill();

    roundRect(20, -17, 12, 32, 4);
    ctx.fill();

    // Main body
    ctx.fillStyle = color;

    ctx.beginPath();
    ctx.moveTo(-29, 10);
    ctx.lineTo(-24, -10);
    ctx.lineTo(-17, -24);
    ctx.lineTo(17, -24);
    ctx.lineTo(24, -10);
    ctx.lineTo(29, 10);
    ctx.lineTo(23, 18);
    ctx.lineTo(-23, 18);
    ctx.closePath();
    ctx.fill();

    // Front windshield
    ctx.fillStyle = "#343b3b";

    ctx.beginPath();
    ctx.moveTo(-17, -12);
    ctx.lineTo(-12, -22);
    ctx.lineTo(12, -22);
    ctx.lineTo(17, -12);
    ctx.closePath();
    ctx.fill();

    // Hood detail
    ctx.fillStyle = darkColor;

    ctx.beginPath();
    ctx.moveTo(-20, -9);
    ctx.lineTo(20, -9);
    ctx.lineTo(24, 8);
    ctx.lineTo(-24, 8);
    ctx.closePath();
    ctx.fill();

    // Headlights
    ctx.fillStyle = "#fff1c8";

    ctx.fillRect(-22, 9, 8, 4);
    ctx.fillRect(14, 9, 8, 4);

    // Racing stripe
    ctx.fillStyle = "rgba(255,255,255,0.65)";
    ctx.fillRect(-2, -8, 4, 17);

    // Player indicator
    if (isPlayer) {
      ctx.fillStyle = "#fffdf7";
      ctx.font = "bold 8px Manrope, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("YOU", 0, -34);
    }

    ctx.restore();
  }


  /* =====================================================
     CARS ON TRACK
     ===================================================== */

  function drawCars() {
    const playerScale = 0.9;
    const botScale = 0.65;

    const playerX = state.width * 0.39;
    const botX = state.width * 0.61;

    const baseY = state.height * 0.83;

    const movement =
      state.mode === "running"
        ? Math.sin(state.animationTime * 0.012) * 2
        : 0;

    // Bot car
    drawCar(
      botX,
      baseY - 24 + movement,
      botScale,
      COLORS.bot,
      COLORS.botDark,
      false
    );

    // Player car
    drawCar(
      playerX,
      baseY + movement,
      playerScale,
      COLORS.player,
      COLORS.playerDark,
      true
    );

    // Boost trail
    if (state.mode === "running" && state.boost > 0) {
      ctx.save();

      ctx.globalAlpha = 0.35;
      ctx.fillStyle = "#f5d49b";

      ctx.beginPath();
      ctx.moveTo(playerX - 13, baseY + 18);
      ctx.lineTo(playerX + 13, baseY + 18);
      ctx.lineTo(playerX + 7, baseY + 18 + random(10, 24));
      ctx.lineTo(playerX - 7, baseY + 18 + random(10, 24));
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }
  }


  /* =====================================================
     COMPLETE SCENE
     ===================================================== */

  function draw() {
    if (!ctx || !state.width || !state.height) return;

    ctx.clearRect(
      0,
      0,
      state.width,
      state.height
    );

    drawSky();
    drawHills();
    drawBuildings();
    drawRoad();
    drawCurbs();
    drawTrees();
    drawGate();
    drawCars();
  }


  /* =====================================================
     WORD DISPLAY
     ===================================================== */

  function updateWordDisplay() {
    const current = WORDS[state.wordIndex];

    if (!current) return;

    const previous = WORDS
      .slice(0, state.wordIndex)
      .slice(-3);

    el.wordTrack.innerHTML = "";

    previous.forEach((word) => {
      const span = document.createElement("span");
      span.className = "word-done";
      span.textContent = word;
      el.wordTrack.appendChild(span);
    });

    const active = document.createElement("span");
    active.className = "word-current";
    active.textContent = current;

    el.wordTrack.appendChild(active);
  }


  /* =====================================================
     STATS
     ===================================================== */

  function getWPM() {
    if (!state.elapsed) return 0;

    const minutes = state.elapsed / 60000;

    return Math.round(
      (state.correctChars / 5) / minutes
    );
  }

  function getAccuracy() {
    if (!state.totalChars) return 100;

    return Math.round(
      (state.correctChars / state.totalChars) * 100
    );
  }

  function formatTime(milliseconds) {
    const totalSeconds = Math.floor(milliseconds / 1000);

    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;

    return (
      String(minutes).padStart(2, "0") +
      ":" +
      String(seconds).padStart(2, "0")
    );
  }

  function updateStats() {
    el.time.textContent = formatTime(state.elapsed);
    el.wpm.textContent = getWPM();
    el.accuracy.textContent = `${getAccuracy()}%`;
    el.boost.textContent = `${Math.round(state.boost)}%`;

    el.playerProgress.textContent =
      `${Math.round(state.playerProgress)}%`;

    el.botProgress.textContent =
      `${Math.round(state.botProgress)}%`;

    el.distance.textContent =
      `${Math.round(state.playerProgress)}% COMPLETE`;
  }


  /* =====================================================
     INPUT VALIDATION
     ===================================================== */

  function handleInput() {
    if (state.mode !== "running") return;

    const value = el.input.value.toLowerCase();
    const target = WORDS[state.wordIndex];

    if (!target) return;

    // Ignore spaces and unsupported characters
    if (!/^[a-z]*$/.test(value)) {
      el.input.value = value.replace(/[^a-z]/g, "");
      return;
    }

    // Count newly entered characters
    const oldValue = state.typed;
    const commonLength = Math.min(oldValue.length, value.length);

    let samePrefix = 0;

    while (
      samePrefix < commonLength &&
      oldValue[samePrefix] === value[samePrefix]
    ) {
      samePrefix++;
    }

    // Count removed/replaced characters as editing, not new input
    if (samePrefix < oldValue.length) {
      state.totalChars += oldValue.length - samePrefix;
      state.errors += oldValue.length - samePrefix;
    }

    const newCharacters = value.slice(samePrefix);

    for (const character of newCharacters) {
      state.totalChars++;

      const position = value.indexOf(character);

      // Compare each newly entered character with its target position
      const index = newCharacters.indexOf(character) + samePrefix;

      if (character === target[index]) {
        state.correctChars++;
      } else {
        state.errors++;
      }
    }

    state.typed = value;

    // Prevent typing beyond the word
    if (value.length > target.length) {
      el.input.value = target.slice(0, target.length);
      state.typed = el.input.value;
      return;
    }

    // Complete word
    if (value === target) {
      completeWord();
    }

    updateStats();
  }


  /* =====================================================
     WORD COMPLETION
     ===================================================== */

  function completeWord() {
    state.playerProgress = Math.min(
      100,
      ((state.wordIndex + 1) / TOTAL_WORDS) * 100
    );

    state.boost = clamp(
      state.boost + 12,
      0,
      100
    );

    state.wordIndex++;

    state.typed = "";
    el.input.value = "";

    if (state.wordIndex >= TOTAL_WORDS) {
      finishRace();
      return;
    }

    updateWordDisplay();

    el.help.textContent =
      "Good shift! Keep your rhythm and clear the next gate.";

    updateStats();
    draw();
  }

  /* =====================================================
     COMPUTER OPPONENT
     ===================================================== */

  function updateBot(delta) {
    if (state.mode !== "running") return;

    const wordsPerMillisecond = BOT_WPM / 60000;

    const progressPerMillisecond =
      (wordsPerMillisecond / TOTAL_WORDS) * 100;

    state.botProgress = Math.min(
      100,
      state.botProgress +
        progressPerMillisecond * delta
    );
  }


  /* =====================================================
     GAME TIMER
     ===================================================== */

  function updateTimer(now) {
    if (state.mode !== "running") return;

    state.elapsed = now - state.startedAt;
  }


  /* =====================================================
     FINISH
     ===================================================== */

  function finishRace() {
    state.mode = "finished";
    state.playerProgress = 100;

    el.input.disabled = true;
    el.pause.disabled = true;
    el.start.disabled = false;

    const playerWon =
      state.playerProgress >= state.botProgress;

    el.finishTitle.textContent = playerWon
      ? "You won the race!"
      : "Nova takes the lead!";

    el.finishSummary.textContent =
      `You finished at ${getWPM()} WPM with ${getAccuracy()}% accuracy in ${formatTime(state.elapsed)}.`;

    el.finish.hidden = false;
    el.status.textContent = "FINISH LINE CROSSED";

    el.help.textContent =
      "Race complete. Ready for another run?";

    updateStats();
  }


  /* =====================================================
     COUNTDOWN
     ===================================================== */

  function startCountdown() {
    clearInterval(state.countdownTimer);

    state.mode = "countdown";
    el.countdown.hidden = false;
    el.start.disabled = true;
    el.pause.disabled = true;
    el.input.disabled = true;

    let count = 3;

    el.countdownNumber.textContent = count;
    el.status.textContent = "GET READY";

    state.countdownTimer = setInterval(() => {
      count--;

      if (count > 0) {
        el.countdownNumber.textContent = count;
        return;
      }

      if (count === 0) {
        el.countdownNumber.textContent = "GO";
        return;
      }

      clearInterval(state.countdownTimer);

      el.countdown.hidden = true;

      beginRace();
    }, 850);
  }


  /* =====================================================
     START
     ===================================================== */

  function beginRace() {
    state.mode = "running";

    state.startedAt = performance.now() - state.elapsed;
    state.lastFrame = performance.now();

    el.status.textContent = "RACE IN PROGRESS";
    el.input.disabled = false;
    el.pause.disabled = false;
    el.start.disabled = true;

    el.help.textContent =
      "Type the highlighted word to accelerate.";

    el.input.focus();
  }


  function startRace() {
    if (state.mode === "running" || state.mode === "countdown") {
      return;
    }

    if (state.mode === "paused") {
      resumeRace();
      return;
    }

    if (state.mode === "finished") {
      resetRace();
    }

    startCountdown();
  }


  /* =====================================================
     PAUSE / RESUME
     ===================================================== */

  function pauseRace() {
    if (state.mode !== "running") return;

    state.mode = "paused";

    el.input.disabled = true;
    el.pause.textContent = "▶ Resume";
    el.status.textContent = "RACE PAUSED";

    el.help.textContent =
      "Race paused. Resume when you're ready.";

    el.start.disabled = false;
    el.start.textContent = "Resume race";
  }


  function resumeRace() {
    if (state.mode !== "paused") return;

    state.mode = "running";

    state.startedAt = performance.now() - state.elapsed;
    state.lastFrame = performance.now();

    el.input.disabled = false;
    el.input.focus();

    el.pause.textContent = "Ⅱ Pause";
    el.status.textContent = "RACE IN PROGRESS";

    el.start.disabled = true;
    el.start.textContent = "Start race";

    el.help.textContent =
      "Keep typing to accelerate.";
  }


  /* =====================================================
     RESET
     ===================================================== */

  function resetRace() {
    clearInterval(state.countdownTimer);

    state.mode = "ready";
    state.wordIndex = 0;

    state.startedAt = 0;
    state.elapsed = 0;

    state.correctChars = 0;
    state.totalChars = 0;
    state.errors = 0;

    state.typed = "";

    state.botProgress = 0;
    state.playerProgress = 0;

    state.boost = 0;

    state.roadOffset = 0;
    state.animationTime = 0;

    el.input.value = "";
    el.input.disabled = true;

    el.start.disabled = false;
    el.start.textContent = "Start race";

    el.pause.disabled = true;
    el.pause.textContent = "Ⅱ Pause";

    el.status.textContent = "READY ON THE GRID";

    el.countdown.hidden = true;
    el.finish.hidden = true;

    el.help.textContent =
      "Complete each word accurately to build speed.";

    updateWordDisplay();
    updateStats();
    draw();
  }


  /* =====================================================
     ANIMATION LOOP
     ===================================================== */

  function animate(now) {
    const delta = Math.min(
      now - (state.lastFrame || now),
      50
    );

    state.lastFrame = now;

    if (state.mode === "running") {
      state.animationTime = now;

      state.roadOffset += delta * (
        0.04 + state.boost * 0.001
      );

      updateTimer(now);
      updateBot(delta);
      updateStats();

      if (state.botProgress >= 100 && state.playerProgress < 100) {
        // The opponent finishes first, but the player can still finish.
        el.status.textContent = "NOVA HAS FINISHED";
      }
    }

    draw();

    requestAnimationFrame(animate);
  }


  /* =====================================================
     EVENTS
     ===================================================== */

  el.input.addEventListener("input", handleInput);

  el.start.addEventListener("click", () => {
    if (state.mode === "paused") {
      resumeRace();
    } else {
      startRace();
    }
  });

  el.pause.addEventListener("click", pauseRace);

  el.restart.addEventListener("click", resetRace);


  /* =====================================================
     INITIALIZE
     ===================================================== */

  resetRace();
  resizeCanvas();

  requestAnimationFrame(animate);

})();
