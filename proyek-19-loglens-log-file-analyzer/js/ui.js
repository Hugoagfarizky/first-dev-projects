import { LOG_LEVELS } from './log-model.js';

const LEGEND_ORDER = ['ERROR', 'WARN', 'INFO', 'DEBUG', 'TRACE', 'FATAL', 'UNKNOWN'];
const numberFormatter = new Intl.NumberFormat('id-ID');

function pad2(value) {
  return String(value).padStart(2, '0');
}

function pad3(value) {
  return String(value).padStart(3, '0');
}

export function setText(element, value) {
  if (element) {
    element.textContent = String(value ?? '');
  }
}

export function setHidden(element, hidden) {
  if (element) {
    element.hidden = Boolean(hidden);
  }
}

export function setDisabled(elements, disabled) {
  const list = Array.isArray(elements) ? elements : [elements];
  for (const element of list) {
    if (element) {
      element.disabled = Boolean(disabled);
    }
  }
}

export function announceStatus(element, message, state = 'idle') {
  if (!element) {
    return;
  }

  element.textContent = String(message ?? '');
  element.dataset.state = String(state);
}

export function formatNumber(value) {
  return Number.isFinite(value) ? numberFormatter.format(value) : '-';
}

export function formatBytes(value) {
  if (!Number.isFinite(value) || value < 0) {
    return '-';
  }

  if (value < 1024) {
    return `${formatNumber(value)} B`;
  }

  const units = ['KiB', 'MiB', 'GiB'];
  let size = value / 1024;
  let unitIndex = 0;

  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex += 1;
  }

  return `${new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 1,
  }).format(size)} ${units[unitIndex]}`;
}

export function formatTimestamp(value) {
  return typeof value === 'string' && value !== '' ? value : '-';
}

export function getLocalTimezoneLabel(referenceDate = new Date()) {
  const offsetMinutes = -referenceDate.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const abs = Math.abs(offsetMinutes);
  const hours = pad2(Math.floor(abs / 60));
  const minutes = pad2(abs % 60);
  return `UTC${sign}${hours}:${minutes}`;
}

export function formatTimestampForDisplay(timestampMs, timestampIso, mode = 'local') {
  if (!Number.isFinite(timestampMs)) {
    return formatTimestamp(timestampIso);
  }

  if (mode === 'utc') {
    if (typeof timestampIso === 'string' && timestampIso !== '') {
      return timestampIso;
    }

    try {
      return new Date(timestampMs).toISOString();
    } catch {
      return '-';
    }
  }

  try {
    const date = new Date(timestampMs);
    if (Number.isNaN(date.getTime())) {
      return formatTimestamp(timestampIso);
    }

    const offsetMinutes = -date.getTimezoneOffset();
    const sign = offsetMinutes >= 0 ? '+' : '-';
    const abs = Math.abs(offsetMinutes);
    const offset = `${sign}${pad2(Math.floor(abs / 60))}:${pad2(abs % 60)}`;

    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} `
      + `${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`
      + `.${pad3(date.getMilliseconds())} ${offset}`;
  } catch {
    return formatTimestamp(timestampIso);
  }
}

export function splitHighlightSegments(text, query) {
  const source = typeof text === 'string' ? text : String(text ?? '');
  if (source === '') {
    return [];
  }

  const needle = typeof query === 'string' ? query : String(query ?? '');
  if (needle === '') {
    return [{ text: source, match: false }];
  }

  const sourceLower = source.toLowerCase();
  const needleLower = needle.toLowerCase();
  if (needleLower === '' || sourceLower.length !== source.length) {
    return [{ text: source, match: false }];
  }

  const segments = [];
  let cursor = 0;

  while (cursor < source.length) {
    const foundAt = sourceLower.indexOf(needleLower, cursor);
    if (foundAt === -1) {
      segments.push({ text: source.slice(cursor), match: false });
      break;
    }

    if (foundAt > cursor) {
      segments.push({ text: source.slice(cursor, foundAt), match: false });
    }

    segments.push({
      text: source.slice(foundAt, foundAt + needleLower.length),
      match: true,
    });
    cursor = foundAt + needleLower.length;
  }

  return segments;
}

function appendHighlightedText(container, text, query) {
  const segments = splitHighlightSegments(text, query);
  for (const segment of segments) {
    if (segment.match) {
      const mark = document.createElement('mark');
      mark.className = 'search-hit';
      mark.textContent = segment.text;
      container.append(mark);
    } else {
      container.append(document.createTextNode(segment.text));
    }
  }
}

export function renderLevelFilters(container, selectedLevels = LOG_LEVELS) {
  if (!container) {
    return;
  }

  const selected = new Set(Array.isArray(selectedLevels) ? selectedLevels : LOG_LEVELS);
  const fragment = document.createDocumentFragment();

  for (const level of LEGEND_ORDER) {
    const label = document.createElement('label');
    label.className = `level-option level-${level.toLowerCase()}`;

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.value = level;
    checkbox.checked = selected.has(level);
    checkbox.dataset.levelFilter = level;

    const text = document.createElement('span');
    text.textContent = level;

    label.append(checkbox, text);
    fragment.append(label);
  }

  container.replaceChildren(fragment);
}

export function syncLevelFilters(container, selectedLevels = LOG_LEVELS) {
  if (!container) {
    return;
  }

  const selected = new Set(Array.isArray(selectedLevels) ? selectedLevels : LOG_LEVELS);
  for (const checkbox of container.querySelectorAll('input[data-level-filter]')) {
    checkbox.checked = selected.has(checkbox.value);
  }
}

export function renderLevelCounts(container, levelCounts = null, totalLines = 0) {
  if (!container) {
    return;
  }

  const fragment = document.createDocumentFragment();
  const total = Number.isFinite(totalLines) && totalLines > 0 ? totalLines : 0;

  for (const level of LEGEND_ORDER) {
    const count = Number.isFinite(levelCounts?.[level]) ? levelCounts[level] : 0;
    const row = document.createElement('div');
    row.className = 'level-count-row';
    row.dataset.level = level;

    const chip = document.createElement('span');
    chip.className = `level-chip level-${level.toLowerCase()}`;
    chip.textContent = level;

    const value = document.createElement('span');
    value.className = 'level-count-value';
    value.textContent = formatNumber(count);

    const bar = document.createElement('span');
    bar.className = 'level-count-bar';
    bar.setAttribute('aria-hidden', 'true');
    const ratio = total > 0 && count > 0 ? Math.max(2, Math.round((count / total) * 100)) : 0;
    bar.style.width = `${Math.min(100, ratio)}%`;

    row.append(chip, value, bar);
    fragment.append(row);
  }

  container.replaceChildren(fragment);
}

export function renderStatistics(root, statistics, options = {}) {
  if (!root) {
    return;
  }

  const available = statistics && statistics.ok !== false;
  const mode = options.timeDisplayMode === 'utc' ? 'utc' : 'local';

  setText(root.querySelector('[data-stat-total]'), available ? formatNumber(statistics.totalLines) : '-');
  setText(root.querySelector('[data-stat-blank]'), available ? formatNumber(statistics.blankLines) : '-');
  setText(root.querySelector('[data-stat-no-time]'), available ? formatNumber(statistics.withoutTimestamp) : '-');
  setText(
    root.querySelector('[data-stat-first]'),
    available
      ? formatTimestampForDisplay(statistics.firstTimestampMs, statistics.firstTimestampIso, mode)
      : '-',
  );
  setText(
    root.querySelector('[data-stat-last]'),
    available
      ? formatTimestampForDisplay(statistics.lastTimestampMs, statistics.lastTimestampIso, mode)
      : '-',
  );
  renderLevelCounts(
    root.querySelector('[data-stat-levels]'),
    available ? statistics.levelCounts : null,
    available ? statistics.totalLines : 0,
  );
}

export function renderFileMeta(elements, state) {
  const dataset = state.dataset;
  const loading = state.load.status === 'loading';

  if (dataset) {
    setText(elements.fileName, dataset.fileName);
    setText(elements.fileSize, formatBytes(dataset.fileSize));
    setText(elements.fileLines, formatNumber(dataset.totalLines));
    setText(elements.fileTruncated, formatNumber(dataset.truncatedLines));
    return;
  }

  if (loading) {
    setText(elements.fileName, state.load.fileName ?? 'File tanpa nama');
    setText(elements.fileSize, formatBytes(state.load.fileSize));
    setText(elements.fileLines, formatNumber(state.load.lines));
    setText(elements.fileTruncated, '-');
    return;
  }

  setText(elements.fileName, 'Belum ada file');
  setText(elements.fileSize, '-');
  setText(elements.fileLines, '-');
  setText(elements.fileTruncated, '-');
}

export function renderLoadProgress(elements, load) {
  const loading = load.status === 'loading';
  setHidden(elements.wrap, !loading);

  if (!loading) {
    return;
  }

  const progress = elements.progress;
  if (progress) {
    progress.max = 100;
    if (Number.isFinite(load.progress)) {
      progress.value = Math.round(load.progress * 100);
    } else {
      progress.removeAttribute('value');
    }
  }

  const size = load.fileSize === null
    ? `${formatBytes(load.bytesRead)} dibaca`
    : `${formatBytes(load.bytesRead)} dari ${formatBytes(load.fileSize)}`;
  const percent = Number.isFinite(load.progress)
    ? ` · ${Math.round(load.progress * 100)}%`
    : '';
  setText(elements.text, `${size}${percent} · ${formatNumber(load.lines)} baris`);
}

export function renderLoadError(element, load) {
  const error = load.error;
  setHidden(element, !error);
  if (error) {
    setText(element, `${error.message} (${error.code})`);
  } else {
    setText(element, '');
  }
}

function createDetailRow(record, resultIndex, query, mode) {
  const detailRow = document.createElement('tr');
  detailRow.className = 'log-detail-row';

  const cell = document.createElement('td');
  cell.colSpan = 4;

  const box = document.createElement('div');
  box.className = 'log-detail-box';

  const meta = document.createElement('div');
  meta.className = 'log-detail-meta';

  const badges = document.createElement('div');
  badges.className = 'log-detail-badges';

  const formatTag = document.createElement('span');
  formatTag.className = 'row-flag';
  formatTag.textContent = `Format: ${record?.format ?? 'plain'}`;

  const sourceTag = document.createElement('span');
  sourceTag.className = 'row-flag';
  sourceTag.textContent = `Sumber waktu: ${record?.timestampSource ?? 'none'}`;

  const otherMode = mode === 'utc' ? 'local' : 'utc';
  const otherLabel = otherMode === 'utc' ? 'UTC' : 'Lokal';
  const altTimeTag = document.createElement('span');
  altTimeTag.className = 'row-flag';
  altTimeTag.textContent = `${otherLabel}: ${formatTimestampForDisplay(record?.timestampMs, record?.timestampIso, otherMode)}`;

  badges.append(formatTag, sourceTag, altTimeTag);

  const copyButton = document.createElement('button');
  copyButton.type = 'button';
  copyButton.className = 'button button-secondary button-micro';
  copyButton.dataset.copyRaw = String(resultIndex);
  copyButton.textContent = 'Salin baris mentah';

  meta.append(badges, copyButton);

  const pre = document.createElement('pre');
  pre.className = 'log-detail-pre';
  const rawText = typeof record?.raw === 'string' && record.raw !== ''
    ? record.raw
    : '(baris kosong)';
  appendHighlightedText(pre, rawText, query);

  box.append(meta, pre);
  cell.append(box);
  detailRow.append(cell);
  return detailRow;
}

export function renderLogRows(tbody, records, resultIndices, activeResultIndex, emptyState, options = {}) {
  if (!tbody) {
    return;
  }

  const fragment = document.createDocumentFragment();
  const query = typeof options.query === 'string' ? options.query : '';
  const queryLower = query.toLowerCase();
  const mode = options.timeDisplayMode === 'utc' ? 'utc' : 'local';
  const expandedSet = options.expandedIndices instanceof Set ? options.expandedIndices : new Set();

  if (!Array.isArray(records) || records.length === 0) {
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    cell.colSpan = 4;

    const empty = document.createElement('div');
    empty.className = 'table-empty';

    const title = document.createElement('strong');
    title.textContent = emptyState?.title ?? 'Tidak ada baris log.';

    const description = document.createElement('p');
    description.textContent = emptyState?.description ?? '';

    empty.append(title, description);
    cell.append(empty);
    row.append(cell);
    fragment.append(row);
    tbody.replaceChildren(fragment);
    return;
  }

  for (let index = 0; index < records.length; index += 1) {
    const record = records[index];
    const resultIndex = resultIndices?.[index];
    const hasResultIndex = Number.isInteger(resultIndex);
    const isExpanded = hasResultIndex && expandedSet.has(resultIndex);

    const row = document.createElement('tr');
    row.className = 'log-row';
    if (hasResultIndex) {
      row.dataset.resultIndex = String(resultIndex);
    }

    if (resultIndex === activeResultIndex) {
      row.classList.add('is-active');
      row.setAttribute('aria-current', 'true');
    }

    const lineCell = document.createElement('td');
    lineCell.className = 'log-line-number';
    lineCell.textContent = formatNumber(record?.lineNumber);

    const timeCell = document.createElement('td');
    timeCell.className = 'log-time';
    timeCell.textContent = formatTimestampForDisplay(record?.timestampMs, record?.timestampIso, mode);

    const levelCell = document.createElement('td');
    levelCell.className = 'log-level-cell';
    const level = typeof record?.level === 'string' ? record.level : 'UNKNOWN';
    const levelChip = document.createElement('span');
    levelChip.className = `level-chip level-${level.toLowerCase()}`;
    levelChip.textContent = level;
    levelCell.append(levelChip);

    const messageCell = document.createElement('td');
    const messageWrap = document.createElement('div');
    messageWrap.className = 'log-message-wrap';

    const messageContent = document.createElement('div');
    messageContent.className = 'log-message-content';

    const message = document.createElement('span');
    message.className = 'log-message';
    const displayMessage = typeof record?.message === 'string' && record.message !== ''
      ? record.message
      : '-';

    if (record?.blank === true) {
      message.classList.add('blank-marker');
      message.textContent = '(baris kosong)';
    } else {
      appendHighlightedText(message, displayMessage, query);
    }
    messageContent.append(message);

    const rawText = typeof record?.raw === 'string' ? record.raw : '';
    const matchedOnlyInRaw = queryLower !== ''
      && record?.blank !== true
      && rawText.toLowerCase().includes(queryLower)
      && !displayMessage.toLowerCase().includes(queryLower);

    if (matchedOnlyInRaw || record?.lineTruncated) {
      const flags = document.createElement('div');
      flags.className = 'log-row-flags';

      if (matchedOnlyInRaw) {
        const rawFlag = document.createElement('span');
        rawFlag.className = 'row-flag row-flag-raw';
        rawFlag.textContent = 'Cocok di raw';
        flags.append(rawFlag);
      }

      if (record?.lineTruncated) {
        const cutFlag = document.createElement('span');
        cutFlag.className = 'row-flag row-flag-cut';
        cutFlag.textContent = 'Baris dipotong';
        flags.append(cutFlag);
      }

      messageContent.append(flags);
    }

    messageWrap.append(messageContent);

    if (hasResultIndex) {
      const detailButton = document.createElement('button');
      detailButton.type = 'button';
      detailButton.className = 'row-detail-toggle';
      detailButton.dataset.toggleDetail = String(resultIndex);
      detailButton.setAttribute('aria-expanded', isExpanded ? 'true' : 'false');
      detailButton.textContent = isExpanded ? 'Tutup' : 'Detail';
      messageWrap.append(detailButton);
    }

    messageCell.append(messageWrap);
    row.append(lineCell, timeCell, levelCell, messageCell);
    fragment.append(row);

    if (isExpanded) {
      fragment.append(createDetailRow(record, resultIndex, query, mode));
    }
  }

  tbody.replaceChildren(fragment);
}
