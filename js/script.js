/* ============================================================
   BIRTHDAY SURPRISE APP — script.js
============================================================ */

/* ── CONFIG (edit these two lines) ─────────────────────── */
const CORRECT_PIN  = '1407';   // ← change to friend's 4-digit birth-year
const TOTAL_CANDLES = 4;

/* ── App State ──────────────────────────────────────────── */
const state = {
  pin: '',
  candlesOut: 0,
  allBlown: false,
  cakeCut: false,
  audioCtx: null,
  analyser: null,
  micStream: null,
  micActive: false,
  blowCooldown: false,
  fwInterval: null,
  fwAnimId: null,
  particles: [],
  musicStarted: false,
};

/* ═══════════════════════════════════════════════════════════
   SCENE MANAGEMENT
═══════════════════════════════════════════════════════════ */
function goTo(sceneId, delayMs = 0) {
  setTimeout(() => {
    document.querySelectorAll('.scene').forEach(s => {
      s.classList.remove('active', 'scene-enter');
    });
    const next = document.getElementById(sceneId);
    next.classList.add('active', 'scene-enter');

    if (sceneId === 'scene-2') kickoffCountdown();
    if (sceneId === 'scene-4') initCakeScene();
    if (sceneId === 'scene-5') initFireworks();
  }, delayMs);
}


/* ═══════════════════════════════════════════════════════════
   SCENE 1 — PIN DIALER
═══════════════════════════════════════════════════════════ */
function initDialer() {
  document.querySelectorAll('.key[data-digit]').forEach(btn => {
    btn.addEventListener('click', () => pushDigit(btn.dataset.digit));
  });
  document.getElementById('key-clear').addEventListener('click', popDigit);
  document.getElementById('key-enter').addEventListener('click', submitPin);

  // Keyboard support
  document.addEventListener('keydown', e => {
    if (!document.getElementById('scene-1').classList.contains('active')) return;
    if (e.key >= '0' && e.key <= '9') pushDigit(e.key);
    if (e.key === 'Backspace') popDigit();
    if (e.key === 'Enter') submitPin();
  });
}

function pushDigit(d) {
  if (state.pin.length >= 4) return;
  state.pin += d;
  renderDots();
  vibrate(30);
  if (state.pin.length === 4) setTimeout(submitPin, 280);
}

function popDigit() {
  state.pin = state.pin.slice(0, -1);
  renderDots();
  setHint('');
}

function renderDots(mode = 'normal') {
  for (let i = 0; i < 4; i++) {
    const dot = document.getElementById(`dot-${i}`);
    dot.classList.remove('filled', 'success', 'error');
    if (mode === 'success') dot.classList.add('success');
    else if (mode === 'error') dot.classList.add('error');
    else if (i < state.pin.length) dot.classList.add('filled');
  }
}

function submitPin() {
  if (state.pin.length !== 4) return;

  if (state.pin === CORRECT_PIN) {
    renderDots('success');
    vibrate([60, 30, 60, 30, 100]);
    startMusic();
    goTo('scene-2', 800);
  } else {
    renderDots('error');
    setHint('❌ Wrong code — give it another try!');
    vibrate([100, 50, 100]);
    setTimeout(() => {
      state.pin = '';
      renderDots();
      setHint('');
    }, 700);
  }
}

function setHint(msg) {
  document.getElementById('dialer-hint').textContent = msg;
}


/* ═══════════════════════════════════════════════════════════
   SCENE 2 — COUNTDOWN + LOADING MARQUEE
═══════════════════════════════════════════════════════════ */
function kickoffCountdown() {
  let n = 5;
  const numEl = document.getElementById('countdown-num');

  document.getElementById('s2-countdown').style.display = 'flex';
  document.getElementById('s2-loading').style.display = 'none';

  function tick() {
    numEl.textContent = n;
    numEl.classList.remove('num-pop');
    // Force reflow so animation re-triggers each tick
    void numEl.offsetWidth;
    numEl.classList.add('num-pop');

    if (n === 0) {
      // Swap to loading marquee
      setTimeout(() => {
        document.getElementById('s2-countdown').style.display = 'none';
        document.getElementById('s2-loading').style.display = 'flex';
        // After marquee runs for 3s, go to scene 3
        setTimeout(() => goTo('scene-3'), 3200);
      }, 600);
      return;
    }
    n--;
    setTimeout(tick, 1000);
  }
  tick();
}


/* ═══════════════════════════════════════════════════════════
   SCENE 4 — CAKE, CANDLES, MIC BLOW, SWIPE CUT
═══════════════════════════════════════════════════════════ */
function initCakeScene() {
  // Reset state
  state.candlesOut = 0;
  state.allBlown   = false;
  state.cakeCut    = false;
  state.blowCooldown = false;

  // Reset candle visuals
  for (let i = 0; i < TOTAL_CANDLES; i++) {
    const cu = document.getElementById(`cu-${i}`);
    const fl = document.getElementById(`fl-${i}`);
    if (cu) cu.classList.remove('extinguished');
    if (fl) fl.style.display = '';
  }

  // Reset UI
  document.getElementById('cake-heading').textContent = '🎂 Make a Wish!';
  document.getElementById('cake-sub').textContent = 'Blow out the candles to make it come true…';
  document.getElementById('swipe-prompt').style.display = 'none';
  document.getElementById('mic-bar').style.display = 'flex';
  document.getElementById('cut-overlay').classList.remove('active');
  document.getElementById('cut-line-anim').classList.remove('cutting');

  startMic();
}

/* ─ Microphone ─ */
async function startMic() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
    state.micStream = stream;
    state.audioCtx  = new (window.AudioContext || window.webkitAudioContext)();
    const src = state.audioCtx.createMediaStreamSource(stream);
    state.analyser  = state.audioCtx.createAnalyser();
    state.analyser.fftSize = 512;
    src.connect(state.analyser);
    state.micActive = true;
    detectBlow();
  } catch {
    showTapFallback();
  }
}

function detectBlow() {
  if (!state.micActive || state.allBlown) return;

  const buf = new Uint8Array(state.analyser.frequencyBinCount);
  state.analyser.getByteFrequencyData(buf);

  // RMS volume
  const rms = Math.sqrt(buf.reduce((sum, v) => sum + v * v, 0) / buf.length);

  // Visual mic-wave intensity
  const waves = document.getElementById('mic-waves');
  if (waves) waves.classList.toggle('loud', rms > 35);

  if (rms > 32 && !state.blowCooldown) {
    state.blowCooldown = true;
    blowAllCandles();
  }

  requestAnimationFrame(detectBlow);
}

function blowAllCandles() {
  if (state.allBlown) return;

  for (let i = 0; i < TOTAL_CANDLES; i++) {
    setTimeout(() => extinguishCandle(i), i * 380);
  }

  const totalDelay = TOTAL_CANDLES * 380 + 300;
  setTimeout(() => onAllCandlesBlown(), totalDelay);
}

function extinguishCandle(i) {
  const cu = document.getElementById(`cu-${i}`);
  const fl = document.getElementById(`fl-${i}`);
  if (!cu || cu.classList.contains('extinguished')) return;
  cu.classList.add('extinguished');
  if (fl) fl.style.display = 'none';
  vibrate(40);
}

function showTapFallback() {
  const bar = document.getElementById('mic-bar');
  bar.innerHTML = `<span style="font-size:.9rem;color:#888;">🎤 Mic unavailable — <strong>tap each candle</strong> to blow it out!</span>`;

  for (let i = 0; i < TOTAL_CANDLES; i++) {
    const cu = document.getElementById(`cu-${i}`);
    cu.style.cursor = 'pointer';
    cu.addEventListener('click', () => {
      if (cu.classList.contains('extinguished')) return;
      extinguishCandle(i);
      state.candlesOut++;
      if (state.candlesOut >= TOTAL_CANDLES) onAllCandlesBlown();
    }, { once: true });
  }
}

function onAllCandlesBlown() {
  state.allBlown = true;
  state.micActive = false;

  if (state.micStream)  state.micStream.getTracks().forEach(t => t.stop());
  if (state.audioCtx)   state.audioCtx.close().catch(() => {});

  document.getElementById('mic-bar').style.display = 'none';
  document.getElementById('cake-heading').textContent = '🎉 Wish made!';
  document.getElementById('cake-sub').textContent     = '';

  setTimeout(() => {
    document.getElementById('cake-heading').textContent = '🔪 Now cut the cake!';
    document.getElementById('cake-sub').textContent     = 'Swipe anywhere on screen';
    document.getElementById('swipe-prompt').style.display = 'block';
    document.getElementById('cut-overlay').classList.add('active');
    enableSwipe();
  }, 900);
}

/* ─ Swipe to cut cake ─ */
function enableSwipe() {
  let sx = 0, sy = 0;

  const onStart = e => {
    if (!state.allBlown || state.cakeCut) return;
    const t = e.touches ? e.touches[0] : e;
    sx = t.clientX; sy = t.clientY;
  };

  const onEnd = e => {
    if (!state.allBlown || state.cakeCut) return;
    const t = e.changedTouches ? e.changedTouches[0] : e;
    const dx = Math.abs(t.clientX - sx);
    const dy = Math.abs(t.clientY - sy);
    if (dx > 30 || dy > 30) cutCake();
  };

  document.addEventListener('touchstart', onStart, { passive: true });
  document.addEventListener('touchend',   onEnd,   { passive: true });
  document.addEventListener('mousedown',  onStart);
  document.addEventListener('mouseup',    onEnd);
}

function cutCake() {
  if (state.cakeCut) return;
  state.cakeCut = true;

  document.getElementById('cut-line-anim').classList.add('cutting');
  document.getElementById('swipe-prompt').style.display = 'none';
  document.getElementById('cake-heading').textContent = '🎊 Cake cut! Let\'s celebrate!';
  vibrate([80, 40, 150]);

  setTimeout(() => goTo('scene-5'), 1100);
}


/* ═══════════════════════════════════════════════════════════
   SCENE 5 — FIREWORKS (Canvas Particle System)
═══════════════════════════════════════════════════════════ */
const FW_COLORS = [
  '#FF6B9D','#FFD700','#7C4DFF','#FF8C42',
  '#26C6DA','#FF3B30','#34C759','#FF69B4',
];

class FWParticle {
  constructor(x, y, color) {
    this.x = x;
    this.y = y;
    this.color = color;
    this.r = Math.random() * 2.5 + 1;
    this.vx = (Math.random() - .5) * 12;
    this.vy = (Math.random() - .5) * 12 - 2;
    this.gravity = .18;
    this.alpha = 1;
    this.decay = .012 + Math.random() * .006;
    // sparkle shape
    this.star = Math.random() > .6;
  }

  update() {
    this.x  += this.vx;
    this.y  += this.vy;
    this.vy += this.gravity;
    this.vx *= .98;
    this.alpha -= this.decay;
  }

  draw(ctx) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, this.alpha);
    ctx.fillStyle   = this.color;
    ctx.shadowColor = this.color;
    ctx.shadowBlur  = 6;
    if (this.star) {
      drawStar(ctx, this.x, this.y, this.r * 1.6);
    } else {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawStar(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = (i * 4 * Math.PI) / 5 - Math.PI / 2;
    const b = a + (2 * Math.PI) / 5;
    if (i === 0) ctx.moveTo(x + r * Math.cos(a), y + r * Math.sin(a));
    else         ctx.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
    ctx.lineTo(x + (r / 2.5) * Math.cos(b), y + (r / 2.5) * Math.sin(b));
  }
  ctx.closePath();
  ctx.fill();
}

function launchRocket(canvas) {
  const x = Math.random() * canvas.width;
  const y = Math.random() * canvas.height * .55 + canvas.height * .05;
  const color = FW_COLORS[Math.floor(Math.random() * FW_COLORS.length)];
  const count = Math.floor(Math.random() * 70) + 50;
  for (let i = 0; i < count; i++) {
    state.particles.push(new FWParticle(x, y, color));
  }
}

function initFireworks() {
  const canvas = document.getElementById('fw-canvas');
  const ctx    = canvas.getContext('2d');
  state.particles = [];

  function resize() {
    canvas.width  = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener('resize', resize);

  // First burst immediately, then interval
  launchRocket(canvas);
  launchRocket(canvas);
  state.fwInterval = setInterval(() => launchRocket(canvas), 700);

  function animate() {
    if (!document.getElementById('scene-5').classList.contains('active')) {
      stopFireworks();
      return;
    }
    state.fwAnimId = requestAnimationFrame(animate);

    // Trailing fade — use low-alpha fill instead of clearRect for trail effect
    ctx.fillStyle = 'rgba(6,6,26,.18)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    state.particles = state.particles.filter(p => p.alpha > 0);
    state.particles.forEach(p => { p.update(); p.draw(ctx); });
  }
  animate();
}

function stopFireworks() {
  clearInterval(state.fwInterval);
  cancelAnimationFrame(state.fwAnimId);
  state.particles = [];
}


/* ═══════════════════════════════════════════════════════════
   SCENE 6 — MEMORIES + MESSAGE MODAL
═══════════════════════════════════════════════════════════ */
function initMemories() {
  // Animate cards in staggered
  document.querySelectorAll('.mem-card').forEach((card, i) => {
    card.style.opacity = '0';
    card.style.transform = 'translateY(30px)';
    setTimeout(() => {
      card.style.transition = 'opacity .5s ease, transform .5s ease';
      card.style.opacity = '1';
      card.style.transform = 'translateY(0)';
    }, 150 + i * 150);
  });
}

function openModal() {
  document.getElementById('msg-modal').classList.add('open');
  document.body.style.overflow = 'hidden';
}
function closeModal() {
  document.getElementById('msg-modal').classList.remove('open');
  document.body.style.overflow = '';
}


/* ═══════════════════════════════════════════════════════════
   UTILITY
═══════════════════════════════════════════════════════════ */
function vibrate(pattern) {
  if (navigator.vibrate) {
    navigator.vibrate(typeof pattern === 'number' ? [pattern] : pattern);
  }
}

/* ─ Background Music ─ */
function startMusic() {
  const music = document.getElementById('bg-music');
  const toggle = document.getElementById('music-toggle');
  if (!music || state.musicStarted) return;
  state.musicStarted = true;
  music.volume = 0.45;
  music.play()
    .then(() => toggle.classList.add('visible'))
    .catch(() => {
      // Autoplay was blocked even after the PIN click (rare) — still
      // reveal the toggle so the user can start it with one more tap.
      toggle.classList.add('visible');
    });
}

function toggleMusic() {
  const music = document.getElementById('bg-music');
  const toggle = document.getElementById('music-toggle');
  if (music.paused) {
    music.play().catch(() => {});
    toggle.textContent = '🔊';
    toggle.classList.remove('muted');
  } else {
    music.pause();
    toggle.textContent = '🔇';
    toggle.classList.add('muted');
  }
}


/* ═══════════════════════════════════════════════════════════
   BOOT — Wire Everything Up
═══════════════════════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', () => {

  /* Scene 1 */
  initDialer();

  /* Music toggle (visible once the surprise has started) */
  document.getElementById('music-toggle').addEventListener('click', toggleMusic);

  /* Scene 3 */
  document.getElementById('start-btn').addEventListener('click', () => goTo('scene-4'));

  /* Scene 5 */
  document.getElementById('next-btn').addEventListener('click', () => {
    stopFireworks();
    goTo('scene-6');
    setTimeout(initMemories, 400);
  });

  /* Scene 6 modal */
  document.getElementById('msg-btn').addEventListener('click', openModal);
  document.getElementById('msg-close').addEventListener('click', closeModal);
  document.getElementById('msg-modal').addEventListener('click', e => {
    if (e.target === e.currentTarget) closeModal();
  });

  /* Keyboard escape closes modal */
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeModal();
  });

  /* Prevent pull-to-refresh on mobile from ruining the experience */
  document.addEventListener('touchmove', e => {
    if (e.touches.length > 1) e.preventDefault();
  }, { passive: false });

});
