// sound.js — tiny WebAudio synth: engine hum, pickup blip, boost whoosh.
// No audio files, no network. Everything is guarded: silence is fine.

export class Sound {
  constructor() {
    this.ctx = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.enabled = false;
  }

  unlock() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.engineOsc = this.ctx.createOscillator();
        this.engineOsc.type = 'sawtooth';
        this.engineOsc.frequency.value = 60;
        this.engineGain = this.ctx.createGain();
        this.engineGain.gain.value = 0;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 500;
        this.engineOsc.connect(filter);
        filter.connect(this.engineGain);
        this.engineGain.connect(this.ctx.destination);
        this.engineOsc.start();
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      this.enabled = true;
    } catch {
      this.enabled = false;
    }
  }

  engine(speedRatio, drifting) {
    if (!this.enabled || !this.ctx || !this.engineOsc) return;
    const f = 55 + speedRatio * 160 + (drifting ? 30 : 0);
    this.engineOsc.frequency.setTargetAtTime(f, this.ctx.currentTime, 0.05);
    this.engineGain.gain.setTargetAtTime(0.045 + speedRatio * 0.03, this.ctx.currentTime, 0.1);
  }

  blip(freq, dur = 0.12, type = 'square', vol = 0.08) {
    if (!this.enabled || !this.ctx) return;
    try {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.value = freq;
      g.gain.value = vol;
      g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
      o.connect(g);
      g.connect(this.ctx.destination);
      o.start();
      o.stop(this.ctx.currentTime + dur);
    } catch {
      /* silent */
    }
  }

  pickup() { this.blip(880, 0.1, 'square', 0.07); setTimeout(() => this.blip(1320, 0.12, 'square', 0.07), 70); }
  boost() { this.blip(220, 0.35, 'sawtooth', 0.09); }
  hit() { this.blip(160, 0.25, 'triangle', 0.1); }
  countdown(final) { this.blip(final ? 1046 : 523, final ? 0.3 : 0.15, 'square', 0.08); }
  fanfare() {
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.blip(f, 0.22, 'square', 0.08), i * 130));
  }
}
