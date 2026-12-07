const SVG_NS = 'http://www.w3.org/2000/svg';
const CARD_WIDTH = 196;
const CARD_HEIGHT = 62;
const DOT_OFFSET_X = 20;
const DOT_OFFSET_Y = 31;

export function renderCommitGraph(container, graph, options = {}) {
  if (!container) {
    return;
  }

  container.replaceChildren();

  const safeGraph = graph && typeof graph === 'object' ? graph : {
    nodes: [],
    edges: [],
    missingParents: [],
    unresolvedParents: [],
    partial: false,
    truncated: false,
    displayedCount: 0,
    totalCount: 0,
    omittedCount: 0,
    width: CARD_WIDTH + 40,
    height: CARD_HEIGHT + 40,
    hasMissingParents: false,
  };

  const onSelect = typeof options.onSelect === 'function' ? options.onSelect : () => {};
  const selectedSha = typeof options.selectedSha === 'string' ? options.selectedSha : null;

  if (!Array.isArray(safeGraph.nodes) || safeGraph.nodes.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = safeGraph.totalCount > 0
      ? 'Tidak ada node graph yang dapat ditampilkan.'
      : 'Belum ada commit untuk divisualisasikan.';
    container.appendChild(empty);
    return;
  }

  const svg = document.createElementNS(SVG_NS, 'svg');
  // A group keeps the focusable nodes exposed to assistive technology.
  svg.setAttribute('role', 'group');
  svg.setAttribute('aria-label', 'Grafik ancestry commit');
  svg.setAttribute('viewBox', `0 0 ${safeGraph.width} ${safeGraph.height}`);
  svg.setAttribute('width', String(safeGraph.width));
  svg.setAttribute('height', String(safeGraph.height));
  svg.classList.add('commit-graph-svg');

  const nodeBySha = new Map(safeGraph.nodes.map((node) => [node.sha, node]));

  for (const edge of safeGraph.edges || []) {
    const from = nodeBySha.get(edge.from);
    const to = nodeBySha.get(edge.to);
    if (!from || !to) {
      continue;
    }

    const x1 = from.x + DOT_OFFSET_X;
    const y1 = from.y + DOT_OFFSET_Y;
    const x2 = to.x + DOT_OFFSET_X;
    const y2 = to.y + DOT_OFFSET_Y;

    const path = document.createElementNS(SVG_NS, 'path');
    if (x1 === x2) {
      path.setAttribute('d', `M ${x1} ${y1} L ${x2} ${y2}`);
    } else {
      const midY = Math.round((y1 + y2) / 2);
      path.setAttribute('d', `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`);
    }
    path.classList.add('graph-edge');
    if (from.isMerge) {
      path.classList.add('graph-edge-merge');
    }
    svg.appendChild(path);
  }

  for (const node of safeGraph.nodes) {
    const group = document.createElementNS(SVG_NS, 'g');
    const selected = node.sha === selectedSha || node.isSelected;
    const hasMissingParent = node.parentShas.some((parentSha) => !nodeBySha.has(parentSha));

    group.classList.add('graph-node');
    if (selected) {
      group.classList.add('is-selected');
      group.setAttribute('aria-current', 'true');
    }
    if (node.isMerge) {
      group.classList.add('is-merge');
    }
    group.setAttribute('tabindex', '0');
    group.setAttribute('role', 'button');

    const statusTags = [];
    if (node.isMerge) statusTags.push('merge commit');
    if (hasMissingParent) statusTags.push('parent belum dimuat');
    const suffix = statusTags.length > 0 ? ` (${statusTags.join(', ')})` : '';
    group.setAttribute('aria-label', `${node.shortSha}: ${truncateLabel(node.message, 80)}${suffix}`);
    group.dataset.sha = node.sha;
    group.dataset.focusKey = `graph:${node.sha}`;

    const tooltip = document.createElementNS(SVG_NS, 'title');
    tooltip.textContent = `${node.shortSha} — ${firstLine(node.message) || '(tanpa pesan)'}${suffix}`;
    group.appendChild(tooltip);

    const card = document.createElementNS(SVG_NS, 'rect');
    card.setAttribute('x', String(node.x));
    card.setAttribute('y', String(node.y));
    card.setAttribute('width', String(CARD_WIDTH));
    card.setAttribute('height', String(CARD_HEIGHT));
    card.setAttribute('rx', '6');
    card.classList.add('graph-node-card');

    const circle = document.createElementNS(SVG_NS, 'circle');
    circle.setAttribute('cx', String(node.x + DOT_OFFSET_X));
    circle.setAttribute('cy', String(node.y + DOT_OFFSET_Y));
    circle.setAttribute('r', '6.5');
    circle.classList.add('graph-node-circle');

    const label = document.createElementNS(SVG_NS, 'text');
    label.setAttribute('x', String(node.x + 36));
    label.setAttribute('y', String(node.y + 24));
    label.classList.add('graph-node-label');
    label.textContent = node.shortSha;

    const message = document.createElementNS(SVG_NS, 'text');
    message.setAttribute('x', String(node.x + 36));
    message.setAttribute('y', String(node.y + 44));
    message.classList.add('graph-node-message');
    message.textContent = truncateLabel(node.message, 21) || '(tanpa pesan)';

    group.append(card, circle, label, message);

    if (node.isMerge) {
      const mergePill = document.createElementNS(SVG_NS, 'rect');
      mergePill.setAttribute('x', String(node.x + 96));
      mergePill.setAttribute('y', String(node.y + 11));
      mergePill.setAttribute('width', '46');
      mergePill.setAttribute('height', '16');
      mergePill.setAttribute('rx', '4');
      mergePill.classList.add('graph-merge-badge');

      const mergeText = document.createElementNS(SVG_NS, 'text');
      mergeText.setAttribute('x', String(node.x + 119));
      mergeText.setAttribute('y', String(node.y + 22));
      mergeText.setAttribute('text-anchor', 'middle');
      mergeText.classList.add('graph-merge-badge-text');
      mergeText.textContent = 'MERGE';

      group.append(mergePill, mergeText);
    }

    if (hasMissingParent) {
      const missingBox = document.createElementNS(SVG_NS, 'rect');
      missingBox.setAttribute('x', String(node.x + CARD_WIDTH - 24));
      missingBox.setAttribute('y', String(node.y + 10));
      missingBox.setAttribute('width', '16');
      missingBox.setAttribute('height', '16');
      missingBox.setAttribute('rx', '4');
      missingBox.classList.add('graph-missing-badge');

      const marker = document.createElementNS(SVG_NS, 'text');
      marker.setAttribute('x', String(node.x + CARD_WIDTH - 16));
      marker.setAttribute('y', String(node.y + 22));
      marker.setAttribute('text-anchor', 'middle');
      marker.classList.add('graph-missing-parent');
      marker.textContent = '?';

      group.append(missingBox, marker);
    }

    group.addEventListener('click', () => {
      onSelect(node.sha);
    });
    group.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        onSelect(node.sha);
      } else if (event.key === ' ') {
        event.preventDefault();
      }
    });
    group.addEventListener('keyup', (event) => {
      if (event.key === ' ') {
        event.preventDefault();
        onSelect(node.sha);
      }
    });

    svg.appendChild(group);
  }

  container.appendChild(svg);
}

function firstLine(value) {
  return String(value ?? '').split(/\r?\n/, 1)[0] || '';
}

function truncateLabel(value, maxLength) {
  const text = firstLine(value);
  if (text.length <= maxLength) {
    return text;
  }
  return `${text.slice(0, maxLength - 1)}…`;
}
