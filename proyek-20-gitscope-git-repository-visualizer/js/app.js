import { createGitScopeController } from './app-controller.js';
import { validateRepositoryUrl } from './url-validator.js';
import { createGitHubApiClient } from './github-api-client.js';
import { buildCommitGraph } from './commit-graph.js';
import { renderCommitGraph } from './commit-graph-renderer.js';
import {
  announceStatus,
  clearContainer,
  createTextElement,
  setHidden,
  setText,
} from './ui.js';
import { formatNumber, formatDate, formatRateLimit, sanitizeExternalUrl } from './formatters.js';
import { parsePatch } from './patch-viewer.js';

const elements = {};
let controller = null;
let selectedComparisonFile = null;
let drawerMediaQuery = null;

function collectElements() {
  elements.sidebarDrawer = document.getElementById('sidebar-drawer');
  elements.sidebarOpen = document.getElementById('sidebar-open');
  elements.sidebarClose = document.getElementById('sidebar-close');
  elements.sidebarBackdrop = document.getElementById('sidebar-backdrop');
  elements.appMain = document.getElementById('app-main');
  elements.sidebarRepoPill = document.getElementById('sidebar-repo-pill');
  elements.repoPresets = document.getElementById('repo-presets');
  elements.appStatus = document.getElementById('app-status');
  elements.form = document.getElementById('repository-form');
  elements.urlInput = document.getElementById('repository-url');
  elements.checkButton = document.getElementById('check-button');
  elements.cancelButton = document.getElementById('cancel-button');
  elements.resetButton = document.getElementById('reset-button');
  elements.validationMessage = document.getElementById('validation-message');
  elements.repositorySummary = document.getElementById('repository-summary');
  elements.rateLimit = document.getElementById('rate-limit');
  elements.branchPanel = document.getElementById('branch-panel');
  elements.branchSelect = document.getElementById('branch-select');
  elements.loadMoreBranches = document.getElementById('load-more-branches');
  elements.branchStatus = document.getElementById('branch-status');
  elements.commitStatus = document.getElementById('commit-status');
  elements.commitList = document.getElementById('commit-list');
  elements.loadMoreCommits = document.getElementById('load-more-commits');
  elements.commitGraph = document.getElementById('commit-graph');
  elements.graphStatus = document.getElementById('graph-status');
  elements.graphSummary = document.getElementById('graph-summary');
  elements.comparisonBase = document.getElementById('comparison-base');
  elements.comparisonHead = document.getElementById('comparison-head');
  elements.swapComparisonRefs = document.getElementById('swap-comparison-refs');
  elements.compareButton = document.getElementById('compare-button');
  elements.loadMoreComparison = document.getElementById('load-more-comparison');
  elements.comparisonStatus = document.getElementById('comparison-status');
  elements.comparisonSummary = document.getElementById('comparison-summary');
  elements.comparisonCommitList = document.getElementById('comparison-commit-list');
  elements.comparisonFileList = document.getElementById('comparison-file-list');
  elements.comparisonDiff = document.getElementById('comparison-diff');
  elements.commitDetail = document.getElementById('commit-detail');
  elements.comparisonTabs = document.querySelector('#comparison .tabs');
  elements.comparisonFilesTab = document.getElementById('comparison-files-tab');
  elements.comparisonDiffTab = document.getElementById('comparison-diff-tab');
  elements.comparisonFilesPanel = document.getElementById('comparison-files-panel');
  elements.comparisonDiffPanel = document.getElementById('comparison-diff-panel');
}

const SCROLL_TARGETS = [
  { selector: '#commit-list' },
  { selector: '#commit-graph' },
  { selector: '#comparison-commit-list' },
  { selector: '#comparison-diff .patch', getKey: () => elements.comparisonDiff?.dataset.scrollKey },
];

function scrollKeyFor(target) {
  return target.getKey ? target.getKey() : null;
}

function captureScrollPositions() {
  const positions = [];
  for (const target of SCROLL_TARGETS) {
    const element = document.querySelector(target.selector);
    if (!element) {
      continue;
    }
    positions.push({
      selector: target.selector,
      top: element.scrollTop,
      left: element.scrollLeft,
      key: scrollKeyFor(target),
    });
  }
  return positions;
}

function restoreScrollPositions(positions) {
  for (const position of positions) {
    const target = SCROLL_TARGETS.find((item) => item.selector === position.selector);
    if (target?.getKey && scrollKeyFor(target) !== position.key) {
      continue;
    }
    const element = document.querySelector(position.selector);
    if (!element) {
      continue;
    }
    if (element.scrollTop !== position.top) {
      element.scrollTop = position.top;
    }
    if (element.scrollLeft !== position.left) {
      element.scrollLeft = position.left;
    }
  }
}

function captureFocusKey() {
  const active = document.activeElement;
  return active?.getAttribute?.('data-focus-key') || null;
}

function restoreFocusKey(key) {
  if (!key) {
    return;
  }
  const active = document.activeElement;
  if (active?.getAttribute?.('data-focus-key') === key) {
    return;
  }
  const target = [...document.querySelectorAll('[data-focus-key]')]
    .find((element) => element.getAttribute('data-focus-key') === key);
  if (target && typeof target.focus === 'function') {
    target.focus({ preventScroll: true });
  }
}

function isDrawerViewport() {
  return Boolean(drawerMediaQuery?.matches);
}

function openSidebarDrawer() {
  if (!isDrawerViewport() || !elements.sidebarDrawer) {
    return;
  }
  elements.sidebarDrawer.classList.add('is-open');
  elements.sidebarDrawer.setAttribute('role', 'dialog');
  elements.sidebarDrawer.setAttribute('aria-modal', 'true');
  if (elements.sidebarBackdrop) {
    elements.sidebarBackdrop.hidden = false;
  }
  elements.sidebarOpen?.setAttribute('aria-expanded', 'true');
  if (elements.appMain) {
    elements.appMain.inert = true;
  }
  elements.sidebarClose?.focus({ preventScroll: true });
}

function closeSidebarDrawer({ restoreFocus = true } = {}) {
  if (!elements.sidebarDrawer) {
    return;
  }
  const wasOpen = elements.sidebarDrawer.classList.contains('is-open');
  elements.sidebarDrawer.classList.remove('is-open');
  elements.sidebarDrawer.removeAttribute('role');
  elements.sidebarDrawer.removeAttribute('aria-modal');
  if (elements.sidebarBackdrop) {
    elements.sidebarBackdrop.hidden = true;
  }
  elements.sidebarOpen?.setAttribute('aria-expanded', 'false');
  if (elements.appMain) {
    elements.appMain.inert = false;
  }
  if (wasOpen && restoreFocus) {
    elements.sidebarOpen?.focus({ preventScroll: true });
  }
}

function setActiveNav(href) {
  if (!href) return;
  for (const link of document.querySelectorAll('.nav-item')) {
    const active = link.getAttribute('href') === href;
    link.classList.toggle('is-active', active);
    if (active) {
      link.setAttribute('aria-current', 'location');
    } else {
      link.removeAttribute('aria-current');
    }
  }
}

function describeError(error, fallback) {
  if (!error) {
    return fallback;
  }
  switch (error.type) {
    case 'not_found':
      return 'Tidak ditemukan. Repositori atau referensi mungkin privat atau tidak tersedia.';
    case 'rate_limit':
      return 'Batas laju GitHub API tercapai. Coba lagi setelah waktu reset.';
    case 'secondary_rate_limit':
      return 'Batas laju sekunder GitHub API tercapai. Tunggu sebelum mencoba lagi.';
    case 'network_error':
      return 'Gagal menghubungi GitHub API. Periksa koneksi jaringan.';
    case 'invalid_response':
      return `Respons GitHub API tidak valid: ${error.message || 'format tidak dikenali'}`;
    case 'http_error':
      return `GitHub API menolak permintaan${error.status ? ` (status ${error.status})` : ''}: ${error.message || 'tanpa detail'}`;
    case 'invalid_request':
      return error.message || 'Permintaan tidak valid.';
    case 'aborted':
      return error.message || 'Permintaan dibatalkan.';
    default:
      return error.message || fallback;
  }
}

function appendNotice(container, text, className = 'message warning') {
  const note = document.createElement('p');
  note.className = className;
  note.textContent = text;
  container.appendChild(note);
}

function createSkeleton(label, rows = 3) {
  const wrapper = document.createElement('div');
  wrapper.className = 'loading-skeleton';
  wrapper.setAttribute('aria-label', label);
  wrapper.setAttribute('role', 'status');

  const caption = document.createElement('p');
  caption.className = 'loading-label';
  caption.textContent = label;
  wrapper.appendChild(caption);

  for (let index = 0; index < rows; index += 1) {
    const bar = document.createElement('span');
    bar.className = 'skeleton-bar';
    bar.setAttribute('aria-hidden', 'true');
    wrapper.appendChild(bar);
  }
  return wrapper;
}

function createExternalLink(href, label) {
  const link = document.createElement('a');
  link.className = 'external-link';
  link.href = href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';

  const text = document.createElement('span');
  text.textContent = label;

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', '#icon-external');
  svg.appendChild(use);

  link.append(text, svg);
  return link;
}

function normalizeFileStatus(status) {
  const raw = String(status || 'unknown').toLowerCase();
  if (raw === 'added' || raw === 'modified' || raw === 'removed' || raw === 'renamed' || raw === 'copied') {
    return raw;
  }
  return 'unknown';
}

function createFileStatusBadge(statusText) {
  const badge = document.createElement('span');
  badge.className = 'file-status';
  badge.dataset.status = normalizeFileStatus(statusText);
  badge.textContent = statusText || 'unknown';
  return badge;
}

function createFileCounts(additions, deletions) {
  const counts = document.createElement('span');
  counts.className = 'file-counts';

  const add = document.createElement('span');
  add.className = 'count-add';
  add.textContent = `+${formatNumber(additions)}`;

  const del = document.createElement('span');
  del.className = 'count-del';
  del.textContent = `-${formatNumber(deletions)}`;

  counts.append(add, ' ', del);
  return counts;
}

function renderPatch(container, patch) {
  const parsed = parsePatch(patch);
  if (!parsed.available) {
    appendNotice(
      container,
      'Patch tidak tersedia pada respons API. File mungkin biner atau perubahannya terlalu besar untuk disertakan.',
      'empty-state',
    );
    return;
  }

  const pre = document.createElement('pre');
  pre.className = 'patch';
  let oldLine = 0;
  let newLine = 0;
  let inHunk = false;

  for (const line of parsed.lines) {
    const hunkMatch = line.text.match(/^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
    if (hunkMatch) {
      oldLine = Number(hunkMatch[1]);
      newLine = Number(hunkMatch[2]);
      inHunk = true;
    }

    const row = document.createElement('span');
    row.className = `patch-line patch-line-${line.type}`;
    row.dataset.lineType = line.type;

    const number = document.createElement('span');
    number.className = 'patch-line-number';
    number.setAttribute('aria-hidden', 'true');

    const text = document.createElement('span');
    text.className = 'patch-line-text';

    if (line.type === 'addition') {
      number.textContent = inHunk ? String(newLine) : '+';
      if (inHunk) newLine += 1;
    } else if (line.type === 'deletion') {
      number.textContent = inHunk ? String(oldLine) : '-';
      if (inHunk) oldLine += 1;
    } else if (line.type === 'context' && inHunk) {
      number.textContent = String(newLine);
      oldLine += 1;
      newLine += 1;
    } else if (line.type === 'hunk') {
      number.textContent = '@@';
    } else {
      number.textContent = '';
    }

    text.textContent = line.text === '' ? ' ' : line.text;
    row.append(number, text);
    pre.appendChild(row);
  }
  container.appendChild(pre);

  if (parsed.truncated) {
    appendNotice(container, 'Patch ditampilkan sebagian karena melebihi batas tampilan.');
  }
}

function renderSidebarRepoPill(state) {
  if (!elements.sidebarRepoPill) return;
  clearContainer(elements.sidebarRepoPill);

  const name = document.createElement('strong');
  name.className = 'sidebar-repo-name';
  const branch = document.createElement('span');
  branch.className = 'sidebar-repo-branch';

  if (state.status === 'loading' && !state.repository) {
    name.textContent = 'Memeriksa repositori...';
    branch.textContent = 'Menghubungi GitHub REST API';
  } else if (state.repository) {
    name.textContent = state.repository.fullName || state.repository.name || 'Repositori aktif';
    const activeBranch = state.selectedBranch || state.repository.defaultBranch || '—';
    branch.textContent = `Branch: ${activeBranch}`;
  } else {
    name.textContent = 'Belum ada repositori';
    branch.textContent = 'Masukkan URL GitHub publik di atas';
  }

  elements.sidebarRepoPill.append(name, branch);
}

function renderRepository(repository) {
  clearContainer(elements.repositorySummary);
  if (!repository) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = 'Belum ada repositori yang diperiksa. Masukkan URL GitHub publik atau pilih contoh di atas untuk mulai menjelajah.';
    elements.repositorySummary.appendChild(empty);
    return;
  }

  const card = document.createElement('div');
  card.className = 'repository-card';

  const header = document.createElement('div');
  header.className = 'repository-card-head';

  const titleGroup = document.createElement('div');
  titleGroup.className = 'repository-title-group';

  const title = document.createElement('h2');
  title.className = 'repository-name';
  title.textContent = repository.fullName || repository.name || 'Repositori';
  titleGroup.appendChild(title);

  if (repository.description) {
    const description = document.createElement('p');
    description.className = 'repository-description';
    description.textContent = repository.description;
    titleGroup.appendChild(description);
  }

  header.appendChild(titleGroup);

  const headActions = document.createElement('div');
  headActions.className = 'repository-card-actions';
  headActions.appendChild(
    createTextElement('span', `Diperbarui: ${formatDate(repository.updatedAt)}`, 'repository-updated'),
  );

  const repositoryHref = sanitizeExternalUrl(repository.htmlUrl);
  if (repositoryHref) {
    headActions.appendChild(createExternalLink(repositoryHref, 'Buka di GitHub'));
  }
  header.appendChild(headActions);

  card.appendChild(header);

  const kpiGrid = document.createElement('dl');
  kpiGrid.className = 'repo-kpi-grid';
  const metrics = [
    ['Owner', repository.owner || '—'],
    ['Default branch', repository.defaultBranch || '—'],
    ['Stars', formatNumber(repository.stars)],
    ['Forks', formatNumber(repository.forks)],
    ['Open issues', formatNumber(repository.openIssues)],
    ['Language', repository.language || '—'],
  ];
  for (const [label, value] of metrics) {
    const cell = document.createElement('div');
    cell.className = 'repo-kpi-item';
    const dt = createTextElement('dt', label, 'kpi-label');
    const dd = createTextElement('dd', value, 'kpi-value');
    cell.append(dt, dd);
    kpiGrid.appendChild(cell);
  }
  card.appendChild(kpiGrid);

  elements.repositorySummary.appendChild(card);
}

function renderRateLimit(rateLimit) {
  if (!elements.rateLimit) return;
  if (!rateLimit) {
    setText(elements.rateLimit, 'Rate limit: menunggu permintaan API');
    elements.rateLimit.dataset.level = 'idle';
    return;
  }
  setText(elements.rateLimit, formatRateLimit(rateLimit));
  if (rateLimit.remaining === 0) {
    elements.rateLimit.dataset.level = 'exhausted';
  } else if (Number.isFinite(rateLimit.remaining) && rateLimit.remaining <= 10) {
    elements.rateLimit.dataset.level = 'warning';
  } else {
    elements.rateLimit.dataset.level = 'normal';
  }
}

function renderBranches(state) {
  if (!state.repository) {
    elements.branchPanel.hidden = true;
    return;
  }

  elements.branchPanel.hidden = false;
  const select = elements.branchSelect;
  select.replaceChildren();

  const names = new Set(state.branches.map((branch) => branch.name));
  if (state.selectedBranch && !names.has(state.selectedBranch)) {
    const option = document.createElement('option');
    option.value = state.selectedBranch;
    option.textContent = `${state.selectedBranch} (belum dimuat)`;
    select.appendChild(option);
  }

  for (const branch of state.branches) {
    const option = document.createElement('option');
    option.value = branch.name;
    option.textContent = branch.name;
    select.appendChild(option);
  }

  if (state.selectedBranch) {
    select.value = state.selectedBranch;
  }

  select.disabled = state.branchesLoading;
  setHidden(elements.loadMoreBranches, !state.hasMoreBranches || state.branchesLoading);
  elements.loadMoreBranches.disabled = state.branchesLoading;

  if (state.branchesLoading) {
    setText(elements.branchStatus, 'Memuat branch...');
  } else if (state.branchesError) {
    setText(elements.branchStatus, describeError(state.branchesError, 'Gagal memuat branch.'));
  } else if (state.branchesFromCache) {
    setText(elements.branchStatus, `Branch dimuat dari cache (${state.branches.length} branch).`);
  } else if (state.branches.length === 0) {
    setText(elements.branchStatus, 'Tidak ada branch yang tersedia.');
  } else {
    setText(elements.branchStatus, `${state.branches.length} branch dimuat.`);
  }
}

function renderCommits(state) {
  clearContainer(elements.commitList);

  if (state.commitsLoading && state.commits.length === 0) {
    const loading = document.createElement('li');
    loading.appendChild(createSkeleton('Memuat daftar commit...', 4));
    elements.commitList.appendChild(loading);
  } else if (state.commitsError) {
    const error = document.createElement('li');
    error.className = 'message error';
    error.textContent = describeError(state.commitsError, 'Gagal memuat commit.');
    elements.commitList.appendChild(error);
  } else if (state.commits.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'empty-state';
    empty.textContent = state.selectedBranch
      ? 'Tidak ada commit pada branch ini.'
      : 'Periksa repositori dan pilih branch untuk melihat daftar commit.';
    elements.commitList.appendChild(empty);
  } else {
    for (const commit of state.commits) {
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'commit-button';
      button.dataset.focusKey = `timeline:${commit.sha}`;
      if (commit.sha === state.selectedCommitSha) {
        button.classList.add('is-selected');
        button.setAttribute('aria-current', 'true');
      }
      button.addEventListener('click', () => {
        controller.selectCommit(commit.sha);
      });

      const sha = document.createElement('code');
      sha.textContent = commit.shortSha;
      const author = document.createElement('span');
      author.className = 'commit-author';
      author.textContent = commit.authorName || commit.authorLogin || 'Unknown author';
      const date = document.createElement('span');
      date.className = 'commit-date';
      date.textContent = formatDate(commit.authorDate);
      const message = document.createElement('span');
      message.className = 'commit-message';
      message.textContent = firstLine(commit.message) || '(tanpa pesan)';

      button.append(sha, author, date, message);
      item.appendChild(button);
      elements.commitList.appendChild(item);
    }
  }

  setHidden(elements.loadMoreCommits, !state.hasMoreCommits || state.commitsLoading);
  elements.loadMoreCommits.disabled = state.commitsLoading;

  if (state.commitsLoading && state.commits.length > 0) {
    setText(elements.commitStatus, 'Memuat commit tambahan...');
  } else if (state.commitsError) {
    setText(elements.commitStatus, describeError(state.commitsError, 'Gagal memuat commit.'));
  } else if (state.commitsFromCache) {
    setText(elements.commitStatus, `Commit dimuat dari cache (${state.commits.length} commit).`);
  } else if (state.commits.length === 0) {
    setText(elements.commitStatus, '');
  } else {
    setText(elements.commitStatus, `${state.commits.length} commit dimuat.`);
  }
}

function renderCommitGraphPanel(state) {
  if (!elements.commitGraph) return;

  if (!state.commits || state.commits.length === 0) {
    clearContainer(elements.commitGraph);
    if (state.commitsLoading) {
      elements.commitGraph.appendChild(createSkeleton('Membangun graph ancestry...', 3));
      setText(elements.graphStatus, 'Menunggu data commit...');
    } else {
      const empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent = 'Belum ada commit untuk divisualisasikan.';
      elements.commitGraph.appendChild(empty);
      setText(elements.graphStatus, '');
    }
    if (elements.graphSummary) elements.graphSummary.textContent = '';
    return;
  }

  const graph = buildCommitGraph(state.commits, {
    selectedSha: state.selectedCommitSha,
    maxNodes: 100,
  });
  renderCommitGraph(elements.commitGraph, graph, {
    selectedSha: state.selectedCommitSha,
    onSelect: (sha) => controller.selectCommit(sha),
  });

  const statusParts = [graph.partial
    ? 'Graph ini berdasarkan commit yang sudah dimuat; sebagian parent mungkin belum tersedia.'
    : 'Graph dibangun dari relasi parent commit yang tersedia pada data yang dimuat.'];
  if (graph.truncated) {
    statusParts.push(`Hanya ${graph.displayedCount} dari ${graph.totalCount} commit ditampilkan.`);
  }
  if (graph.hasMissingParents) {
    statusParts.push(`${graph.missingParents.length} parent belum dimuat atau tidak tersedia.`);
  }
  setText(elements.graphStatus, statusParts.join(' '));
  if (elements.graphSummary) {
    elements.graphSummary.textContent = graph.truncated
      ? `${graph.displayedCount}/${graph.totalCount} commit ditampilkan`
      : `${graph.displayedCount} commit`;
  }
}

function renderCommitDetail(state) {
  clearContainer(elements.commitDetail);

  if (!state.selectedCommitSha) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = 'Pilih commit dari timeline atau graph untuk melihat detail dan diff file.';
    elements.commitDetail.appendChild(empty);
    return;
  }

  if (state.commitDetailStatus === 'loading') {
    elements.commitDetail.appendChild(createSkeleton('Memuat detail commit dan daftar file...', 4));
    return;
  }

  if (state.commitDetailStatus === 'error') {
    const error = document.createElement('p');
    error.className = 'message error';
    error.textContent = describeError(state.commitDetailError, 'Gagal memuat detail commit.');
    elements.commitDetail.appendChild(error);
    return;
  }

  if (state.commitDetailStatus === 'cancelled') {
    const cancelled = document.createElement('p');
    cancelled.className = 'empty-state';
    cancelled.textContent = 'Pemuatan detail commit dibatalkan.';
    elements.commitDetail.appendChild(cancelled);
    return;
  }

  const detail = state.commitDetail;
  if (!detail) {
    return;
  }

  const detailHeader = document.createElement('div');
  detailHeader.className = 'commit-detail-head';

  const title = document.createElement('h3');
  title.className = 'commit-detail-sha';
  title.textContent = detail.sha;
  detailHeader.appendChild(title);

  const detailHref = sanitizeExternalUrl(detail.htmlUrl);
  if (detailHref) {
    detailHeader.appendChild(createExternalLink(detailHref, 'Buka commit di GitHub'));
  }
  elements.commitDetail.appendChild(detailHeader);

  const meta = document.createElement('div');
  meta.className = 'repository-meta';
  for (const item of [
    `Author: ${detail.authorName || detail.authorLogin || '—'}`,
    `Date: ${formatDate(detail.authorDate)}`,
    `Parents: ${detail.parentShas.length > 0 ? detail.parentShas.map((sha) => sha.slice(0, 7)).join(', ') : 'none'}`,
  ]) {
    meta.appendChild(createTextElement('span', item));
  }
  elements.commitDetail.appendChild(meta);

  const message = document.createElement('pre');
  message.className = 'commit-message-full';
  message.textContent = detail.message || '';
  elements.commitDetail.appendChild(message);

  if (detail.stats) {
    const stats = document.createElement('p');
    stats.className = 'commit-stats';

    const add = createTextElement('span', `+${formatNumber(detail.stats.additions)}`, 'count-add');
    const del = createTextElement('span', `-${formatNumber(detail.stats.deletions)}`, 'count-del');
    const total = createTextElement('span', `(${formatNumber(detail.stats.total)} perubahan)`, 'stats-total');

    stats.append(add, ' ', del, ' ', total);
    elements.commitDetail.appendChild(stats);
  }

  const filesHeader = document.createElement('div');
  filesHeader.className = 'detail-files-header';
  const filesTitle = document.createElement('h3');
  filesTitle.className = 'detail-files-title';
  filesTitle.textContent = `File berubah (${formatNumber(detail.files.length)})`;
  filesHeader.appendChild(filesTitle);

  const disclosures = [];
  if (detail.files.length > 1) {
    const toggleAll = document.createElement('button');
    toggleAll.type = 'button';
    toggleAll.className = 'button button-secondary button-sm';
    toggleAll.textContent = 'Buka semua';
    toggleAll.addEventListener('click', () => {
      const shouldOpen = disclosures.some((item) => !item.details.open);
      for (const item of disclosures) {
        if (shouldOpen && !item.rendered) {
          renderPatch(item.patchHolder, item.patch);
          item.rendered = true;
        }
        item.details.open = shouldOpen;
      }
      toggleAll.textContent = shouldOpen ? 'Tutup semua' : 'Buka semua';
    });
    filesHeader.appendChild(toggleAll);
  }
  elements.commitDetail.appendChild(filesHeader);

  if (detail.files.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = 'Tidak ada daftar file yang tersedia untuk commit ini.';
    elements.commitDetail.appendChild(empty);
    return;
  }

  const list = document.createElement('ul');
  list.className = 'changed-files changed-files-disclosures';
  detail.files.forEach((file, index) => {
    const item = document.createElement('li');
    const details = document.createElement('details');
    details.className = 'commit-file-disclosure';

    const summary = document.createElement('summary');
    summary.className = 'commit-file-summary';

    const status = createFileStatusBadge(file.status);
    const name = document.createElement('span');
    name.className = 'file-name';
    name.textContent = file.filename;
    const counts = createFileCounts(file.additions, file.deletions);

    summary.append(status, name, counts);
    details.appendChild(summary);

    const patchHolder = document.createElement('div');
    patchHolder.className = 'patch-holder';

    const entry = {
      details,
      patchHolder,
      patch: file.patch,
      rendered: false,
    };

    if (index === 0 && detail.files.length <= 15) {
      details.open = true;
      renderPatch(patchHolder, file.patch);
      entry.rendered = true;
    }

    details.addEventListener('toggle', () => {
      if (details.open && !entry.rendered) {
        renderPatch(patchHolder, file.patch);
        entry.rendered = true;
      }
    });

    details.appendChild(patchHolder);
    item.appendChild(details);
    list.appendChild(item);
    disclosures.push(entry);
  });
  elements.commitDetail.appendChild(list);

  if (detail.files.length >= 300) {
    appendNotice(
      elements.commitDetail,
      'Daftar file commit mungkin dibatasi hingga 300 file oleh GitHub API.',
    );
  }
}

function setComparisonTab(tab, { focusTab = false } = {}) {
  const filesActive = tab === 'files';
  elements.comparisonFilesTab?.classList.toggle('is-active', filesActive);
  elements.comparisonDiffTab?.classList.toggle('is-active', !filesActive);

  elements.comparisonFilesTab?.setAttribute('aria-selected', String(filesActive));
  elements.comparisonDiffTab?.setAttribute('aria-selected', String(!filesActive));
  elements.comparisonFilesTab?.setAttribute('tabindex', filesActive ? '0' : '-1');
  elements.comparisonDiffTab?.setAttribute('tabindex', filesActive ? '-1' : '0');

  if (elements.comparisonFilesPanel) {
    elements.comparisonFilesPanel.hidden = !filesActive;
    if (filesActive) {
      elements.comparisonFilesPanel.setAttribute('tabindex', '0');
    } else {
      elements.comparisonFilesPanel.removeAttribute('tabindex');
    }
  }
  if (elements.comparisonDiffPanel) {
    elements.comparisonDiffPanel.hidden = filesActive;
    if (!filesActive) {
      elements.comparisonDiffPanel.setAttribute('tabindex', '0');
    } else {
      elements.comparisonDiffPanel.removeAttribute('tabindex');
    }
  }

  if (focusTab) {
    const target = filesActive ? elements.comparisonFilesTab : elements.comparisonDiffTab;
    target?.focus({ preventScroll: true });
  }
}

function firstLine(value) {
  return String(value ?? '').split(/\r?\n/, 1)[0] || '';
}

function comparisonRefs(state) {
  const refs = [];
  const seen = new Set();
  for (const branch of state.branches || []) {
    if (branch.name && !seen.has(branch.name)) {
      seen.add(branch.name);
      refs.push({ value: branch.name, label: `branch: ${branch.name}` });
    }
  }
  for (const commit of state.commits || []) {
    if (commit.sha && !seen.has(commit.sha)) {
      seen.add(commit.sha);
      refs.push({ value: commit.sha, label: `commit: ${commit.shortSha}` });
    }
  }
  if (state.selectedBranch && !seen.has(state.selectedBranch)) {
    refs.push({ value: state.selectedBranch, label: `branch: ${state.selectedBranch}` });
  }
  return refs;
}

function renderComparisonRefs(state) {
  if (!elements.comparisonBase || !elements.comparisonHead) return;

  const refs = comparisonRefs(state);
  const previousBase = elements.comparisonBase.value;
  const previousHead = elements.comparisonHead.value;

  for (const select of [elements.comparisonBase, elements.comparisonHead]) {
    select.replaceChildren();
    if (refs.length === 0) {
      const option = document.createElement('option');
      option.value = '';
      option.textContent = 'Belum ada referensi';
      select.appendChild(option);
      select.disabled = true;
      continue;
    }
    select.disabled = false;
    for (const ref of refs) {
      const option = document.createElement('option');
      option.value = ref.value;
      option.textContent = ref.label;
      select.appendChild(option);
    }
  }

  if (refs.length > 0) {
    if (refs.some((ref) => ref.value === previousBase)) {
      elements.comparisonBase.value = previousBase;
    } else if (state.comparisonBase && refs.some((ref) => ref.value === state.comparisonBase)) {
      elements.comparisonBase.value = state.comparisonBase;
    } else if (state.selectedBranch && refs.some((ref) => ref.value === state.selectedBranch)) {
      elements.comparisonBase.value = state.selectedBranch;
    } else {
      elements.comparisonBase.value = refs[0].value;
    }

    const chosenBase = elements.comparisonBase.value;
    if (refs.some((ref) => ref.value === previousHead)) {
      elements.comparisonHead.value = previousHead;
    } else if (state.comparisonHead && refs.some((ref) => ref.value === state.comparisonHead)) {
      elements.comparisonHead.value = state.comparisonHead;
    } else {
      const alternative = refs.find((ref) => ref.value !== chosenBase);
      elements.comparisonHead.value = alternative ? alternative.value : chosenBase;
    }
  }

  if (elements.swapComparisonRefs) {
    elements.swapComparisonRefs.disabled = refs.length < 2 || state.comparisonLoading;
  }
  if (elements.compareButton) {
    elements.compareButton.disabled = refs.length === 0 || state.comparisonLoading;
  }
}

function renderComparison(state) {
  if (!elements.comparisonSummary) return;

  renderComparisonRefs(state);

  clearContainer(elements.comparisonSummary);
  clearContainer(elements.comparisonCommitList);
  clearContainer(elements.comparisonFileList);
  clearContainer(elements.comparisonDiff);

  if (!state.repository) {
    setText(elements.comparisonStatus, 'Periksa repositori terlebih dahulu.');
    appendNotice(
      elements.comparisonSummary,
      'Hasil ringkasan perbandingan (ahead, behind, total commit, dan jumlah file berubah) akan muncul di sini.',
      'empty-state',
    );
    const emptyCommit = document.createElement('li');
    emptyCommit.className = 'empty-state';
    emptyCommit.textContent = 'Belum ada perbandingan dijalankan.';
    elements.comparisonCommitList.appendChild(emptyCommit);

    const emptyFile = document.createElement('li');
    emptyFile.className = 'empty-state';
    emptyFile.textContent = 'Daftar file berubah akan tampil setelah perbandingan dijalankan.';
    elements.comparisonFileList.appendChild(emptyFile);

    appendNotice(
      elements.comparisonDiff,
      'Pilih file dari daftar untuk membaca diff baris demi baris.',
      'empty-state',
    );
    setHidden(elements.loadMoreComparison, true);
    return;
  }

  if (state.comparisonLoading) {
    setText(elements.comparisonStatus, 'Membandingkan referensi...');
  } else if (state.comparisonError) {
    setText(elements.comparisonStatus, describeError(state.comparisonError, 'Perbandingan gagal.'));
  } else if (state.comparison) {
    setText(elements.comparisonStatus, state.comparisonFromCache
      ? 'Hasil perbandingan dimuat dari cache.'
      : 'Perbandingan selesai.');
  } else {
    setText(elements.comparisonStatus, 'Pilih base dan head, lalu tekan Bandingkan.');
  }

  const comparison = state.comparison;
  if (!comparison) {
    if (state.comparisonLoading) {
      elements.comparisonSummary.appendChild(createSkeleton('Memuat ringkasan perbandingan...', 2));
    } else {
      appendNotice(elements.comparisonSummary, 'Belum ada hasil perbandingan.', 'empty-state');
    }
    const emptyCommit = document.createElement('li');
    emptyCommit.className = 'empty-state';
    emptyCommit.textContent = state.comparisonLoading
      ? 'Mengambil daftar commit perbandingan...'
      : 'Tekan Bandingkan untuk memuat commit antara Base dan Head.';
    elements.comparisonCommitList.appendChild(emptyCommit);

    const emptyFile = document.createElement('li');
    emptyFile.className = 'empty-state';
    emptyFile.textContent = state.comparisonLoading
      ? 'Mengambil daftar file berubah...'
      : 'Daftar file berubah akan muncul di sini.';
    elements.comparisonFileList.appendChild(emptyFile);

    appendNotice(elements.comparisonDiff, 'Pilih file untuk melihat diff.', 'empty-state');
    setHidden(elements.loadMoreComparison, true);
    return;
  }

  const summary = document.createElement('div');
  summary.className = 'comparison-kpi-grid';
  const summaryItems = [
    ['Status', comparison.status],
    ['Ahead', formatNumber(comparison.aheadBy)],
    ['Behind', formatNumber(comparison.behindBy)],
    ['Commits', formatNumber(comparison.totalCommits)],
    ['Files', comparison.filesAvailable ? formatNumber(comparison.files.length) : 'tidak tersedia'],
  ];
  for (const [label, value] of summaryItems) {
    const cell = document.createElement('div');
    cell.className = 'repo-kpi-item';
    cell.append(
      createTextElement('span', label, 'kpi-label'),
      createTextElement('strong', value, 'kpi-value'),
    );
    summary.appendChild(cell);
  }
  if (comparison.filesPossiblyTruncated) {
    const note = document.createElement('p');
    note.className = 'message warning';
    note.textContent = 'Daftar file mungkin terbatas hingga 300 file oleh GitHub API.';
    summary.appendChild(note);
  }
  elements.comparisonSummary.appendChild(summary);

  if (comparison.commits.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'empty-state';
    empty.textContent = 'Tidak ada commit yang berbeda.';
    elements.comparisonCommitList.appendChild(empty);
  } else {
    for (const commit of comparison.commits) {
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'commit-button commit-button-compact';
      button.dataset.focusKey = `comparison-commit:${commit.sha}`;
      button.addEventListener('click', () => {
        controller.selectCommit(commit.sha);
      });
      const sha = document.createElement('code');
      sha.textContent = commit.shortSha;
      const message = document.createElement('span');
      message.className = 'commit-message';
      message.textContent = firstLine(commit.message) || '(tanpa pesan)';
      button.append(sha, message);
      item.appendChild(button);
      elements.comparisonCommitList.appendChild(item);
    }
  }

  setHidden(elements.loadMoreComparison, !state.hasMoreComparisonCommits || state.comparisonLoading);
  elements.loadMoreComparison.disabled = state.comparisonLoading;

  if (comparison.files.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'empty-state';
    empty.textContent = comparison.filesAvailable
      ? 'Tidak ada file yang berubah.'
      : 'Daftar file tidak tersedia pada respons ini.';
    elements.comparisonFileList.appendChild(empty);
  } else {
    if (selectedComparisonFile === null || !comparison.files.some((file) => file.filename === selectedComparisonFile)) {
      selectedComparisonFile = comparison.files[0].filename;
    }

    for (const file of comparison.files) {
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'file-button';
      button.dataset.focusKey = `file:${file.filename}`;
      if (file.filename === selectedComparisonFile) {
        button.classList.add('is-selected');
        button.setAttribute('aria-current', 'true');
      }
      button.addEventListener('click', () => {
        selectedComparisonFile = file.filename;
        setComparisonTab('diff');
        const focusKey = button.dataset.focusKey;
        renderComparison(controller.getState());
        restoreFocusKey(focusKey);
      });

      const status = createFileStatusBadge(file.status);
      const name = document.createElement('span');
      name.className = 'file-name';
      name.textContent = file.filename;
      const counts = createFileCounts(file.additions, file.deletions);
      button.append(status, name, counts);
      item.appendChild(button);
      elements.comparisonFileList.appendChild(item);
    }
  }

  const selectedFile = comparison.files.find((file) => file.filename === selectedComparisonFile);
  if (!selectedFile) {
    delete elements.comparisonDiff.dataset.scrollKey;
    appendNotice(elements.comparisonDiff, 'Pilih file untuk melihat diff.', 'empty-state');
    return;
  }

  elements.comparisonDiff.dataset.scrollKey = selectedFile.filename;

  const title = document.createElement('h4');
  title.textContent = selectedFile.filename;
  elements.comparisonDiff.appendChild(title);

  if (selectedFile.previousFilename) {
    const previous = document.createElement('p');
    previous.className = 'empty-state';
    previous.textContent = `Sebelumnya: ${selectedFile.previousFilename}`;
    elements.comparisonDiff.appendChild(previous);
  }

  renderPatch(elements.comparisonDiff, selectedFile.patch);
}

function renderClearedPanels(state) {
  renderBranches(state);
  renderCommits(state);
  renderCommitGraphPanel(state);
  renderCommitDetail(state);
  renderComparison(state);
}

function updatePresetControls(state) {
  if (!elements.repoPresets) return;
  const isLoading = state.status === 'loading';
  for (const chip of elements.repoPresets.querySelectorAll('.preset-chip')) {
    chip.disabled = isLoading;
    const isActive = Boolean(state.repositoryUrl && chip.dataset.repoUrl === state.repositoryUrl);
    chip.classList.toggle('is-active', isActive);
  }
}

function renderState(state) {
  const focusKey = captureFocusKey();
  const scrollPositions = captureScrollPositions();
  renderStateContent(state);
  restoreScrollPositions(scrollPositions);
  restoreFocusKey(focusKey);
}

function renderStateContent(state) {
  if (elements.urlInput) {
    if (state.status === 'invalid_url') {
      elements.urlInput.setAttribute('aria-invalid', 'true');
    } else {
      elements.urlInput.removeAttribute('aria-invalid');
    }
  }

  renderSidebarRepoPill(state);
  updatePresetControls(state);

  announceStatus(
    elements.appStatus,
    state.status === 'loading'
      ? 'Memeriksa repositori...'
      : state.status === 'success'
        ? 'Repositori berhasil diperiksa.'
        : state.status === 'error'
          ? describeError(state.error, 'Pemeriksaan repositori gagal.')
          : state.status === 'invalid_url'
            ? (state.error?.message || 'URL repositori tidak valid.')
            : state.status === 'cancelled'
              ? 'Pemeriksaan repositori dibatalkan.'
              : 'Siap. Masukkan URL repositori GitHub publik.',
    state.status === 'error' || state.status === 'invalid_url' ? 'error' : 'idle',
  );

  if (state.status === 'loading') {
    setHidden(elements.cancelButton, false);
    if (elements.checkButton) elements.checkButton.disabled = true;
    setText(elements.validationMessage, '');
    clearContainer(elements.repositorySummary);
    elements.repositorySummary.appendChild(createSkeleton('Memeriksa metadata repositori...', 3));
    renderClearedPanels(state);
    return;
  }

  setHidden(elements.cancelButton, true);
  if (elements.checkButton) elements.checkButton.disabled = false;

  if (state.status === 'invalid_url') {
    setText(elements.validationMessage, state.error?.message || 'URL repositori tidak valid.');
    renderRepository(null);
    renderClearedPanels(state);
    return;
  }

  if (state.status === 'error') {
    const errorMessage = describeError(state.error, 'Pemeriksaan repositori gagal.');
    setText(elements.validationMessage, errorMessage);
    clearContainer(elements.repositorySummary);
    const error = document.createElement('p');
    error.className = 'message error';
    error.textContent = errorMessage;
    elements.repositorySummary.appendChild(error);
    renderRateLimit(state.rateLimit);
    renderClearedPanels(state);
    return;
  }

  if (state.status === 'cancelled') {
    setText(elements.validationMessage, 'Pemeriksaan repositori dibatalkan.');
    clearContainer(elements.repositorySummary);
    const cancelled = document.createElement('p');
    cancelled.className = 'empty-state';
    cancelled.textContent = 'Pemeriksaan repositori dibatalkan.';
    elements.repositorySummary.appendChild(cancelled);
    renderRateLimit(state.rateLimit);
    renderClearedPanels(state);
    return;
  }

  setText(elements.validationMessage, '');
  if (state.status === 'success') {
    renderRepository(state.repository);
    renderRateLimit(state.rateLimit);
    renderBranches(state);
    renderCommits(state);
    renderCommitGraphPanel(state);
    renderCommitDetail(state);
    renderComparison(state);
  } else {
    renderRepository(null);
    renderRateLimit(null);
    renderClearedPanels(state);
  }
}

function initializeElements() {
  collectElements();
}

function initializeEvents() {
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    drawerMediaQuery = window.matchMedia('(max-width: 980px)');
    drawerMediaQuery.addEventListener('change', (event) => {
      if (!event.matches) {
        closeSidebarDrawer({ restoreFocus: false });
      }
    });
  }

  elements.sidebarOpen?.addEventListener('click', openSidebarDrawer);
  elements.sidebarClose?.addEventListener('click', () => closeSidebarDrawer({ restoreFocus: true }));
  elements.sidebarBackdrop?.addEventListener('click', () => closeSidebarDrawer({ restoreFocus: true }));

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && elements.sidebarDrawer?.classList.contains('is-open')) {
      event.preventDefault();
      closeSidebarDrawer({ restoreFocus: true });
    }
  });

  elements.form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const url = elements.urlInput?.value || '';
    const validation = validateRepositoryUrl(url);
    if (validation.ok) {
      elements.urlInput.value = validation.url;
    }
    await controller.checkRepository(validation.ok ? validation.url : url);
  });

  elements.repoPresets?.addEventListener('click', async (event) => {
    const chip = event.target.closest('.preset-chip');
    if (!chip || chip.disabled) return;
    const url = chip.dataset.repoUrl;
    if (!url) return;
    if (elements.urlInput) {
      elements.urlInput.value = url;
    }
    await controller.checkRepository(url);
  });

  elements.branchSelect?.addEventListener('change', () => {
    controller.selectBranch(elements.branchSelect.value);
  });

  elements.loadMoreBranches?.addEventListener('click', () => {
    controller.loadMoreBranches();
  });

  elements.loadMoreCommits?.addEventListener('click', () => {
    controller.loadMoreCommits();
  });

  for (const select of [elements.comparisonBase, elements.comparisonHead]) {
    select?.addEventListener('change', () => {
      selectedComparisonFile = null;
      controller.setComparisonRefs(
        elements.comparisonBase?.value || '',
        elements.comparisonHead?.value || '',
      );
    });
  }

  elements.swapComparisonRefs?.addEventListener('click', () => {
    if (!elements.comparisonBase || !elements.comparisonHead) return;
    const currentBase = elements.comparisonBase.value;
    const currentHead = elements.comparisonHead.value;
    if (!currentBase || !currentHead) return;
    elements.comparisonBase.value = currentHead;
    elements.comparisonHead.value = currentBase;
    selectedComparisonFile = null;
    controller.setComparisonRefs(currentHead, currentBase);
  });

  elements.compareButton?.addEventListener('click', () => {
    selectedComparisonFile = null;
    setComparisonTab('files');
    controller.compareReferences(
      elements.comparisonBase?.value || '',
      elements.comparisonHead?.value || '',
    );
  });

  elements.loadMoreComparison?.addEventListener('click', () => {
    controller.loadMoreComparisonCommits();
  });

  elements.cancelButton?.addEventListener('click', () => {
    controller.cancel();
  });

  elements.resetButton?.addEventListener('click', () => {
    selectedComparisonFile = null;
    controller.reset();
    if (elements.urlInput) {
      elements.urlInput.value = '';
    }
  });

  elements.comparisonFilesTab?.addEventListener('click', () => setComparisonTab('files'));
  elements.comparisonDiffTab?.addEventListener('click', () => setComparisonTab('diff'));

  elements.comparisonTabs?.addEventListener('keydown', (event) => {
    const order = ['files', 'diff'];
    const current = elements.comparisonFilesTab?.getAttribute('aria-selected') === 'true' ? 0 : 1;
    let nextIndex = null;

    if (event.key === 'ArrowRight') {
      nextIndex = (current + 1) % order.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (current - 1 + order.length) % order.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = order.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      setComparisonTab(order[nextIndex], { focusTab: true });
    }
  });

  for (const link of document.querySelectorAll('.nav-item')) {
    link.addEventListener('click', () => {
      setActiveNav(link.getAttribute('href'));
      closeSidebarDrawer({ restoreFocus: false });
    });
  }

  const navSections = [...document.querySelectorAll('#overview, #commits, #graph, #details, #comparison')];
  if (typeof IntersectionObserver !== 'undefined' && navSections.length > 0) {
    const observer = new IntersectionObserver((entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (!visible) return;
      setActiveNav(`#${visible.target.id}`);
    }, { rootMargin: '-22% 0px -60% 0px', threshold: [0, 0.2, 0.5] });
    navSections.forEach((section) => observer.observe(section));
  }

  controller.subscribe((state) => {
    renderState(state);
  });
}

async function initializeApp() {
  const apiClient = createGitHubApiClient();
  controller = createGitScopeController({ apiClient });
  initializeElements();
  initializeEvents();
  setComparisonTab('files');
  renderState(controller.getState());
}

if (typeof document !== 'undefined') {
  void initializeApp();
}

export { initializeApp, createGitScopeController, controller };
