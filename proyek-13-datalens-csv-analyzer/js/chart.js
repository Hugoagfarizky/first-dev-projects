import { formatDecimal, formatInteger } from "./data-analyzer.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const DEFAULT_COLORS = {
  grid: "#d6ded6",
  text: "#4a5a52",
  axis: "#7b8e83",
};

function readChartPalette() {
  if (typeof window === "undefined" || typeof getComputedStyle !== "function") {
    return DEFAULT_COLORS;
  }

  const styles = getComputedStyle(document.documentElement);
  return {
    grid: styles.getPropertyValue("--line").trim() || DEFAULT_COLORS.grid,
    text: styles.getPropertyValue("--muted").trim() || DEFAULT_COLORS.text,
    axis: styles.getPropertyValue("--line-strong").trim() || DEFAULT_COLORS.axis,
  };
}

function svgElement(name, attributes = {}) {
  const element = document.createElementNS(SVG_NS, name);

  for (const [key, value] of Object.entries(attributes)) {
    element.setAttribute(key, String(value));
  }

  return element;
}

function shortLabel(label, maxLength) {
  const text = String(label);
  return text.length > maxLength ? `${text.slice(0, Math.max(1, maxLength - 1))}…` : text;
}

function formatCompactCount(value, compact, slotWidth) {
  if (slotWidth < 56 && Math.abs(value) >= 1000) {
    return new Intl.NumberFormat("id-ID", {
      notation: "compact",
      maximumFractionDigits: compact ? 0 : 1,
    }).format(value);
  }

  return formatInteger(value);
}

export function computeBarShare(value, total) {
  if (!Number.isFinite(value) || !Number.isFinite(total) || total <= 0) {
    return 0;
  }

  return (value / total) * 100;
}

function niceStep(value) {
  if (!Number.isFinite(value) || value <= 0) {
    return 1;
  }

  const exponent = Math.floor(Math.log10(value));
  const magnitude = 10 ** exponent;
  const fraction = value / magnitude;

  let niceFraction = 1;
  if (fraction > 5) {
    niceFraction = 10;
  } else if (fraction > 2) {
    niceFraction = 5;
  } else if (fraction > 1) {
    niceFraction = 2;
  }

  return Math.max(1, niceFraction * magnitude);
}

function chartGeometry(svg) {
  const containerWidth = svg.parentElement?.getBoundingClientRect().width ?? 720;
  const width = Math.max(280, Math.floor(containerWidth || 720));
  const compact = width < 560;

  return {
    width,
    height: compact ? 356 : 390,
    compact,
    margin: {
      top: 32,
      right: compact ? 12 : 22,
      bottom: compact ? 110 : 94,
      left: compact ? 48 : 62,
    },
  };
}

function appendTitle(svg, model) {
  const title = svgElement("title");
  title.textContent = model.title;

  const description = svgElement("desc");
  description.textContent = `${model.subtitle} ${model.labels
    .map((label, index) => `${label}: ${formatInteger(model.values[index] ?? 0)} baris`)
    .join("; ")}.`;

  svg.append(title, description);
}

function appendGrid(svg, plot, topValue, tickCount, palette, compact) {
  const group = svgElement("g", { "aria-hidden": "true" });

  for (let tick = 0; tick <= tickCount; tick += 1) {
    const value = (topValue / tickCount) * tick;
    const y = plot.bottom - (value / topValue) * plot.height;

    group.append(
      svgElement("line", {
        x1: plot.left,
        x2: plot.right,
        y1: y,
        y2: y,
        stroke: palette.grid,
        "stroke-width": tick === 0 ? 1.4 : 1,
      }),
    );

    const label = svgElement("text", {
      x: plot.left - 8,
      y: y + 4,
      "text-anchor": "end",
      fill: palette.text,
      "font-size": compact ? 11.5 : 12,
    });
    label.textContent = formatInteger(Math.round(value));
    group.append(label);
  }

  svg.append(group);
}

export function renderChart(svg, model, { onHighlight = null } = {}) {
  if (!model || model.labels.length === 0 || model.values.length === 0) {
    svg.replaceChildren();
    svg.setAttribute("aria-hidden", "true");
    if (typeof onHighlight === "function") {
      onHighlight(null);
    }
    return;
  }

  const palette = readChartPalette();
  const { width, height, compact, margin } = chartGeometry(svg);
  const plot = {
    left: margin.left,
    right: width - margin.right,
    top: margin.top,
    bottom: height - margin.bottom,
    width: width - margin.left - margin.right,
    height: height - margin.top - margin.bottom,
  };

  svg.replaceChildren();
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.setAttribute("role", "img");
  svg.setAttribute(
    "aria-label",
    `${model.title}. Grafik batang berisi ${model.labels.length} batang.`,
  );
  svg.removeAttribute("aria-hidden");
  svg.dataset.chartKind = model.kind;

  appendTitle(svg, model);

  const maximum = Math.max(1, ...model.values);
  const step = niceStep(maximum / 4);
  const topValue = Math.max(step, Math.ceil(maximum / step) * step);
  const tickCount = Math.max(1, Math.round(topValue / step));
  const plotHeight = plot.height;

  appendGrid(svg, plot, topValue, tickCount, palette, compact);

  const slotWidth = plot.width / model.values.length;
  const gap = Math.min(compact ? 6 : 12, slotWidth * 0.24);
  const barWidth = Math.max(8, slotWidth - gap);
  const barGroup = svgElement("g");
  const rotateLabels = compact || model.labels.some((label) => String(label).length > 10);
  const labelLimit = compact ? 14 : 18;
  let activeRect = null;

  const setActiveBar = (rect, payload) => {
    if (activeRect && activeRect !== rect) {
      activeRect.classList.remove("is-active");
    }
    activeRect = rect;
    if (rect) {
      rect.classList.add("is-active");
    }
    if (typeof onHighlight === "function") {
      onHighlight(payload);
    }
  };

  model.values.forEach((value, index) => {
    const labelText = String(model.labels[index]);
    const barHeight = (value / topValue) * plotHeight;
    const x = plot.left + slotWidth * index + gap / 2;
    const y = plot.bottom - barHeight;
    const share = computeBarShare(value, model.total);
    const payload = {
      index,
      label: labelText,
      value,
      total: model.total,
      percentage: share,
    };

    const rect = svgElement("rect", {
      class: "chart-bar",
      x,
      y,
      width: barWidth,
      height: Math.max(value > 0 ? 3 : 0, barHeight),
      rx: Math.min(4, barWidth / 4),
      tabindex: 0,
      role: "img",
      "aria-label": `${labelText}: ${formatInteger(value)} baris (${formatDecimal(share, 1)}%)`,
    });
    rect.dataset.label = labelText;
    rect.dataset.value = String(value);

    const tooltip = svgElement("title");
    tooltip.textContent = `${labelText}: ${formatInteger(value)} baris (${formatDecimal(share, 1)}%)`;
    rect.append(tooltip);

    rect.addEventListener("pointerenter", () => setActiveBar(rect, payload));
    rect.addEventListener("focus", () => setActiveBar(rect, payload));
    rect.addEventListener("click", () => setActiveBar(rect, payload));
    rect.addEventListener("pointerleave", () => {
      if (document.activeElement !== rect) {
        setActiveBar(null, null);
      }
    });
    rect.addEventListener("blur", () => {
      if (activeRect === rect) {
        setActiveBar(null, null);
      }
    });

    barGroup.append(rect);

    const valueLabel = svgElement("text", {
      x: x + barWidth / 2,
      y: Math.max(14, y - 8),
      "text-anchor": "middle",
      fill: palette.text,
      "font-size": compact ? 11.5 : 12,
      "font-weight": 700,
      "aria-hidden": "true",
    });
    valueLabel.textContent = formatCompactCount(value, compact, slotWidth);
    barGroup.append(valueLabel);

    const xLabel = svgElement("text", {
      x: x + barWidth / 2,
      y: plot.bottom + 18,
      "text-anchor": rotateLabels ? "end" : "middle",
      fill: palette.text,
      "font-size": compact ? 11.5 : 12,
      "aria-hidden": "true",
    });

    if (rotateLabels) {
      xLabel.setAttribute("transform", `rotate(-35 ${x + barWidth / 2} ${plot.bottom + 18})`);
    }

    xLabel.textContent = shortLabel(labelText, labelLimit);
    barGroup.append(xLabel);
  });

  svg.append(barGroup);

  const axis = svgElement("g", { "aria-hidden": "true" });
  axis.append(
    svgElement("line", {
      x1: plot.left,
      x2: plot.right,
      y1: plot.bottom,
      y2: plot.bottom,
      stroke: palette.axis,
      "stroke-width": 1.3,
    }),
  );

  const yAxisLabel = svgElement("text", {
    x: 16,
    y: plot.top + plotHeight / 2,
    transform: `rotate(-90 16 ${plot.top + plotHeight / 2})`,
    "text-anchor": "middle",
    fill: palette.text,
    "font-size": 12,
  });
  yAxisLabel.textContent = model.yAxisLabel;

  const xAxisLabel = svgElement("text", {
    x: plot.left + plot.width / 2,
    y: height - 10,
    "text-anchor": "middle",
    fill: palette.text,
    "font-size": 12,
  });
  xAxisLabel.textContent = model.xAxisLabel;

  axis.append(yAxisLabel, xAxisLabel);
  svg.append(axis);
}
