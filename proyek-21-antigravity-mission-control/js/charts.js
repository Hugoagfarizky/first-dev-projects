/**
 * High-DPI Canvas renderers for:
 * 1) OscilloscopeChart: real-time Tokens/s and Tunnel RTT dual-trace oscilloscope.
 * 2) RadarTopologyCanvas: 4-node orbital signal relay & animated packet bursts.
 */

const REDUCED_MOTION_QUERY = window.matchMedia("(prefers-reduced-motion: reduce)");

function fitCanvas(canvas) {
  const rect = canvas.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return null;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const targetW = Math.round(rect.width * dpr);
  const targetH = Math.round(rect.height * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, width: rect.width, height: rect.height };
}

export class OscilloscopeChart {
  constructor(canvas, readoutEl) {
    this.canvas = canvas;
    this.readoutEl = readoutEl;
    this.maxSamples = 180;
    this.windowSize = 60;
    this.samples = [];
    this.hoverIndex = null;
    this.needsDraw = true;

    this.#seedInitialSamples();
    this.#bindEvents();

    this.resizeObserver = new ResizeObserver(() => {
      this.needsDraw = true;
      this.draw(performance.now());
    });
    this.resizeObserver.observe(this.canvas);
  }

  #seedInitialSamples() {
    const now = Date.now();
    for (let i = this.maxSamples - 1; i >= 0; i -= 1) {
      const wave = Math.sin(i * 0.24) * 18 + Math.cos(i * 0.11) * 11;
      const tps = Math.max(25, Math.round((138 + wave + (Math.random() - 0.5) * 12) * 10) / 10);
      const rtt = Math.max(11, Math.round(19 + Math.sin(i * 0.19) * 3 + (Math.random() - 0.5) * 3));
      this.samples.push({ tps, rtt, ts: now - i * 1000 });
    }
  }

  #bindEvents() {
    this.canvas.addEventListener("pointermove", (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const padLeft = 42;
      const padRight = 14;
      const plotW = Math.max(1, rect.width - padLeft - padRight);
      const relX = Math.min(Math.max(e.clientX - rect.left - padLeft, 0), plotW);
      const visibleCount = Math.min(this.windowSize, this.samples.length);
      if (visibleCount < 2) return;
      this.hoverIndex = Math.round((relX / plotW) * (visibleCount - 1));
      this.needsDraw = true;
    });

    this.canvas.addEventListener("pointerleave", () => {
      this.hoverIndex = null;
      if (this.readoutEl) this.readoutEl.hidden = true;
      this.needsDraw = true;
    });
  }

  setWindow(seconds) {
    this.windowSize = seconds;
    this.hoverIndex = null;
    if (this.readoutEl) this.readoutEl.hidden = true;
    this.needsDraw = true;
  }

  pushSample(tps, rtt) {
    this.samples.push({ tps, rtt, ts: Date.now() });
    if (this.samples.length > this.maxSamples) {
      this.samples.shift();
    }
    this.needsDraw = true;
  }

  draw(nowMs) {
    const fit = fitCanvas(this.canvas);
    if (!fit) return;
    const { ctx, width, height } = fit;

    const padTop = 18;
    const padBottom = 26;
    const padLeft = 42;
    const padRight = 16;
    const plotW = Math.max(10, width - padLeft - padRight);
    const plotH = Math.max(10, height - padTop - padBottom);

    ctx.clearRect(0, 0, width, height);

    // Grid lines & Y-axis labels
    const maxTps = 280;
    const maxRtt = 70;
    const rows = 4;

    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.textBaseline = "middle";

    for (let r = 0; r <= rows; r += 1) {
      const y = padTop + (plotH * r) / rows;
      ctx.strokeStyle = r === rows ? "rgba(148, 163, 184, 0.25)" : "rgba(148, 163, 184, 0.1)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(padLeft + plotW, y);
      ctx.stroke();

      const labelVal = Math.round(maxTps - (maxTps * r) / rows);
      ctx.fillStyle = "#64748b";
      ctx.textAlign = "right";
      ctx.fillText(String(labelVal), padLeft - 7, y);
    }

    const cols = 6;
    for (let c = 0; c <= cols; c += 1) {
      const x = padLeft + (plotW * c) / cols;
      ctx.strokeStyle = "rgba(148, 163, 184, 0.08)";
      ctx.beginPath();
      ctx.moveTo(x, padTop);
      ctx.lineTo(x, padTop + plotH);
      ctx.stroke();

      const secOffset = Math.round(((cols - c) / cols) * this.windowSize);
      ctx.fillStyle = "#64748b";
      ctx.textAlign = c === cols ? "right" : "center";
      ctx.fillText(secOffset === 0 ? "NOW" : `-${secOffset}s`, x, height - 10);
    }

    const slice = this.samples.slice(-this.windowSize);
    if (slice.length < 2) return;

    const getX = (i) => padLeft + (i / (slice.length - 1)) * plotW;
    const getTpsY = (v) => padTop + plotH - Math.min(1, Math.max(0, v / maxTps)) * plotH;
    const getRttY = (v) => padTop + plotH - Math.min(1, Math.max(0, v / maxRtt)) * plotH;

    // Area gradient under Tokens/s
    const grad = ctx.createLinearGradient(0, padTop, 0, padTop + plotH);
    grad.addColorStop(0, "rgba(34, 211, 238, 0.28)");
    grad.addColorStop(1, "rgba(34, 211, 238, 0.01)");

    ctx.beginPath();
    ctx.moveTo(getX(0), padTop + plotH);
    slice.forEach((pt, i) => ctx.lineTo(getX(i), getTpsY(pt.tps)));
    ctx.lineTo(getX(slice.length - 1), padTop + plotH);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Primary trace: Tokens/s (cyan)
    ctx.beginPath();
    slice.forEach((pt, i) => {
      const x = getX(i);
      const y = getTpsY(pt.tps);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = "#22d3ee";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Secondary trace: Tunnel RTT (emerald)
    ctx.beginPath();
    slice.forEach((pt, i) => {
      const x = getX(i);
      const y = getRttY(pt.rtt);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = "#34d399";
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 3]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Pulsing head markers
    const last = slice[slice.length - 1];
    const headX = getX(slice.length - 1);
    const headTpsY = getTpsY(last.tps);
    const headRttY = getRttY(last.rtt);
    const pulse = REDUCED_MOTION_QUERY.matches ? 4 : 3.5 + Math.sin(nowMs * 0.006) * 1.4;

    ctx.fillStyle = "rgba(34, 211, 238, 0.28)";
    ctx.beginPath();
    ctx.arc(headX, headTpsY, pulse + 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#22d3ee";
    ctx.beginPath();
    ctx.arc(headX, headTpsY, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#34d399";
    ctx.beginPath();
    ctx.arc(headX, headRttY, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Interactive crosshair & readout
    if (this.hoverIndex !== null && slice[this.hoverIndex]) {
      const pt = slice[this.hoverIndex];
      const hx = getX(this.hoverIndex);
      const hy = getTpsY(pt.tps);

      ctx.strokeStyle = "rgba(226, 232, 240, 0.35)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(hx, padTop);
      ctx.lineTo(hx, padTop + plotH);
      ctx.stroke();

      ctx.fillStyle = "#f8fafc";
      ctx.beginPath();
      ctx.arc(hx, hy, 4, 0, Math.PI * 2);
      ctx.fill();

      if (this.readoutEl) {
        const timeStr = new Date(pt.ts).toLocaleTimeString("id-ID", {
          hour12: false,
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        });
        this.readoutEl.textContent = `${timeStr} · ${pt.tps.toFixed(1)} tok/s · ${pt.rtt} ms RTT`;
        this.readoutEl.hidden = false;
      }
    }
  }
}

export class RadarTopologyCanvas {
  constructor(canvas) {
    this.canvas = canvas;
    this.sweepAngle = 0;
    this.packets = [];
    this.paused = false;

    this.nodes = [
      { id: "iphone", label: "IPHONE PWA", angle: -Math.PI * 0.75, radiusFactor: 0.72, color: "#22d3ee" },
      { id: "relay", label: "SGP1 RELAY", angle: -Math.PI * 0.25, radiusFactor: 0.72, color: "#34d399" },
      { id: "gemini", label: "GEMINI 4", angle: Math.PI * 0.25, radiusFactor: 0.72, color: "#a78bfa" },
      { id: "host", label: "WIN11 HOST", angle: Math.PI * 0.75, radiusFactor: 0.72, color: "#f59e0b" },
    ];

    this.resizeObserver = new ResizeObserver(() => this.draw(0));
    this.resizeObserver.observe(this.canvas);
  }

  setPaused(paused) {
    this.paused = paused;
  }

  /** Spawn animated packet pulses traversing the 4-node remote loop. */
  triggerBurst(count = 5) {
    const routes = [
      [0, 1],
      [1, 3],
      [3, 2],
      [2, 1],
      [1, 0],
    ];
    for (let i = 0; i < count; i += 1) {
      const route = routes[i % routes.length];
      this.packets.push({
        from: route[0],
        to: route[1],
        progress: -i * 0.14,
        speed: 0.016 + Math.random() * 0.008,
        color: i % 2 === 0 ? "#22d3ee" : "#34d399",
      });
    }
    if (this.packets.length > 28) {
      this.packets.splice(0, this.packets.length - 28);
    }
  }

  draw(deltaMs) {
    const fit = fitCanvas(this.canvas);
    if (!fit) return;
    const { ctx, width, height } = fit;

    const cx = width / 2;
    const cy = height / 2;
    const maxR = Math.max(48, Math.min(width, height) * 0.42);

    if (!this.paused && !REDUCED_MOTION_QUERY.matches) {
      this.sweepAngle = (this.sweepAngle + (deltaMs || 16) * 0.0012) % (Math.PI * 2);
      if (Math.random() < 0.035 && this.packets.length < 10) {
        this.triggerBurst(1);
      }
    }

    ctx.clearRect(0, 0, width, height);

    // Concentric radar rings
    [0.34, 0.68, 1].forEach((scale, idx) => {
      ctx.strokeStyle = idx === 2 ? "rgba(34, 211, 238, 0.24)" : "rgba(148, 163, 184, 0.13)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, maxR * scale, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Crosshair axes
    ctx.strokeStyle = "rgba(148, 163, 184, 0.1)";
    ctx.beginPath();
    ctx.moveTo(cx - maxR, cy);
    ctx.lineTo(cx + maxR, cy);
    ctx.moveTo(cx, cy - maxR);
    ctx.lineTo(cx, cy + maxR);
    ctx.stroke();

    // Rotating radar sweep sector
    if (!REDUCED_MOTION_QUERY.matches) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(this.sweepAngle);
      const sweepGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, maxR);
      sweepGrad.addColorStop(0, "rgba(34, 211, 238, 0.02)");
      sweepGrad.addColorStop(1, "rgba(34, 211, 238, 0.2)");
      ctx.fillStyle = sweepGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, maxR, -0.45, 0);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "rgba(34, 211, 238, 0.55)";
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(maxR, 0);
      ctx.stroke();
      ctx.restore();
    }

    // Compute node coordinates
    const coords = this.nodes.map((node) => ({
      ...node,
      x: cx + Math.cos(node.angle) * maxR * node.radiusFactor,
      y: cy + Math.sin(node.angle) * maxR * node.radiusFactor,
    }));

    // Link lines (ring + hub spokes)
    ctx.strokeStyle = "rgba(52, 211, 153, 0.24)";
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    for (let i = 0; i < coords.length; i += 1) {
      const next = coords[(i + 1) % coords.length];
      ctx.beginPath();
      ctx.moveTo(coords[i].x, coords[i].y);
      ctx.lineTo(next.x, next.y);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(coords[i].x, coords[i].y);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Update & render moving packets
    for (let i = this.packets.length - 1; i >= 0; i -= 1) {
      const pkt = this.packets[i];
      if (!this.paused && !REDUCED_MOTION_QUERY.matches) {
        pkt.progress += pkt.speed;
      }
      if (pkt.progress >= 1) {
        this.packets.splice(i, 1);
        continue;
      }
      if (pkt.progress < 0) continue;

      const a = coords[pkt.from];
      const b = coords[pkt.to];
      const px = a.x + (b.x - a.x) * pkt.progress;
      const py = a.y + (b.y - a.y) * pkt.progress;

      ctx.fillStyle = pkt.color;
      ctx.beginPath();
      ctx.arc(px, py, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Center E2E hub
    ctx.fillStyle = "#0c1118";
    ctx.strokeStyle = "#22d3ee";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Node markers and labels
    ctx.font = '600 9.5px "JetBrains Mono", monospace';
    ctx.textBaseline = "middle";

    coords.forEach((node) => {
      ctx.fillStyle = "#0c1118";
      ctx.strokeStyle = node.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(node.x, node.y, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const labelY = node.y < cy ? node.y - 14 : node.y + 14;
      ctx.fillStyle = "#e6edf7";
      ctx.textAlign = "center";
      ctx.fillText(node.label, node.x, labelY);
    });
  }
}
