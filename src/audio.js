/**
 * Zero-dependency Web Audio synthesizer for cute robot chirps
 * + optional live microphone volume analyser (gracefully degrades on HTTP).
 */

export class RobotAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.micStream = null;
    this.micAnalyser = null;
    this.micData = null;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setEnabled(flag) {
    this.enabled = !!flag;
  }

  tone(freqStart, freqEnd, duration = 0.12, type = 'sine', volume = 0.08, delay = 0) {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playMood(mood) {
    if (!this.enabled) return;
    this.unlock();
    switch (mood) {
      case 'happy':
        this.tone(520, 780, 0.09, 'sine', 0.07, 0);
        this.tone(720, 1080, 0.13, 'sine', 0.07, 0.08);
        break;
      case 'shock':
        this.tone(920, 340, 0.16, 'triangle', 0.09, 0);
        break;
      case 'angry':
        this.tone(240, 160, 0.16, 'sawtooth', 0.04, 0);
        break;
      case 'shy':
        this.tone(620, 740, 0.09, 'sine', 0.055, 0);
        this.tone(700, 640, 0.11, 'sine', 0.05, 0.09);
        break;
      case 'listening':
        this.tone(440, 660, 0.08, 'sine', 0.06, 0);
        break;
      case 'thinking':
        this.tone(500, 560, 0.07, 'sine', 0.045, 0);
        break;
      case 'sleepy':
        this.tone(360, 210, 0.24, 'sine', 0.05, 0);
        break;
      case 'focus':
        this.tone(540, 540, 0.07, 'sine', 0.05, 0);
        this.tone(720, 720, 0.1, 'sine', 0.05, 0.08);
        break;
      default:
        this.tone(480, 540, 0.07, 'sine', 0.04, 0);
        break;
    }
  }

  playBoop() {
    if (!this.enabled) return;
    this.unlock();
    this.tone(580, 880, 0.08, 'sine', 0.065, 0);
  }

  playWake() {
    if (!this.enabled) return;
    this.unlock();
    this.tone(420, 620, 0.08, 'sine', 0.06, 0);
    this.tone(620, 880, 0.12, 'sine', 0.06, 0.08);
  }

  playComplete() {
    if (!this.enabled) return;
    this.unlock();
    this.tone(523.25, 523.25, 0.11, 'sine', 0.07, 0);
    this.tone(659.25, 659.25, 0.11, 'sine', 0.07, 0.12);
    this.tone(783.99, 783.99, 0.22, 'sine', 0.08, 0.24);
  }

  async startMic() {
    if (!navigator.mediaDevices?.getUserMedia) return false;
    try {
      this.unlock();
      this.micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const source = this.ctx.createMediaStreamSource(this.micStream);
      this.micAnalyser = this.ctx.createAnalyser();
      this.micAnalyser.fftSize = 256;
      this.micData = new Uint8Array(this.micAnalyser.frequencyBinCount);
      source.connect(this.micAnalyser);
      return true;
    } catch {
      return false;
    }
  }

  getMicLevel() {
    if (!this.micAnalyser || !this.micData) return 0;
    this.micAnalyser.getByteFrequencyData(this.micData);
    let sum = 0;
    for (let i = 0; i < this.micData.length; i++) {
      sum += this.micData[i];
    }
    const avg = sum / this.micData.length;
    return Math.min(1, avg / 95);
  }

  stopMic() {
    if (this.micStream) {
      for (const track of this.micStream.getTracks()) track.stop();
      this.micStream = null;
    }
    this.micAnalyser = null;
    this.micData = null;
  }
}
