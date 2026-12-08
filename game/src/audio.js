// Tiny synthesized match sounds: whistle, kicks and a crowd that swells for goals.
export class MatchAudio {
  constructor() { this.ctx = null; this.muted = false; this.crowdGain = null; }

  ensure() {
    if (this.ctx || this.muted) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const seconds = 2;
    const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * seconds, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.94 + white * 0.06;
      data[i] = last * 2.4;
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer; source.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 720; filter.Q.value = 0.45;
    this.crowdGain = this.ctx.createGain(); this.crowdGain.gain.value = 0.018;
    source.connect(filter).connect(this.crowdGain).connect(this.ctx.destination);
    source.start();
  }

  tone(freq, dur, type = 'sine', gain = 0.08, slideTo = null) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator(); const amp = this.ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(amp).connect(this.ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  kick(power = 0.5) { this.tone(118, 0.11, 'sine', 0.05 + power * 0.09, 46); }
  tackle() { this.tone(210, 0.09, 'triangle', 0.06, 90); }
  post() { this.tone(1240, 0.35, 'triangle', 0.07, 1180); }
  whistle(times = 1) {
    for (let i = 0; i < times; i++) setTimeout(() => this.tone(2350, times > 1 ? 0.34 : 0.18, 'square', 0.025, 2280), i * 260);
  }
  goal() {
    this.whistle(1);
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.tone(f, 0.34, 'triangle', 0.075), i * 105));
    if (this.crowdGain) {
      const t = this.ctx.currentTime;
      this.crowdGain.gain.cancelScheduledValues(t);
      this.crowdGain.gain.setValueAtTime(0.16, t);
      this.crowdGain.gain.exponentialRampToValueAtTime(0.018, t + 2.6);
    }
  }
  toggleMute() {
    this.muted = !this.muted;
    if (this.ctx) this.muted ? this.ctx.suspend() : this.ctx.resume();
    return this.muted;
  }
}
