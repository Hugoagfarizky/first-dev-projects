import { renderKeyValueTable } from './ui.js';
import { createWorkbenchController } from './workbench-controller.js';
import { compactJsonText, formatJsonText } from './json-formatter.js';

const MAX_IMPORT_FILE_BYTES = 2 * 1024 * 1024;

const state = {
  activeView: 'request',
  activeSection: 'params',
  responseBodyMode: 'formatted',
  feedback: { text: '', tone: '' },
  queryRows: [{ id: 1, key: '', value: '', enabled: true }],
  headerRows: [{ id: 1, key: '', value: '' }],
  rowCounter: 2,
};

let controller = null;

const elements = {};

const VIEW_META = {
  request: {
    title: 'Request Console',
    description: 'Kirim, inspeksi, dan debug request API secara lokal.',
  },
  history: {
    title: 'History',
    description: 'Riwayat request yang tersimpan lokal di browser ini (kredensial sensitif disanitasi).',
  },
  collections: {
    title: 'Collections',
    description: 'Simpan request API yang sering dipakai serta export/import dalam format JSON.',
  },
};

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatTimestamp(iso) {
  if (typeof iso !== 'string' || !iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  try {
    return new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(date);
  } catch {
    return iso;
  }
}

function statusClassForCode(code) {
  if (!Number.isInteger(code)) return '';
  if (code >= 200 && code < 300) return 'status-2xx';
  if (code >= 300 && code < 400) return 'status-3xx';
  if (code >= 400 && code < 500) return 'status-4xx';
  if (code >= 500) return 'status-5xx';
  return '';
}

function setFeedback(text, tone = '') {
  state.feedback = { text: text || '', tone: tone || '' };
  renderFeedback();
}

function renderFeedback() {
  const el = elements.validationMessage;
  if (!el) return;
  if (!state.feedback.text) {
    el.hidden = true;
    el.textContent = '';
    el.className = 'message';
    return;
  }
  el.hidden = false;
  el.textContent = state.feedback.text;
  el.className = state.feedback.tone ? `message is-${state.feedback.tone}` : 'message';
}

function clearValidationStates() {
  elements.url?.removeAttribute('aria-invalid');
  elements.timeout?.removeAttribute('aria-invalid');
  elements.body?.removeAttribute('aria-invalid');
}

function applyValidationErrors(errors = []) {
  const combined = errors.join(' ').toLowerCase();
  let firstInvalid = null;

  if (combined.includes('url')) {
    elements.url?.setAttribute('aria-invalid', 'true');
    firstInvalid = firstInvalid || elements.url;
  }
  if (combined.includes('timeout')) {
    elements.timeout?.setAttribute('aria-invalid', 'true');
    firstInvalid = firstInvalid || elements.timeout;
  }
  if (combined.includes('body') || combined.includes('json')) {
    elements.body?.setAttribute('aria-invalid', 'true');
    if (!firstInvalid) {
      activateSection('body');
      firstInvalid = elements.body;
    }
  }

  firstInvalid?.focus();
}

async function copyText(text, triggerButton, label) {
  const value = typeof text === 'string' ? text : '';
  if (!value) {
    setFeedback(`Tidak ada ${label} untuk disalin.`, 'warning');
    return;
  }

  let copied = false;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(value);
      copied = true;
    }
  } catch {
    copied = false;
  }

  if (!copied) {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = value;
      textarea.className = 'sr-only';
      textarea.setAttribute('readonly', '');
      document.body.appendChild(textarea);
      textarea.select();
      copied = document.execCommand('copy');
      textarea.remove();
    } catch {
      copied = false;
    }
  }

  if (copied) {
    setFeedback(`${label} disalin ke clipboard.`, 'success');
    if (triggerButton) {
      const textSpan = triggerButton.querySelector('span');
      const targetNode = textSpan || triggerButton;
      const original = targetNode.textContent;
      targetNode.textContent = 'Tersalin';
      setTimeout(() => {
        if (targetNode.isConnected) {
          targetNode.textContent = original;
        }
      }, 1400);
    }
  } else {
    setFeedback(`Gagal menyalin ${label} ke clipboard.`, 'error');
  }
}

function updateTabIndicators() {
  const activeParams = state.queryRows.filter((row) => String(row.key || '').trim() !== '' && row.enabled !== false).length;
  const activeHeaders = state.headerRows.filter((row) => String(row.key || '').trim() !== '').length;
  const hasBody = String(elements.body?.value || '').trim() !== '';

  if (elements.paramsCount) {
    elements.paramsCount.textContent = String(activeParams);
    elements.paramsCount.hidden = activeParams === 0;
  }
  if (elements.headersCount) {
    elements.headersCount.textContent = String(activeHeaders);
    elements.headersCount.hidden = activeHeaders === 0;
  }
  if (elements.bodyBadge) {
    elements.bodyBadge.hidden = !hasBody;
  }
}

function updateBodyHint() {
  const hint = elements.bodyHint;
  const bodyEl = elements.body;
  if (!hint || !bodyEl) return;

  const method = elements.method?.value || 'GET';
  const bodyText = bodyEl.value || '';

  if (method === 'GET' && bodyText.trim() !== '') {
    hint.hidden = false;
    hint.className = 'body-hint is-warning';
    hint.textContent = 'Method GET tidak mengirimkan body. Kosongkan body atau ganti method ke POST/PUT/PATCH.';
    bodyEl.setAttribute('aria-describedby', 'body-hint');
    return;
  }

  if (bodyText.trim() !== '') {
    const parsed = formatJsonText(bodyText, 2);
    if (!parsed.ok) {
      hint.hidden = false;
      hint.className = 'body-hint is-error';
      hint.textContent = parsed.error || 'JSON body belum valid.';
      bodyEl.setAttribute('aria-describedby', 'body-hint');
      return;
    }
  }

  hint.hidden = true;
  hint.textContent = '';
  hint.className = 'body-hint';
  bodyEl.removeAttribute('aria-describedby');
}

function renderQueryRows() {
  renderKeyValueTable(elements.queryBody, state.queryRows, {
    showEnabled: true,
    keyPlaceholder: 'page',
    valuePlaceholder: '1',
    keyLabel: 'Nama query parameter',
    valueLabel: 'Nilai query parameter',
    itemLabel: 'query parameter',
    onKeyChange: (id, value) => {
      const row = state.queryRows.find((item) => item.id === id);
      if (row) row.key = value;
      collectRows();
      updateTabIndicators();
    },
    onValueChange: (id, value) => {
      const row = state.queryRows.find((item) => item.id === id);
      if (row) row.value = value;
      collectRows();
    },
    onEnabledChange: (id, value) => {
      const row = state.queryRows.find((item) => item.id === id);
      if (row) row.enabled = value;
      collectRows();
      updateTabIndicators();
    },
    onRemove: (id) => {
      state.queryRows = state.queryRows.filter((item) => item.id !== id);
      if (state.queryRows.length === 0) {
        state.queryRows = [{ id: state.rowCounter++, key: '', value: '', enabled: true }];
      }
      renderQueryRows();
      collectRows();
    },
  });
  updateTabIndicators();
}

function renderHeaderRows() {
  renderKeyValueTable(elements.headerBody, state.headerRows, {
    showEnabled: false,
    keyPlaceholder: 'Accept',
    valuePlaceholder: 'application/json',
    keyLabel: 'Nama header',
    valueLabel: 'Nilai header',
    itemLabel: 'header',
    onKeyChange: (id, value) => {
      const row = state.headerRows.find((item) => item.id === id);
      if (row) row.key = value;
      collectRows();
      updateTabIndicators();
    },
    onValueChange: (id, value) => {
      const row = state.headerRows.find((item) => item.id === id);
      if (row) row.value = value;
      collectRows();
    },
    onRemove: (id) => {
      state.headerRows = state.headerRows.filter((item) => item.id !== id);
      if (state.headerRows.length === 0) {
        state.headerRows = [{ id: state.rowCounter++, key: '', value: '' }];
      }
      renderHeaderRows();
      collectRows();
    },
  });
  updateTabIndicators();
}

function updateResponseState(status) {
  const badge = elements.responseState;
  if (!badge) return;

  badge.className = 'response-state';
  if (status.sending) {
    badge.textContent = 'Sending';
    badge.classList.add('status-sending');
  } else if (status.error) {
    badge.textContent = status.error.type === 'timeout'
      ? 'Timeout'
      : (status.error.type === 'aborted' ? 'Cancelled' : 'Error');
    badge.classList.add('status-error');
  } else if (status.response) {
    badge.textContent = `${status.response.status}`;
    const toneClass = statusClassForCode(status.response.status);
    if (toneClass) badge.classList.add(toneClass);
  } else {
    badge.textContent = 'Idle';
    badge.classList.add('status-idle');
  }
}

function renderResponseView(status) {
  const container = elements.responseContainer;
  if (!container) return;
  container.replaceChildren();

  if (status.sending) {
    const loading = document.createElement('p');
    loading.className = 'response-loading';
    loading.textContent = `Mengirim ${status.request.method} ke ${status.request.url || 'endpoint'}...`;
    container.appendChild(loading);
    return;
  }

  if (status.error) {
    const error = document.createElement('p');
    error.className = 'error';
    error.textContent = status.error.error || status.status;
    container.appendChild(error);
    return;
  }

  if (!status.response) {
    const empty = document.createElement('div');
    empty.className = 'response-empty';
    const title = document.createElement('strong');
    title.textContent = 'Belum ada respons';
    const desc = document.createElement('p');
    desc.className = 'empty-state';
    desc.textContent = 'Masukkan URL endpoint lalu tekan Send atau Ctrl+Enter. Gunakan "Muat contoh" untuk mengisi request siap uji. Endpoint lintas-origin memerlukan header CORS dari server target.';
    empty.append(title, desc);
    container.appendChild(empty);
    return;
  }

  const inspected = status.inspectedResponse;
  const meta = document.createElement('div');
  meta.className = 'response-meta';

  const statusBadge = document.createElement('strong');
  statusBadge.className = `response-badge is-status ${statusClassForCode(inspected.status)}`.trim();
  statusBadge.textContent = `${inspected.status} ${inspected.statusText}`.trim();

  const durationBadge = document.createElement('span');
  durationBadge.className = 'response-badge';
  durationBadge.textContent = `${Math.round(inspected.durationMs)} ms`;

  const sizeBadge = document.createElement('span');
  sizeBadge.className = 'response-badge';
  sizeBadge.textContent = formatBytes(inspected.body.size);

  meta.append(statusBadge, durationBadge, sizeBadge);

  const contentType = inspected.headerEntries.find((entry) => entry.name.toLowerCase() === 'content-type');
  if (contentType) {
    const typeBadge = document.createElement('span');
    typeBadge.className = 'response-badge';
    typeBadge.textContent = contentType.value.split(';')[0].trim();
    meta.appendChild(typeBadge);
  }

  container.appendChild(meta);

  if (inspected.body.truncated) {
    const warning = document.createElement('p');
    warning.className = 'warning';
    warning.textContent = 'Respons terpotong karena melebihi batas ukuran (1 MiB).';
    container.appendChild(warning);
  }

  const headersHeader = document.createElement('div');
  headersHeader.className = 'response-section-header';
  const headersTitle = document.createElement('h3');
  headersTitle.textContent = `Response headers (${inspected.headerEntries.length})`;
  const headersActions = document.createElement('div');
  headersActions.className = 'response-section-actions';
  const copyHeadersBtn = document.createElement('button');
  copyHeadersBtn.type = 'button';
  copyHeadersBtn.className = 'button button-quiet button-compact';
  copyHeadersBtn.textContent = 'Salin headers';
  copyHeadersBtn.disabled = inspected.headerEntries.length === 0;
  copyHeadersBtn.addEventListener('click', () => {
    const serialized = inspected.headerEntries.map((entry) => `${entry.name}: ${entry.value}`).join('\n');
    void copyText(serialized, copyHeadersBtn, 'Response headers');
  });
  headersActions.appendChild(copyHeadersBtn);
  headersHeader.append(headersTitle, headersActions);
  container.appendChild(headersHeader);

  if (inspected.headerEntries.length === 0) {
    const noHeaders = document.createElement('p');
    noHeaders.className = 'empty-state';
    noHeaders.textContent = 'Tidak ada response header yang terekspos oleh browser (CORS).';
    container.appendChild(noHeaders);
  } else {
    const dl = document.createElement('dl');
    dl.className = 'response-headers-list';
    for (const entry of inspected.headerEntries) {
      const row = document.createElement('div');
      row.className = 'response-header-row';
      const dt = document.createElement('dt');
      dt.textContent = entry.name;
      const dd = document.createElement('dd');
      dd.textContent = entry.value;
      row.append(dt, dd);
      dl.appendChild(row);
    }
    container.appendChild(dl);
  }

  const bodyHeader = document.createElement('div');
  bodyHeader.className = 'response-section-header';
  const bodyTitle = document.createElement('h3');
  bodyTitle.textContent = 'Response body';

  const bodyActions = document.createElement('div');
  bodyActions.className = 'response-section-actions';

  if (inspected.body.isJson) {
    const toggle = document.createElement('div');
    toggle.className = 'mode-toggle';
    toggle.setAttribute('role', 'group');
    toggle.setAttribute('aria-label', 'Format tampilan response body');

    const prettyBtn = document.createElement('button');
    prettyBtn.type = 'button';
    prettyBtn.className = `mode-button${state.responseBodyMode === 'formatted' ? ' is-active' : ''}`;
    prettyBtn.textContent = 'Formatted';
    prettyBtn.setAttribute('aria-pressed', String(state.responseBodyMode === 'formatted'));
    prettyBtn.addEventListener('click', () => {
      state.responseBodyMode = 'formatted';
      renderResponseView(controller.getStatus());
    });

    const rawBtn = document.createElement('button');
    rawBtn.type = 'button';
    rawBtn.className = `mode-button${state.responseBodyMode === 'raw' ? ' is-active' : ''}`;
    rawBtn.textContent = 'Raw';
    rawBtn.setAttribute('aria-pressed', String(state.responseBodyMode === 'raw'));
    rawBtn.addEventListener('click', () => {
      state.responseBodyMode = 'raw';
      renderResponseView(controller.getStatus());
    });

    toggle.append(prettyBtn, rawBtn);
    bodyActions.appendChild(toggle);
  }

  const displayedBody = inspected.body.isJson && state.responseBodyMode === 'raw'
    ? (inspected.body.raw || '')
    : (inspected.body.formatted || inspected.body.raw || '');

  const copyBodyBtn = document.createElement('button');
  copyBodyBtn.type = 'button';
  copyBodyBtn.className = 'button button-quiet button-compact';
  copyBodyBtn.textContent = 'Salin body';
  copyBodyBtn.disabled = displayedBody === '';
  copyBodyBtn.addEventListener('click', () => {
    void copyText(displayedBody, copyBodyBtn, 'Response body');
  });
  bodyActions.appendChild(copyBodyBtn);

  bodyHeader.append(bodyTitle, bodyActions);
  container.appendChild(bodyHeader);

  if (displayedBody === '') {
    const emptyBody = document.createElement('p');
    emptyBody.className = 'empty-state';
    emptyBody.textContent = 'Response tidak memiliki body (0 bytes).';
    container.appendChild(emptyBody);
  } else {
    const body = document.createElement('pre');
    body.textContent = displayedBody;
    container.appendChild(body);
  }
}

function renderHistory(status) {
  const container = elements.historyContainer;
  if (!container) return;
  container.replaceChildren();

  if (elements.clearHistory) {
    elements.clearHistory.disabled = status.history.length === 0;
  }

  if (status.history.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = 'Belum ada history. Setiap request yang selesai dikirim akan tercatat otomatis di sini (tanpa kredensial sensitif).';
    container.appendChild(empty);
    return;
  }

  for (const item of status.history) {
    const article = document.createElement('article');
    article.className = 'history-item';

    const mainRow = document.createElement('div');
    mainRow.className = 'history-item-main';

    const method = document.createElement('span');
    method.className = `method-badge method-${String(item.request.method).toLowerCase()}`;
    method.textContent = item.request.method;

    const url = document.createElement('span');
    url.className = 'history-url';
    url.textContent = item.request.url;
    url.title = item.request.url;

    const actions = document.createElement('div');
    actions.className = 'history-actions';

    const loadButton = document.createElement('button');
    loadButton.type = 'button';
    loadButton.className = 'button button-quiet button-compact';
    loadButton.textContent = 'Muat';
    loadButton.addEventListener('click', () => {
      controller.loadHistoryItem(item.id);
      syncFormFromRequest();
      setFeedback('Request dimuat dari history.', 'info');
      setActiveView('request');
    });

    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'button button-danger button-compact';
    deleteButton.textContent = 'Hapus';
    deleteButton.addEventListener('click', () => {
      controller.deleteHistoryItem(item.id);
      setFeedback('Item history dihapus.', 'info');
      renderAll();
    });

    actions.append(loadButton, deleteButton);
    mainRow.append(method, url, actions);
    article.appendChild(mainRow);

    const meta = document.createElement('div');
    meta.className = 'history-meta';

    if (item.responseSummary && Number.isInteger(item.responseSummary.status)) {
      const codeBadge = document.createElement('span');
      codeBadge.className = `response-badge is-status ${statusClassForCode(item.responseSummary.status)}`.trim();
      codeBadge.textContent = `${item.responseSummary.status} ${item.responseSummary.statusText || ''}`.trim();
      meta.appendChild(codeBadge);
    }
    if (item.responseSummary && Number.isFinite(item.responseSummary.durationMs)) {
      const duration = document.createElement('span');
      duration.textContent = `${Math.round(item.responseSummary.durationMs)} ms`;
      meta.appendChild(duration);
    }
    if (item.responseSummary && Number.isInteger(item.responseSummary.bodySize)) {
      const size = document.createElement('span');
      size.textContent = formatBytes(item.responseSummary.bodySize);
      meta.appendChild(size);
    }
    const timestamp = formatTimestamp(item.createdAt);
    if (timestamp) {
      const time = document.createElement('span');
      time.textContent = timestamp;
      meta.appendChild(time);
    }

    if (meta.childElementCount > 0) {
      article.appendChild(meta);
    }

    container.appendChild(article);
  }
}

function renderCollections(status) {
  const container = elements.collectionContainer;
  if (!container) return;
  container.replaceChildren();

  if (elements.exportCollections) {
    elements.exportCollections.disabled = status.collections.length === 0;
  }

  if (status.collections.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = 'Belum ada collection. Susun request di tab Request, masukkan nama collection di atas, lalu klik "Simpan request".';
    container.appendChild(empty);
    return;
  }

  for (const collection of status.collections) {
    const article = document.createElement('article');
    article.className = 'collection-card';

    const header = document.createElement('div');
    header.className = 'collection-header';

    const titleGroup = document.createElement('div');
    titleGroup.className = 'collection-title-group';
    const title = document.createElement('h3');
    title.className = 'collection-title';
    title.textContent = collection.name;
    const count = document.createElement('span');
    count.className = 'collection-count';
    count.textContent = `${collection.requests.length} request`;
    titleGroup.append(title, count);

    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'button button-danger button-compact';
    deleteButton.textContent = 'Hapus collection';
    deleteButton.addEventListener('click', () => {
      controller.deleteCollection(collection.id);
      setFeedback(`Collection "${collection.name}" dihapus.`, 'info');
      renderAll();
    });
    header.append(titleGroup, deleteButton);
    article.appendChild(header);

    if (collection.requests.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent = 'Collection ini belum memiliki request.';
      article.appendChild(empty);
    } else {
      const list = document.createElement('div');
      list.className = 'collection-request-list';
      for (const [index, request] of collection.requests.entries()) {
        const row = document.createElement('div');
        row.className = 'collection-request';

        const method = document.createElement('span');
        method.className = `method-badge method-${String(request.method).toLowerCase()}`;
        method.textContent = request.method;

        const url = document.createElement('span');
        url.className = 'collection-url';
        url.textContent = request.url;
        url.title = request.url;

        const openButton = document.createElement('button');
        openButton.type = 'button';
        openButton.className = 'button button-quiet button-compact';
        openButton.textContent = 'Buka';
        openButton.addEventListener('click', () => {
          controller.loadCollectionRequest(collection.id, index);
          syncFormFromRequest();
          setFeedback(`Request dari "${collection.name}" siap dijalankan.`, 'info');
          setActiveView('request');
        });

        row.append(method, url, openButton);
        list.appendChild(row);
      }
      article.appendChild(list);
    }

    container.appendChild(article);
  }
}

function syncFormFromRequest() {
  const request = controller.getRequest();
  if (elements.method) elements.method.value = request.method;
  if (elements.url) elements.url.value = request.url;
  if (elements.timeout) elements.timeout.value = String(request.timeoutMs);
  if (elements.body) elements.body.value = request.body || '';

  const queryList = Array.isArray(request.queryParams) ? request.queryParams : [];
  const headerList = Array.isArray(request.headers)
    ? request.headers
    : Object.entries(request.headers || {}).map(([key, value]) => ({ key, value: String(value) }));

  state.queryRows = queryList.map((item, index) => ({ id: index + 1, ...item }));
  state.headerRows = headerList.map((item, index) => ({ id: index + 1, ...item }));
  if (state.queryRows.length === 0) state.queryRows = [{ id: 1, key: '', value: '', enabled: true }];
  if (state.headerRows.length === 0) state.headerRows = [{ id: 1, key: '', value: '' }];
  state.rowCounter = Math.max(state.queryRows.length, state.headerRows.length) + 1;

  clearValidationStates();
  renderQueryRows();
  renderHeaderRows();
  updateBodyHint();
  updateTabIndicators();
}

function collectRows() {
  const timeoutRaw = Number.parseInt(elements.timeout?.value || '', 10);
  controller.setRequest({
    method: elements.method?.value || 'GET',
    url: elements.url?.value || '',
    timeoutMs: Number.isNaN(timeoutRaw) ? 0 : timeoutRaw,
    queryParams: state.queryRows
      .filter((row) => String(row.key || '').trim() !== '')
      .map((row) => ({ key: row.key, value: row.value, enabled: row.enabled })),
    headers: state.headerRows
      .filter((row) => String(row.key || '').trim() !== '')
      .map((row) => ({ key: row.key, value: row.value })),
    body: elements.body?.value || '',
  });
}

function renderAll() {
  const status = controller.getStatus();
  updateResponseState(status);
  renderResponseView(status);
  renderHistory(status);
  renderCollections(status);
  renderFeedback();
  updateTabIndicators();
  updateBodyHint();

  if (elements.sendButton) {
    elements.sendButton.disabled = status.sending;
  }
  if (elements.cancelButton) {
    elements.cancelButton.disabled = !status.sending;
  }
  if (elements.historyCount) {
    elements.historyCount.textContent = String(status.history.length);
  }
  if (elements.collectionsCount) {
    elements.collectionsCount.textContent = String(status.collections.length);
  }
  if (elements.appStatus) {
    elements.appStatus.textContent = status.status;
  }
}

function setActiveView(viewName) {
  state.activeView = viewName;
  for (const [name, element] of Object.entries(elements.views)) {
    if (element) element.hidden = name !== viewName;
  }
  for (const button of elements.tabs) {
    const active = button.dataset.view === viewName;
    button.classList.toggle('is-active', active);
    if (active) {
      button.setAttribute('aria-current', 'page');
    } else {
      button.removeAttribute('aria-current');
    }
  }

  const meta = VIEW_META[viewName] || VIEW_META.request;
  if (elements.viewTitle) elements.viewTitle.textContent = meta.title;
  if (elements.viewDescription) elements.viewDescription.textContent = meta.description;
  renderAll();
}

function activateSection(name, focusTab = false) {
  state.activeSection = name;
  for (const tab of elements.sectionTabs || []) {
    const active = tab.dataset.section === name;
    tab.classList.toggle('is-active', active);
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    if (active && focusTab) {
      tab.focus();
    }
  }
  for (const panel of elements.sectionPanels || []) {
    panel.hidden = panel.dataset.sectionPanel !== name;
  }
}

async function handleSend() {
  clearValidationStates();
  collectRows();
  const pending = controller.send();
  renderAll();

  const result = await pending;
  if (result.ok) {
    setFeedback(
      result.httpOk
        ? `Request selesai (${result.status} ${result.statusText || ''}).`.trim()
        : `Server merespons HTTP ${result.status} ${result.statusText || ''}.`.trim(),
      result.httpOk ? 'success' : 'warning',
    );
  } else if (result.type === 'validation-error') {
    const errors = Array.isArray(result.errors) ? result.errors : ['Request tidak valid.'];
    setFeedback(errors.join(' '), 'error');
    applyValidationErrors(errors);
  } else if (result.type === 'aborted') {
    setFeedback('Request dibatalkan oleh pengguna.', 'warning');
  } else {
    setFeedback(result.error || 'Request gagal dikirim.', 'error');
  }
  renderAll();
}

function loadSampleRequest() {
  state.queryRows = [
    { id: state.rowCounter++, key: 'userId', value: '1', enabled: true },
    { id: state.rowCounter++, key: '_limit', value: '5', enabled: true },
  ];
  state.headerRows = [
    { id: state.rowCounter++, key: 'Accept', value: 'application/json' },
  ];
  if (elements.method) elements.method.value = 'GET';
  if (elements.url) elements.url.value = 'https://jsonplaceholder.typicode.com/posts';
  if (elements.timeout) elements.timeout.value = '10000';
  if (elements.body) elements.body.value = '';

  clearValidationStates();
  renderQueryRows();
  renderHeaderRows();
  collectRows();
  activateSection('params');
  setFeedback('Contoh request dimuat ke form. Tekan Send untuk menjalankan.', 'info');
  renderAll();
}

function resetWorkbenchForm() {
  state.queryRows = [{ id: state.rowCounter++, key: '', value: '', enabled: true }];
  state.headerRows = [{ id: state.rowCounter++, key: '', value: '' }];
  if (elements.method) elements.method.value = 'GET';
  if (elements.url) elements.url.value = '';
  if (elements.timeout) elements.timeout.value = '10000';
  if (elements.body) elements.body.value = '';

  clearValidationStates();
  renderQueryRows();
  renderHeaderRows();
  collectRows();
  setFeedback('Form request direset.', 'info');
  renderAll();
}

function initializeElements() {
  elements.appStatus = document.getElementById('app-status');
  elements.requestForm = document.getElementById('request-form');
  elements.method = document.getElementById('request-method');
  elements.url = document.getElementById('request-url');
  elements.timeout = document.getElementById('request-timeout');
  elements.body = document.getElementById('request-body');
  elements.bodyHint = document.getElementById('body-hint');
  elements.queryBody = document.getElementById('query-body');
  elements.headerBody = document.getElementById('header-body');
  elements.responseContainer = document.getElementById('response-container');
  elements.responseState = document.getElementById('response-state');
  elements.viewTitle = document.getElementById('view-title');
  elements.viewDescription = document.getElementById('view-description');
  elements.historyContainer = document.getElementById('history-container');
  elements.collectionContainer = document.getElementById('collection-container');
  elements.validationMessage = document.getElementById('validation-message');
  elements.tabs = Array.from(document.querySelectorAll('.tab-button'));
  elements.sectionTabs = Array.from(document.querySelectorAll('.section-tab'));
  elements.sectionPanels = Array.from(document.querySelectorAll('.section-panel'));
  elements.views = {
    request: document.getElementById('view-request'),
    history: document.getElementById('view-history'),
    collections: document.getElementById('view-collections'),
  };
  elements.sendButton = document.getElementById('send-button');
  elements.cancelButton = document.getElementById('cancel-button');
  elements.loadSample = document.getElementById('load-sample');
  elements.resetRequest = document.getElementById('reset-request');
  elements.addButtonQuery = document.getElementById('add-query');
  elements.addButtonHeader = document.getElementById('add-header');
  elements.formatJson = document.getElementById('format-json');
  elements.compactJson = document.getElementById('compact-json');
  elements.clearHistory = document.getElementById('clear-history');
  elements.saveCollection = document.getElementById('save-collection');
  elements.exportCollections = document.getElementById('export-collections');
  elements.importCollections = document.getElementById('import-collections');
  elements.collectionName = document.getElementById('collection-name');
  elements.historyCount = document.getElementById('history-count');
  elements.collectionsCount = document.getElementById('collections-count');
  elements.paramsCount = document.getElementById('params-count');
  elements.headersCount = document.getElementById('headers-count');
  elements.bodyBadge = document.getElementById('body-badge');
}

function initializeEvents() {
  elements.method?.addEventListener('change', () => {
    collectRows();
    updateBodyHint();
  });
  elements.url?.addEventListener('input', () => {
    elements.url.removeAttribute('aria-invalid');
    collectRows();
  });
  elements.timeout?.addEventListener('input', () => {
    elements.timeout.removeAttribute('aria-invalid');
    collectRows();
  });
  elements.body?.addEventListener('input', () => {
    elements.body.removeAttribute('aria-invalid');
    collectRows();
    updateBodyHint();
    updateTabIndicators();
  });

  elements.requestForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    void handleSend();
  });

  elements.cancelButton?.addEventListener('click', () => {
    const result = controller.cancel();
    if (result.ok) {
      setFeedback('Request dibatalkan.', 'warning');
    }
    renderAll();
  });

  elements.loadSample?.addEventListener('click', loadSampleRequest);
  elements.resetRequest?.addEventListener('click', resetWorkbenchForm);

  elements.addButtonQuery?.addEventListener('click', () => {
    state.queryRows.push({ id: state.rowCounter++, key: '', value: '', enabled: true });
    renderQueryRows();
    collectRows();
  });

  elements.addButtonHeader?.addEventListener('click', () => {
    state.headerRows.push({ id: state.rowCounter++, key: '', value: '' });
    renderHeaderRows();
    collectRows();
  });

  elements.formatJson?.addEventListener('click', () => {
    const raw = elements.body?.value || '';
    const result = formatJsonText(raw, 2);
    if (!result.ok) {
      elements.body?.setAttribute('aria-invalid', 'true');
      setFeedback(result.error || 'JSON body tidak valid.', 'error');
      updateBodyHint();
      elements.body?.focus();
      return;
    }
    if (elements.body) elements.body.value = result.formatted;
    elements.body?.removeAttribute('aria-invalid');
    collectRows();
    updateBodyHint();
    setFeedback('JSON body dirapikan.', 'success');
  });

  elements.compactJson?.addEventListener('click', () => {
    const raw = elements.body?.value || '';
    const result = compactJsonText(raw);
    if (!result.ok) {
      elements.body?.setAttribute('aria-invalid', 'true');
      setFeedback(result.error || 'JSON body tidak valid.', 'error');
      updateBodyHint();
      elements.body?.focus();
      return;
    }
    if (elements.body) elements.body.value = result.compact;
    elements.body?.removeAttribute('aria-invalid');
    collectRows();
    updateBodyHint();
    setFeedback('JSON body dipadatkan.', 'success');
  });

  elements.clearHistory?.addEventListener('click', () => {
    controller.clearHistory();
    setFeedback('Semua history berhasil dihapus.', 'info');
    renderAll();
  });

  elements.saveCollection?.addEventListener('click', () => {
    collectRows();
    const name = elements.collectionName?.value || '';
    const result = controller.saveCollection(name);
    if (result.ok) {
      if (elements.collectionName) elements.collectionName.value = '';
      setFeedback(`Collection "${result.collection?.name || name.trim()}" disimpan.`, 'success');
    } else {
      setFeedback(result.error || 'Gagal menyimpan collection.', 'error');
    }
    renderAll();
  });

  elements.exportCollections?.addEventListener('click', () => {
    const result = controller.exportCollections();
    if (result.ok) {
      const blob = new Blob([JSON.stringify(result.collections, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'devpanel-collections.json';
      link.click();
      URL.revokeObjectURL(url);
      setFeedback('Collections berhasil diexport ke JSON.', 'success');
    } else {
      setFeedback(result.error || 'Gagal mengexport collections.', 'error');
    }
  });

  elements.importCollections?.addEventListener('change', async (event) => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    if (file.size > MAX_IMPORT_FILE_BYTES) {
      setFeedback('Ukuran file import melebihi batas maksimum 2 MiB.', 'error');
      input.value = '';
      return;
    }
    try {
      const text = await file.text();
      const result = controller.importCollections(text);
      if (result.ok) {
        setFeedback(`Import berhasil (${result.collections.length} collection).`, 'success');
      } else {
        setFeedback(result.error || 'Import collection gagal.', 'error');
      }
    } catch {
      setFeedback('File JSON gagal dibaca dari perangkat.', 'error');
    } finally {
      input.value = '';
      renderAll();
    }
  });

  for (const button of elements.tabs) {
    button.dataset.view = button.id.replace('tab-', '');
    button.addEventListener('click', () => {
      setFeedback('', '');
      setActiveView(button.dataset.view);
    });
  }

  for (const [index, tab] of elements.sectionTabs.entries()) {
    tab.addEventListener('click', () => activateSection(tab.dataset.section));
    tab.addEventListener('keydown', (event) => {
      const tabs = elements.sectionTabs;
      let targetIndex = -1;
      if (event.key === 'ArrowRight') {
        targetIndex = (index + 1) % tabs.length;
      } else if (event.key === 'ArrowLeft') {
        targetIndex = (index - 1 + tabs.length) % tabs.length;
      } else if (event.key === 'Home') {
        targetIndex = 0;
      } else if (event.key === 'End') {
        targetIndex = tabs.length - 1;
      }
      if (targetIndex >= 0) {
        event.preventDefault();
        activateSection(tabs[targetIndex].dataset.section, true);
      }
    });
  }

  document.addEventListener('keydown', (event) => {
    if (state.activeView !== 'request') return;
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      if (!controller.getStatus().sending) {
        void handleSend();
      }
    } else if (event.key === 'Escape' && controller.getStatus().sending) {
      event.preventDefault();
      const result = controller.cancel();
      if (result.ok) {
        setFeedback('Request dibatalkan.', 'warning');
      }
      renderAll();
    }
  });

  activateSection('params');
}

async function initializeApp() {
  controller = createWorkbenchController();
  initializeElements();
  initializeEvents();
  renderQueryRows();
  renderHeaderRows();
  collectRows();
  setActiveView('request');
  renderAll();
}

if (typeof document !== 'undefined') {
  void initializeApp();
}

export { initializeApp, createWorkbenchController, controller };
