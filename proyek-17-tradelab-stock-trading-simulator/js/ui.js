const SVG_NS = 'http://www.w3.org/2000/svg';

const CURRENCY_FORMATTER = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

const NUMBER_FORMATTER = new Intl.NumberFormat('id-ID', {
  maximumFractionDigits: 0,
});

const DATETIME_FORMATTER = new Intl.DateTimeFormat('id-ID', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export function formatMoney(value) {
  return CURRENCY_FORMATTER.format(value);
}

export function formatSignedMoney(value) {
  if (!Number.isFinite(value) || value === 0) {
    return formatMoney(0);
  }
  const absFormatted = formatMoney(Math.abs(value));
  return value > 0 ? `+${absFormatted}` : `-${absFormatted}`;
}

export function formatCompactMoney(value) {
  if (!Number.isFinite(value)) {
    return 'Rp 0';
  }
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    return `${sign}Rp ${(abs / 1_000_000).toFixed(1).replace('.', ',')}jt`;
  }
  if (abs >= 10_000) {
    return `${sign}Rp ${(abs / 1_000).toFixed(1).replace('.', ',')}rb`;
  }
  return `${sign}Rp ${NUMBER_FORMATTER.format(abs)}`;
}

export function formatPercent(value) {
  if (!Number.isFinite(value)) {
    return '0.00%';
  }
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(2)}%`;
}

export function formatDateTime(isoString) {
  if (typeof isoString !== 'string' || !isoString) {
    return '—';
  }
  const parsed = Date.parse(isoString);
  if (Number.isNaN(parsed)) {
    return isoString;
  }
  return DATETIME_FORMATTER.format(new Date(parsed));
}

function createTrendIcon(direction) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'trend-icon');
  svg.setAttribute('viewBox', '0 0 12 12');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');

  const path = document.createElementNS(SVG_NS, 'path');
  if (direction > 0) {
    path.setAttribute('d', 'M2 8.5 L6 3.5 L10 8.5');
  } else if (direction < 0) {
    path.setAttribute('d', 'M2 3.5 L6 8.5 L10 3.5');
  } else {
    path.setAttribute('d', 'M2.5 6 L9.5 6');
  }
  svg.appendChild(path);
  return svg;
}

export function createTrendBadge(value, formatter = formatPercent) {
  const wrapper = document.createElement('span');
  const direction = value > 0 ? 1 : value < 0 ? -1 : 0;
  wrapper.className = `trend-value ${direction > 0 ? 'positive' : direction < 0 ? 'negative' : 'neutral'}`;
  wrapper.append(createTrendIcon(direction), document.createTextNode(formatter(value)));
  return wrapper;
}

function buildMarketRow(stock, selectedSymbol, onSelect) {
  const row = document.createElement('tr');
  row.className = 'is-clickable';
  const isSelected = stock.symbol === selectedSymbol;
  if (isSelected) {
    row.classList.add('is-selected');
  }

  const symbolCell = document.createElement('td');
  const symbolButton = document.createElement('button');
  symbolButton.type = 'button';
  symbolButton.className = 'stock-button';
  symbolButton.textContent = stock.symbol;
  if (isSelected) {
    symbolButton.setAttribute('aria-current', 'true');
  }
  symbolButton.addEventListener('click', (event) => {
    event.stopPropagation();
    onSelect(stock.symbol);
  });
  symbolCell.appendChild(symbolButton);
  row.appendChild(symbolCell);

  const nameCell = document.createElement('td');
  nameCell.textContent = stock.name;
  row.appendChild(nameCell);

  const sectorCell = document.createElement('td');
  const sectorTag = document.createElement('span');
  sectorTag.className = 'sector-tag';
  sectorTag.textContent = stock.sector;
  sectorCell.appendChild(sectorTag);
  row.appendChild(sectorCell);

  const priceCell = document.createElement('td');
  priceCell.className = 'is-numeric';
  priceCell.textContent = formatMoney(stock.price);
  row.appendChild(priceCell);

  const changeCell = document.createElement('td');
  changeCell.className = 'is-numeric';
  changeCell.appendChild(createTrendBadge(stock.changePercent, formatPercent));
  row.appendChild(changeCell);

  row.addEventListener('click', (event) => {
    if (event.target.closest('button')) {
      return;
    }
    const selection = globalThis.getSelection?.();
    if (selection && selection.toString().length > 0) {
      return;
    }
    onSelect(stock.symbol);
  });

  return row;
}

export function renderMarketTable(container, stocks, selectedSymbol, onSelect) {
  if (!container) {
    return;
  }

  container.replaceChildren();

  if (!Array.isArray(stocks) || stocks.length === 0) {
    return;
  }

  const isTbody = container.tagName === 'TBODY';
  if (isTbody) {
    for (const stock of stocks) {
      container.appendChild(buildMarketRow(stock, selectedSymbol, onSelect));
    }
    return;
  }

  const table = document.createElement('table');
  table.className = 'stock-table data-table';

  const caption = document.createElement('caption');
  caption.className = 'visually-hidden';
  caption.textContent = 'Daftar saham pasar sintetis';
  table.appendChild(caption);

  const thead = document.createElement('thead');
  const headerRow = document.createElement('tr');
  const columns = [
    { title: 'Simbol', numeric: false },
    { title: 'Nama', numeric: false },
    { title: 'Sektor', numeric: false },
    { title: 'Harga', numeric: true },
    { title: 'Perubahan', numeric: true },
  ];
  for (const col of columns) {
    const th = document.createElement('th');
    th.scope = 'col';
    if (col.numeric) {
      th.className = 'is-numeric';
    }
    th.textContent = col.title;
    headerRow.appendChild(th);
  }
  thead.appendChild(headerRow);
  table.appendChild(thead);

  const tbody = document.createElement('tbody');
  for (const stock of stocks) {
    tbody.appendChild(buildMarketRow(stock, selectedSymbol, onSelect));
  }
  table.appendChild(tbody);
  container.appendChild(table);
}

function formatReadout(point) {
  const dateLabel = point.date.slice(5);
  return `${dateLabel} · O ${NUMBER_FORMATTER.format(point.open)} · H ${NUMBER_FORMATTER.format(point.high)} · L ${NUMBER_FORMATTER.format(point.low)} · C ${NUMBER_FORMATTER.format(point.close)}`;
}

export function renderChart(container, series, options = {}) {
  if (!container) {
    return;
  }

  container.replaceChildren();

  if (!Array.isArray(series) || series.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = 'Grafik harga belum tersedia.';
    container.appendChild(empty);
    return;
  }

  const symbol = typeof options.symbol === 'string' && options.symbol ? options.symbol : 'STOCK';
  const first = series[0];
  const last = series[series.length - 1];
  const closes = series.map((item) => item.close);
  const min = Math.min(...closes);
  const max = Math.max(...closes);
  const mid = Math.round((min + max) / 2);
  const range = Math.max(1, max - min);
  const periodChange = first.close > 0 ? ((last.close - first.close) / first.close) * 100 : 0;
  const trendClass = periodChange > 0 ? 'is-up' : periodChange < 0 ? 'is-down' : 'is-flat';

  const header = document.createElement('div');
  header.className = 'chart-header';

  const title = document.createElement('span');
  title.className = 'chart-title';
  title.textContent = `Grafik ${series.length} hari`;

  const readout = document.createElement('span');
  readout.className = 'chart-readout';
  readout.textContent = formatReadout(last);

  header.append(title, readout);
  container.appendChild(header);

  const wrap = document.createElement('div');
  wrap.className = 'chart-wrap';

  const width = 420;
  const height = 210;
  const padLeft = 58;
  const padRight = 14;
  const padTop = 14;
  const padBottom = 26;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', `chart ${trendClass}`);
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute(
    'aria-label',
    `Grafik harga ${series.length} hari ${symbol}: dibuka ${formatMoney(first.close)}, ditutup ${formatMoney(last.close)}, terendah ${formatMoney(min)}, tertinggi ${formatMoney(max)}, perubahan ${formatPercent(periodChange)}.`,
  );

  const gradientId = `chart-grad-${symbol.replace(/[^A-Za-z0-9_-]/g, '')}`;
  const defs = document.createElementNS(SVG_NS, 'defs');
  const grad = document.createElementNS(SVG_NS, 'linearGradient');
  grad.setAttribute('id', gradientId);
  grad.setAttribute('x1', '0');
  grad.setAttribute('y1', '0');
  grad.setAttribute('x2', '0');
  grad.setAttribute('y2', '1');

  const stopColor = periodChange > 0 ? '#22c55e' : periodChange < 0 ? '#f87171' : '#38bdf8';
  const stopTop = document.createElementNS(SVG_NS, 'stop');
  stopTop.setAttribute('offset', '0%');
  stopTop.setAttribute('stop-color', stopColor);
  stopTop.setAttribute('stop-opacity', '0.26');

  const stopBottom = document.createElementNS(SVG_NS, 'stop');
  stopBottom.setAttribute('offset', '100%');
  stopBottom.setAttribute('stop-color', stopColor);
  stopBottom.setAttribute('stop-opacity', '0.01');

  grad.append(stopTop, stopBottom);
  defs.appendChild(grad);
  svg.appendChild(defs);

  const yStops = [
    { val: max, y: padTop },
    { val: mid, y: padTop + plotH / 2 },
    { val: min, y: padTop + plotH },
  ];

  for (const stop of yStops) {
    const gridLine = document.createElementNS(SVG_NS, 'line');
    gridLine.setAttribute('class', stop.val === min ? 'chart-axis-line' : 'chart-grid');
    gridLine.setAttribute('x1', String(padLeft));
    gridLine.setAttribute('y1', String(stop.y));
    gridLine.setAttribute('x2', String(width - padRight));
    gridLine.setAttribute('y2', String(stop.y));
    svg.appendChild(gridLine);

    const yLabel = document.createElementNS(SVG_NS, 'text');
    yLabel.setAttribute('class', 'label');
    yLabel.setAttribute('x', String(padLeft - 6));
    yLabel.setAttribute('y', String(stop.y + 3));
    yLabel.setAttribute('text-anchor', 'end');
    yLabel.textContent = formatCompactMoney(stop.val);
    svg.appendChild(yLabel);
  }

  const coords = series.map((item, index) => {
    const x = padLeft + (index / Math.max(1, series.length - 1)) * plotW;
    const y = padTop + plotH - ((item.close - min) / range) * plotH;
    return { x, y, item };
  });

  const baselineY = padTop + plotH;
  const areaPoints = [
    `${coords[0].x},${baselineY}`,
    ...coords.map((c) => `${c.x.toFixed(2)},${c.y.toFixed(2)}`),
    `${coords[coords.length - 1].x},${baselineY}`,
  ].join(' ');

  const area = document.createElementNS(SVG_NS, 'polygon');
  area.setAttribute('points', areaPoints);
  area.setAttribute('fill', `url(#${gradientId})`);
  svg.appendChild(area);

  const polyline = document.createElementNS(SVG_NS, 'polyline');
  polyline.setAttribute('class', 'chart-line');
  polyline.setAttribute('points', coords.map((c) => `${c.x.toFixed(2)},${c.y.toFixed(2)}`).join(' '));
  svg.appendChild(polyline);

  const midIndex = Math.floor((series.length - 1) / 2);
  const xLabels = [
    { x: padLeft, anchor: 'start', text: series[0].date.slice(5) },
    { x: coords[midIndex].x, anchor: 'middle', text: series[midIndex].date.slice(5) },
    { x: width - padRight, anchor: 'end', text: last.date.slice(5) },
  ];
  for (const labelInfo of xLabels) {
    const xLabel = document.createElementNS(SVG_NS, 'text');
    xLabel.setAttribute('class', 'label');
    xLabel.setAttribute('x', String(labelInfo.x));
    xLabel.setAttribute('y', String(height - 6));
    xLabel.setAttribute('text-anchor', labelInfo.anchor);
    xLabel.textContent = labelInfo.text;
    svg.appendChild(xLabel);
  }

  const crosshair = document.createElementNS(SVG_NS, 'line');
  crosshair.setAttribute('class', 'chart-crosshair');
  crosshair.setAttribute('y1', String(padTop));
  crosshair.setAttribute('y2', String(baselineY));
  crosshair.setAttribute('x1', String(coords[coords.length - 1].x));
  crosshair.setAttribute('x2', String(coords[coords.length - 1].x));
  crosshair.style.opacity = '0';
  svg.appendChild(crosshair);

  const dot = document.createElementNS(SVG_NS, 'circle');
  dot.setAttribute('class', 'chart-dot');
  dot.setAttribute('r', '4');
  dot.setAttribute('cx', String(coords[coords.length - 1].x));
  dot.setAttribute('cy', String(coords[coords.length - 1].y));
  svg.appendChild(dot);

  const hitTargets = [];
  const stepWidth = plotW / Math.max(1, coords.length);

  function setActiveIndex(index, showCrosshair) {
    const safeIndex = Math.max(0, Math.min(coords.length - 1, index));
    const current = coords[safeIndex];
    dot.setAttribute('cx', current.x.toFixed(2));
    dot.setAttribute('cy', current.y.toFixed(2));
    crosshair.setAttribute('x1', current.x.toFixed(2));
    crosshair.setAttribute('x2', current.x.toFixed(2));
    crosshair.style.opacity = showCrosshair ? '1' : '0';
    readout.textContent = formatReadout(current.item);
  }

  coords.forEach((coord, index) => {
    const hit = document.createElementNS(SVG_NS, 'rect');
    hit.setAttribute('class', 'chart-hit');
    const halfStep = stepWidth / 2;
    const rx = Math.max(padLeft, coord.x - halfStep);
    const rw = Math.min(width - padRight, coord.x + halfStep) - rx;
    hit.setAttribute('x', rx.toFixed(2));
    hit.setAttribute('y', String(padTop));
    hit.setAttribute('width', Math.max(6, rw).toFixed(2));
    hit.setAttribute('height', String(plotH));
    hit.setAttribute('tabindex', index === coords.length - 1 ? '0' : '-1');
    hit.setAttribute('role', 'button');
    hit.setAttribute(
      'aria-label',
      `${symbol} tanggal ${coord.item.date}: buka ${formatMoney(coord.item.open)}, tinggi ${formatMoney(coord.item.high)}, rendah ${formatMoney(coord.item.low)}, tutup ${formatMoney(coord.item.close)}`,
    );

    hit.addEventListener('pointerenter', () => setActiveIndex(index, true));
    hit.addEventListener('focus', () => setActiveIndex(index, true));
    hit.addEventListener('keydown', (event) => {
      let nextIndex = null;
      if (event.key === 'ArrowRight') {
        nextIndex = Math.min(coords.length - 1, index + 1);
      } else if (event.key === 'ArrowLeft') {
        nextIndex = Math.max(0, index - 1);
      } else if (event.key === 'Home') {
        nextIndex = 0;
      } else if (event.key === 'End') {
        nextIndex = coords.length - 1;
      }
      if (nextIndex !== null) {
        event.preventDefault();
        hitTargets.forEach((el, idx) => el.setAttribute('tabindex', idx === nextIndex ? '0' : '-1'));
        hitTargets[nextIndex].focus();
      }
    });

    hitTargets.push(hit);
    svg.appendChild(hit);
  });

  svg.addEventListener('pointerleave', () => setActiveIndex(coords.length - 1, false));
  svg.addEventListener('focusout', (event) => {
    if (!svg.contains(event.relatedTarget)) {
      setActiveIndex(coords.length - 1, false);
    }
  });

  wrap.appendChild(svg);
  container.appendChild(wrap);
}

export function renderStockDetail(container, stock, options = {}) {
  if (!container || !stock) {
    return;
  }

  const {
    ownedQuantity = 0,
    averageCost = 0,
    inWatchlist = false,
    onTrade = null,
    onToggleWatchlist = null,
  } = options;

  container.replaceChildren();

  const header = document.createElement('div');
  header.className = 'detail-header';

  const identity = document.createElement('div');
  const tickerRow = document.createElement('div');
  tickerRow.className = 'detail-ticker-row';

  const ticker = document.createElement('span');
  ticker.className = 'ticker-badge';
  ticker.textContent = stock.symbol;

  const sector = document.createElement('span');
  sector.className = 'sector-tag';
  sector.textContent = stock.sector;

  tickerRow.append(ticker, sector);

  const name = document.createElement('h3');
  name.className = 'detail-name';
  name.textContent = stock.name;

  identity.append(tickerRow, name);

  const priceBlock = document.createElement('div');
  priceBlock.className = 'detail-price-block';

  const priceValue = document.createElement('strong');
  priceValue.className = 'detail-price';
  priceValue.textContent = formatMoney(stock.price);

  const changePill = document.createElement('span');
  const dailyDir = stock.changePercent > 0 ? 1 : stock.changePercent < 0 ? -1 : 0;
  changePill.className = `detail-change ${dailyDir > 0 ? 'positive' : dailyDir < 0 ? 'negative' : 'neutral'}`;
  changePill.append(createTrendIcon(dailyDir), document.createTextNode(`${formatPercent(stock.changePercent)} harian`));

  priceBlock.append(priceValue, changePill);
  header.append(identity, priceBlock);
  container.appendChild(header);

  if (ownedQuantity > 0) {
    const holding = document.createElement('p');
    holding.className = 'detail-holding-note';
    holding.textContent = `Posisi Anda: ${NUMBER_FORMATTER.format(ownedQuantity)} lbr · Avg ${formatMoney(averageCost)}`;
    container.appendChild(holding);
  }

  const closes = stock.series.map((item) => item.close);
  const startClose = closes[0];
  const endClose = closes[closes.length - 1];
  const max30 = Math.max(...closes);
  const min30 = Math.min(...closes);
  const periodChange = startClose > 0 ? ((endClose - startClose) / startClose) * 100 : 0;

  const grid = document.createElement('div');
  grid.className = 'detail-grid';

  const cards = [
    { label: 'Harga awal (30H)', value: formatMoney(startClose), trend: null },
    { label: 'Tertinggi (30H)', value: formatMoney(max30), trend: null },
    { label: 'Terendah (30H)', value: formatMoney(min30), trend: null },
    { label: 'Perubahan (30H)', value: formatPercent(periodChange), trend: periodChange },
  ];

  for (const card of cards) {
    const article = document.createElement('article');
    article.className = 'detail-card';

    const label = document.createElement('span');
    label.textContent = card.label;
    article.appendChild(label);

    const value = document.createElement('strong');
    if (card.trend === null) {
      value.textContent = card.value;
    } else {
      value.appendChild(createTrendBadge(card.trend, formatPercent));
    }
    article.appendChild(value);

    grid.appendChild(article);
  }
  container.appendChild(grid);

  if (typeof onTrade === 'function' || typeof onToggleWatchlist === 'function') {
    const actions = document.createElement('div');
    actions.className = 'detail-actions';

    if (typeof onTrade === 'function') {
      const tradeBtn = document.createElement('button');
      tradeBtn.type = 'button';
      tradeBtn.className = 'btn btn-primary btn-sm';
      tradeBtn.textContent = `Transaksi ${stock.symbol}`;
      tradeBtn.addEventListener('click', () => onTrade(stock.symbol));
      actions.appendChild(tradeBtn);
    }

    if (typeof onToggleWatchlist === 'function') {
      const watchBtn = document.createElement('button');
      watchBtn.type = 'button';
      watchBtn.className = 'btn btn-secondary btn-sm';
      watchBtn.setAttribute('aria-pressed', String(inWatchlist));
      watchBtn.textContent = inWatchlist ? 'Di Watchlist' : 'Tambah ke Watchlist';
      watchBtn.addEventListener('click', () => onToggleWatchlist(stock.symbol));
      actions.appendChild(watchBtn);
    }

    container.appendChild(actions);
  }

  const chartPanel = document.createElement('div');
  chartPanel.className = 'chart-panel';
  container.appendChild(chartPanel);
  renderChart(chartPanel, stock.series, { symbol: stock.symbol });

  const note = document.createElement('p');
  note.className = 'note';
  note.textContent = 'Data harga bersifat sintetis untuk simulasi edukatif. Arahkan kursor atau gunakan tombol panah pada grafik untuk inspeksi OHLC harian.';
  container.appendChild(note);
}
