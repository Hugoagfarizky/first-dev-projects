/**
 * Zero-dependency Web Audio synthesizer for subtle tactical telemetry feedback.
 * Muted by default and initialized lazily on first user interaction.
 */
export class TelemetryAudio {
  constructor() {
    this.enabled = false;
    this.ctx = null;
  }

  /** Toggle audio state and return the updated boolean. */
  toggle() {
    this.enabled = !this.enabled;
    if (this.enabled) {
      this.#ensureContext();
      this.playPreset();
    }
    return this.enabled;
  }

  #ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  #tone(freq, duration = 0.06, type = "sine", volume = 0.025, delay = 0) {
    if (!this.enabled) return;
    this.#ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  playClick() {
    this.#tone(740, 0.045, "triangle", 0.02);
  }

  playPacket() {
    this.#tone(980, 0.035, "sine", 0.016);
    this.#tone(1320, 0.045, "sine", 0.015, 0.04);
  }

  playPreset() {
    this.#tone(520, 0.05, "triangle", 0.02);
    this.#tone(780, 0.06, "triangle", 0.02, 0.045);
  }

  playComplete() {
    this.#tone(660, 0.06, "sine", 0.022);
    this.#tone(880, 0.06, "sine", 0.022, 0.06);
    this.#tone(1180, 0.09, "sine", 0.024, 0.12);
  }
}
