
(() => {
  const canvas = document.getElementById('raceCanvas');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);

  const words = `
    velocity precision momentum circuit engine focus
    rhythm horizon signal motion journey accelerate
  `.trim().split(/\s+/);

  const state = {
    running: false,
    paused: false,
    finished: false,
    startedAt: 0,
    elapsed: 0,
    wordIndex: 0,
    input: '',
    correct: 0,
    errors: 0,
    boost: 0,
    progress: 0,
    botProgress: 0,
    lastFrame: 0,
    roadOffset: 0,
    countdown: null,
    countdownValue: 3
  };

  let width = 0;
  let height = 0;
  let dpr = 1;

  /* Canvas helpers */

  function resize() {
    const rect = canvas.getBoundingClientRect();

    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = rect.width;
    height = rect.height;

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    draw();
  }

  function polygon(points, fill) {
    ctx.beginPath();

    points.forEach((point, index) => {
      if (index) {
        ctx.lineTo(point[0], point[1]);
      } else {
        ctx.moveTo(point[0], point[1]);
      }
    });

    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function line(x1, y1, x2, y2, color, width = 1) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);

    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function roundedRect(x, y, w, h, radius, fill) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  /* Car drawing */

  function drawCar(x, y, scale, color, accent, tilt = 0) {
    ctx.save();

    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.scale(scale, scale);

    // Ground shadow
    ctx.fillStyle = '#18231c55';
    ctx.beginPath();
    ctx.ellipse(0, 7, 38, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Wheels
    roundedRect(-31, -5, 12, 29, 5, '#20241f');
    roundedRect(19, -5, 12, 29, 5, '#20241f');

    // Car body
    polygon([
      [-37, 8],
      [-34, -7],
      [-22, -16],
      [-13, -34],
      [15, -34],
      [28, -17],
      [37, -8],
      [39, 9],
      [30, 18],
      [-30, 18]
    ], color);

    // Windows
    polygon([
      [-18, -18],
      [-11, -30],
      [12, -30],
      [22, -17]
    ], '#d8e4dd');

    polygon([
      [-12, -28],
      [10, -28],
      [17, -18],
      [-17, -18]
    ], '#8da69b');

    // Rear lights and bumper
    roundedRect(-26, 3, 52, 9, 4, accent);
    roundedRect(-29, -1, 7, 7, 2, '#f7f1d9');
    roundedRect(22, -1, 7, 7, 2, '#f7f1d9');

    ctx.restore();
  }

  /* Racing environment */

  function draw() {
    if (!width || !height) return;

    const w = width;
    const h = height;

    ctx.clearRect(0, 0, w, h);

    // Sky
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.64);

    sky.addColorStop(0, '#b8d2c8');
    sky.addColorStop(1, '#edf0d9');

    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h * 0.66);

    // Hills
    polygon([
      [0, h * 0.53],
      [w * 0.12, h * 0.35],
      [w * 0.25, h * 0.49],
      [w * 0.39, h * 0.31],
      [w * 0.54, h * 0.48],
      [w * 0.7, h * 0.34],
      [w * 0.86, h * 0.47],
      [w, h * 0.32],
      [w, h * 0.67],
      [0, h * 0.67]
    ], '#91ad91');

    // City silhouettes
    for (let i = 0; i < 17; i++) {
      const x = i * w / 16;
      const base = h * 0.55;
      const buildingHeight = 18 + (i * 37 % 47);

      ctx.fillStyle = i % 2 ? '#819b86' : '#78927e';

      ctx.fillRect(
        x,
        base - buildingHeight,
        Math.max(8, w / 35),
        buildingHeight
      );
    }

    // Sun
    ctx.fillStyle = '#e9d8a8';
    ctx.beginPath();

    ctx.arc(
      w * 0.78,
      h * 0.18,
      Math.min(30, w * 0.045),
      0,
      Math.PI * 2
    );

    ctx.fill();

    // Grass
    polygon([
      [0, h * 0.58],
      [w * 0.28, h * 0.58],
      [w * 0.42, h * 0.66],
      [0, h]
    ], '#78966f');

    polygon([
      [w * 0.72, h * 0.58],
      [w, h * 0.58],
      [w, h],
      [w * 0.58, h * 0.66]
    ], '#78966f');

    // Perspective road
    const horizon = h * 0.48;

    polygon([
      [w * 0.43, horizon],
      [w * 0.57, horizon],
      [w * 0.94, h],
      [w * 0.06, h]
    ], '#343a35');

    // Road shoulders
    polygon([
      [w * 0.405, horizon],
      [w * 0.43, horizon],
      [w * 0.06, h],
      [0, h]
    ], '#e8dfc7');

    polygon([
      [w * 0.57, horizon],
      [w * 0.595, horizon],
      [w, h],
      [w * 0.94, h]
    ], '#e8dfc7');

    // Road edges
    line(w * 0.43, horizon, w * 0.06, h, '#f7f0db', 2);
    line(w * 0.57, horizon, w * 0.94, h, '#f7f0db', 2);

    // Animated lane markings
    for (let i = 0; i < 9; i++) {
      const t = ((i / 9 + state.roadOffset) % 1);

      const y = horizon +
        Math.pow(t, 1.7) * (h - horizon);

      const dashHeight = 2 + Math.pow(t, 2) * 19;
      const dashWidth = 1 + Math.pow(t, 2) * 5;

      line(
        w / 2,
        y,
        w / 2,
        y + dashHeight,
        '#eee8d5',
        dashWidth
      );
    }

    // Roadside barriers
    for (let i = 0; i < 8; i++) {
      const t = ((i / 8 + state.roadOffset * 1.25) % 1);

      const y = horizon +
        Math.pow(t, 1.8) * (h - horizon);

      const spread = w *
        (0.09 + 0.39 * Math.pow(t, 1.8));

      const barrierHeight = 5 + Math.pow(t, 2) * 25;

      roundedRect(
        w / 2 - spread - 5,
        y - barrierHeight,
        5,
        barrierHeight,
        2,
        '#f3eee0'
      );

      roundedRect(
        w / 2 + spread,
        y - barrierHeight,
        5,
        barrierHeight,
        2,
        '#f3eee0'
      );
    }

    // Word gate
    const gateT = 0.33;

    const gateY = horizon +
      Math.pow(gateT, 1.7) * (h - horizon);

    const gateWidth = w *
      (0.09 + 0.35 * Math.pow(gateT, 1.7));

    const gateHeight = 10 + gateT * 25;

    ctx.strokeStyle = '#d5a85f';
    ctx.lineWidth = 3;

    ctx.beginPath();
    ctx.moveTo(w / 2 - gateWidth, gateY);
    ctx.lineTo(w / 2 - gateWidth, gateY - gateHeight);
    ctx.lineTo(w / 2 + gateWidth, gateY - gateHeight);
    ctx.lineTo(w / 2 + gateWidth, gateY);
    ctx.stroke();

    // Word label
    const currentWord = words[state.wordIndex % words.length];

    ctx.font = `600 ${Math.max(9, Math.min(15, w * 0.018))}px Manrope`;
    ctx.textAlign = 'center';

    roundedRect(
      w / 2 - gateWidth * 0.55,
      gateY - gateHeight - 21,
      gateWidth * 1.1,
      19,
      5,
      '#fffdf2'
    );

    ctx.fillStyle = '#26342a';

    ctx.fillText(
      currentWord,
      w / 2,
      gateY - gateHeight - 8
    );

    // Opponent car
    const botX = w * 0.58;
    const playerX = w * 0.43;

    const carScale = Math.max(
      0.62,
      Math.min(1.12, w / 650)
    );

    drawCar(
      botX,
      h * 0.70,
      carScale * 0.76,
      '#d87558',
      '#f3c7a6',
      -0.025
    );

    // Player car
    drawCar(
      playerX,
      h * 0.84,
      carScale,
      '#f8f3e6',
      '#3d7658',
      Math.sin(state.elapsed * 5) * 0.012
    );

    // Boost trails
    if (state.boost > 10) {
      ctx.globalAlpha = Math.min(0.6, state.boost / 120);

      for (let i = 0; i < 5; i++) {
        const x = playerX - 25 + i * 12;

        line(
          x,
          h * 0.88,
          x - 4,
          h * 0.98,
          '#d6ead8',
          2
        );
      }

      ctx.globalAlpha = 1;
    }

    // Track label
    ctx.textAlign = 'left';
    ctx.font = '500 9px DM Mono';
    ctx.fillStyle = '#ffffffaa';

    ctx.fillText('VT / GRAND CIRCUIT', 14, h - 14);
  }

  /* HUD */

  function updateHud() {
    const elapsed =
      state.running || state.finished ? state.elapsed : 0;

    const minutes = String(
      Math.floor(elapsed / 60)
    ).padStart(2, '0');

    const seconds = (elapsed % 60)
      .toFixed(1)
      .padStart(4, '0');

    $('timeValue').textContent = `${minutes}:${seconds}`;

    $('wpmValue').textContent = elapsed > 0
      ? Math.round(state.correct / (elapsed / 60))
      : '0';

    const total = state.correct + state.errors;

    $('accuracyValue').textContent = total
      ? `${Math.round(state.correct / total * 100)}%`
      : '100%';

    $('boostValue').textContent =
      `${Math.round(state.boost)}%`;

    $('youProgress').textContent =
      `${Math.round(state.progress)}%`;

    $('botProgress').textContent =
      `${Math.round(state.botProgress)}%`;

    $('distanceLabel').textContent =
      `${Math.round(state.progress)}% COMPLETE`;
  }

  function renderWords() {
    const done = words.slice(
      Math.max(0, state.wordIndex - 2),
      state.wordIndex
    );

    $('wordTrack').innerHTML =
      done.map(word =>
        `<span class="word-done">${word}</span>`
      ).join('') +

      `<span class="word-current">${words[state.wordIndex % words.length]}</span>` +

      words.slice(state.wordIndex + 1, state.wordIndex + 3)
        .map(word => `<span>${word}</span>`)
        .join('');
  }

  /* Race controls */

  function startCountdown() {
    if (state.running || state.countdown) return;

    state.countdownValue = 3;

    $('countdownOverlay').hidden = false;
    $('countdownNumber').textContent = '3';
    $('raceStatus').textContent = 'GET READY';

    state.countdown = setInterval(() => {
      state.countdownValue--;

      if (state.countdownValue > 0) {
        $('countdownNumber').textContent =
          state.countdownValue;
      } else if (state.countdownValue === 0) {
        $('countdownNumber').textContent = 'GO!';
      } else {
        clearInterval(state.countdown);
        state.countdown = null;

        $('countdownOverlay').hidden = true;

        state.running = true;
        state.startedAt = performance.now();
        state.lastFrame = state.startedAt;

        $('raceStatus').textContent = 'RACE IN PROGRESS';
        $('raceInput').disabled = false;
        $('raceInput').focus();
        $('startButton').hidden = true;

        $('raceHelp').textContent =
          'Type the highlighted word and press Space to clear the gate.';
      }
    }, 700);
  }

  function finish() {
    state.running = false;
    state.finished = true;

    $('raceInput').disabled = true;

    $('finishTitle').textContent =
      state.progress >= 100
        ? 'You won the race!'
        : 'Race complete';

    $('finishSummary').textContent =
      `${Math.round(state.correct / (Math.max(state.elapsed, 1) / 60))} WPM · ${$('accuracyValue').textContent} accuracy`;

    $('finishOverlay').hidden = false;
    $('raceStatus').textContent = 'FINISH LINE CROSSED';
  }

  function reset() {
    if (state.countdown) {
      clearInterval(state.countdown);
    }

    Object.assign(state, {
      running: false,
      paused: false,
      finished: false,
      startedAt: 0,
      elapsed: 0,
      wordIndex: 0,
      input: '',
      correct: 0,
      errors: 0,
      boost: 0,
      progress: 0,
      botProgress: 0,
      roadOffset: 0,
      countdown: null
    });

    $('countdownOverlay').hidden = true;
    $('finishOverlay').hidden = true;

    $('raceInput').value = '';
    $('raceInput').disabled = true;

    $('startButton').hidden = false;
    $('pauseButton').textContent = 'Ⅱ Pause';

    $('raceStatus').textContent = 'READY ON THE GRID';

    $('raceHelp').textContent =
      'Complete each word accurately to build speed. A typo slows your boost.';

    renderWords();
    updateHud();
    draw();
  }

  /* Event listeners */

  $('startButton').addEventListener(
    'click',
    startCountdown
  );

  $('restartButton').addEventListener(
    'click',
    reset
  );

  $('pauseButton').addEventListener('click', () => {
    if (!state.running && !state.paused) return;

    state.paused = !state.paused;

    $('pauseButton').textContent =
      state.paused ? '▶ Resume' : 'Ⅱ Pause';

    $('raceStatus').textContent =
      state.paused ? 'RACE PAUSED' : 'RACE IN PROGRESS';

    if (!state.paused) {
      state.lastFrame = performance.now();
      $('raceInput').focus();
    }
  });

  // Typing input
  $('raceInput').addEventListener('input', (event) => {
    if (!state.running || state.paused) return;

    state.input = event.target.value;

    const target = words[state.wordIndex % words.length];

    if (!target.startsWith(state.input)) {
      state.errors++;
      state.boost = Math.max(0, state.boost - 7);

      $('raceInput').classList.add('input-error');

      setTimeout(() => {
        $('raceInput').classList.remove('input-error');
      }, 140);
    }
  });

  // Complete a word using Space
  $('raceInput').addEventListener('keydown', (event) => {
    if (event.key !== ' ') return;

    event.preventDefault();

    if (!state.running || state.paused) return;

    const target = words[state.wordIndex % words.length];

    if (state.input.trim() === target) {
      state.correct++;
      state.wordIndex++;

      state.boost = Math.min(100, state.boost + 13);
      state.progress = Math.min(100, state.progress + 7.2);

      renderWords();

      $('raceInput').value = '';
      state.input = '';

      if (state.progress >= 100) {
        finish();
      }
    } else {
      state.errors++;
      state.boost = Math.max(0, state.boost - 9);

      $('raceHelp').textContent =
        'Not quite — finish the highlighted word accurately.';
    }
  });

  /* Game loop */

  function frame(now) {
    requestAnimationFrame(frame);

    if (state.running && !state.paused) {
      const delta = Math.min(
        (now - state.lastFrame) / 1000,
        0.05
      );

      state.elapsed = (now - state.startedAt) / 1000;

      state.roadOffset = (
        state.roadOffset +
        delta * (0.12 + state.boost / 230)
      ) % 1;

      state.boost = Math.max(
        0,
        state.boost - delta * 3.2
      );

      // Fixed-speed computer opponent
      state.botProgress = Math.min(
        100,
        state.botProgress + delta * (38 / 60) * 7.2
      );

      if (
        state.botProgress >= 100 &&
        state.progress < 100
      ) {
        state.running = false;
        state.finished = true;

        $('raceInput').disabled = true;

        $('finishTitle').textContent = 'Nova takes the win';
        $('finishSummary').textContent =
          'Good race. Try again and build your speed.';

        $('finishOverlay').hidden = false;
        $('raceStatus').textContent = 'RACE FINISHED';
      }

      updateHud();
    }

    state.lastFrame = now;
    draw();
  }

  /* Initialise */

  window.addEventListener('resize', resize);

  renderWords();
  resize();
  updateHud();

  requestAnimationFrame(frame);
})();
