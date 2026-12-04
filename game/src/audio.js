// Kestrel's Reach — synthesized sound, no audio files.
// A tiny WebAudio helper: short oscillator blips for scan, discovery, mining,
// docking and alarms. AudioContext starts on the first user gesture.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.thrustOsc = null;
    this.thrustGain = null;
  }

  /** Create the context lazily, on a gesture, so browsers allow it. */
  ensure() {
    if (!this.ctx) {
      try {
        const Ctor = window.AudioContext || window.webkitAudioContext;
        this.ctx = new Ctor();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /** One short tone: frequency, seconds, waveform, volume. */
  blip(freq, dur, type = 'sine', vol = 0.12, slideTo = null) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  scanPing() {
    this.blip(880, 0.35, 'sine', 0.1, 1320);
  }

  discovery() {
    this.blip(523, 0.18, 'triangle', 0.14);
    setTimeout(() => this.blip(784, 0.28, 'triangle', 0.14), 110);
  }

  surveyComplete() {
    [523, 659, 784, 1046].forEach((f, i) => {
      setTimeout(() => this.blip(f, 0.3, 'triangle', 0.13), i * 120);
    });
  }

  mineClink() {
    this.blip(190 + Math.random() * 60, 0.08, 'square', 0.06);
  }

  dockThunk() {
    this.blip(140, 0.22, 'sine', 0.16, 70);
  }

  alarm() {
    this.blip(220, 0.3, 'sawtooth', 0.08, 180);
  }

  click() {
    this.blip(660, 0.05, 'sine', 0.07);
  }

  /** A low engine hum while thrusting; call every frame with on/off. */
  thrust(on) {
    if (this.muted) on = false;
    const ctx = this.ensure();
    if (!ctx) return;
    if (on && !this.thrustOsc) {
      this.thrustOsc = ctx.createOscillator();
      this.thrustGain = ctx.createGain();
      this.thrustOsc.type = 'sawtooth';
      this.thrustOsc.frequency.value = 55;
      this.thrustGain.gain.value = 0.035;
      this.thrustOsc.connect(this.thrustGain).connect(ctx.destination);
      this.thrustOsc.start();
    } else if (!on && this.thrustOsc) {
      try {
        this.thrustOsc.stop();
      } catch {
        // already stopped
      }
      this.thrustOsc.disconnect();
      this.thrustGain.disconnect();
      this.thrustOsc = null;
      this.thrustGain = null;
    }
  }
}
