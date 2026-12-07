const MODES = new Set(["spectrum", "waveform"]);
const MIN_FREQUENCY = 40;
const MAX_FREQUENCY = 14000;
const LEVEL_INTERVAL_MS = 100;
const REDUCED_MOTION_INTERVAL_MS = 84;
const PEAK_HOLD_DURATION_MS = 180;

const BANDS = [
  { key: "low", min: 40, max: 250 },
  { key: "mid", min: 250, max: 2000 },
  { key: "high", min: 2000, max: 8000 },
];

export class AudioVisualizer {
  constructor(canvas, options = {}) {
    if (!(canvas instanceof HTMLCanvasElement)) {
      throw new TypeError("AudioVisualizer memerlukan elemen canvas.");
    }

    this.canvas = canvas;
    this.stage = options.stage ?? canvas.parentElement;
    this.context = canvas.getContext("2d", { alpha: false });

    if (!this.context) {
      throw new Error("Canvas 2D tidak tersedia di browser ini.");
    }

    this.onLevels = options.onLevels ?? (() => {});
    this.reducedMotion = Boolean(options.reducedMotion);
    this.mode = "spectrum";
    this.state = "empty";
    this.analyser = null;
    this.frequencyData = null;
    this.timeData = null;
    this.barValues = [];
    this.peakValues = [];
    this.peakHoldUntil = [];
    this.hasData = false;
    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.active = false;
    this.rafId = null;
    this.resizeFrame = null;
    this.lastLevelUpdate = 0;
    this.lastReducedFrame = 0;
    this.theme = this.readThemeColors();
    this.backgroundGradient = null;
    this.lowBarGradient = null;
    this.midBarGradient = null;
    this.highBarGradient = null;
    this.waveGradient = null;
    this.resizeObserver = null;

    this.loopBound = this.loop.bind(this);
    this.handleResize = this.handleResize.bind(this);
    this.handleVisibility = this.handleVisibility.bind(this);

    this.resize();
    this.renderSnapshot();

    if (this.stage && "ResizeObserver" in window) {
      this.resizeObserver = new ResizeObserver(() => this.scheduleResize());
      this.resizeObserver.observe(this.stage);
    }

    window.addEventListener("resize", this.handleResize);
    window.addEventListener("orientationchange", this.handleResize);
    document.addEventListener("visibilitychange", this.handleVisibility);
  }

  readThemeColors() {
    const styleTarget = this.stage ?? document.documentElement;
    const styles = window.getComputedStyle(styleTarget);
    const readVar = (name, fallback) => styles.getPropertyValue(name).trim() || fallback;

    return {
      wellTop: readVar("--oled-top", "#13161b"),
      wellBottom: readVar("--oled-bottom", "#0b0d10"),
      gridMajor: readVar("--oled-grid-major", "rgba(255, 255, 255, 0.065)"),
      gridMinor: readVar("--oled-grid-minor", "rgba(255, 255, 255, 0.03)"),
      axisLine: readVar("--oled-axis", "rgba(255, 255, 255, 0.22)"),
      labelText: readVar("--oled-label", "rgba(238, 242, 247, 0.74)"),
      bandLow: readVar("--oled-band-low", "#eef2f7"),
      bandMid: readVar("--oled-band-mid", "#e6a645"),
      bandHigh: readVar("--oled-band-high", "#eb582d"),
      peakCap: readVar("--oled-peak", "#ffffff"),
      waveLine: readVar("--oled-wave", "#eef2f7"),
    };
  }

  setAnalyser(analyser) {
    this.analyser = analyser ?? null;

    if (this.analyser) {
      this.frequencyData = new Uint8Array(this.analyser.frequencyBinCount);
      this.timeData = new Uint8Array(this.analyser.fftSize);
      this.barValues = [];
      this.peakValues = [];
      this.peakHoldUntil = [];
      this.hasData = false;

      if (this.state === "playing") {
        this.start();
      }
    } else {
      this.frequencyData = null;
      this.timeData = null;
      this.barValues = [];
      this.peakValues = [];
      this.peakHoldUntil = [];
      this.hasData = false;
      this.stop();
      this.renderSnapshot();
    }
  }

  setMode(mode) {
    if (!MODES.has(mode) || this.mode === mode) {
      return;
    }

    this.mode = mode;

    if (!this.active) {
      this.renderSnapshot();
    }
  }

  setState(state) {
    const previousState = this.state;

    this.state = state;

    if (state === "playing" && this.analyser) {
      this.start();
    } else {
      this.stop();

      if (previousState !== state) {
        this.renderSnapshot();
      }
    }

    if (state !== "playing") {
      this.onLevels(null);
    }
  }

  setReducedMotion(reducedMotion) {
    this.reducedMotion = Boolean(reducedMotion);
    this.lastReducedFrame = 0;
    this.renderSnapshot();
  }

  reset() {
    this.stop();
    this.hasData = false;
    this.barValues = [];
    this.peakValues = [];
    this.peakHoldUntil = [];
    this.lastLevelUpdate = 0;
    this.lastReducedFrame = 0;

    if (this.frequencyData) {
      this.frequencyData.fill(0);
    }

    if (this.timeData) {
      this.timeData.fill(128);
    }

    this.onLevels(null);
    this.renderSnapshot();
  }

  start() {
    if (
      this.active ||
      !this.analyser ||
      this.state !== "playing" ||
      document.hidden ||
      this.width < 1 ||
      this.height < 1
    ) {
      return;
    }

    this.active = true;
    this.lastLevelUpdate = 0;
    this.lastReducedFrame = 0;
    this.rafId = requestAnimationFrame(this.loopBound);
  }

  stop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    this.active = false;
  }

  loop(timestamp) {
    if (!this.active) {
      return;
    }

    if (document.hidden || this.state !== "playing" || !this.analyser) {
      this.stop();
      return;
    }

    if (
      this.reducedMotion &&
      this.lastReducedFrame > 0 &&
      timestamp - this.lastReducedFrame < REDUCED_MOTION_INTERVAL_MS
    ) {
      this.rafId = requestAnimationFrame(this.loopBound);
      return;
    }

    this.lastReducedFrame = timestamp;
    this.readAnalyserData(timestamp);
    this.drawFrame(timestamp);

    this.rafId = requestAnimationFrame(this.loopBound);
  }

  readAnalyserData(timestamp) {
    if (!this.analyser || !this.frequencyData || !this.timeData) {
      return;
    }

    this.analyser.getByteFrequencyData(this.frequencyData);
    this.analyser.getByteTimeDomainData(this.timeData);

    if (
      timestamp - this.lastLevelUpdate >= LEVEL_INTERVAL_MS ||
      this.lastLevelUpdate === 0
    ) {
      this.onLevels(this.computeLevels());
      this.lastLevelUpdate = timestamp;
    }

    this.hasData = true;
  }

  computeLevels() {
    if (!this.frequencyData || !this.analyser) {
      return null;
    }

    const nyquist = this.analyser.context.sampleRate / 2;
    const binWidth = nyquist / this.frequencyData.length;
    const levels = {};

    for (const band of BANDS) {
      const start = Math.min(
        this.frequencyData.length - 1,
        Math.max(0, Math.floor(band.min / binWidth)),
      );
      const end = Math.max(
        start + 1,
        Math.min(this.frequencyData.length, Math.ceil(band.max / binWidth)),
      );
      let total = 0;

      for (let index = start; index < end; index += 1) {
        total += this.frequencyData[index];
      }

      levels[band.key] = total / (end - start) / 255;
    }

    return levels;
  }

  drawFrame(timestamp = performance.now()) {
    this.drawBackground();

    if (this.mode === "spectrum") {
      this.drawSpectrum(timestamp);
    } else {
      this.drawWaveform();
    }
  }

  renderSnapshot() {
    if (this.width < 1 || this.height < 1) {
      return;
    }

    this.drawFrame(performance.now());
  }

  drawBackground() {
    const { context, width, height, theme } = this;

    context.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    context.fillStyle = this.backgroundGradient ?? theme.wellBottom;
    context.fillRect(0, 0, width, height);

    context.save();
    context.strokeStyle = theme.gridMajor;
    context.lineWidth = 1;

    for (let index = 1; index < 4; index += 1) {
      const y = Math.round((height / 4) * index) + 0.5;

      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(width, y);
      context.stroke();
    }

    context.strokeStyle = theme.gridMinor;

    for (let index = 1; index < 6; index += 1) {
      const x = Math.round((width / 6) * index) + 0.5;

      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x, height);
      context.stroke();
    }

    context.restore();
  }

  drawSpectrum(timestamp = performance.now()) {
    const { context, width, height, theme } = this;

    if (width < 1 || height < 1) {
      return;
    }

    const compact = width < 520;
    const left = compact ? 12 : 18;
    const right = compact ? 12 : 18;
    const top = compact ? 28 : 34;
    const bottom = height - (compact ? 24 : 30);
    const plotWidth = Math.max(1, width - left - right);
    const plotHeight = Math.max(1, bottom - top);
    const count = Math.max(36, Math.min(92, Math.floor(plotWidth / (compact ? 6 : 9))));
    const gap = count > 72 ? 2 : 3;
    const barWidth = Math.max(1.5, (plotWidth - gap * (count - 1)) / count);
    const topRadius = Math.min(2, barWidth / 2);

    if (this.barValues.length !== count) {
      this.barValues = new Array(count).fill(0);
      this.peakValues = new Array(count).fill(0);
      this.peakHoldUntil = new Array(count).fill(0);
    }

    const nyquist = this.analyser?.context.sampleRate
      ? this.analyser.context.sampleRate / 2
      : 24000;
    const maximum = Math.min(nyquist, MAX_FREQUENCY);
    const binCount = this.frequencyData?.length ?? 1;
    const isFrozen = !this.active;
    const peakDecay = this.reducedMotion ? 0.012 : 0.009;

    context.save();

    for (let index = 0; index < count; index += 1) {
      const hzStart = MIN_FREQUENCY * Math.pow(maximum / MIN_FREQUENCY, index / count);
      const hzEnd = MIN_FREQUENCY * Math.pow(maximum / MIN_FREQUENCY, (index + 1) / count);
      const hzMid = Math.sqrt(hzStart * hzEnd);

      let target = 0;

      if (this.frequencyData && this.hasData) {
        const binStart = Math.max(0, Math.floor((hzStart / nyquist) * binCount));
        const binEnd = Math.min(
          binCount,
          Math.max(binStart + 1, Math.ceil((hzEnd / nyquist) * binCount)),
        );
        let total = 0;

        for (let bin = binStart; bin < binEnd; bin += 1) {
          total += this.frequencyData[bin];
        }

        target = total / (binEnd - binStart) / 255;
      }

      const previous = this.barValues[index] ?? 0;
      const value = isFrozen
        ? this.hasData
          ? Math.max(previous, target)
          : 0
        : previous +
          (target - previous) *
            (this.reducedMotion ? 0.22 : target > previous ? 0.58 : 0.18);

      this.barValues[index] = value;

      const visibleValue = Math.pow(Math.max(0, Math.min(1, value)), 0.84);
      const barHeight = Math.max(0, visibleValue * plotHeight);
      const x = left + index * (barWidth + gap);
      const y = bottom - barHeight;

      if (visibleValue >= this.peakValues[index]) {
        this.peakValues[index] = visibleValue;
        this.peakHoldUntil[index] = timestamp + PEAK_HOLD_DURATION_MS;
      } else if (!isFrozen && timestamp >= this.peakHoldUntil[index]) {
        this.peakValues[index] = Math.max(visibleValue, this.peakValues[index] - peakDecay);
      }

      if (barHeight > 0.5) {
        context.fillStyle =
          hzMid < 250
            ? this.lowBarGradient
            : hzMid < 2000
              ? this.midBarGradient
              : this.highBarGradient;
        context.beginPath();
        context.roundRect(x, y, barWidth, barHeight, [topRadius, topRadius, 0, 0]);
        context.fill();
      }

      const peakHeight = this.peakValues[index] * plotHeight;
      if (peakHeight > 2 && this.hasData) {
        const peakY = Math.max(top, Math.round(bottom - peakHeight) - 2);
        context.fillStyle = theme.peakCap;
        context.fillRect(x, peakY, barWidth, 2);
      }
    }

    context.restore();

    context.save();
    context.strokeStyle = theme.axisLine;
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(left, bottom + 0.5);
    context.lineTo(width - right, bottom + 0.5);
    context.stroke();

    context.fillStyle = theme.labelText;
    context.font = `${compact ? 10 : 11}px "Cascadia Mono", Consolas, monospace`;
    context.textBaseline = "top";

    const labels = [
      { hz: 50, text: "50" },
      { hz: 250, text: "250" },
      { hz: 1000, text: "1k" },
      { hz: 4000, text: "4k" },
      { hz: 12000, text: "12k" },
    ];

    for (const label of labels) {
      if (label.hz >= maximum) {
        continue;
      }

      const ratio = Math.log(label.hz / MIN_FREQUENCY) / Math.log(maximum / MIN_FREQUENCY);
      const x = left + ratio * plotWidth;

      context.textAlign = "center";
      context.fillText(label.text, x, bottom + 7);
    }

    context.textAlign = "left";
    context.fillText("Hz", left, 11);
    context.restore();
  }

  drawWaveform() {
    const { context, width, height, theme } = this;

    if (width < 1 || height < 1) {
      return;
    }

    const compact = width < 520;
    const left = compact ? 12 : 18;
    const right = compact ? 12 : 18;
    const top = compact ? 28 : 34;
    const bottom = height - (compact ? 24 : 30);
    const labelGutter = compact ? 22 : 26;
    const waveLeft = left + labelGutter;
    const plotWidth = Math.max(1, width - waveLeft - right);
    const plotHeight = Math.max(1, bottom - top);
    const center = top + plotHeight / 2;
    const amplitude = plotHeight * 0.45;

    context.save();
    context.strokeStyle = theme.axisLine;
    context.lineWidth = 1;
    context.setLineDash([4, 6]);
    context.beginPath();
    context.moveTo(waveLeft, center + 0.5);
    context.lineTo(width - right, center + 0.5);
    context.stroke();
    context.restore();

    context.save();
    context.fillStyle = theme.labelText;
    context.font = `${compact ? 10 : 11}px "Cascadia Mono", Consolas, monospace`;
    context.textAlign = "left";
    context.textBaseline = "middle";
    context.fillText("+1", left, top + 6);
    context.fillText("0", left, center);
    context.fillText("−1", left, bottom - 6);
    context.restore();

    if (!this.timeData || !this.hasData) {
      return;
    }

    const triggerIndex = findZeroCrossingTrigger(this.timeData);
    const windowLength = Math.max(1, this.timeData.length - triggerIndex);

    context.save();
    context.strokeStyle = this.waveGradient;
    context.lineWidth = compact ? 1.8 : 2.0;
    context.lineJoin = "round";
    context.lineCap = "round";
    context.shadowColor = "rgba(244, 239, 230, 0.16)";
    context.shadowBlur = this.reducedMotion ? 0 : 4;
    context.beginPath();

    const step = width > 760 ? 2 : 1;

    for (let x = 0; x <= plotWidth; x += step) {
      const ratio = x / plotWidth;
      const dataIndex = Math.min(
        this.timeData.length - 1,
        triggerIndex + Math.floor(ratio * (windowLength - 1)),
      );
      const sample = (this.timeData[dataIndex] - 128) / 128;
      const y = center + sample * amplitude;

      if (x === 0) {
        context.moveTo(waveLeft, y);
      } else {
        context.lineTo(waveLeft + x, y);
      }
    }

    context.stroke();
    context.restore();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();

    if (rect.width < 1 || rect.height < 1) {
      return;
    }

    this.theme = this.readThemeColors();

    const width = Math.max(1, Math.round(rect.width));
    const height = Math.max(1, Math.round(rect.height));
    const dpr = Math.min(Math.max(window.devicePixelRatio || 1, 1), 2);
    const backingWidth = Math.max(1, Math.round(width * dpr));
    const backingHeight = Math.max(1, Math.round(height * dpr));
    const sizeChanged =
      this.canvas.width !== backingWidth || this.canvas.height !== backingHeight;

    if (sizeChanged) {
      this.canvas.width = backingWidth;
      this.canvas.height = backingHeight;
    }

    this.width = width;
    this.height = height;
    this.dpr = dpr;
    this.context.setTransform(dpr, 0, 0, dpr, 0, 0);

    const { theme } = this;

    this.backgroundGradient = this.context.createLinearGradient(0, 0, 0, height);
    this.backgroundGradient.addColorStop(0, theme.wellTop);
    this.backgroundGradient.addColorStop(1, theme.wellBottom);

    this.lowBarGradient = this.context.createLinearGradient(0, height * 0.14, 0, height * 0.88);
    this.lowBarGradient.addColorStop(0, theme.bandLow);
    this.lowBarGradient.addColorStop(0.55, "#d8d2c6");
    this.lowBarGradient.addColorStop(1, "rgba(240, 235, 225, 0.32)");

    this.midBarGradient = this.context.createLinearGradient(0, height * 0.14, 0, height * 0.88);
    this.midBarGradient.addColorStop(0, "#f2bf76");
    this.midBarGradient.addColorStop(0.55, theme.bandMid);
    this.midBarGradient.addColorStop(1, "rgba(229, 164, 76, 0.32)");

    this.highBarGradient = this.context.createLinearGradient(0, height * 0.14, 0, height * 0.88);
    this.highBarGradient.addColorStop(0, "#f57c56");
    this.highBarGradient.addColorStop(0.55, theme.bandHigh);
    this.highBarGradient.addColorStop(1, "rgba(235, 84, 40, 0.32)");

    this.waveGradient = this.context.createLinearGradient(0, 0, width, 0);
    this.waveGradient.addColorStop(0, theme.waveLine);
    this.waveGradient.addColorStop(0.6, theme.bandMid);
    this.waveGradient.addColorStop(1, theme.bandHigh);

    if (!this.active) {
      this.renderSnapshot();
    }
  }

  scheduleResize() {
    if (this.resizeFrame !== null) {
      return;
    }

    this.resizeFrame = requestAnimationFrame(() => {
      this.resizeFrame = null;
      this.resize();
    });
  }

  handleResize() {
    this.scheduleResize();
  }

  handleVisibility() {
    if (document.hidden) {
      this.stop();
      return;
    }

    if (this.state === "playing" && this.analyser) {
      this.start();
    }
  }

  destroy() {
    this.stop();

    if (this.resizeFrame !== null) {
      cancelAnimationFrame(this.resizeFrame);
      this.resizeFrame = null;
    }

    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }

    window.removeEventListener("resize", this.handleResize);
    window.removeEventListener("orientationchange", this.handleResize);
    document.removeEventListener("visibilitychange", this.handleVisibility);
  }
}

function findZeroCrossingTrigger(timeData) {
  const searchLimit = Math.floor(timeData.length * 0.5);

  for (let index = 1; index < searchLimit; index += 1) {
    if (timeData[index - 1] < 128 && timeData[index] >= 128) {
      return index;
    }
  }

  return 0;
}
