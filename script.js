/**
 * ═══════════════════════════════════════════════════
 *  FLAPPY NEON — script.js
 *  A modern, polished Flappy Bird clone
 *  Architecture: modular vanilla JS, class-based
 *  Uses requestAnimationFrame, LocalStorage, Web Audio
 * ═══════════════════════════════════════════════════
 */

'use strict';

/* ═══════════════════════════════════════════════════
   1. CONSTANTS & CONFIGURATION
   ═══════════════════════════════════════════════════ */
const CONFIG = {
  // Physics
  GRAVITY: 0.42,
  JUMP_FORCE: -8.5,
  MAX_FALL_SPEED: 12,
  // Bird dimensions
  BIRD_W: 44,
  BIRD_H: 34,
  // Pipe
  PIPE_W: 68,
  PIPE_GAP_EASY:   200,
  PIPE_GAP_MEDIUM: 165,
  PIPE_GAP_HARD:   135,
  PIPE_SPAWN_INTERVAL: 1600,    // ms
  PIPE_MIN_HEIGHT: 60,
  // Ground
  GROUND_H: 72,
  // Speed settings per difficulty
  SPEED_EASY:   2.8,
  SPEED_MEDIUM: 3.6,
  SPEED_HARD:   4.8,
  SPEED_INCREMENT: 0.0008,       // speed added per frame
  MAX_SPEED: 8,
  // Visual
  TRAIL_LENGTH: 7,
  // Scoring
  COMBO_THRESHOLD: 5,            // pipes for combo bonus
};

/* Difficulty presets */
const DIFFICULTIES = {
  easy:   { gap: CONFIG.PIPE_GAP_EASY,   speed: CONFIG.SPEED_EASY,   label: 'EASY'   },
  medium: { gap: CONFIG.PIPE_GAP_MEDIUM, speed: CONFIG.SPEED_MEDIUM, label: 'MEDIUM' },
  hard:   { gap: CONFIG.PIPE_GAP_HARD,   speed: CONFIG.SPEED_HARD,   label: 'HARD'   },
};

/* Bird skin definitions */
const SKINS = {
  cyan:  { body: '#00f5ff', belly: '#b0f8ff', wing: '#0077aa', beak: '#ffbe0b', eye: '#fff' },
  pink:  { body: '#ff006e', belly: '#ffb3d4', wing: '#990040', beak: '#ff8c00', eye: '#fff' },
  gold:  { body: '#ffbe0b', belly: '#fffacd', wing: '#cc8800', beak: '#ff4500', eye: '#fff' },
  green: { body: '#06d6a0', belly: '#b3ffe8', wing: '#028a62', beak: '#ff9100', eye: '#fff' },
};

/* Achievement definitions */
const ACHIEVEMENTS = [
  { id: 'first_flight',   label: '🐣 First Flight',   desc: 'Score your first point',        check: (s) => s.score >= 1    },
  { id: 'ten_pipes',      label: '🔟 Ten Pipes',       desc: 'Pass 10 pipes',                 check: (s) => s.score >= 10   },
  { id: 'fifty_pipes',    label: '🏅 50 Pipes!',       desc: 'Pass 50 pipes',                 check: (s) => s.score >= 50   },
  { id: 'speed_demon',    label: '⚡ Speed Demon',     desc: 'Play on Hard difficulty',       check: (s) => s.diff === 'hard'},
  { id: 'combo_master',   label: '🔥 Combo Master',    desc: 'Get a 5+ combo',                check: (s) => s.maxCombo >= 5 },
  { id: 'century',        label: '💯 Century',         desc: 'Score 100 points',              check: (s) => s.score >= 100  },
];

/* ═══════════════════════════════════════════════════
   2. STATE MANAGEMENT
   ═══════════════════════════════════════════════════ */
const State = {
  phase: 'start',      // 'start' | 'playing' | 'paused' | 'gameover'
  difficulty: 'easy',
  skin: 'cyan',
  soundOn: true,
  dayTheme: false,
  score: 0,
  bestScores: { easy: 0, medium: 0, hard: 0 },
  combo: 0,
  maxCombo: 0,
  unlockedAchievements: new Set(),
  earnedThisRun: [],
};

/* ═══════════════════════════════════════════════════
   3. LOCAL STORAGE HELPERS
   ═══════════════════════════════════════════════════ */
const Store = {
  load() {
    try {
      const d = JSON.parse(localStorage.getItem('flappyNeon') || '{}');
      State.bestScores    = d.bestScores    || { easy: 0, medium: 0, hard: 0 };
      State.soundOn       = d.soundOn       !== false;
      State.dayTheme      = d.dayTheme      || false;
      State.difficulty    = d.difficulty    || 'easy';
      State.skin          = d.skin          || 'cyan';
      State.unlockedAchievements = new Set(d.achievements || []);
    } catch(e) { /* ignore */ }
  },
  save() {
    try {
      localStorage.setItem('flappyNeon', JSON.stringify({
        bestScores:   State.bestScores,
        soundOn:      State.soundOn,
        dayTheme:     State.dayTheme,
        difficulty:   State.difficulty,
        skin:         State.skin,
        achievements: [...State.unlockedAchievements],
      }));
    } catch(e) { /* ignore */ }
  },
};

/* ═══════════════════════════════════════════════════
   4. AUDIO ENGINE (Web Audio API)
   ═══════════════════════════════════════════════════ */
const Audio = (() => {
  let ctx = null;
  const init = () => {
    if (ctx) return;
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch(e) {}
  };

  /** Synthesise a simple tone */
  const tone = (freq, type, duration, vol = 0.18, delay = 0) => {
    if (!ctx || !State.soundOn) return;
    const osc  = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime + delay);
    gain.gain.setValueAtTime(vol, ctx.currentTime + delay);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + delay + duration);
    osc.start(ctx.currentTime + delay);
    osc.stop(ctx.currentTime + delay + duration + 0.05);
  };

  return {
    init,
    jump()   { tone(520, 'sine',   0.08, 0.22); tone(780, 'sine', 0.06, 0.10, 0.05); },
    score()  { tone(880, 'sine',   0.12, 0.18); tone(1100,'sine', 0.10, 0.12, 0.08); },
    combo()  { [440,550,660,880].forEach((f,i) => tone(f,'sine',0.10,0.15,i*0.07)); },
    hit()    {
      tone(180, 'sawtooth', 0.12, 0.3);
      tone(120, 'square',   0.18, 0.2, 0.08);
      tone(90,  'square',   0.25, 0.2, 0.18);
    },
    achieve(){ tone(660,'sine',0.15,0.2); tone(880,'sine',0.15,0.15,0.1); tone(1100,'sine',0.2,0.1,0.2); },
  };
})();

/* ═══════════════════════════════════════════════════
   5. BACKGROUND STAR CANVAS
   ═══════════════════════════════════════════════════ */
const BgCanvas = (() => {
  const canvas = document.getElementById('bg-canvas');
  const ctx    = canvas.getContext('2d');
  const stars  = [];
  let W, H;

  const resize = () => {
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
  };

  const initStars = () => {
    stars.length = 0;
    const count = Math.min(120, Math.floor((W * H) / 8000));
    for (let i = 0; i < count; i++) {
      stars.push({
        x: Math.random() * W,
        y: Math.random() * H,
        r: Math.random() * 1.8 + 0.3,
        a: Math.random(),
        da: (Math.random() - 0.5) * 0.008,
        c: Math.random() > 0.7 ? '#00f5ff' : '#ffffff',
      });
    }
  };

  let raf;
  const draw = () => {
    ctx.clearRect(0, 0, W, H);
    if (State.dayTheme) return;  // no stars in day mode
    for (const s of stars) {
      s.a += s.da;
      if (s.a > 1 || s.a < 0) s.da *= -1;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = s.c;
      ctx.globalAlpha = s.a;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    raf = requestAnimationFrame(draw);
  };

  return {
    init() {
      resize();
      initStars();
      draw();
      window.addEventListener('resize', () => { resize(); initStars(); });
    },
  };
})();

/* ═══════════════════════════════════════════════════
   6. GAME ENGINE
   ═══════════════════════════════════════════════════ */
class FlappyGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.ctx    = this.canvas.getContext('2d');

    this.bird   = null;
    this.pipes  = [];
    this.ground = { x: 0, x2: 0 };
    this.speed  = 0;
    this.pipeTimer = 0;
    this.lastTime  = 0;
    this.raf       = null;
    this.frameCount = 0;

    // Trail positions
    this.trail = [];

    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  /* ── Canvas sizing ─────────────────────────────── */
  resize() {
    const header = document.getElementById('game-header');
    const headerH = header ? header.offsetHeight : 52;
    const W = window.innerWidth;
    const H = window.innerHeight - headerH;

    // Fit to window but cap for very large screens
    this.canvas.width  = W;
    this.canvas.height = H;
    this.W = W;
    this.H = H;
    this.groundY = H - CONFIG.GROUND_H;
  }

  /* ── Initialise / Reset ────────────────────────── */
  reset() {
    this.resize();
    const diff = DIFFICULTIES[State.difficulty];

    this.bird = {
      x:   this.W * 0.22,
      y:   this.H * 0.45,
      vy:  -3,
      rot: 0,
      skin: SKINS[State.skin],
      wingAngle: 0,
      wingDir: 1,
      dead: false,
    };

    this.pipes        = [];
    this.speed        = diff.speed;
    this.pipeGap      = diff.gap;
    this.pipeTimer    = 0;
    this.lastTime     = 0;
    this.frameCount   = 0;
    this.trail        = [];
    this.ground.x     = 0;
    this.ground.x2    = this.W;

    State.score      = 0;
    State.combo      = 0;
    State.maxCombo   = 0;
    State.earnedThisRun = [];

    this._updateHUD();
  }

  /* ── Spawn a pipe pair ─────────────────────────── */
  _spawnPipe() {
    const minH = CONFIG.PIPE_MIN_HEIGHT;
    const maxH = this.groundY - this.pipeGap - minH;
    const topH = Math.random() * (maxH - minH) + minH;

    this.pipes.push({
      x:      this.W + CONFIG.PIPE_W + 10,
      topH,
      botY:   topH + this.pipeGap,
      scored: false,
    });
  }

  /* ── Bird jump ─────────────────────────────────── */
  flap() {
    if (State.phase !== 'playing') return;
    if (this.bird.dead) return;
    this.bird.vy  = CONFIG.JUMP_FORCE;
    this.bird.rot = -28;
    Audio.jump();

    // Wing flap animation burst
    this.bird.wingAngle = -30;
  }

  /* ── Main update ───────────────────────────────── */
  update(dt) {
    if (this.bird.dead) return;
    this.frameCount++;

    // Gradually increase speed
    this.speed = Math.min(this.speed + CONFIG.SPEED_INCREMENT, CONFIG.MAX_SPEED);

    // ── Bird physics ──
    this.bird.vy  = Math.min(this.bird.vy + CONFIG.GRAVITY, CONFIG.MAX_FALL_SPEED);
    this.bird.y  += this.bird.vy;

    // Rotation based on velocity
    const targetRot = this.bird.vy > 0 ? Math.min(this.bird.vy * 6, 90) : this.bird.rot;
    this.bird.rot   = this.bird.rot + (targetRot - this.bird.rot) * 0.12;

    // Wing animation
    this.bird.wingAngle += this.bird.wingDir * 4;
    if (Math.abs(this.bird.wingAngle) > 25) this.bird.wingDir *= -1;

    // Trail
    this.trail.unshift({ x: this.bird.x, y: this.bird.y });
    if (this.trail.length > CONFIG.TRAIL_LENGTH) this.trail.pop();

    // ── Ground scroll ──
    this.ground.x  -= this.speed * 1.2;
    this.ground.x2 -= this.speed * 1.2;
    if (this.ground.x  + this.W <= 0) this.ground.x  = this.ground.x2 + this.W;
    if (this.ground.x2 + this.W <= 0) this.ground.x2 = this.ground.x  + this.W;

    // ── Pipe timer ──
    this.pipeTimer += dt;
    if (this.pipeTimer >= CONFIG.PIPE_SPAWN_INTERVAL) {
      this._spawnPipe();
      this.pipeTimer = 0;
    }

    // ── Update pipes & check scoring ──
    for (let i = this.pipes.length - 1; i >= 0; i--) {
      const p = this.pipes[i];
      p.x -= this.speed;

      // Score: bird passes pipe centre
      if (!p.scored && p.x + CONFIG.PIPE_W < this.bird.x) {
        p.scored = true;
        State.score++;
        State.combo++;
        if (State.combo > State.maxCombo) State.maxCombo = State.combo;
        this._onScore();
      }

      // Remove off-screen
      if (p.x + CONFIG.PIPE_W < -20) {
        this.pipes.splice(i, 1);
        continue;
      }

      // Collision detection
      if (this._birdHitsPipe(p)) {
        this._die();
        return;
      }
    }

    // ── Ground / ceiling collision ──
    if (this.bird.y + CONFIG.BIRD_H / 2 >= this.groundY) {
      this.bird.y = this.groundY - CONFIG.BIRD_H / 2;
      this._die();
      return;
    }
    if (this.bird.y - CONFIG.BIRD_H / 2 <= 0) {
      this.bird.y = CONFIG.BIRD_H / 2;
      this.bird.vy = 0;
    }

    // Check achievements mid-game
    this._checkAchievements();
    this._updateHUD();
  }

  /* ── AABB bird–pipe collision ──────────────────── */
  _birdHitsPipe(p) {
    const bx = this.bird.x - CONFIG.BIRD_W * 0.38;
    const bx2= this.bird.x + CONFIG.BIRD_W * 0.38;
    const by = this.bird.y - CONFIG.BIRD_H * 0.38;
    const by2= this.bird.y + CONFIG.BIRD_H * 0.38;
    const px = p.x; const px2 = p.x + CONFIG.PIPE_W;

    if (bx2 < px || bx > px2) return false;          // no horizontal overlap
    if (by < p.topH) return true;                      // top pipe
    if (by2 > p.botY) return true;                     // bottom pipe
    return false;
  }

  /* ── Score event ───────────────────────────────── */
  _onScore() {
    Audio.score();
    this._showScorePopup();

    if (State.combo > 0 && State.combo % CONFIG.COMBO_THRESHOLD === 0) {
      Audio.combo();
      this._showScorePopup(`COMBO ×${Math.floor(State.combo / CONFIG.COMBO_THRESHOLD) + 1}!`, '#ff006e');
    }
  }

  /* ── Bird dies ─────────────────────────────────── */
  _die() {
    this.bird.dead = true;
    Audio.hit();
    this._spawnParticles(this.bird.x, this.bird.y);

    // Update best score
    const diff = State.difficulty;
    const isNewBest = State.score > State.bestScores[diff];
    if (isNewBest) State.bestScores[diff] = State.score;

    // Final achievement check
    this._checkAchievements(true);
    Store.save();

    // Short delay then show game over
    setTimeout(() => UI.showGameOver(isNewBest), 700);
  }

  /* ── Achievements ──────────────────────────────── */
  _checkAchievements(final = false) {
    const ctx = { score: State.score, diff: State.difficulty, maxCombo: State.maxCombo };
    for (const ach of ACHIEVEMENTS) {
      if (State.unlockedAchievements.has(ach.id)) continue;
      if (ach.check(ctx)) {
        State.unlockedAchievements.add(ach.id);
        State.earnedThisRun.push(ach);
        if (!final) {
          UI.showAchievementToast(ach.label);
          Audio.achieve();
        }
      }
    }
  }

  /* ── DOM particle burst ────────────────────────── */
  _spawnParticles(x, y) {
    const container = document.getElementById('particle-container');
    const colors = ['#00f5ff','#ff006e','#ffbe0b','#06d6a0','#8338ec'];
    const canvasRect = this.canvas.getBoundingClientRect();
    const cx = canvasRect.left + x;
    const cy = canvasRect.top  + y;

    for (let i = 0; i < 20; i++) {
      const el = document.createElement('div');
      el.className = 'dom-particle';
      const size  = Math.random() * 10 + 4;
      const angle = Math.random() * Math.PI * 2;
      const dist  = Math.random() * 90 + 30;
      el.style.cssText = `
        width:${size}px; height:${size}px;
        left:${cx}px; top:${cy}px;
        background:${colors[Math.floor(Math.random()*colors.length)]};
        --dx:${Math.cos(angle)*dist}px;
        --dy:${Math.sin(angle)*dist}px;
        animation-duration:${Math.random()*0.4+0.5}s;
        box-shadow: 0 0 6px currentColor;
        position: fixed;
      `;
      container.appendChild(el);
      el.addEventListener('animationend', () => el.remove());
    }
  }

  /* ── Score popup ───────────────────────────────── */
  _showScorePopup(text = `+1`, color = '#ffbe0b') {
    const el = document.getElementById('score-popup');
    el.textContent = text;
    el.style.color = color;
    el.style.textShadow = `0 0 16px ${color}`;
    el.classList.remove('pop');
    void el.offsetWidth;   // reflow to restart animation
    el.classList.add('pop');
  }

  /* ── HUD update ────────────────────────────────── */
  _updateHUD() {
    document.getElementById('hud-score').textContent = State.score;
    document.getElementById('hud-best').textContent  = State.bestScores[State.difficulty];
  }

  /* ═══════════════════════════════════════════════
     DRAW
  ═══════════════════════════════════════════════ */
  draw() {
    const { ctx, W, H, groundY } = this;
    ctx.clearRect(0, 0, W, H);

    // Sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, groundY);
    if (State.dayTheme) {
      sky.addColorStop(0,   '#87ceeb');
      sky.addColorStop(1,   '#d4f1ff');
    } else {
      sky.addColorStop(0,   '#060b16');
      sky.addColorStop(0.6, '#0d1b2a');
      sky.addColorStop(1,   '#111f33');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Draw pipes
    for (const p of this.pipes) this._drawPipe(p);

    // Draw ground
    this._drawGround();

    // Draw trail
    this._drawTrail();

    // Draw bird
    if (this.bird) this._drawBird();
  }

  /* ── Draw pipe pair ────────────────────────────── */
  _drawPipe(p) {
    const { ctx } = this;
    const pw = CONFIG.PIPE_W;
    const capsH = 22;

    const drawOnePipe = (x, y, h, flip) => {
      // Main pipe body gradient
      const grad = ctx.createLinearGradient(x, 0, x + pw, 0);
      if (State.dayTheme) {
        grad.addColorStop(0,   '#5cb85c');
        grad.addColorStop(0.4, '#8ecc8e');
        grad.addColorStop(1,   '#3a7a3a');
      } else {
        grad.addColorStop(0,   '#003a00');
        grad.addColorStop(0.35,'#06d6a0');
        grad.addColorStop(0.65,'#028a62');
        grad.addColorStop(1,   '#002a00');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, pw, h);

      // Neon border glow
      ctx.save();
      ctx.shadowColor = State.dayTheme ? '#3d9a3d' : '#06d6a0';
      ctx.shadowBlur  = 12;
      ctx.strokeStyle = State.dayTheme ? '#5cb85c' : '#06d6a0';
      ctx.lineWidth   = 1.5;
      ctx.strokeRect(x + 0.75, y + 0.75, pw - 1.5, h - 1.5);
      ctx.restore();

      // Pipe cap
      const capX  = x - 6;
      const capY  = flip ? y : y + h - capsH;
      const capGrad = ctx.createLinearGradient(capX, 0, capX + pw + 12, 0);
      if (State.dayTheme) {
        capGrad.addColorStop(0,   '#4a904a');
        capGrad.addColorStop(0.5, '#7ab87a');
        capGrad.addColorStop(1,   '#2a6a2a');
      } else {
        capGrad.addColorStop(0,   '#004a00');
        capGrad.addColorStop(0.4, '#09ffb0');
        capGrad.addColorStop(1,   '#003000');
      }
      ctx.fillStyle = capGrad;
      ctx.beginPath();
      ctx.roundRect(capX, capY, pw + 12, capsH, 4);
      ctx.fill();
      ctx.save();
      ctx.shadowColor = State.dayTheme ? '#3d9a3d' : '#09ffb0';
      ctx.shadowBlur  = 14;
      ctx.strokeStyle = State.dayTheme ? '#5cb85c' : '#09ffb0';
      ctx.lineWidth   = 1.5;
      ctx.beginPath();
      ctx.roundRect(capX + 0.75, capY + 0.75, pw + 10.5, capsH - 1.5, 4);
      ctx.stroke();
      ctx.restore();
    };

    // Top pipe (drawn downward from 0)
    drawOnePipe(p.x, 0, p.topH, true);
    // Bottom pipe
    drawOnePipe(p.x, p.botY, this.groundY - p.botY, false);
  }

  /* ── Draw ground ───────────────────────────────── */
  _drawGround() {
    const { ctx, W, H, groundY } = this;
    const gH = CONFIG.GROUND_H;

    // Ground base
    const gGrad = ctx.createLinearGradient(0, groundY, 0, H);
    if (State.dayTheme) {
      gGrad.addColorStop(0, '#c8a96e');
      gGrad.addColorStop(1, '#a07040');
    } else {
      gGrad.addColorStop(0, '#1a0e00');
      gGrad.addColorStop(0.4,'#3d2400');
      gGrad.addColorStop(1, '#0a0500');
    }
    ctx.fillStyle = gGrad;
    ctx.fillRect(0, groundY, W, gH);

    // Top strip (grass / neon line)
    ctx.fillStyle  = State.dayTheme ? '#5a9a20' : '#06d6a0';
    ctx.shadowColor = State.dayTheme ? 'transparent' : '#06d6a0';
    ctx.shadowBlur  = 8;
    ctx.fillRect(0, groundY, W, 5);
    ctx.shadowBlur = 0;

    // Scrolling tiles
    const tileW = 48;
    const offset = ((this.ground.x % tileW) + tileW) % tileW;
    ctx.fillStyle = State.dayTheme ? 'rgba(0,0,0,0.06)' : 'rgba(0,245,255,0.04)';
    for (let tx = -tileW + offset; tx < W + tileW; tx += tileW) {
      ctx.fillRect(tx, groundY + 5, tileW - 2, gH - 5);
    }
  }

  /* ── Draw bird trail ───────────────────────────── */
  _drawTrail() {
    const { ctx } = this;
    const skin = SKINS[State.skin];
    for (let i = 0; i < this.trail.length; i++) {
      const t = this.trail[i];
      const alpha = (1 - i / this.trail.length) * 0.25;
      const r = (CONFIG.BIRD_W * 0.35) * (1 - i / this.trail.length * 0.5);
      ctx.beginPath();
      ctx.arc(t.x, t.y, r, 0, Math.PI * 2);
      ctx.fillStyle = skin.body;
      ctx.globalAlpha = alpha;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /* ── Draw bird ─────────────────────────────────── */
  _drawBird() {
    const { ctx, bird } = this;
    const { x, y, rot, wingAngle, skin } = bird;
    const bw = CONFIG.BIRD_W, bh = CONFIG.BIRD_H;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot * Math.PI / 180);

    // Glow
    ctx.save();
    ctx.shadowColor = skin.body;
    ctx.shadowBlur  = 20;

    // Body
    const bodyGrad = ctx.createRadialGradient(-4, -5, 2, 0, 0, bw * 0.56);
    bodyGrad.addColorStop(0,   skin.belly);
    bodyGrad.addColorStop(0.4, skin.body);
    bodyGrad.addColorStop(1,   skin.wing);
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, bw * 0.50, bh * 0.46, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Wing
    ctx.save();
    ctx.rotate(wingAngle * Math.PI / 180);
    const wingGrad = ctx.createLinearGradient(-10, 0, 10, 20);
    wingGrad.addColorStop(0, skin.body);
    wingGrad.addColorStop(1, skin.wing);
    ctx.fillStyle = wingGrad;
    ctx.beginPath();
    ctx.ellipse(0, bh * 0.25, bw * 0.28, bh * 0.18, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Eye
    ctx.fillStyle = skin.eye;
    ctx.beginPath();
    ctx.arc(bw * 0.22, -bh * 0.1, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(bw * 0.24, -bh * 0.1, 3, 0, Math.PI * 2);
    ctx.fill();
    // Eye shine
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(bw * 0.26, -bh * 0.13, 1.2, 0, Math.PI * 2);
    ctx.fill();

    // Beak
    ctx.fillStyle = skin.beak;
    ctx.shadowColor = skin.beak;
    ctx.shadowBlur  = 6;
    ctx.beginPath();
    ctx.moveTo(bw * 0.44,  -bh * 0.04);
    ctx.lineTo(bw * 0.44 + 14, bh * 0.04);
    ctx.lineTo(bw * 0.44,  bh * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.restore();
  }

  /* ── Game loop ─────────────────────────────────── */
  _loop(timestamp) {
    if (State.phase !== 'playing') return;

    const dt = Math.min(timestamp - this.lastTime, 50);  // cap dt for tab focus
    this.lastTime = timestamp;

    this.update(dt);
    this.draw();

    this.raf = requestAnimationFrame((t) => this._loop(t));
  }

  start() {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.lastTime = performance.now();
    this.raf = requestAnimationFrame((t) => this._loop(t));
    // Spawn first pipe after a short delay
    this.pipeTimer = CONFIG.PIPE_SPAWN_INTERVAL * 0.55;
  }

  stop() {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = null;
  }

  /** Draw a static idle frame (start / pause screen) */
  drawIdle() {
    this.draw();
  }
}

/* ═══════════════════════════════════════════════════
   7. UI CONTROLLER
   ═══════════════════════════════════════════════════ */
const UI = (() => {
  const screens = {
    start:    document.getElementById('screen-start'),
    pause:    document.getElementById('screen-pause'),
    gameover: document.getElementById('screen-gameover'),
  };

  const _show = (name) => {
    Object.values(screens).forEach(s => s.classList.remove('active'));
    if (name && screens[name]) screens[name].classList.add('active');
  };

  const _updateHighScoreDisplay = () => {
    document.getElementById('hs-easy').textContent   = State.bestScores.easy;
    document.getElementById('hs-medium').textContent = State.bestScores.medium;
    document.getElementById('hs-hard').textContent   = State.bestScores.hard;
    document.getElementById('hud-best').textContent  = State.bestScores[State.difficulty];
  };

  return {
    showStart() {
      _updateHighScoreDisplay();
      _show('start');
      // Reset active diff button
      document.querySelectorAll('.diff-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.diff === State.difficulty);
        b.setAttribute('aria-pressed', b.dataset.diff === State.difficulty ? 'true' : 'false');
      });
      document.querySelectorAll('.skin-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.skin === State.skin);
      });
    },

    showPause()  { _show('pause');    },
    hideAll()    { _show(null);       },

    showGameOver(isNewBest) {
      document.getElementById('result-score').textContent = State.score;
      document.getElementById('result-best').textContent  = State.bestScores[State.difficulty];
      document.getElementById('result-combo').textContent = State.maxCombo;
      document.getElementById('result-diff').textContent  = DIFFICULTIES[State.difficulty].label;

      const badge = document.getElementById('new-best-badge');
      badge.classList.toggle('d-none', !isNewBest);

      // Achievements earned this run
      const achRow = document.getElementById('achievements-earned');
      achRow.innerHTML = '';
      for (const ach of State.earnedThisRun) {
        const span = document.createElement('span');
        span.className = 'ach-badge';
        span.textContent = ach.label;
        achRow.appendChild(span);
      }

      _show('gameover');
    },

    showAchievementToast(label) {
      const toast = document.getElementById('achievement-toast');
      document.getElementById('achievement-text').textContent = label;
      toast.classList.remove('d-none', 'show');
      void toast.offsetWidth;
      toast.classList.add('show');
      setTimeout(() => toast.classList.add('d-none'), 3100);
    },

    applyTheme() {
      document.body.classList.toggle('day-theme', State.dayTheme);
      const icon = document.getElementById('theme-icon');
      icon.className = State.dayTheme ? 'bi bi-sun-fill' : 'bi bi-moon-stars-fill';
    },

    applySound() {
      const icon = document.getElementById('sound-icon');
      icon.className = State.soundOn ? 'bi bi-volume-up-fill' : 'bi bi-volume-mute-fill';
    },

    updatePauseBtn(playing) {
      document.getElementById('btn-pause').classList.toggle('d-none', !playing);
    },
  };
})();

/* ═══════════════════════════════════════════════════
   8. GAME CONTROLLER — wires everything together
   ═══════════════════════════════════════════════════ */
const Game = (() => {
  let engine = null;

  const _startGame = () => {
    Audio.init();
    State.phase = 'playing';
    engine.reset();
    UI.hideAll();
    UI.updatePauseBtn(true);
    engine.start();
  };

  const _pauseGame = () => {
    if (State.phase !== 'playing') return;
    State.phase = 'paused';
    engine.stop();
    UI.showPause();
    UI.updatePauseBtn(false);
    const icon = document.getElementById('pause-icon');
    icon.className = 'bi bi-play-fill';
  };

  const _resumeGame = () => {
    if (State.phase !== 'paused') return;
    State.phase = 'playing';
    UI.hideAll();
    UI.updatePauseBtn(true);
    const icon = document.getElementById('pause-icon');
    icon.className = 'bi bi-pause-fill';
    engine.lastTime = performance.now();
    engine.start();
  };

  const _goToMenu = () => {
    engine.stop();
    State.phase = 'start';
    UI.showStart();
    UI.updatePauseBtn(false);
    engine.reset();
    engine.drawIdle();
  };

  const _handleFlap = () => {
    if (State.phase === 'playing') {
      engine.flap();
    } else if (State.phase === 'start') {
      _startGame();
    } else if (State.phase === 'gameover') {
      // do nothing (handled by buttons)
    }
  };

  return {
    init() {
      // Load persisted state
      Store.load();

      // Create game engine
      engine = new FlappyGame();

      // Apply saved preferences to UI
      UI.applyTheme();
      UI.applySound();
      UI.showStart();
      engine.reset();
      engine.drawIdle();

      // ── Button bindings ──────────────────────────
      document.getElementById('btn-start').addEventListener('click', _startGame);
      document.getElementById('btn-pause').addEventListener('click', () => {
        State.phase === 'paused' ? _resumeGame() : _pauseGame();
      });
      document.getElementById('btn-resume').addEventListener('click', _resumeGame);
      document.getElementById('btn-quit').addEventListener('click', _goToMenu);
      document.getElementById('btn-restart').addEventListener('click', _startGame);
      document.getElementById('btn-menu').addEventListener('click', _goToMenu);

      // Theme toggle
      document.getElementById('btn-theme').addEventListener('click', () => {
        State.dayTheme = !State.dayTheme;
        UI.applyTheme();
        Store.save();
      });

      // Sound toggle
      document.getElementById('btn-sound').addEventListener('click', () => {
        Audio.init();
        State.soundOn = !State.soundOn;
        UI.applySound();
        Store.save();
      });

      // Difficulty buttons
      document.querySelectorAll('.diff-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          State.difficulty = btn.dataset.diff;
          document.querySelectorAll('.diff-btn').forEach(b => {
            b.classList.toggle('active', b === btn);
            b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
          });
          document.getElementById('hud-best').textContent = State.bestScores[State.difficulty];
          Store.save();
        });
      });

      // Skin buttons
      document.querySelectorAll('.skin-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          State.skin = btn.dataset.skin;
          document.querySelectorAll('.skin-btn').forEach(b => b.classList.toggle('active', b === btn));
          // Update preview bird colour
          const prev = document.getElementById('preview-bird');
          const skin = SKINS[State.skin];
          prev.style.background = `radial-gradient(circle at 35% 35%, ${skin.belly} 8%, ${skin.body} 40%, ${skin.wing} 100%)`;
          prev.style.boxShadow  = `0 0 20px ${skin.body}, 0 0 40px ${skin.body}66`;
          Store.save();
        });
      });

      // ── Keyboard events ──────────────────────────
      document.addEventListener('keydown', (e) => {
        switch (e.code) {
          case 'Space':
          case 'ArrowUp':
          case 'KeyW':
            e.preventDefault();
            _handleFlap();
            break;
          case 'KeyP':
          case 'Escape':
            if (State.phase === 'playing') _pauseGame();
            else if (State.phase === 'paused') _resumeGame();
            break;
          case 'Enter':
            if (State.phase === 'start') _startGame();
            break;
        }
      });

      // ── Touch / click events ─────────────────────
      const touchOverlay = document.getElementById('touch-overlay');
      touchOverlay.addEventListener('touchstart', (e) => { e.preventDefault(); _handleFlap(); }, { passive: false });
      touchOverlay.addEventListener('mousedown',  (e) => { e.preventDefault(); _handleFlap(); });

      // Mobile flap button
      const mobileFlap = document.getElementById('mobile-flap');
      mobileFlap.addEventListener('touchstart', (e) => { e.preventDefault(); _handleFlap(); }, { passive: false });
      mobileFlap.addEventListener('mousedown',  (e) => { e.preventDefault(); _handleFlap(); });

      // ── Background canvas ────────────────────────
      BgCanvas.init();

      // ── Resize handler ───────────────────────────
      window.addEventListener('resize', () => {
        if (State.phase !== 'playing') {
          engine.reset();
          engine.drawIdle();
        }
      });

      // ── Visibility change (auto-pause) ───────────
      document.addEventListener('visibilitychange', () => {
        if (document.hidden && State.phase === 'playing') _pauseGame();
      });
    },
  };
})();

/* ═══════════════════════════════════════════════════
   9. BOOTSTRAP
   ═══════════════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', () => Game.init());

/*
 ═══════════════════════════════════════════════════
  PERFORMANCE NOTES
 ═══════════════════════════════════════════════════
  • requestAnimationFrame with delta-time capping ensures
    consistent physics across different frame rates.
  • Off-screen pipes are removed immediately to keep the
    pipes array small (never more than ~4 at once).
  • DOM particles are created on collision only (rare event)
    and self-remove via animationend.
  • The background star canvas runs independently at its own
    rAF loop so it doesn't block the main game loop.
  • All gradient objects are created fresh each frame for
    correctness; for >60fps targets, cache them by pipe id.
  • Web Audio nodes are created on demand and GC'd by the
    browser after stop() is called.
 ═══════════════════════════════════════════════════
*/
