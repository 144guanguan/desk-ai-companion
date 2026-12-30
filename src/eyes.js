/**
 * Expressive 60fps OLED Eyes Engine (pure Canvas, zero dependencies)
 * Inspired by Cozmo / Eilik / Mochi desk robots.
 */

export const THEMES = [
  { id: 'cyan', label: '青光', primary: '#8af5ff', glow: '#22d3ee', accent: '#67e8f9' },
  { id: 'warm', label: '暖白', primary: '#fff4e0', glow: '#fbbf24', accent: '#fde68a' },
  { id: 'mint', label: '薄荷', primary: '#8effc1', glow: '#10b981', accent: '#6ee7b7' },
  { id: 'coral', label: '蜜桃', primary: '#ffc4cf', glow: '#fb7185', accent: '#fda4af' },
  { id: 'violet', label: '星紫', primary: '#d8c8ff', glow: '#a78bfa', accent: '#c4b5fd' },
];

const MOOD_PRESETS = {
  idle: {
    lw: 1.0, lh: 1.0, rw: 1.0, rh: 1.0,
    radius: 0.44, tiltL: 0, tiltR: 0,
    gap: 1.0, offsetY: 0,
    happyCurve: 0, browL: 0, browR: 0,
    glow: 0.72, wave: 0.0,
    tint: null,
  },
  happy: {
    lw: 1.06, lh: 0.78, rw: 1.06, rh: 0.78,
    radius: 0.5, tiltL: -0.05, tiltR: 0.05,
    gap: 1.04, offsetY: -0.08,
    happyCurve: 0.92, browL: 0, browR: 0,
    glow: 0.95, wave: 0.15,
    tint: '#9cffd1',
  },
  focus: {
    lw: 1.08, lh: 0.68, rw: 1.08, rh: 0.68,
    radius: 0.28, tiltL: 0.06, tiltR: -0.06,
    gap: 0.94, offsetY: 0.02,
    happyCurve: 0, browL: 0.18, browR: 0.18,
    glow: 0.62, wave: 0.0,
    tint: '#7dd3fc',
  },
  listening: {
    lw: 1.12, lh: 1.16, rw: 1.12, rh: 1.16,
    radius: 0.48, tiltL: 0, tiltR: 0,
    gap: 1.02, offsetY: -0.04,
    happyCurve: 0, browL: 0, browR: 0,
    glow: 0.95, wave: 0.85,
    tint: '#67e8f9',
  },
  thinking: {
    lw: 0.94, lh: 0.92, rw: 1.02, rh: 0.76,
    radius: 0.42, tiltL: -0.08, tiltR: 0.08,
    gap: 1.0, offsetY: -0.14,
    happyCurve: 0, browL: 0, browR: 0.22,
    glow: 0.76, wave: 0.22,
    tint: '#c4b5fd',
  },
  speaking: {
    lw: 1.04, lh: 0.94, rw: 1.04, rh: 0.94,
    radius: 0.46, tiltL: 0, tiltR: 0,
    gap: 1.0, offsetY: -0.02,
    happyCurve: 0.15, browL: 0, browR: 0,
    glow: 0.92, wave: 1.0,
    tint: null,
  },
  shock: {
    lw: 0.76, lh: 1.24, rw: 0.76, rh: 1.24,
    radius: 0.5, tiltL: 0, tiltR: 0,
    gap: 1.1, offsetY: -0.06,
    happyCurve: 0, browL: 0, browR: 0,
    glow: 1.1, wave: 0.35,
    tint: '#ff9d76',
  },
  shy: {
    lw: 0.92, lh: 0.72, rw: 0.92, rh: 0.72,
    radius: 0.46, tiltL: -0.14, tiltR: 0.14,
    gap: 0.96, offsetY: 0.1,
    happyCurve: 0.42, browL: 0, browR: 0,
    glow: 0.8, wave: 0.0,
    tint: '#ffb4cb',
  },
  angry: {
    lw: 1.08, lh: 0.82, rw: 1.08, rh: 0.82,
    radius: 0.24, tiltL: 0.2, tiltR: -0.2,
    gap: 0.98, offsetY: 0.06,
    happyCurve: 0, browL: 0.48, browR: 0.48,
    glow: 0.95, wave: 0.0,
    tint: '#ff6b6b',
  },
  sleepy: {
    lw: 1.06, lh: 0.2, rw: 1.06, rh: 0.2,
    radius: 0.5, tiltL: -0.08, tiltR: 0.08,
    gap: 1.0, offsetY: 0.16,
    happyCurve: 0, browL: 0, browR: 0,
    glow: 0.32, wave: 0.0,
    tint: null,
  },
};

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

function roundedRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export class EyesEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = 0;
    this.height = 0;

    this.mood = 'idle';
    this.themeIndex = 0;
    this.audioLevel = 0;
    this.smoothAudio = 0;
    this.focusProgress = null; // 0..1 when Pomodoro active

    // Current animated parameters
    this.cur = { ...MOOD_PRESETS.idle };
    this.gazeX = 0;
    this.gazeY = 0;
    this.targetGazeX = 0;
    this.targetGazeY = 0;
    this.pointerActive = false;
    this.pointerReleaseAt = 0;

    // Blink state
    this.blinkValue = 1; // 1 = open, 0.06 = closed
    this.blinkTimer = 2.4;
    this.blinkPhase = 'open'; // open | closing | opening
    this.doubleBlinkQueued = false;

    // Saccade timer
    this.saccadeTimer = 1.8;

    // Bounce / boop impulse
    this.boop = 0;
    this.boopVel = 0;
    this.shake = 0;

    // Floating Zzz particles for sleepy mood
    this.zzz = [];
    this.zzzTimer = 0;

    // OLED anti-burn-in drift
    this.burnShiftX = 0;
    this.burnShiftY = 0;
    this.burnTimer = 0;

    this.lastTime = performance.now();
    this.elapsed = 0;
    this.rafId = null;

    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(1, rect.width);
    this.height = Math.max(1, rect.height);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  setMood(mood) {
    if (!MOOD_PRESETS[mood]) return;
    if (this.mood !== mood) {
      this.mood = mood;
      if (mood === 'shock') {
        this.shake = 1.0;
        this.boopVel = 5.5;
      } else if (mood === 'happy') {
        this.boopVel = 4.2;
      } else if (mood === 'idle') {
        this.triggerBlink(false);
      }
      if (mood === 'sleepy') {
        this.targetGazeX = 0;
        this.targetGazeY = 0;
      }
    }
  }

  setThemeIndex(index) {
    this.themeIndex = ((index % THEMES.length) + THEMES.length) % THEMES.length;
  }

  setAudioLevel(level) {
    this.audioLevel = clamp(level, 0, 1);
  }

  setFocusProgress(progress) {
    this.focusProgress = progress === null ? null : clamp(progress, 0, 1);
  }

  setPointer(clientX, clientY, active = true) {
    this.pointerActive = active;
    if (active) {
      const nx = (clientX / this.width) * 2 - 1;
      const ny = (clientY / this.height) * 2 - 1;
      this.targetGazeX = clamp(nx, -1, 1);
      this.targetGazeY = clamp(ny, -1, 1);
    } else {
      this.pointerReleaseAt = this.elapsed + 1.4;
    }
  }

  triggerBoop() {
    this.boopVel = 6.2;
    this.triggerBlink(Math.random() < 0.4);
  }

  triggerBlink(allowDouble = false) {
    if (this.mood === 'sleepy') return;
    this.blinkPhase = 'closing';
    this.doubleBlinkQueued = allowDouble;
  }

  start() {
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  update(dt) {
    this.elapsed += dt;
    const preset = MOOD_PRESETS[this.mood] || MOOD_PRESETS.idle;

    // Smoothly interpolate all expression parameters
    const rate = 1 - Math.exp(-8.5 * dt);
    for (const key of Object.keys(preset)) {
      if (typeof preset[key] === 'number') {
        this.cur[key] = lerp(this.cur[key], preset[key], rate);
      }
    }

    // Audio level smoothing
    const targetAudio = this.mood === 'speaking' && this.audioLevel < 0.02
      ? 0.25 + 0.55 * Math.abs(Math.sin(this.elapsed * 9.5) * Math.sin(this.elapsed * 3.7 + 1.2))
      : this.audioLevel;
    this.smoothAudio = lerp(this.smoothAudio, targetAudio, 1 - Math.exp(-16 * dt));

    // Spring physics for boop / jump bounce
    const springK = 140;
    const damping = 14;
    const acc = -springK * this.boop - damping * this.boopVel;
    this.boopVel += acc * dt;
    this.boop += this.boopVel * dt;
    this.shake = Math.max(0, this.shake - dt * 2.8);

    // Autonomous saccades when pointer is not dragging
    if (!this.pointerActive && this.elapsed > this.pointerReleaseAt) {
      this.saccadeTimer -= dt;
      if (this.saccadeTimer <= 0) {
        if (this.mood === 'thinking') {
          this.targetGazeX = Math.random() < 0.5 ? -0.62 : 0.62;
          this.targetGazeY = -0.36 + (Math.random() - 0.5) * 0.2;
          this.saccadeTimer = 0.9 + Math.random() * 1.1;
        } else if (this.mood === 'focus') {
          this.targetGazeX = (Math.random() - 0.5) * 0.16;
          this.targetGazeY = (Math.random() - 0.5) * 0.1;
          this.saccadeTimer = 2.8 + Math.random() * 2.4;
        } else if (this.mood === 'shy') {
          this.targetGazeX = (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.2);
          this.targetGazeY = 0.18;
          this.saccadeTimer = 2.0 + Math.random() * 1.5;
        } else if (this.mood === 'sleepy') {
          this.targetGazeX = 0;
          this.targetGazeY = 0;
          this.saccadeTimer = 4.0;
        } else {
          // Natural idle gaze: often returns to center
          if (Math.random() < 0.42) {
            this.targetGazeX = 0;
            this.targetGazeY = 0;
          } else {
            this.targetGazeX = (Math.random() - 0.5) * 1.15;
            this.targetGazeY = (Math.random() - 0.5) * 0.65;
          }
          this.saccadeTimer = 1.6 + Math.random() * 2.8;
        }
      }
    }

    const gazeRate = 1 - Math.exp(-(this.pointerActive ? 14 : 7.5) * dt);
    this.gazeX = lerp(this.gazeX, this.targetGazeX, gazeRate);
    this.gazeY = lerp(this.gazeY, this.targetGazeY, gazeRate);

    // Blinking state machine
    if (this.mood === 'sleepy' || this.mood === 'happy') {
      this.blinkValue = lerp(this.blinkValue, 1, 1 - Math.exp(-10 * dt));
      this.blinkPhase = 'open';
    } else if (this.blinkPhase === 'open') {
      this.blinkTimer -= dt;
      if (this.blinkTimer <= 0) {
        this.blinkPhase = 'closing';
        this.doubleBlinkQueued = Math.random() < 0.22;
        this.blinkTimer = 2.3 + Math.random() * 3.8;
      }
    } else if (this.blinkPhase === 'closing') {
      this.blinkValue -= dt * 11.5;
      if (this.blinkValue <= 0.06) {
        this.blinkValue = 0.06;
        this.blinkPhase = 'opening';
      }
    } else if (this.blinkPhase === 'opening') {
      this.blinkValue += dt * 9.5;
      if (this.blinkValue >= 1) {
        this.blinkValue = 1;
        if (this.doubleBlinkQueued) {
          this.doubleBlinkQueued = false;
          this.blinkPhase = 'closing';
        } else {
          this.blinkPhase = 'open';
        }
      }
    }

    // Floating Zzz particles in sleepy mood
    if (this.mood === 'sleepy') {
      this.zzzTimer -= dt;
      if (this.zzzTimer <= 0) {
        this.zzz.push({
          x: 0.22 + Math.random() * 0.14,
          y: -0.05,
          vx: 0.025 + Math.random() * 0.02,
          vy: -0.08 - Math.random() * 0.03,
          life: 0,
          maxLife: 2.8,
          size: 0.9 + Math.random() * 0.55,
        });
        this.zzzTimer = 1.05;
      }
    }
    this.zzz = this.zzz.filter((p) => {
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      return p.life < p.maxLife;
    });

    // Subtle OLED pixel-shift every ~12 seconds (keeps max ±4px drift)
    this.burnTimer += dt;
    if (this.burnTimer > 12) {
      this.burnTimer = 0;
      this.burnShiftX = (Math.random() - 0.5) * 8;
      this.burnShiftY = (Math.random() - 0.5) * 8;
    }
  }

  render() {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const isLandscape = w >= h;
    const unit = isLandscape ? Math.min(h * 0.34, w * 0.18) : Math.min(w * 0.29, h * 0.17);

    // Pure OLED black clear
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);

    const theme = THEMES[this.themeIndex];
    const preset = MOOD_PRESETS[this.mood] || MOOD_PRESETS.idle;
    const color = preset.tint || theme.primary;
    const glowColor = preset.tint || theme.glow;

    // Breathing motion
    const breathSpeed = this.mood === 'sleepy' ? 1.3 : 2.1;
    const breathY = Math.sin(this.elapsed * breathSpeed) * (unit * (this.mood === 'sleepy' ? 0.045 : 0.022));
    const breathScale = 1 + Math.sin(this.elapsed * breathSpeed) * 0.012;

    // Shock jitter
    const shakeX = this.shake > 0 ? (Math.random() - 0.5) * this.shake * 14 : 0;
    const shakeY = this.shake > 0 ? (Math.random() - 0.5) * this.shake * 10 : 0;

    // Audio reactivity
    const pulse = (this.mood === 'speaking' || this.mood === 'listening') ? this.smoothAudio * 0.12 : 0;

    const cx = w / 2 + this.burnShiftX + shakeX;
    const cy = h / 2 - unit * 0.04 + this.burnShiftY + breathY - this.boop * unit * 0.16 + shakeY;

    const eyeBaseW = unit * 0.96 * breathScale * (1 + pulse * 0.45);
    const eyeBaseH = unit * 1.16 * breathScale * (1 + pulse * 0.65);
    const spacing = unit * 1.48 * this.cur.gap;

    const gazeShiftX = this.gazeX * unit * 0.32;
    const gazeShiftY = this.gazeY * unit * 0.2;

    const leftX = cx - spacing / 2 + gazeShiftX;
    const rightX = cx + spacing / 2 + gazeShiftX;
    const eyeY = cy + this.cur.offsetY * unit + gazeShiftY;

    // Draw both eyes
    this.drawEye(ctx, leftX, eyeY, eyeBaseW * this.cur.lw, eyeBaseH * this.cur.lh * this.blinkValue, {
      radiusRatio: this.cur.radius,
      tilt: this.cur.tiltL,
      happyCurve: this.cur.happyCurve,
      brow: this.cur.browL,
      side: -1,
      color,
      glowColor,
      glowStrength: this.cur.glow,
      unit,
    });

    this.drawEye(ctx, rightX, eyeY, eyeBaseW * this.cur.rw, eyeBaseH * this.cur.rh * this.blinkValue, {
      radiusRatio: this.cur.radius,
      tilt: this.cur.tiltR,
      happyCurve: this.cur.happyCurve,
      brow: this.cur.browR,
      side: 1,
      color,
      glowColor,
      glowStrength: this.cur.glow,
      unit,
    });

    // Subtle speaking / listening waveform bar underneath
    if (this.cur.wave > 0.02) {
      this.drawWaveform(ctx, cx, eyeY + eyeBaseH * 0.86, unit * 1.65, unit * 0.24, color, glowColor, this.cur.wave);
    }

    // Floating Zzz particles when sleepy
    if (this.zzz.length > 0) {
      ctx.save();
      ctx.font = `600 ${Math.round(unit * 0.28)}px -apple-system, BlinkMacSystemFont, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const p of this.zzz) {
        const progress = p.life / p.maxLife;
        const alpha = Math.sin(progress * Math.PI) * 0.55;
        ctx.fillStyle = color;
        ctx.globalAlpha = Math.max(0, alpha);
        const px = cx + p.x * unit * 2.1;
        const py = cy + p.y * unit * 2.4 - unit * 0.45;
        ctx.save();
        ctx.translate(px, py);
        ctx.scale(p.size * (0.85 + progress * 0.35), p.size * (0.85 + progress * 0.35));
        ctx.fillText('z', 0, 0);
        ctx.restore();
      }
      ctx.restore();
    }

    // Shy blush pills
    if (this.mood === 'shy') {
      ctx.save();
      ctx.fillStyle = '#ff7b9c';
      ctx.globalAlpha = 0.28;
      ctx.shadowColor = '#ff7b9c';
      ctx.shadowBlur = unit * 0.24;
      const bw = unit * 0.46;
      const bh = unit * 0.14;
      roundedRectPath(ctx, leftX - unit * 0.38, eyeY + eyeBaseH * 0.48, bw, bh, bh / 2);
      ctx.fill();
      roundedRectPath(ctx, rightX + unit * 0.38 - bw, eyeY + eyeBaseH * 0.48, bw, bh, bh / 2);
      ctx.fill();
      ctx.restore();
    }

    // Minimal focus progress bar at the very bottom
    if (this.focusProgress !== null) {
      const barW = Math.min(w * 0.52, unit * 3.6);
      const barH = 3;
      const bx = (w - barW) / 2 + this.burnShiftX * 0.5;
      const by = h - Math.max(16, h * 0.045);
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.09)';
      roundedRectPath(ctx, bx, by, barW, barH, 2);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 10;
      roundedRectPath(ctx, bx, by, Math.max(4, barW * this.focusProgress), barH, 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawEye(ctx, x, y, w, h, opts) {
    const safeH = Math.max(opts.unit * 0.075, h);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(opts.tilt);

    // Glow halo
    ctx.shadowColor = opts.glowColor;
    ctx.shadowBlur = opts.unit * 0.32 * opts.glowStrength;
    ctx.fillStyle = opts.color;

    if (opts.happyCurve > 0.55) {
      // Smooth curved smiling eye (^)
      const thickness = Math.max(10, opts.unit * 0.22);
      const arcR = w * 0.52;
      ctx.strokeStyle = opts.color;
      ctx.lineWidth = thickness;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, arcR * 0.38, arcR, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    } else {
      const radius = Math.min(w, safeH) * opts.radiusRatio;
      roundedRectPath(ctx, -w / 2, -safeH / 2, w, safeH, radius);
      ctx.fill();

      // Subtle glossy highlight inside eye for extra aliveness
      if (safeH > opts.unit * 0.32) {
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
        const hlW = w * 0.2;
        const hlH = safeH * 0.16;
        roundedRectPath(ctx, -w * 0.26, -safeH * 0.3, hlW, hlH, Math.min(hlW, hlH) / 2);
        ctx.fill();
      }

      // Eyelid cut for angry / focus / thinking brow slant
      if (opts.brow > 0.02) {
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#000000';
        const cut = safeH * opts.brow * 0.72;
        ctx.beginPath();
        if (opts.side < 0) {
          ctx.moveTo(-w * 0.7, -safeH * 0.75);
          ctx.lineTo(w * 0.7, -safeH * 0.75);
          ctx.lineTo(w * 0.7, -safeH * 0.5 + cut);
          ctx.lineTo(-w * 0.7, -safeH * 0.5 - cut * 0.12);
        } else {
          ctx.moveTo(-w * 0.7, -safeH * 0.75);
          ctx.lineTo(w * 0.7, -safeH * 0.75);
          ctx.lineTo(w * 0.7, -safeH * 0.5 - cut * 0.12);
          ctx.lineTo(-w * 0.7, -safeH * 0.5 + cut);
        }
        ctx.closePath();
        ctx.fill();
      }

      // Soft bottom crescent lift for slight happy / shy tint
      if (opts.happyCurve > 0.05) {
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#000000';
        ctx.beginPath();
        ctx.ellipse(0, safeH * (0.72 - opts.happyCurve * 0.22), w * 0.62, safeH * 0.44, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  drawWaveform(ctx, cx, cy, maxW, maxH, color, glowColor, alpha) {
    const bars = 7;
    const gap = maxW / (bars + 1);
    const barW = Math.max(4, gap * 0.44);
    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1) * 0.86;
    ctx.fillStyle = color;
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 12;

    for (let i = 0; i < bars; i++) {
      const centerFactor = 1 - Math.abs(i - (bars - 1) / 2) / ((bars - 1) / 2 + 0.6);
      const wave = 0.25 + 0.75 * Math.abs(Math.sin(this.elapsed * 8.2 + i * 0.85));
      const amp = Math.max(0.18, this.smoothAudio) * wave * centerFactor;
      const bh = Math.max(barW, maxH * amp * 1.45);
      const bx = cx - ((bars - 1) / 2) * gap + i * gap - barW / 2;
      roundedRectPath(ctx, bx, cy - bh / 2, barW, bh, barW / 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
