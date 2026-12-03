/**
 * High-DPI Canvas renderers adapted for Modern Light & Executive Dark themes:
 * 1) OscilloscopeChart: smooth dual-trace Tokens/s & Tunnel RTT chart.
 * 2) RadarTopologyCanvas: 4-node edge relay mesh with curved packet paths.
 */

const REDUCED_MOTION_QUERY = window.matchMedia("(prefers-reduced-motion: reduce)");

function getChartPalette() {
  const isDark = document.documentElement.dataset.theme === "dark";
  if (isDark) {
    return {
      isDark: true,
      grid: "rgba(255, 255, 255, 0.06)",
      axisLine: "rgba(255, 255, 255, 0.14)",
      label: "#71717a",
      primary: "#3b82f6",
      primaryGlow: "rgba(59, 130, 246, 0.25)",
      primaryFade: "rgba(59, 130, 246, 0.01)",
      secondary: "#10b981",
      crosshair: "rgba(255, 255, 255, 0.28)",
      dotCenter: "#fafafa",
      ring: "rgba(255, 255, 255, 0.08)",
      ringOuter: "rgba(59, 130, 246, 0.25)",
      link: "rgba(161, 161, 170, 0.24)",
      hubBg: "#18181b",
      hubStroke: "#3b82f6",
      hubText: "#fafafa",
      pillBg: "#18181b",
      pillBorder: "rgba(255, 255, 255, 0.14)",
      pillText: "#fafafa",
    };
  }
  return {
    isDark: false,
    grid: "rgba(15, 23, 42, 0.06)",
    axisLine: "rgba(15, 23, 42, 0.14)",
    label: "#64748b",
    primary: "#2563eb",
    primaryGlow: "rgba(37, 99, 235, 0.18)",
    primaryFade: "rgba(37, 99, 235, 0.01)",
    secondary: "#059669",
    crosshair: "rgba(15, 23, 42, 0.25)",
    dotCenter: "#0f172a",
    ring: "rgba(15, 23, 42, 0.07)",
    ringOuter: "rgba(37, 99, 235, 0.18)",
    link: "rgba(100, 116, 139, 0.24)",
    hubBg: "#ffffff",
    hubStroke: "#2563eb",
    hubText: "#0f172a",
    pillBg: "#ffffff",
    pillBorder: "#cbd5e1",
    pillText: "#0f172a",
  };
}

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

function traceSmoothCurve(ctx, points) {
  if (points.length === 0) return;
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length - 1; i += 1) {
    const midX = (points[i].x + points[i + 1].x) / 2;
    const midY = (points[i].y + points[i + 1].y) / 2;
    ctx.quadraticCurveTo(points[i].x, points[i].y, midX, midY);
  }
  const last = points[points.length - 1];
  ctx.lineTo(last.x, last.y);
}

export class OscilloscopeChart {
  constructor(canvas, readoutEl) {
    this.canvas = canvas;
    this.readoutEl = readoutEl;
    this.maxSamples = 180;
    this.windowSize = 60;
    this.samples = [];
    this.hoverIndex = null;

    this.#seedInitialSamples();
    this.#bindEvents();

    this.resizeObserver = new ResizeObserver(() => {
      this.draw(performance.now());
    });
    this.resizeObserver.observe(this.canvas);
  }

  #seedInitialSamples() {
    const now = Date.now();
    for (let i = this.maxSamples - 1; i >= 0; i -= 1) {
      const wave = Math.sin(i * 0.24) * 18 + Math.cos(i * 0.11) * 11;
      const tps = Math.max(25, Math.round((138 + wave + (Math.random() - 0.5) * 10) * 10) / 10);
      const rtt = Math.max(11, Math.round(19 + Math.sin(i * 0.19) * 3 + (Math.random() - 0.5) * 2.5));
      this.samples.push({ tps, rtt, ts: now - i * 1000 });
    }
  }

  #bindEvents() {
    this.canvas.addEventListener("pointermove", (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const padLeft = 44;
      const padRight = 16;
      const plotW = Math.max(1, rect.width - padLeft - padRight);
      const relX = Math.min(Math.max(e.clientX - rect.left - padLeft, 0), plotW);
      const visibleCount = Math.min(this.windowSize, this.samples.length);
      if (visibleCount < 2) return;
      this.hoverIndex = Math.round((relX / plotW) * (visibleCount - 1));
    });

    this.canvas.addEventListener("pointerleave", () => {
      this.hoverIndex = null;
      if (this.readoutEl) this.readoutEl.hidden = true;
    });
  }

  setWindow(seconds) {
    this.windowSize = seconds;
    this.hoverIndex = null;
    if (this.readoutEl) this.readoutEl.hidden = true;
  }

  pushSample(tps, rtt) {
    this.samples.push({ tps, rtt, ts: Date.now() });
    if (this.samples.length > this.maxSamples) {
      this.samples.shift();
    }
  }

  getSummary() {
    const slice = this.samples.slice(-this.windowSize);
    if (slice.length === 0) return { peakTps: 0, avgRtt: 0 };
    let peakTps = 0;
    let sumRtt = 0;
    for (const pt of slice) {
      if (pt.tps > peakTps) peakTps = pt.tps;
      sumRtt += pt.rtt;
    }
    return {
      peakTps,
      avgRtt: Math.round(sumRtt / slice.length),
    };
  }

  draw(nowMs) {
    const fit = fitCanvas(this.canvas);
    if (!fit) return;
    const { ctx, width, height } = fit;
    const pal = getChartPalette();

    const padTop = 20;
    const padBottom = 28;
    const padLeft = 44;
    const padRight = 16;
    const plotW = Math.max(10, width - padLeft - padRight);
    const plotH = Math.max(10, height - padTop - padBottom);

    ctx.clearRect(0, 0, width, height);

    const maxTps = 280;
    const maxRtt = 70;
    const rows = 4;

    ctx.font = '500 10.5px "JetBrains Mono", monospace';
    ctx.textBaseline = "middle";

    for (let r = 0; r <= rows; r += 1) {
      const y = padTop + (plotH * r) / rows;
      ctx.strokeStyle = r === rows ? pal.axisLine : pal.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(padLeft + plotW, y);
      ctx.stroke();

      const labelVal = Math.round(maxTps - (maxTps * r) / rows);
      ctx.fillStyle = pal.label;
      ctx.textAlign = "right";
      ctx.fillText(String(labelVal), padLeft - 8, y);
    }

    const cols = 6;
    for (let c = 0; c <= cols; c += 1) {
      const x = padLeft + (plotW * c) / cols;
      ctx.strokeStyle = pal.grid;
      ctx.beginPath();
      ctx.moveTo(x, padTop);
      ctx.lineTo(x, padTop + plotH);
      ctx.stroke();

      const secOffset = Math.round(((cols - c) / cols) * this.windowSize);
      ctx.fillStyle = pal.label;
      ctx.textAlign = c === cols ? "right" : "center";
      ctx.fillText(secOffset === 0 ? "Now" : `-${secOffset}s`, x, height - 11);
    }

    const slice = this.samples.slice(-this.windowSize);
    if (slice.length < 2) return;

    const getX = (i) => padLeft + (i / (slice.length - 1)) * plotW;
    const getTpsY = (v) => padTop + plotH - Math.min(1, Math.max(0, v / maxTps)) * plotH;
    const getRttY = (v) => padTop + plotH - Math.min(1, Math.max(0, v / maxRtt)) * plotH;

    const tpsPoints = slice.map((pt, i) => ({ x: getX(i), y: getTpsY(pt.tps) }));
    const rttPoints = slice.map((pt, i) => ({ x: getX(i), y: getRttY(pt.rtt) }));

    // Soft gradient fill under primary trace
    const grad = ctx.createLinearGradient(0, padTop, 0, padTop + plotH);
    grad.addColorStop(0, pal.primaryGlow);
    grad.addColorStop(1, pal.primaryFade);

    ctx.beginPath();
    ctx.moveTo(tpsPoints[0].x, padTop + plotH);
    ctx.lineTo(tpsPoints[0].x, tpsPoints[0].y);
    for (let i = 1; i < tpsPoints.length - 1; i += 1) {
      const midX = (tpsPoints[i].x + tpsPoints[i + 1].x) / 2;
      const midY = (tpsPoints[i].y + tpsPoints[i + 1].y) / 2;
      ctx.quadraticCurveTo(tpsPoints[i].x, tpsPoints[i].y, midX, midY);
    }
    const lastTpsPt = tpsPoints[tpsPoints.length - 1];
    ctx.lineTo(lastTpsPt.x, lastTpsPt.y);
    ctx.lineTo(lastTpsPt.x, padTop + plotH);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Primary smooth line (Tokens/s)
    ctx.beginPath();
    traceSmoothCurve(ctx, tpsPoints);
    ctx.strokeStyle = pal.primary;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Secondary smooth line (Tunnel RTT)
    ctx.beginPath();
    traceSmoothCurve(ctx, rttPoints);
    ctx.strokeStyle = pal.secondary;
    ctx.lineWidth = 1.65;
    ctx.setLineDash([5, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Active head markers
    const headX = lastTpsPt.x;
    const headTpsY = lastTpsPt.y;
    const headRttY = rttPoints[rttPoints.length - 1].y;
    const pulse = REDUCED_MOTION_QUERY.matches ? 5 : 4.5 + Math.sin(nowMs * 0.0055) * 1.5;

    ctx.fillStyle = pal.primaryGlow;
    ctx.beginPath();
    ctx.arc(headX, headTpsY, pulse + 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = pal.primary;
    ctx.beginPath();
    ctx.arc(headX, headTpsY, 3.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = pal.secondary;
    ctx.beginPath();
    ctx.arc(headX, headRttY, 3, 0, Math.PI * 2);
    ctx.fill();

    // Interactive crosshair & tooltip
    if (this.hoverIndex !== null && slice[this.hoverIndex]) {
      const pt = slice[this.hoverIndex];
      const hx = getX(this.hoverIndex);
      const hy = getTpsY(pt.tps);

      ctx.strokeStyle = pal.crosshair;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(hx, padTop);
      ctx.lineTo(hx, padTop + plotH);
      ctx.stroke();

      ctx.fillStyle = pal.dotCenter;
      ctx.beginPath();
      ctx.arc(hx, hy, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = pal.primary;
      ctx.lineWidth = 1.8;
      ctx.stroke();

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
    this.burstFlash = 0;

    this.nodes = [
      { id: "iphone", label: "iPhone PWA", angle: -Math.PI * 0.76, radiusFactor: 0.73, color: "#2563eb" },
      { id: "relay", label: "SGP1 Edge", angle: -Math.PI * 0.24, radiusFactor: 0.73, color: "#059669" },
      { id: "gemini", label: "Gemini 4", angle: Math.PI * 0.24, radiusFactor: 0.73, color: "#6366f1" },
      { id: "host", label: "WIN11 Host", angle: Math.PI * 0.76, radiusFactor: 0.73, color: "#d97706" },
    ];

    this.resizeObserver = new ResizeObserver(() => this.draw(0));
    this.resizeObserver.observe(this.canvas);
  }

  setPaused(paused) {
    this.paused = paused;
  }

  triggerBurst(count = 5) {
    this.burstFlash = 1;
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
        speed: 0.017 + Math.random() * 0.008,
        color: i % 2 === 0 ? "#2563eb" : "#059669",
      });
    }
    if (this.packets.length > 26) {
      this.packets.splice(0, this.packets.length - 26);
    }
  }

  draw(deltaMs) {
    const fit = fitCanvas(this.canvas);
    if (!fit) return;
    const { ctx, width, height } = fit;
    const pal = getChartPalette();

    const cx = width / 2;
    const cy = height / 2;
    const maxR = Math.max(52, Math.min(width, height) * 0.41);

    if (!this.paused && !REDUCED_MOTION_QUERY.matches) {
      this.sweepAngle = (this.sweepAngle + (deltaMs || 16) * 0.0009) % (Math.PI * 2);
      if (this.burstFlash > 0) this.burstFlash = Math.max(0, this.burstFlash - 0.025);
      if (Math.random() < 0.032 && this.packets.length < 8) {
        this.triggerBurst(1);
      }
    }

    ctx.clearRect(0, 0, width, height);

    // Subtle orbital rings
    [0.36, 0.68, 1].forEach((scale, idx) => {
      ctx.strokeStyle = idx === 2 ? pal.ringOuter : pal.ring;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, maxR * scale, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Subtle radar pulse arc
    if (!REDUCED_MOTION_QUERY.matches) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(this.sweepAngle);
      const sweepGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, maxR);
      sweepGrad.addColorStop(0, "rgba(37, 99, 235, 0.0)");
      sweepGrad.addColorStop(1, pal.isDark ? "rgba(59, 130, 246, 0.14)" : "rgba(37, 99, 235, 0.09)");
      ctx.fillStyle = sweepGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, maxR, -0.5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    const coords = this.nodes.map((node) => ({
      ...node,
      x: cx + Math.cos(node.angle) * maxR * node.radiusFactor,
      y: cy + Math.sin(node.angle) * maxR * node.radiusFactor,
    }));

    // Curved mesh links through center
    const getControlPoint = (a, b) => ({
      x: (a.x + b.x) / 2 + (cx - (a.x + b.x) / 2) * 0.35,
      y: (a.y + b.y) / 2 + (cy - (a.y + b.y) / 2) * 0.35,
    });

    ctx.strokeStyle = pal.link;
    ctx.lineWidth = 1.2;
    for (let i = 0; i < coords.length; i += 1) {
      const a = coords[i];
      const b = coords[(i + 1) % coords.length];
      const cp = getControlPoint(a, b);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(cp.x, cp.y, b.x, b.y);
      ctx.stroke();

      ctx.beginPath();
      ctx.setLineDash([3, 3]);
      ctx.moveTo(cx, cy);
      ctx.lineTo(a.x, a.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Animated packets along quadratic curves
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
      const cp = getControlPoint(a, b);
      const t = pkt.progress;
      const omt = 1 - t;
      const px = omt * omt * a.x + 2 * omt * t * cp.x + t * t * b.x;
      const py = omt * omt * a.y + 2 * omt * t * cp.y + t * t * b.y;

      ctx.fillStyle = pal.isDark && pkt.color === "#2563eb" ? "#60a5fa" : pkt.color;
      ctx.beginPath();
      ctx.arc(px, py, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Center E2E hub
    if (this.burstFlash > 0) {
      ctx.strokeStyle = `rgba(37, 99, 235, ${this.burstFlash * 0.45})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 14 + (1 - this.burstFlash) * 14, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = pal.hubBg;
    ctx.strokeStyle = pal.hubStroke;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cx, cy, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.font = '600 8.5px "JetBrains Mono", monospace';
    ctx.fillStyle = pal.hubText;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("E2E", cx, cy + 0.5);

    // Node pills
    ctx.font = '600 10.5px "Plus Jakarta Sans", sans-serif';
    coords.forEach((node) => {
      const textW = ctx.measureText(node.label).width;
      const pillW = textW + 22;
      const pillH = 24;
      const pillX = node.x - pillW / 2;
      const pillY = node.y - pillH / 2;

      ctx.fillStyle = pal.pillBg;
      ctx.strokeStyle = pal.pillBorder;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(pillX, pillY, pillW, pillH, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = node.color;
      ctx.beginPath();
      ctx.arc(pillX + 10, node.y, 3.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = pal.pillText;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(node.label, pillX + 17, node.y + 0.5);
    });
  }
}
