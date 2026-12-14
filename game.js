/* ==========================================================
   Hoops: the hero game.
   Drag the ball back, release to shoot. Each hoop unlocks a
   section of the site. Plain canvas 2D, no dependencies.
   Fires `hoop:score` on window with { id, pts, swish, total }.
   ========================================================== */
(() => {
  const canvas = document.getElementById('game');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const court = document.getElementById('court');

  const COLORS = {
    ink: '#0d0c0a', paper: '#f2ede3', muted: '#8b8377',
    orange: '#e8622a', orange2: '#ff8a4c', rim: '#ff6a2b',
  };

  const HOOPS_DESKTOP = [
    { id: 'about',      n: '01', label: 'WHO I AM',        x: .565, y: .56, pts: 2 },
    { id: 'work',       n: '02', label: 'WHAT I BUILD',    x: .70,  y: .36, pts: 2 },
    { id: 'experience', n: '03', label: 'WHERE I’VE BEEN', x: .815, y: .60, pts: 3 },
    { id: 'offcourt',   n: '04', label: 'OFF THE COURT',   x: .915, y: .30, pts: 3, bob: true },
  ];
  const HOOPS_MOBILE = [
    { id: 'about',      n: '01', label: 'WHO I AM',        x: .40, y: .64, pts: 2 },
    { id: 'work',       n: '02', label: 'WHAT I BUILD',    x: .80, y: .54, pts: 2 },
    { id: 'experience', n: '03', label: 'WHERE I’VE BEEN', x: .55, y: .485, pts: 3 },
    { id: 'offcourt',   n: '04', label: 'OFF THE COURT',   x: .84, y: .70, pts: 3, bob: true },
  ];

  // ---------- state ----------
  let W = 0, H = 0, DPR = 1, S = 1, mobile = false;
  let R = 34, BR = 17, RT = 3, FLOOR = 0, G = 2400, MAXV = 1600, MAXDRAG = 200;
  let hoops = [];
  let bg = null; // offscreen static layer
  const ball = { x: 0, y: 0, vx: 0, vy: 0, a: 0, va: 0, live: false, alpha: 1, rest: 0, age: 0 };
  let shot = null;          // { scored:Set, touched:false }
  let aim = null;           // { sx, sy, x, y, id }
  let particles = [];
  let floaters = [];
  let shake = 0;
  let hintT = 0, hasShot = false;
  let running = false, last = 0, time = 0;
  let total = 0, streak = 0;
  const unlocked = new Set();
  let best = +(localStorage.getItem('mf-best') || 0);

  // ---------- audio ----------
  let actx = null;
  let muted = localStorage.getItem('mf-muted') === '1';
  const muteBtn = document.getElementById('mute');
  const syncMute = () => {
    if (!muteBtn) return;
    muteBtn.textContent = muted ? 'SND OFF' : 'SND ON';
    muteBtn.setAttribute('aria-pressed', String(muted));
  };
  syncMute();
  muteBtn && muteBtn.addEventListener('click', () => {
    muted = !muted; localStorage.setItem('mf-muted', muted ? '1' : '0'); syncMute();
  });
  const audio = () => {
    if (muted) return null;
    if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
    if (actx.state === 'suspended') actx.resume();
    return actx;
  };
  function tone(freq, dur, type = 'sine', vol = .15, slide = 0) {
    const a = audio(); if (!a) return;
    const o = a.createOscillator(), g = a.createGain(), t = a.currentTime;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + .02);
  }
  function swishSound() {
    const a = audio(); if (!a) return;
    const len = a.sampleRate * .4, buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = a.createBufferSource(); src.buffer = buf;
    const f = a.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2;
    const t = a.currentTime;
    f.frequency.setValueAtTime(5000, t); f.frequency.exponentialRampToValueAtTime(1400, t + .35);
    const g = a.createGain(); g.gain.setValueAtTime(.35, t); g.gain.exponentialRampToValueAtTime(.001, t + .38);
    src.connect(f).connect(g).connect(a.destination); src.start(t);
    setTimeout(() => { tone(660, .18, 'sine', .08); setTimeout(() => tone(990, .3, 'sine', .08), 90); }, 120);
  }
  const clank = (v) => { tone(540, .12, 'triangle', Math.min(.12, v / 9000)); tone(820, .08, 'square', Math.min(.03, v / 30000)); };
  const thud = (v) => tone(110, .14, 'sine', Math.min(.25, v / 5000), -60);

  // ---------- layout ----------
  function resize() {
    const r = court.getBoundingClientRect();
    W = r.width; H = r.height;
    DPR = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    mobile = W < 760;
    S = Math.max(.62, Math.min(1.15, Math.min(W, H * 1.5) / 1300));
    if (mobile) S = Math.max(.6, Math.min(.85, W / 520));
    R = 36 * S; BR = R * .46; RT = 3.2 * S;
    FLOOR = H - (mobile ? 150 : 112);
    G = H * 3.0;
    MAXDRAG = (mobile ? 170 : 250) * S;
    const src = mobile ? HOOPS_MOBILE : HOOPS_DESKTOP;
    hoops = src.map((h, i) => {
      const prev = hoops.find(p => p.id === h.id);
      return {
        ...h, i, cx: h.x * W, baseY: h.y * H, cy: h.y * H,
        net: prev ? prev.net : 0, glow: prev ? prev.glow : 0,
      };
    });
    const minY = Math.min(...hoops.map(h => h.baseY)) - 30 * S;
    MAXV = Math.sqrt(G * Math.max(W * 1.2, (FLOOR - minY) * 3.0));
    buildBg();
    if (!ball.live || aim) spawn(true);
  }

  function spawnX() {
    const lo = mobile ? .07 : .08, hi = mobile ? .22 : .40;
    return (lo + Math.random() * (hi - lo)) * W;
  }
  function spawn(instant) {
    ball.x = spawnX(); ball.y = FLOOR - BR; ball.vx = ball.vy = ball.va = 0;
    ball.live = false; ball.rest = 0; ball.age = 0; ball.alpha = instant ? 1 : 0;
    shot = null;
  }

  // ---------- static background ----------
  function buildBg() {
    bg = document.createElement('canvas');
    bg.width = canvas.width; bg.height = canvas.height;
    const b = bg.getContext('2d');
    b.scale(DPR, DPR);
    // back wall
    const wall = b.createLinearGradient(0, 0, 0, FLOOR);
    wall.addColorStop(0, '#0d0c0a'); wall.addColorStop(1, '#17140f');
    b.fillStyle = wall; b.fillRect(0, 0, W, FLOOR);
    // dot grid
    b.fillStyle = 'rgba(242,237,227,.06)';
    const step = 28 * S;
    for (let y = step; y < FLOOR - 10; y += step)
      for (let x = step; x < W; x += step) b.fillRect(x, y, 1.4, 1.4);
    // spotlights on hoops
    for (const h of hoops) {
      const g = b.createRadialGradient(h.cx, h.baseY - R, 0, h.cx, h.baseY - R, R * 7);
      g.addColorStop(0, 'rgba(232,98,42,.13)'); g.addColorStop(1, 'rgba(232,98,42,0)');
      b.fillStyle = g; b.fillRect(0, 0, W, FLOOR);
    }
    // floor (hardwood band)
    const fl = b.createLinearGradient(0, FLOOR, 0, H);
    fl.addColorStop(0, '#3a2414'); fl.addColorStop(1, '#140d08');
    b.fillStyle = fl; b.fillRect(0, FLOOR, W, H - FLOOR);
    // planks (perspective lines converging to a point above)
    b.strokeStyle = 'rgba(0,0,0,.28)'; b.lineWidth = 1;
    const vx = W * .5, vy = FLOOR - H * 1.2;
    for (let i = -30; i <= 30; i++) {
      const x0 = vx + i * 70 * S;
      const t = (FLOOR - vy) / (H - vy);
      b.beginPath(); b.moveTo(vx + (x0 - vx) * t, FLOOR); b.lineTo(x0, H); b.stroke();
    }
    for (let k = 1; k < 5; k++) {
      const y = FLOOR + (H - FLOOR) * (k * k) / 25;
      b.strokeStyle = 'rgba(0,0,0,.18)'; b.beginPath(); b.moveTo(0, y); b.lineTo(W, y); b.stroke();
    }
    // baseline + paint line
    b.fillStyle = 'rgba(242,237,227,.55)'; b.fillRect(0, FLOOR, W, 2);
    b.strokeStyle = 'rgba(232,98,42,.55)'; b.lineWidth = 2;
    b.beginPath(); b.ellipse(W * (mobile ? .15 : .24), FLOOR + (H - FLOOR) * .45, W * .14, (H - FLOOR) * .28, 0, Math.PI, 0); b.stroke();
    // floor reflection glow
    const rg = b.createLinearGradient(0, FLOOR, 0, FLOOR + 40);
    rg.addColorStop(0, 'rgba(232,98,42,.18)'); rg.addColorStop(1, 'rgba(232,98,42,0)');
    b.fillStyle = rg; b.fillRect(0, FLOOR, W, 40);
  }

  // ---------- input ----------
  const pos = (e) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const grabRadius = () => Math.max(mobile ? 70 : 90, BR * 5);
  const nearBall = (p) => !benched() && !ball.live && ball.alpha > .5 && Math.hypot(p.x - ball.x, p.y - ball.y) < grabRadius();

  canvas.addEventListener('touchstart', (e) => {
    const t = e.touches[0]; const r = canvas.getBoundingClientRect();
    if (nearBall({ x: t.clientX - r.left, y: t.clientY - r.top })) e.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchmove', (e) => { if (aim) e.preventDefault(); }, { passive: false });

  canvas.addEventListener('pointerdown', (e) => {
    const p = pos(e);
    if (!nearBall(p)) return;
    aim = { sx: p.x, sy: p.y, x: p.x, y: p.y, id: e.pointerId };
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('is-aiming');
    audio();
    start();
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = pos(e);
    if (aim && e.pointerId === aim.id) { aim.x = p.x; aim.y = p.y; }
    else canvas.style.cursor = nearBall(p) ? 'grab' : 'default';
  });
  const release = (e) => {
    if (!aim || e.pointerId !== aim.id) return;
    const v = launchVec();
    canvas.classList.remove('is-aiming');
    aim = null;
    if (Math.hypot(v.x, v.y) < MAXV * .12) return; // tiny drag = cancel
    ball.vx = v.x; ball.vy = v.y; ball.va = v.x / (BR * 2);
    ball.live = true; ball.age = 0; ball.rest = 0;
    shot = { scored: new Set(), touched: false };
    hasShot = true;
    tone(220, .08, 'sine', .08, 120);
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', (e) => { if (aim && e.pointerId === aim.id) { aim = null; canvas.classList.remove('is-aiming'); } });

  function launchVec(dragX, dragY) {
    let dx = dragX ?? aim.sx - aim.x, dy = dragY ?? aim.sy - aim.y;
    const len = Math.hypot(dx, dy) || 1;
    const k = Math.min(len, MAXDRAG) / len;
    dx *= k; dy *= k;
    // ease-in power curve gives fine control on short shots
    const p = Math.min(len, MAXDRAG) / MAXDRAG;
    const speed = MAXV * (0.25 + 0.75 * p);
    const n = Math.hypot(dx, dy) || 1;
    return { x: dx / n * speed * Math.min(1, p * 4), y: dy / n * speed * Math.min(1, p * 4), p };
  }

  // keyboard: space shoots a fair "auto-aim" practice shot at the next locked hoop
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'Space' || (e.target.closest && e.target.closest('input,textarea,button,a'))) return;
    const r = court.getBoundingClientRect();
    if (r.bottom < 100 || ball.live || benched()) return;
    e.preventDefault();
    const target = hoops.find(h => !unlocked.has(h.id)) || hoops[Math.floor(Math.random() * hoops.length)];
    const v = solveShot(target);
    if (!v) return;
    audio(); start();
    ball.vx = v.x; ball.vy = v.y; ball.va = v.x / (BR * 2); ball.live = true; ball.age = 0;
    shot = { scored: new Set(), touched: false }; hasShot = true;
  });
  // ballistic solve with a high arc that drops in just behind the front rim
  function solveShot(h) {
    const tx = h.cx - R * .05, ty = h.cy - 1;
    const dx = tx - ball.x;
    for (let T = .7; T < 2.6; T += .02) {
      const vx = dx / T, vy = (ty - ball.y - .5 * G * T * T) / T;
      const vyEnd = vy + G * T;
      if (vyEnd > Math.abs(vx) * .9 && Math.hypot(vx, vy) < MAXV * 1.1) {
        return { x: vx * (0.985 + Math.random() * .03), y: vy };
      }
    }
    return null;
  }

  // ---------- physics ----------
  function collidePoint(px, py, rad, rest, isRim) {
    const dx = ball.x - px, dy = ball.y - py, d = Math.hypot(dx, dy), min = BR + rad;
    if (d >= min || d === 0) return;
    const nx = dx / d, ny = dy / d;
    ball.x = px + nx * min; ball.y = py + ny * min;
    const vn = ball.vx * nx + ball.vy * ny;
    if (vn < 0) {
      ball.vx -= (1 + rest) * vn * nx; ball.vy -= (1 + rest) * vn * ny;
      ball.vx *= .97; ball.va += (ball.vx * -ny + ball.vy * nx) / (BR * 4);
      if (shot) shot.touched = true;
      if (-vn > 120) isRim ? clank(-vn) : thud(-vn * .6);
    }
  }
  function collideSegment(x1, y1, x2, y2, rad, rest) {
    const ex = x2 - x1, ey = y2 - y1, L = ex * ex + ey * ey;
    let t = ((ball.x - x1) * ex + (ball.y - y1) * ey) / L; t = Math.max(0, Math.min(1, t));
    collidePoint(x1 + ex * t, y1 + ey * t, rad, rest, false);
  }

  function step(dt) {
    time += dt;
    // bobbing hoop
    for (const h of hoops) {
      h.cy = h.bob ? h.baseY + Math.sin(time * 1.1) * 26 * S : h.baseY;
      h.net = Math.max(0, h.net - dt * 1.6);
      h.glow = Math.max(0, h.glow - dt * .9);
    }
    if (!ball.live) {
      ball.alpha = Math.min(1, ball.alpha + dt * 3);
      return;
    }
    const sub = 6, h = dt / sub;
    for (let s = 0; s < sub; s++) {
      const prevY = ball.y;
      ball.vy += G * h;
      ball.x += ball.vx * h; ball.y += ball.vy * h;
      ball.a += ball.va * h;
      for (const hp of hoops) {
        const bx = hp.cx + R + 5 * S;
        collidePoint(hp.cx - R, hp.cy, RT, .5, true);
        collidePoint(hp.cx + R, hp.cy, RT, .5, true);
        collideSegment(bx, hp.cy - R * 2.6, bx, hp.cy + R * .5, 3 * S, .6);
        // gentle "shooter's touch": a ball dropping toward the rim is nudged to centre
        const ddx = hp.cx - ball.x;
        if (ball.vy > 0 && Math.abs(ddx) < R * 1.15 && ball.y > hp.cy - R * 1.6 && ball.y < hp.cy) {
          ball.vx += ddx * 22 * h;
        }
        // score: crossing rim plane downward between the rims
        if (prevY < hp.cy && ball.y >= hp.cy && ball.vy > 0 &&
            ball.x > hp.cx - R + BR * .25 && ball.x < hp.cx + R - BR * .25 && !shot.scored.has(hp.id)) {
          score(hp);
        }
      }
      // floor
      if (ball.y > FLOOR - BR) {
        ball.y = FLOOR - BR;
        if (ball.vy > 0) {
          if (ball.vy > 160) thud(ball.vy);
          ball.vy *= -.6; ball.vx *= .86; ball.va = ball.vx / BR;
          if (Math.abs(ball.vy) < 60) ball.vy = 0;
        }
      }
      // walls
      if (ball.x < BR) { ball.x = BR; ball.vx = Math.abs(ball.vx) * .6; }
      if (ball.x > W - BR) { ball.x = W - BR; ball.vx = -Math.abs(ball.vx) * .6; }
    }
    ball.age += dt;
    const onFloor = ball.y >= FLOOR - BR - 1 && Math.abs(ball.vy) < 80;
    if (onFloor) { ball.vx *= Math.pow(.25, dt); ball.rest += dt; }
    const done = (onFloor && (Math.abs(ball.vx) < 30 || ball.rest > 1.6)) || ball.age > 7;
    if (done) endShot();
  }

  function endShot() {
    if (shot && shot.scored.size === 0) { streak = 0; misses += 1; heckle(); updateHud(); }
    ball.live = false;
    ball.alpha = 1;
    // fade out, respawn
    fadeOut = .35;
  }
  let fadeOut = 0;

  // escalating trash talk for consecutive misses; resets on any bucket
  const HECKLES = ['Almost!', 'Get the form right.', 'Okay, what is going on?', 'OKAY, WHAT IS GOING ON?!', 'OH MY GOODNESS, VALENTINE!'];
  const HECKLE_CREDIT = '(Adam Amin, Bulls broadcast)';
  let misses = 0, heckleMsg = null, timeoutUntil = 0;
  const TIMEOUT_AT = 10, TIMEOUT_MS = 30000;
  const toEl = document.getElementById('timeout'), toLeft = document.getElementById('timeoutLeft');
  function benched() { return Date.now() < timeoutUntil; }
  function timeOut() {
    timeoutUntil = Date.now() + TIMEOUT_MS;
    heckleMsg = null; aim = null;
    if (toEl) toEl.hidden = false;
    const tick = () => {
      const left = Math.ceil((timeoutUntil - Date.now()) / 1000);
      if (left > 0) { if (toLeft) toLeft.textContent = left; setTimeout(tick, 250); return; }
      if (toEl) toEl.hidden = true;
      misses = 0;
    };
    tick();
  }
  function heckle() {
    if (misses >= TIMEOUT_AT) { timeOut(); return; }
    const lvl = Math.min(misses, HECKLES.length) - 1;
    heckleMsg = { text: HECKLES[lvl], lvl, t: 0 };
    if (lvl === HECKLES.length - 1) {
      shake = 10 * S;
      tone(392, .22, 'sawtooth', .05, -40);
      setTimeout(() => tone(330, .22, 'sawtooth', .05, -40), 230);
      setTimeout(() => tone(262, .6, 'sawtooth', .05, -90), 460);
    } else {
      tone(180, .18, 'triangle', .06, -50);
    }
  }
  function drawHeckle(dt) {
    if (!heckleMsg) return;
    const m = heckleMsg, life = m.lvl === HECKLES.length - 1 ? 2.6 : 1.9;
    m.t += dt;
    if (m.t > life) { heckleMsg = null; return; }
    const pop = Math.min(1, m.t / .18), scale = .6 + .4 * pop + (m.t < .3 ? Math.sin(m.t / .3 * Math.PI) * .08 : 0);
    const alpha = m.t > life - .4 ? (life - m.t) / .4 : 1;
    const big = m.lvl === HECKLES.length - 1;
    let size = (big ? 50 : 30 + m.lvl * 3) * Math.max(.8, S);
    ctx.font = `700 ${size}px "Inter Tight", sans-serif`;
    let w = ctx.measureText(m.text).width;
    if (w > W - 64) { size *= (W - 64) / w; ctx.font = `700 ${size}px "Inter Tight", sans-serif`; w = W - 64; }
    const cx = mobile ? W / 2 : hoops.reduce((a, h) => a + h.cx, 0) / hoops.length;
    const x = Math.max(w * .55 + 24, Math.min(W - w * .55 - 24, cx));
    const y = FLOOR - 70 * S - (big ? Math.sin(m.t * 20) * 3 : 0);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y); ctx.scale(scale, scale);
    if (big) ctx.rotate(Math.sin(m.t * 14) * .03);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 6; ctx.strokeStyle = COLORS.ink; ctx.lineJoin = 'round';
    ctx.strokeText(m.text, 0, 0);
    ctx.fillStyle = big ? COLORS.orange : COLORS.paper;
    ctx.fillText(m.text, 0, 0);
    if (big) {
      ctx.font = `500 ${Math.round(12 * Math.max(.9, S))}px "JetBrains Mono", monospace`;
      ctx.lineWidth = 4; ctx.strokeText(HECKLE_CREDIT, 0, size * .78);
      ctx.fillStyle = COLORS.paper; ctx.fillText(HECKLE_CREDIT, 0, size * .78);
    }
    ctx.restore();
  }

  function score(h) {
    const swish = !shot.touched;
    shot.scored.add(h.id);
    streak += 1;
    const pts = h.pts + (swish ? 1 : 0) + (streak >= 3 ? 1 : 0);
    total += pts;
    if (total > best) { best = total; localStorage.setItem('mf-best', String(best)); }
    misses = 0; heckleMsg = null;
    const first = !unlocked.has(h.id);
    unlocked.add(h.id);
    h.net = 1; h.glow = 1; shake = 7 * S;
    swishSound();
    burst(h.cx, h.cy + R * .6);
    const tag = swish ? 'SWISH' : streak >= 3 ? 'ON FIRE' : 'BUCKET';
    floaters.push({ x: h.cx, y: h.cy - R * 1.4, t: 0, text: `+${pts} ${tag}` });
    updateHud(true);
    window.dispatchEvent(new CustomEvent('hoop:score', {
      detail: { id: h.id, n: h.n, label: h.label, pts, swish, streak, total, first, unlocked: unlocked.size },
    }));
  }

  function burst(x, y) {
    const n = 36;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - .5) * Math.PI * 1.6;
      const sp = (200 + Math.random() * 520) * S;
      particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, c: Math.random() < .7 ? COLORS.orange : COLORS.paper, r: (1.5 + Math.random() * 2.5) * S });
    }
  }

  const ptsEl = document.getElementById('pts'), stEl = document.getElementById('streak'), unEl = document.getElementById('unlocked'), bestEl = document.getElementById('best');
  function updateHud(bump) {
    if (ptsEl) ptsEl.textContent = String(total).padStart(2, '0');
    if (stEl) stEl.textContent = streak >= 3 ? streak + '🔥' : String(streak);
    if (unEl) unEl.textContent = `${unlocked.size}/4`;
    if (bestEl) bestEl.textContent = `Best: ${best} pts`;
    if (bump) for (const el of [ptsEl, stEl]) { if (!el) continue; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
  }

  // ---------- render ----------
  function drawBall(x, y, a, alpha, r = BR) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    const g = ctx.createRadialGradient(-r * .35, -r * .4, r * .1, 0, 0, r);
    g.addColorStop(0, COLORS.orange2); g.addColorStop(.6, COLORS.orange); g.addColorStop(1, '#a63e14');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.clip();
    ctx.rotate(a);
    ctx.strokeStyle = 'rgba(20,10,4,.85)'; ctx.lineWidth = Math.max(1.2, r * .09);
    ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.moveTo(0, -r); ctx.lineTo(0, r); ctx.stroke();
    ctx.beginPath(); ctx.arc(-r * 1.25, 0, r * .95, -Math.PI / 2.4, Math.PI / 2.4); ctx.stroke();
    ctx.beginPath(); ctx.arc(r * 1.25, 0, r * .95, Math.PI - Math.PI / 2.4, Math.PI + Math.PI / 2.4); ctx.stroke();
    ctx.restore();
  }

  function drawShadow() {
    const hgt = Math.max(0, FLOOR - (ball.y + BR));
    const k = Math.max(.15, 1 - hgt / (H * .7));
    ctx.fillStyle = `rgba(0,0,0,${.45 * k * ball.alpha})`;
    ctx.beginPath(); ctx.ellipse(ball.x, FLOOR + 3, BR * 1.1 * k + 2, BR * .28 * k + 1, 0, 0, Math.PI * 2); ctx.fill();
  }

  function drawHoopBack(h) {
    const bx = h.cx + R + 5 * S;
    const top = h.cy - R * 2.6, bot = h.cy + R * .5;
    // cables to ceiling
    ctx.strokeStyle = 'rgba(242,237,227,.16)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(bx - 2 * S, top); ctx.lineTo(bx - 2 * S, 0); ctx.moveTo(bx + 4 * S, top); ctx.lineTo(bx + 14 * S, 0); ctx.stroke();
    // backboard (seen edge-on, with a hint of its face)
    ctx.fillStyle = 'rgba(242,237,227,.08)';
    ctx.beginPath(); ctx.moveTo(bx, top); ctx.lineTo(bx + 16 * S, top - 8 * S); ctx.lineTo(bx + 16 * S, bot - 8 * S); ctx.lineTo(bx, bot); ctx.closePath(); ctx.fill();
    ctx.fillStyle = h.glow > 0 ? `rgba(232,98,42,${.6 + .4 * h.glow})` : 'rgba(242,237,227,.85)';
    ctx.fillRect(bx - 1.5 * S, top, 4 * S, bot - top);
    // bracket
    ctx.strokeStyle = 'rgba(242,237,227,.5)'; ctx.lineWidth = 2 * S;
    ctx.beginPath(); ctx.moveTo(h.cx + R, h.cy); ctx.lineTo(bx, h.cy - R * .25); ctx.stroke();
    // label
    const done = unlocked.has(h.id);
    const ly = top - 16 * S;
    ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
    ctx.font = `500 ${Math.round(11 * Math.max(.85, S))}px "JetBrains Mono", monospace`;
    ctx.fillStyle = COLORS.orange;
    const ptsTxt = `${h.n} · ${h.pts}PT`;
    ctx.fillText(ptsTxt, bx + 14 * S, ly - 16 * Math.max(.85, S));
    ctx.font = `600 ${Math.round(13 * Math.max(.85, S))}px "Inter Tight", sans-serif`;
    ctx.fillStyle = done ? COLORS.paper : 'rgba(242,237,227,.72)';
    ctx.fillText((done ? '● ' : '○ ') + h.label, bx + 14 * S, ly);
    // inner glow under rim
    if (h.glow > 0) {
      const g = ctx.createRadialGradient(h.cx, h.cy, 0, h.cx, h.cy, R * 4);
      g.addColorStop(0, `rgba(232,98,42,${.35 * h.glow})`); g.addColorStop(1, 'rgba(232,98,42,0)');
      ctx.fillStyle = g; ctx.fillRect(h.cx - R * 4, h.cy - R * 4, R * 8, R * 8);
    }
  }

  function drawHoopFront(h) {
    // net
    const NL = R * 1.7, sway = Math.sin(time * 18) * h.net * R * .25, stretch = h.net * R * .35;
    const cols = 7;
    ctx.strokeStyle = 'rgba(242,237,227,.75)'; ctx.lineWidth = Math.max(1, 1.1 * S);
    const topY = h.cy, botY = h.cy + NL + stretch;
    const topL = h.cx - R, topR = h.cx + R, botL = h.cx - R * .55 + sway, botR = h.cx + R * .55 + sway;
    const tp = (t) => topL + (topR - topL) * t, bp = (t) => botL + (botR - botL) * t;
    ctx.beginPath();
    // diamond mesh: each strand runs from one top knot to the neighbouring bottom knot
    for (let i = 0; i <= cols; i++) {
      const t0 = i / cols;
      for (const d of [-1, 1]) {
        const t1 = Math.max(0, Math.min(1, (i + d) / cols));
        ctx.moveTo(tp(t0), topY);
        ctx.quadraticCurveTo((tp(t0) + bp(t1)) / 2 + sway * .4, (topY + botY) / 2, bp(t1), botY);
      }
    }
    // bottom hem
    ctx.moveTo(botL, botY); ctx.lineTo(botR, botY);
    ctx.stroke();
    // rim (slight perspective ellipse)
    ctx.strokeStyle = COLORS.rim; ctx.lineWidth = RT * 1.6;
    ctx.beginPath(); ctx.ellipse(h.cx, h.cy, R, R * .2, 0, 0, Math.PI * 2); ctx.stroke();
  }

  function drawAim() {
    if (!aim) return;
    const v = launchVec();
    // power ring
    ctx.strokeStyle = 'rgba(242,237,227,.18)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(ball.x, ball.y, BR * 2.2, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = COLORS.orange; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(ball.x, ball.y, BR * 2.2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * v.p); ctx.stroke();
    // rubber band
    ctx.strokeStyle = 'rgba(242,237,227,.35)'; ctx.setLineDash([3, 5]); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(ball.x, ball.y); ctx.lineTo(ball.x - (aim.sx - aim.x), ball.y - (aim.sy - aim.y)); ctx.stroke();
    ctx.setLineDash([]);
    // trajectory preview: only the first part of the arc (skill matters)
    let x = ball.x, y = ball.y, vx = v.x, vy = v.y;
    const dt = 1 / 60;
    for (let i = 0; i < 30; i++) {
      vy += G * dt; x += vx * dt; y += vy * dt;
      if (i % 2) continue;
      const a = 1 - i / 30;
      ctx.fillStyle = `rgba(242,237,227,${.75 * a})`;
      ctx.beginPath(); ctx.arc(x, y, Math.max(1.4, 3 * S * a), 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawHint() {
    if (hasShot || ball.live) return;
    hintT += 1 / 60;
    const t = (hintT % 2.4) / 2.4;
    const e = t < .6 ? t / .6 : 1;
    const a = t < .1 ? t / .1 : t > .8 ? (1 - t) / .2 : 1;
    const hx = ball.x - 40 * S * e, hy = ball.y + 26 * S * e;
    ctx.globalAlpha = a * .9;
    ctx.strokeStyle = COLORS.paper; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(hx, hy, 10 * S, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(242,237,227,.35)';
    ctx.beginPath(); ctx.arc(hx, hy, 5 * S, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.font = `500 ${Math.round(11 * Math.max(.9, S))}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center'; ctx.fillStyle = COLORS.orange;
    const txt = 'DRAG ME ↙  RELEASE ↗', half = ctx.measureText(txt).width / 2 + 10;
    ctx.fillText(txt, Math.max(half, Math.min(W - half, ball.x)), ball.y - BR - 18 * S + Math.sin(time * 3) * 3);
  }

  function render(dt) {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const sx = shake ? (Math.random() - .5) * shake : 0, sy = shake ? (Math.random() - .5) * shake : 0;
    shake = Math.max(0, shake - dt * 30);
    ctx.save(); ctx.translate(sx, sy);
    if (bg) ctx.drawImage(bg, 0, 0, W, H);
    for (const h of hoops) drawHoopBack(h);
    drawShadow();
    // motion trail
    if (ball.live) {
      ctx.fillStyle = 'rgba(232,98,42,.12)';
      for (let i = 1; i <= 5; i++) {
        ctx.beginPath(); ctx.arc(ball.x - ball.vx * .012 * i, ball.y - ball.vy * .012 * i, BR * (1 - i * .13), 0, Math.PI * 2); ctx.fill();
      }
    }
    drawBall(ball.x, ball.y, ball.a, ball.alpha);
    for (const h of hoops) drawHoopFront(h);
    drawAim();
    drawHint();
    // particles
    for (const p of particles) {
      p.vy += G * .5 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt * 1.2;
      ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.c;
      ctx.fillRect(p.x, p.y, p.r * 2, p.r * 2);
    }
    ctx.globalAlpha = 1;
    particles = particles.filter(p => p.life > 0);
    // floaters
    for (const f of floaters) {
      f.t += dt;
      const a = Math.max(0, 1 - f.t / 1.4);
      ctx.globalAlpha = a;
      ctx.textAlign = 'center';
      ctx.font = `700 ${Math.round(22 * S)}px "Inter Tight", sans-serif`;
      ctx.fillStyle = COLORS.paper;
      ctx.fillText(f.text, f.x, f.y - f.t * 50 * S);
    }
    ctx.globalAlpha = 1;
    floaters = floaters.filter(f => f.t < 1.4);
    drawHeckle(dt);
    ctx.restore();
  }

  // ---------- loop ----------
  let visible = true;
  function frame(t) {
    if (!running) return;
    const dt = Math.min(1 / 30, (t - last) / 1000 || 1 / 60);
    last = t;
    if (fadeOut > 0) {
      fadeOut -= dt; ball.alpha = Math.max(0, fadeOut / .35);
      if (fadeOut <= 0) spawn(false);
    }
    step(dt);
    render(dt);
    requestAnimationFrame(frame);
  }
  function start() {
    if (running || !visible) return;
    running = true; last = performance.now(); requestAnimationFrame(frame);
  }
  function stop() { running = false; }

  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    visible ? start() : stop();
  }, { threshold: 0.02 }).observe(court);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));

  let rz;
  window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(resize, 120); });

  resize();
  updateHud();
  start();
  (document.fonts && document.fonts.ready || Promise.resolve()).then(() => resize());

  // small API for the rest of the page (and for testing)
  window.Hoops = { solveShot: (id) => {
    const h = hoops.find(x => x.id === id); if (!h || ball.live || benched()) return false;
    const v = solveShot(h); if (!v) return false;
    ball.vx = v.x; ball.vy = v.y; ball.live = true; ball.age = 0; shot = { scored: new Set(), touched: false }; hasShot = true; start(); return true;
  }, simulate: (x, dragX, dragY) => {
    // headless test helper: fire a drag from spawn x and step physics to the end
    const saved = { total, streak, un: new Set(unlocked) };
    ball.x = x * W; ball.y = FLOOR - BR;
    const v = launchVec(dragX, dragY);
    ball.vx = v.x; ball.vy = v.y; ball.live = true; ball.age = 0; ball.rest = 0;
    shot = { scored: new Set(), touched: false };
    const quiet = muted; muted = true;
    for (let i = 0; i < 600 && ball.live; i++) step(1 / 60);
    muted = quiet;
    const hit = [...shot.scored];
    total = saved.total; streak = saved.streak; unlocked.clear(); saved.un.forEach(u => unlocked.add(u)); updateHud();
    fadeOut = 0; spawn(true);
    return hit;
  }, miss: () => { misses += 1; heckle(); }, place: (x) => { ball.x = x * W; ball.y = FLOOR - BR; ball.alpha = 1; hasShot = true; }, state: () => ({ total, streak, unlocked: [...unlocked], ball: { ...ball } }) };
})();
