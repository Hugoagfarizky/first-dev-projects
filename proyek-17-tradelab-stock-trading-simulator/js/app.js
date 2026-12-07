import {
  renderMarketTable,
  renderStockDetail,
  formatMoney,
  formatSignedMoney,
  formatPercent,
  formatDateTime,
  createTrendBadge,
} from './ui.js';
import { getStockCatalog, getStockBySymbol } from './market-data.js';
import { createTradingController } from './trading-controller.js';
import { TRADE_LIMITS } from './trade-model.js';

const stocks = getStockCatalog();

const state = {
  selectedSymbol: stocks[0]?.symbol ?? '',
  search: '',
  sector: 'Semua',
  activeView: 'market',
  qtyTouched: false,
};

const elements = {
  status: document.getElementById('app-status'),
  autosaveBadge: document.getElementById('autosave-badge'),
  headerCash: document.getElementById('header-cash'),
  headerEquity: document.getElementById('header-equity'),
  search: document.getElementById('search-stock'),
  sectorFilter: document.getElementById('sector-filter'),
  marketTableContainer: document.getElementById('market-table-container'),
  marketEmpty: document.getElementById('market-empty'),
  resetMarketFilters: document.getElementById('reset-market-filters'),
  detail: document.getElementById('stock-detail'),
  tablist: document.querySelector('[role="tablist"]'),
  tabs: Array.from(document.querySelectorAll('.tab-button')),
  tabPortfolioCount: document.getElementById('tab-portfolio-count'),
  tabHistoryCount: document.getElementById('tab-history-count'),
  views: {
    market: document.getElementById('view-market'),
    portfolio: document.getElementById('view-portfolio'),
    history: document.getElementById('view-history'),
  },
  storageStatus: document.getElementById('storage-status'),
  portfolioSummary: document.getElementById('portfolio-summary'),
  tradeForm: document.getElementById('trade-form'),
  tradeSymbol: document.getElementById('trade-symbol'),
  tradeQuantity: document.getElementById('trade-quantity'),
  tradeQtyHint: document.getElementById('trade-qty-hint'),
  tradeQtyError: document.getElementById('trade-qty-error'),
  tradePrice: document.getElementById('trade-price'),
  tradeHoldingPill: document.getElementById('trade-holding-pill'),
  previewTotal: document.getElementById('preview-total'),
  previewCash: document.getElementById('preview-cash'),
  previewCashAfter: document.getElementById('preview-cash-after'),
  quickQtyButtons: Array.from(document.querySelectorAll('.quick-qty [data-qty]')),
  buyButton: document.getElementById('buy-button'),
  sellButton: document.getElementById('sell-button'),
  tradeMessage: document.getElementById('trade-message'),
  positionTableWrap: document.getElementById('position-table-wrap'),
  positionTableBody: document.getElementById('position-table-body'),
  positionEmpty: document.getElementById('position-empty'),
  watchlistSymbol: document.getElementById('watchlist-symbol'),
  watchlistAdd: document.getElementById('watchlist-add'),
  watchlistMessage: document.getElementById('watchlist-message'),
  watchlistList: document.getElementById('watchlist-list'),
  watchlistEmpty: document.getElementById('watchlist-empty'),
  resetPortfolio: document.getElementById('reset-portfolio'),
  resetDialog: document.getElementById('reset-dialog'),
  historyTableWrap: document.getElementById('history-table-wrap'),
  historyTableBody: document.getElementById('history-table-body'),
  historyEmpty: document.getElementById('history-empty'),
};

const controller = createTradingController({ now: () => new Date().toISOString() });

const AUTOSAVE_LABELS = {
  idle: 'Siap',
  scheduled: 'Menjadwalkan...',
  saving: 'Menyimpan...',
  saved: 'Tersimpan',
  error: 'Gagal simpan',
  cancelling: 'Membatalkan...',
  cancelled: 'Dibatalkan',
  disposing: 'Menutup...',
  disposed: 'Nonaktif',
};

function filteredStocks() {
  const query = state.search.trim().toLowerCase();
  return stocks.filter((stock) => {
    const matchesSector = state.sector === 'Semua' || stock.sector === state.sector;
    const matchesQuery = query === ''
      || stock.symbol.toLowerCase().includes(query)
      || stock.name.toLowerCase().includes(query);
    return matchesSector && matchesQuery;
  });
}

function updateStatus(text) {
  if (elements.status && elements.status.textContent !== text) {
    elements.status.textContent = text;
  }
}

function renderAutosaveBadge(autosaveStatus) {
  if (!elements.autosaveBadge || !autosaveStatus) {
    return;
  }
  const currentState = autosaveStatus.state || 'idle';
  elements.autosaveBadge.dataset.state = currentState;
  elements.autosaveBadge.textContent = AUTOSAVE_LABELS[currentState] ?? currentState;
}

function setFormMessage(element, text, tone = 'neutral') {
  if (!element) {
    return;
  }
  element.textContent = text;
  element.classList.remove('is-success', 'is-error');
  if (tone === 'success') {
    element.classList.add('is-success');
  } else if (tone === 'error') {
    element.classList.add('is-error');
  }
}

function setQuantityError(message) {
  if (!elements.tradeQuantity || !elements.tradeQtyError) {
    return;
  }
  elements.tradeQuantity.setAttribute('aria-invalid', 'true');
  elements.tradeQuantity.setAttribute('aria-describedby', 'trade-qty-hint trade-qty-error');
  elements.tradeQuantity.classList.add('is-invalid');
  elements.tradeQtyError.textContent = message;
  elements.tradeQtyError.hidden = false;
}

function clearQuantityError() {
  if (!elements.tradeQuantity || !elements.tradeQtyError) {
    return;
  }
  elements.tradeQuantity.setAttribute('aria-invalid', 'false');
  elements.tradeQuantity.setAttribute('aria-describedby', 'trade-qty-hint');
  elements.tradeQuantity.classList.remove('is-invalid');
  elements.tradeQtyError.textContent = '';
  elements.tradeQtyError.hidden = true;
}

function parseQuantityInput() {
  const raw = elements.tradeQuantity?.value?.trim() ?? '';
  if (!raw) {
    return { valid: false, empty: true, error: 'Masukkan jumlah lembar saham.' };
  }
  if (!/^\d+$/.test(raw)) {
    return { valid: false, empty: false, error: 'Jumlah transaksi harus berupa bilangan bulat positif.' };
  }
  const quantity = Number.parseInt(raw, 10);
  if (!Number.isSafeInteger(quantity) || quantity <= 0) {
    return { valid: false, empty: false, error: 'Jumlah minimal adalah 1 lembar.' };
  }
  if (quantity > TRADE_LIMITS.maxQuantity) {
    return {
      valid: false,
      empty: false,
      error: `Jumlah maksimal per transaksi adalah ${TRADE_LIMITS.maxQuantity.toLocaleString('id-ID')} lembar.`,
    };
  }
  return { valid: true, empty: false, quantity };
}

function renderSectorFilter() {
  if (!elements.sectorFilter) {
    return;
  }
  for (const sector of [...new Set(stocks.map((stock) => stock.sector))]) {
    const option = document.createElement('option');
    option.value = sector;
    option.textContent = sector;
    elements.sectorFilter.appendChild(option);
  }
}

function renderTradeSymbolOptions() {
  if (!elements.tradeSymbol) {
    return;
  }
  elements.tradeSymbol.replaceChildren();
  for (const stock of stocks) {
    const option = document.createElement('option');
    option.value = stock.symbol;
    option.textContent = `${stock.symbol} — ${stock.name}`;
    elements.tradeSymbol.appendChild(option);
  }
  if (state.selectedSymbol) {
    elements.tradeSymbol.value = state.selectedSymbol;
  }
  updateTradePrice();
}

function getOwnedPosition(symbol) {
  const summary = controller.getSummary();
  return summary.positions.find((position) => position.symbol === symbol) ?? null;
}

function updateTradePrice() {
  const stock = getStockBySymbol(elements.tradeSymbol?.value || state.selectedSymbol);
  if (elements.tradePrice) {
    elements.tradePrice.value = stock ? formatMoney(stock.price) : '';
  }
  updateTradePreview();
}

function updateTradePreview() {
  const symbol = elements.tradeSymbol?.value || state.selectedSymbol;
  const stock = getStockBySymbol(symbol);
  const summary = controller.getSummary();
  const position = summary.positions.find((item) => item.symbol === symbol);
  const owned = position?.quantity ?? 0;

  if (elements.tradeHoldingPill) {
    elements.tradeHoldingPill.textContent = `Kepemilikan: ${owned.toLocaleString('id-ID')} lbr`;
  }
  if (elements.tradeQtyHint) {
    elements.tradeQtyHint.textContent = `Kas: ${formatMoney(summary.cash)} · Tersedia jual: ${owned.toLocaleString('id-ID')} lbr`;
  }
  if (elements.sellButton) {
    elements.sellButton.disabled = owned === 0;
  }
  if (elements.previewCash) {
    elements.previewCash.textContent = formatMoney(summary.cash);
  }

  const parsed = parseQuantityInput();
  if (!stock || !parsed.valid) {
    if (elements.previewTotal) {
      elements.previewTotal.textContent = 'Rp 0';
    }
    if (elements.previewCashAfter) {
      elements.previewCashAfter.textContent = formatMoney(summary.cash);
      elements.previewCashAfter.classList.remove('negative');
    }
    return;
  }

  const total = stock.price * parsed.quantity;
  const cashAfter = summary.cash - total;
  if (elements.previewTotal) {
    elements.previewTotal.textContent = formatMoney(total);
  }
  if (elements.previewCashAfter) {
    if (cashAfter >= 0) {
      elements.previewCashAfter.textContent = formatMoney(cashAfter);
      elements.previewCashAfter.classList.remove('negative');
    } else {
      elements.previewCashAfter.textContent = `Kurang ${formatMoney(Math.abs(cashAfter))}`;
      elements.previewCashAfter.classList.add('negative');
    }
  }
}

function renderHeaderMetrics() {
  const summary = controller.getSummary();
  if (elements.headerCash) {
    elements.headerCash.textContent = formatMoney(summary.cash);
  }
  if (elements.headerEquity) {
    elements.headerEquity.textContent = formatMoney(summary.totalEquity);
  }

  const portfolio = controller.getPortfolio();
  if (elements.tabPortfolioCount) {
    elements.tabPortfolioCount.textContent = String(summary.positions.length);
    elements.tabPortfolioCount.hidden = summary.positions.length === 0;
  }
  if (elements.tabHistoryCount) {
    elements.tabHistoryCount.textContent = String(portfolio.transactions.length);
    elements.tabHistoryCount.hidden = portfolio.transactions.length === 0;
  }
}

function renderSummary() {
  if (!elements.portfolioSummary) {
    return;
  }
  const summary = controller.getSummary();
  elements.portfolioSummary.replaceChildren();
  const cards = [
    { label: 'Saldo kas', value: formatMoney(summary.cash), signed: false, raw: summary.cash, primary: false },
    { label: 'Nilai saham', value: formatMoney(summary.marketValue), signed: false, raw: summary.marketValue, primary: false },
    { label: 'Total ekuitas', value: formatMoney(summary.totalEquity), signed: false, raw: summary.totalEquity, primary: true },
    { label: 'Realized P/L', value: formatSignedMoney(summary.realizedProfitLoss), signed: true, raw: summary.realizedProfitLoss, primary: false },
    { label: 'Unrealized P/L', value: formatSignedMoney(summary.unrealizedProfitLoss), signed: true, raw: summary.unrealizedProfitLoss, primary: false },
  ];
  for (const card of cards) {
    const article = document.createElement('article');
    article.className = card.primary ? 'summary-card is-primary' : 'summary-card';
    const label = document.createElement('span');
    label.textContent = card.label;
    const value = document.createElement('strong');
    if (card.signed) {
      value.appendChild(createTrendBadge(card.raw, formatSignedMoney));
    } else {
      value.textContent = card.value;
    }
    article.append(label, value);
    elements.portfolioSummary.appendChild(article);
  }
}

function renderPositions() {
  if (!elements.positionTableBody) {
    return;
  }
  const summary = controller.getSummary();
  elements.positionTableBody.replaceChildren();

  const hasPositions = summary.positions.length > 0;
  if (elements.positionTableWrap) {
    elements.positionTableWrap.hidden = !hasPositions;
  }
  if (elements.positionEmpty) {
    elements.positionEmpty.hidden = hasPositions;
  }
  if (!hasPositions) {
    return;
  }

  for (const position of summary.positions) {
    const row = document.createElement('tr');
    row.className = 'is-clickable';

    const symbolCell = document.createElement('td');
    const symbolButton = document.createElement('button');
    symbolButton.type = 'button';
    symbolButton.className = 'stock-button';
    symbolButton.textContent = position.symbol;
    symbolButton.setAttribute('aria-label', `Pilih ${position.symbol} di formulir transaksi`);
    const selectPosition = () => {
      state.selectedSymbol = position.symbol;
      if (elements.tradeSymbol) {
        elements.tradeSymbol.value = position.symbol;
      }
      render();
      elements.tradeQuantity?.focus();
    };
    symbolButton.addEventListener('click', (event) => {
      event.stopPropagation();
      selectPosition();
    });
    symbolCell.appendChild(symbolButton);
    row.appendChild(symbolCell);

    const qtyCell = document.createElement('td');
    qtyCell.className = 'is-numeric';
    qtyCell.textContent = position.quantity.toLocaleString('id-ID');
    row.appendChild(qtyCell);

    const avgCell = document.createElement('td');
    avgCell.className = 'is-numeric';
    avgCell.textContent = formatMoney(position.averageCost);
    row.appendChild(avgCell);

    const marketPriceCell = document.createElement('td');
    marketPriceCell.className = 'is-numeric';
    marketPriceCell.textContent = position.marketPrice === null ? 'N/A' : formatMoney(position.marketPrice);
    row.appendChild(marketPriceCell);

    const marketValueCell = document.createElement('td');
    marketValueCell.className = 'is-numeric';
    marketValueCell.textContent = formatMoney(position.marketValue);
    row.appendChild(marketValueCell);

    const pnlCell = document.createElement('td');
    pnlCell.className = 'is-numeric';
    if (position.unrealizedProfitLoss === null) {
      pnlCell.textContent = 'N/A';
    } else {
      pnlCell.appendChild(createTrendBadge(position.unrealizedProfitLoss, formatSignedMoney));
    }
    row.appendChild(pnlCell);

    row.addEventListener('click', (event) => {
      if (event.target.closest('button')) {
        return;
      }
      selectPosition();
    });

    elements.positionTableBody.appendChild(row);
  }
}

function renderHistory() {
  if (!elements.historyTableBody) {
    return;
  }
  const portfolio = controller.getPortfolio();
  elements.historyTableBody.replaceChildren();

  const hasTransactions = portfolio.transactions.length > 0;
  if (elements.historyTableWrap) {
    elements.historyTableWrap.hidden = !hasTransactions;
  }
  if (elements.historyEmpty) {
    elements.historyEmpty.hidden = hasTransactions;
  }
  if (!hasTransactions) {
    return;
  }

  for (const transaction of portfolio.transactions) {
    const row = document.createElement('tr');

    const timeCell = document.createElement('td');
    const timeEl = document.createElement('time');
    timeEl.dateTime = transaction.timestamp;
    timeEl.textContent = formatDateTime(transaction.timestamp);
    timeCell.appendChild(timeEl);
    row.appendChild(timeCell);

    const typeCell = document.createElement('td');
    const badge = document.createElement('span');
    badge.className = `type-badge ${transaction.type === 'buy' ? 'is-buy' : 'is-sell'}`;
    badge.textContent = transaction.type === 'buy' ? 'Beli' : 'Jual';
    typeCell.appendChild(badge);
    row.appendChild(typeCell);

    const symCell = document.createElement('td');
    symCell.className = 'watchlist-sym';
    symCell.textContent = transaction.symbol;
    row.appendChild(symCell);

    const qtyCell = document.createElement('td');
    qtyCell.className = 'is-numeric';
    qtyCell.textContent = transaction.quantity.toLocaleString('id-ID');
    row.appendChild(qtyCell);

    const priceCell = document.createElement('td');
    priceCell.className = 'is-numeric';
    priceCell.textContent = formatMoney(transaction.price);
    row.appendChild(priceCell);

    const totalCell = document.createElement('td');
    totalCell.className = 'is-numeric';
    totalCell.textContent = formatMoney(transaction.total);
    row.appendChild(totalCell);

    elements.historyTableBody.appendChild(row);
  }
}

function renderWatchlist() {
  if (!elements.watchlistList || !elements.watchlistSymbol) {
    return;
  }
  const currentChoice = elements.watchlistSymbol.value;
  elements.watchlistSymbol.replaceChildren();
  for (const stock of stocks) {
    const option = document.createElement('option');
    option.value = stock.symbol;
    option.textContent = `${stock.symbol} — ${stock.name}`;
    elements.watchlistSymbol.appendChild(option);
  }
  if (currentChoice && stocks.some((stock) => stock.symbol === currentChoice)) {
    elements.watchlistSymbol.value = currentChoice;
  }

  const watchlist = controller.getWatchlist();
  elements.watchlistList.replaceChildren();

  if (elements.watchlistEmpty) {
    elements.watchlistEmpty.hidden = watchlist.length > 0;
  }

  for (const symbol of watchlist) {
    const stock = getStockBySymbol(symbol);
    const item = document.createElement('li');
    item.className = 'watchlist-item';

    const meta = document.createElement('div');
    meta.className = 'watchlist-meta';

    const titleRow = document.createElement('div');
    titleRow.className = 'watchlist-title-row';

    const sym = document.createElement('span');
    sym.className = 'watchlist-sym';
    sym.textContent = symbol;

    const name = document.createElement('span');
    name.className = 'watchlist-name';
    name.textContent = stock ? stock.name : '';

    titleRow.append(sym, name);

    const quote = document.createElement('div');
    quote.className = 'watchlist-quote';
    if (stock) {
      const priceSpan = document.createElement('span');
      priceSpan.textContent = formatMoney(stock.price);
      quote.append(priceSpan, createTrendBadge(stock.changePercent, formatPercent));
    }

    meta.append(titleRow, quote);

    const actions = document.createElement('div');
    actions.className = 'watchlist-item-actions';

    const inspectButton = document.createElement('button');
    inspectButton.type = 'button';
    inspectButton.className = 'btn btn-secondary btn-sm';
    inspectButton.textContent = 'Lihat';
    inspectButton.setAttribute('aria-label', `Lihat detail ${symbol} di pasar`);
    inspectButton.addEventListener('click', () => {
      state.selectedSymbol = symbol;
      setActiveView('market', { focusTab: false });
      render();
    });

    const removeButton = document.createElement('button');
    removeButton.type = 'button';
    removeButton.className = 'btn btn-danger-ghost btn-sm';
    removeButton.textContent = 'Hapus';
    removeButton.setAttribute('aria-label', `Hapus ${symbol} dari watchlist`);
    removeButton.addEventListener('click', () => {
      controller.removeFromWatchlist(symbol);
      setFormMessage(elements.watchlistMessage, `${symbol} dihapus dari watchlist.`);
      render();
    });

    actions.append(inspectButton, removeButton);
    item.append(meta, actions);
    elements.watchlistList.appendChild(item);
  }
}

function renderStorageStatus() {
  if (!elements.storageStatus) {
    return;
  }
  const status = controller.getStorageStatus();
  const autosaveStatus = controller.getAutosaveStatus();
  const autosaveLabel = AUTOSAVE_LABELS[autosaveStatus.state] ?? autosaveStatus.state;

  let text = '';
  let bannerClass = 'status-banner';

  if (status === 'loaded') {
    text = `Portofolio dimuat dari penyimpanan lokal. Status autosave: ${autosaveLabel}.`;
    if (autosaveStatus.state === 'saved') {
      bannerClass = 'status-banner is-saved';
    }
  } else if (status === 'empty') {
    text = `Sesi portofolio baru dimulai. Status autosave: ${autosaveLabel}.`;
    if (autosaveStatus.state === 'saved') {
      bannerClass = 'status-banner is-saved';
    }
  } else if (status === 'corrupt' || status === 'unsupported-schema') {
    text = `Data penyimpanan ${status} tidak ditimpa otomatis. Lakukan transaksi baru atau reset untuk menimpa.`;
    bannerClass = 'status-banner is-warning';
  } else {
    text = 'Penyimpanan lokal tidak tersedia atau gagal dibaca; sesi hanya tersimpan di memori.';
    bannerClass = 'status-banner is-error';
  }

  if (autosaveStatus.state === 'error') {
    text = `Autosave gagal: ${autosaveStatus.lastError ?? 'kesalahan penyimpanan'}. Perubahan tetap aktif di sesi ini.`;
    bannerClass = 'status-banner is-error';
  }

  elements.storageStatus.className = bannerClass;
  if (elements.storageStatus.textContent !== text) {
    elements.storageStatus.textContent = text;
  }
}

function renderPortfolioView() {
  renderSummary();
  renderPositions();
  renderHistory();
  renderWatchlist();
  renderStorageStatus();
  updateTradePreview();
}

function toggleWatchlistSymbol(symbol) {
  const inWatchlist = controller.getWatchlist().includes(symbol);
  if (inWatchlist) {
    controller.removeFromWatchlist(symbol);
    setFormMessage(elements.watchlistMessage, `${symbol} dihapus dari watchlist.`);
  } else {
    const result = controller.addToWatchlist(symbol);
    if (!result.ok) {
      setFormMessage(elements.watchlistMessage, result.error, 'error');
    } else {
      setFormMessage(elements.watchlistMessage, `${symbol} ditambahkan ke watchlist.`, 'success');
    }
  }
  render();
}

function openTradeForSymbol(symbol) {
  state.selectedSymbol = symbol;
  if (elements.tradeSymbol) {
    elements.tradeSymbol.value = symbol;
  }
  setActiveView('portfolio');
  render();
  elements.tradeQuantity?.focus();
}

function render() {
  const visibleStocks = filteredStocks();
  const selectedStock = stocks.find((stock) => stock.symbol === state.selectedSymbol) ?? visibleStocks[0] ?? stocks[0];

  if (selectedStock && state.selectedSymbol !== selectedStock.symbol) {
    state.selectedSymbol = selectedStock.symbol;
  }

  renderMarketTable(elements.marketTableContainer, visibleStocks, state.selectedSymbol, (symbol) => {
    state.selectedSymbol = symbol;
    render();
  });

  if (elements.marketTableContainer) {
    elements.marketTableContainer.hidden = visibleStocks.length === 0;
  }
  if (elements.marketEmpty) {
    elements.marketEmpty.hidden = visibleStocks.length > 0;
  }

  if (elements.detail && selectedStock) {
    const owned = getOwnedPosition(selectedStock.symbol);
    const inWatchlist = controller.getWatchlist().includes(selectedStock.symbol);
    renderStockDetail(elements.detail, selectedStock, {
      ownedQuantity: owned?.quantity ?? 0,
      averageCost: owned?.averageCost ?? 0,
      inWatchlist,
      onTrade: openTradeForSymbol,
      onToggleWatchlist: toggleWatchlistSymbol,
    });
  }

  if (elements.tradeSymbol && state.selectedSymbol) {
    elements.tradeSymbol.value = state.selectedSymbol;
    updateTradePrice();
  }

  renderHeaderMetrics();
  renderPortfolioView();
  renderAutosaveBadge(controller.getAutosaveStatus());

  updateStatus(`Data sintetis lokal: ${stocks.length} emiten aktif.`);
}

function setActiveView(viewName, { focusTab = false } = {}) {
  state.activeView = viewName;
  for (const [name, element] of Object.entries(elements.views)) {
    if (element) {
      const active = name === viewName;
      element.hidden = !active;
      element.classList.toggle('is-active', active);
    }
  }

  let activeButton = null;
  for (const button of elements.tabs) {
    const buttonView = button.dataset.view || button.id.replace('tab-', '');
    button.dataset.view = buttonView;
    const isSelected = buttonView === viewName;
    button.setAttribute('aria-selected', String(isSelected));
    button.setAttribute('tabindex', isSelected ? '0' : '-1');
    if (isSelected) {
      activeButton = button;
    }
  }

  if (activeButton) {
    if (typeof activeButton.scrollIntoView === 'function') {
      activeButton.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    if (focusTab) {
      activeButton.focus();
    }
  }

  if (viewName === 'portfolio' || viewName === 'history') {
    renderPortfolioView();
  }
}

function initializeTabs() {
  for (const button of elements.tabs) {
    button.dataset.view = button.dataset.view || button.id.replace('tab-', '');
    button.addEventListener('click', () => {
      setActiveView(button.dataset.view);
    });
  }

  elements.tablist?.addEventListener('keydown', (event) => {
    const currentIndex = elements.tabs.indexOf(document.activeElement);
    if (currentIndex === -1) {
      return;
    }

    let nextIndex = null;
    if (event.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % elements.tabs.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + elements.tabs.length) % elements.tabs.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = elements.tabs.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      const targetTab = elements.tabs[nextIndex];
      const targetView = targetTab.dataset.view || targetTab.id.replace('tab-', '');
      setActiveView(targetView, { focusTab: true });
    }
  });

  setActiveView(state.activeView);
}

function initializeFilters() {
  elements.search?.addEventListener('input', (event) => {
    state.search = event.target.value;
    render();
  });

  elements.sectorFilter?.addEventListener('change', (event) => {
    state.sector = event.target.value;
    render();
  });

  elements.resetMarketFilters?.addEventListener('click', () => {
    state.search = '';
    state.sector = 'Semua';
    if (elements.search) {
      elements.search.value = '';
    }
    if (elements.sectorFilter) {
      elements.sectorFilter.value = 'Semua';
    }
    render();
    elements.search?.focus();
  });
}

async function handleTrade(type) {
  const symbol = elements.tradeSymbol?.value || state.selectedSymbol;
  const parsed = parseQuantityInput();
  if (!parsed.valid) {
    state.qtyTouched = true;
    setQuantityError(parsed.error);
    setFormMessage(elements.tradeMessage, parsed.error, 'error');
    elements.tradeQuantity?.focus();
    return;
  }

  clearQuantityError();
  const method = type === 'buy' ? controller.buy.bind(controller) : controller.sell.bind(controller);
  const result = await method({ symbol, quantity: parsed.quantity });

  if (result.ok) {
    setFormMessage(
      elements.tradeMessage,
      `${type === 'buy' ? 'Beli' : 'Jual'} ${parsed.quantity.toLocaleString('id-ID')} ${symbol} berhasil.`,
      'success',
    );
    if (elements.tradeQuantity) {
      elements.tradeQuantity.value = '';
    }
    state.qtyTouched = false;
  } else {
    setFormMessage(elements.tradeMessage, result.error, 'error');
  }
  render();
}

function initializeTradeForm() {
  elements.tradeForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    void handleTrade('buy');
  });

  elements.tradeSymbol?.addEventListener('change', () => {
    state.selectedSymbol = elements.tradeSymbol.value;
    clearQuantityError();
    setFormMessage(elements.tradeMessage, '');
    updateTradePrice();
    render();
  });

  elements.tradeQuantity?.addEventListener('input', () => {
    const parsed = parseQuantityInput();
    if (parsed.valid || parsed.empty) {
      clearQuantityError();
    } else if (state.qtyTouched) {
      setQuantityError(parsed.error);
    }
    updateTradePreview();
  });

  elements.tradeQuantity?.addEventListener('blur', () => {
    const parsed = parseQuantityInput();
    if (!parsed.empty && !parsed.valid) {
      state.qtyTouched = true;
      setQuantityError(parsed.error);
    }
  });

  for (const chip of elements.quickQtyButtons) {
    chip.addEventListener('click', () => {
      const symbol = elements.tradeSymbol?.value || state.selectedSymbol;
      const stock = getStockBySymbol(symbol);
      const summary = controller.getSummary();
      const owned = getOwnedPosition(symbol)?.quantity ?? 0;

      let targetQty = 1;
      if (chip.dataset.qty === 'max') {
        const maxBuy = stock && stock.price > 0 ? Math.floor(summary.cash / stock.price) : 0;
        const candidate = maxBuy > 0 ? maxBuy : owned;
        targetQty = Math.max(1, Math.min(TRADE_LIMITS.maxQuantity, candidate));
      } else {
        targetQty = Number.parseInt(chip.dataset.qty ?? '1', 10);
      }

      if (elements.tradeQuantity) {
        elements.tradeQuantity.value = String(targetQty);
        clearQuantityError();
        updateTradePreview();
        elements.tradeQuantity.focus();
      }
    });
  }

  elements.buyButton?.addEventListener('click', () => {
    void handleTrade('buy');
  });
  elements.sellButton?.addEventListener('click', () => {
    void handleTrade('sell');
  });
}

function initializeWatchlist() {
  elements.watchlistAdd?.addEventListener('click', () => {
    const symbol = elements.watchlistSymbol?.value;
    const result = controller.addToWatchlist(symbol);
    if (!result.ok) {
      setFormMessage(elements.watchlistMessage, result.error, 'error');
    } else {
      setFormMessage(elements.watchlistMessage, `${symbol} ditambahkan ke watchlist.`, 'success');
    }
    render();
  });
}

async function performPortfolioReset() {
  await controller.reset();
  if (elements.tradeQuantity) {
    elements.tradeQuantity.value = '';
  }
  state.qtyTouched = false;
  clearQuantityError();
  setFormMessage(elements.tradeMessage, 'Portofolio telah direset ke saldo awal Rp 10.000.000.', 'success');
  render();
}

function initializeReset() {
  if (elements.resetDialog && typeof elements.resetDialog.showModal === 'function') {
    elements.resetPortfolio?.addEventListener('click', () => {
      elements.resetDialog.showModal();
    });

    elements.resetDialog.addEventListener('close', () => {
      const outcome = elements.resetDialog.returnValue;
      elements.resetDialog.returnValue = '';
      if (outcome === 'confirm') {
        void performPortfolioReset();
      }
    });
    return;
  }

  elements.resetPortfolio?.addEventListener('click', async () => {
    const confirmed = globalThis.confirm('Reset portofolio ke saldo awal? Transaksi akan dihapus.');
    if (!confirmed) {
      return;
    }
    await performPortfolioReset();
  });
}

async function initializeApp() {
  await controller.init();

  renderSectorFilter();
  renderTradeSymbolOptions();
  initializeTabs();
  initializeFilters();
  initializeTradeForm();
  initializeWatchlist();
  initializeReset();

  controller.subscribeAutosave((autosaveStatus) => {
    renderAutosaveBadge(autosaveStatus);
    renderStorageStatus();
  });
  render();
}

if (typeof document !== 'undefined') {
  void initializeApp();
}

export { initializeApp, stocks, state, controller };
