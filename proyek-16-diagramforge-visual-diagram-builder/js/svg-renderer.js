const SVG_NS = 'http://www.w3.org/2000/svg';
const BASE_VIEWPORT_WIDTH = 1600;
const BASE_VIEWPORT_HEIGHT = 900;
const EDGE_DEFAULT_COLOR = '#334155';
const EDGE_SELECTED_COLOR = '#0f766e';
const NODE_FONT_SIZE = 13.5;
const NODE_LINE_HEIGHT = 17;

function normalizeViewport(viewport) {
  if (!viewport || typeof viewport !== 'object') {
    return { x: 0, y: 0, zoom: 1 };
  }
  const x = Number.isFinite(viewport.x) ? viewport.x : 0;
  const y = Number.isFinite(viewport.y) ? viewport.y : 0;
  const zoom = Number.isFinite(viewport.zoom) ? Math.min(4, Math.max(0.25, viewport.zoom)) : 1;
  return { x, y, zoom };
}

export const NODE_DIMENSIONS = Object.freeze({
  startEnd: Object.freeze({ width: 140, height: 70 }),
  process: Object.freeze({ width: 160, height: 80 }),
  decision: Object.freeze({ width: 140, height: 140 }),
  inputOutput: Object.freeze({ width: 160, height: 80 }),
});

const PARALLELOGRAM_SLANT = 24;

function clonePoint(point) {
  return { x: point.x, y: point.y };
}

function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function nodeCenter(node) {
  return { x: node.x, y: node.y };
}

function dimensionsFor(node) {
  if (node && isFiniteNumber(node.width) && isFiniteNumber(node.height)) {
    return { width: node.width, height: node.height };
  }
  return NODE_DIMENSIONS[node?.type] ?? { width: 160, height: 80 };
}

function parallelogramVertices(node) {
  const { x, y } = node;
  const { width, height } = dimensionsFor(node);
  const halfWidth = width / 2;
  const halfHeight = height / 2;
  const slant = Math.min(PARALLELOGRAM_SLANT, halfWidth * 0.35);

  return [
    { x: x - halfWidth + slant, y: y - halfHeight },
    { x: x + halfWidth + slant, y: y - halfHeight },
    { x: x + halfWidth - slant, y: y + halfHeight },
    { x: x - halfWidth - slant, y: y + halfHeight },
  ];
}

function polygonVertices(node) {
  const { x, y } = node;
  const { width, height } = dimensionsFor(node);
  const halfWidth = width / 2;
  const halfHeight = height / 2;

  switch (node.type) {
    case 'startEnd':
      return null;
    case 'decision':
      return [
        { x, y: y - halfHeight },
        { x: x + halfWidth, y },
        { x, y: y + halfHeight },
        { x: x - halfWidth, y },
      ];
    case 'inputOutput':
      return parallelogramVertices(node);
    case 'process':
    default:
      return [
        { x: x - halfWidth, y: y - halfHeight },
        { x: x + halfWidth, y: y - halfHeight },
        { x: x + halfWidth, y: y + halfHeight },
        { x: x - halfWidth, y: y + halfHeight },
      ];
  }
}

function intersectConvexPolygon(vertices, dx, dy) {
  if (!isFiniteNumber(dx) || !isFiniteNumber(dy) || (dx === 0 && dy === 0)) {
    return null;
  }

  let bestT = Infinity;
  let bestPoint = null;

  for (let index = 0; index < vertices.length; index += 1) {
    const start = vertices[index];
    const end = vertices[(index + 1) % vertices.length];
    const edgeX = end.x - start.x;
    const edgeY = end.y - start.y;
    const cross = dx * edgeY - dy * edgeX;

    if (Math.abs(cross) < 1e-12) {
      continue;
    }

    const t = (start.x * edgeY - start.y * edgeX) / cross;
    const s = (start.x * dy - start.y * dx) / cross;

    if (t >= -1e-9 && s >= -1e-9 && s <= 1 + 1e-9 && t < bestT) {
      bestT = t;
      bestPoint = {
        x: dx * t,
        y: dy * t,
      };
    }
  }

  if (!bestPoint || !Number.isFinite(bestPoint.x) || !Number.isFinite(bestPoint.y)) {
    return null;
  }

  return bestPoint;
}

export function getNodeBoundaryPoint(node, dxOrTarget, dy) {
  if (!node || !isFiniteNumber(node.x) || !isFiniteNumber(node.y)) {
    return null;
  }

  let dx = dxOrTarget;
  let dyValue = dy;

  if (dxOrTarget && typeof dxOrTarget === 'object' && isFiniteNumber(dxOrTarget.x) && isFiniteNumber(dxOrTarget.y)) {
    dx = dxOrTarget.x - node.x;
    dyValue = dxOrTarget.y - node.y;
  }

  if (!isFiniteNumber(dx) || !isFiniteNumber(dyValue)) {
    return null;
  }

  const { width, height } = dimensionsFor(node);
  const halfWidth = width / 2;
  const halfHeight = height / 2;

  if (dx === 0 && dyValue === 0) {
    return clonePoint(nodeCenter(node));
  }

  if (node.type === 'startEnd') {
    const t = 1 / Math.sqrt((dx / halfWidth) ** 2 + (dyValue / halfHeight) ** 2);
    const point = {
      x: node.x + dx * t,
      y: node.y + dyValue * t,
    };
    return Number.isFinite(point.x) && Number.isFinite(point.y) ? point : clonePoint(nodeCenter(node));
  }

  const vertices = polygonVertices(node);
  const relativePoint = intersectConvexPolygon(vertices.map((point) => ({
    x: point.x - node.x,
    y: point.y - node.y,
  })), dx, dyValue);

  if (!relativePoint) {
    return clonePoint(nodeCenter(node));
  }

  const point = {
    x: node.x + relativePoint.x,
    y: node.y + relativePoint.y,
  };

  return Number.isFinite(point.x) && Number.isFinite(point.y) ? point : clonePoint(nodeCenter(node));
}

export function getEdgeEndpoints(sourceNode, targetNode) {
  if (!sourceNode || !targetNode) {
    return null;
  }

  const dx = targetNode.x - sourceNode.x;
  const dy = targetNode.y - sourceNode.y;

  const start = getNodeBoundaryPoint(sourceNode, dx, dy);
  const end = getNodeBoundaryPoint(targetNode, -dx, -dy);

  if (!start || !end) {
    return null;
  }

  return { start, end };
}

export function wrapDiagramText(text, nodeType = 'process', width, height) {
  const raw = String(text ?? '').trim();
  if (!raw) {
    return [''];
  }

  const defaults = NODE_DIMENSIONS[nodeType] ?? NODE_DIMENSIONS.process;
  const safeWidth = isFiniteNumber(width) ? width : defaults.width;
  const safeHeight = isFiniteNumber(height) ? height : defaults.height;

  let innerWidth;
  let maxLines;
  switch (nodeType) {
    case 'decision':
      innerWidth = safeWidth * 0.56;
      maxLines = 3;
      break;
    case 'startEnd':
      innerWidth = safeWidth * 0.72;
      maxLines = 3;
      break;
    case 'inputOutput':
      innerWidth = Math.max(48, safeWidth - 52);
      maxLines = 3;
      break;
    case 'process':
    default:
      innerWidth = Math.max(60, safeWidth - 24);
      maxLines = Math.max(2, Math.floor((safeHeight - 16) / NODE_LINE_HEIGHT));
      break;
  }

  const maxChars = Math.max(8, Math.floor(innerWidth / 7.3));
  const words = raw.split(/\s+/);
  const lines = [];
  let current = '';

  const pushWord = (word) => {
    if (word.length <= maxChars) {
      if (!current) {
        current = word;
      } else if (current.length + 1 + word.length <= maxChars) {
        current = `${current} ${word}`;
      } else {
        lines.push(current);
        current = word;
      }
      return;
    }

    if (current) {
      lines.push(current);
      current = '';
    }
    for (let index = 0; index < word.length; index += maxChars) {
      const slice = word.slice(index, index + maxChars);
      if (slice.length === maxChars && index + maxChars < word.length) {
        lines.push(slice);
      } else {
        current = slice;
      }
    }
  };

  for (const word of words) {
    pushWord(word);
  }
  if (current) {
    lines.push(current);
  }

  if (lines.length <= maxLines) {
    return lines;
  }

  const clamped = lines.slice(0, maxLines);
  const last = clamped[maxLines - 1];
  clamped[maxLines - 1] = last.length >= maxChars
    ? `${last.slice(0, Math.max(1, maxChars - 1))}…`
    : `${last}…`;
  return clamped;
}

export function getEdgeRenderGeometry(sourceNode, targetNode, pairOffset = 0) {
  if (!sourceNode || !targetNode) {
    return null;
  }

  if (Math.abs(pairOffset) < 1e-6) {
    const endpoints = getEdgeEndpoints(sourceNode, targetNode);
    if (!endpoints) {
      return null;
    }
    return {
      start: endpoints.start,
      end: endpoints.end,
      control: null,
      path: `M ${endpoints.start.x} ${endpoints.start.y} L ${endpoints.end.x} ${endpoints.end.y}`,
      midpoint: {
        x: (endpoints.start.x + endpoints.end.x) / 2,
        y: (endpoints.start.y + endpoints.end.y) / 2,
      },
      isCurved: false,
    };
  }

  const dx = targetNode.x - sourceNode.x;
  const dy = targetNode.y - sourceNode.y;
  const length = Math.hypot(dx, dy);
  if (!Number.isFinite(length) || length < 1e-6) {
    const endpoints = getEdgeEndpoints(sourceNode, targetNode);
    if (!endpoints) {
      return null;
    }
    return {
      start: endpoints.start,
      end: endpoints.end,
      control: null,
      path: `M ${endpoints.start.x} ${endpoints.start.y} L ${endpoints.end.x} ${endpoints.end.y}`,
      midpoint: { x: endpoints.start.x, y: endpoints.start.y },
      isCurved: false,
    };
  }

  const isCanonicalForward = sourceNode.id <= targetNode.id;
  const baseDx = isCanonicalForward ? dx : -dx;
  const baseDy = isCanonicalForward ? dy : -dy;
  const nx = -baseDy / length;
  const ny = baseDx / length;

  const chordMidX = (sourceNode.x + targetNode.x) / 2;
  const chordMidY = (sourceNode.y + targetNode.y) / 2;
  const control = {
    x: chordMidX + nx * pairOffset * 1.5,
    y: chordMidY + ny * pairOffset * 1.5,
  };

  const start = getNodeBoundaryPoint(sourceNode, control) ?? { x: sourceNode.x, y: sourceNode.y };
  const end = getNodeBoundaryPoint(targetNode, control) ?? { x: targetNode.x, y: targetNode.y };
  const midpoint = {
    x: 0.25 * start.x + 0.5 * control.x + 0.25 * end.x,
    y: 0.25 * start.y + 0.5 * control.y + 0.25 * end.y,
  };

  return {
    start,
    end,
    control,
    path: `M ${start.x} ${start.y} Q ${control.x} ${control.y} ${end.x} ${end.y}`,
    midpoint,
    isCurved: true,
  };
}

export function buildEdgeRenderList(edges, nodeMap) {
  const pairGroups = new Map();
  for (const edge of edges) {
    if (!nodeMap.has(edge.from) || !nodeMap.has(edge.to)) {
      continue;
    }
    const key = edge.from < edge.to ? `${edge.from}::${edge.to}` : `${edge.to}::${edge.from}`;
    if (!pairGroups.has(key)) {
      pairGroups.set(key, []);
    }
    pairGroups.get(key).push(edge);
  }

  const result = [];
  for (const edge of edges) {
    const source = nodeMap.get(edge.from);
    const target = nodeMap.get(edge.to);
    if (!source || !target) {
      continue;
    }
    const key = edge.from < edge.to ? `${edge.from}::${edge.to}` : `${edge.to}::${edge.from}`;
    const group = pairGroups.get(key) ?? [edge];
    const index = group.indexOf(edge);
    const offset = group.length > 1 ? (index - (group.length - 1) / 2) * 44 : 0;
    const geometry = getEdgeRenderGeometry(source, target, offset);
    if (!geometry) {
      continue;
    }
    result.push({ edge, source, target, geometry });
  }
  return result;
}

export function getEdgeLabelBoxMetrics(label, midpoint) {
  const text = String(label ?? '').trim();
  const width = Math.max(28, Math.min(240, text.length * 7.2 + 16));
  const height = 22;
  return {
    text,
    width,
    height,
    x: midpoint.x - width / 2,
    y: midpoint.y - height / 2,
    cx: midpoint.x,
    cy: midpoint.y,
  };
}

function createArrowMarker(id, fill) {
  const marker = document.createElementNS(SVG_NS, 'marker');
  marker.setAttribute('id', id);
  marker.setAttribute('markerWidth', '10');
  marker.setAttribute('markerHeight', '10');
  marker.setAttribute('refX', '9');
  marker.setAttribute('refY', '3.5');
  marker.setAttribute('orient', 'auto');
  const markerPath = document.createElementNS(SVG_NS, 'path');
  markerPath.setAttribute('d', 'M0,0 L0,7 L9,3.5 z');
  markerPath.setAttribute('fill', fill);
  marker.appendChild(markerPath);
  return marker;
}

function createNodeShapeElement(node) {
  const { width, height } = dimensionsFor(node);
  let shape;
  switch (node.type) {
    case 'startEnd':
      shape = document.createElementNS(SVG_NS, 'ellipse');
      shape.setAttribute('cx', String(node.x));
      shape.setAttribute('cy', String(node.y));
      shape.setAttribute('rx', String(width / 2));
      shape.setAttribute('ry', String(height / 2));
      break;
    case 'decision':
      shape = document.createElementNS(SVG_NS, 'polygon');
      shape.setAttribute('points', [
        `${node.x},${node.y - height / 2}`,
        `${node.x + width / 2},${node.y}`,
        `${node.x},${node.y + height / 2}`,
        `${node.x - width / 2},${node.y}`,
      ].join(' '));
      break;
    case 'inputOutput':
      shape = document.createElementNS(SVG_NS, 'polygon');
      shape.setAttribute('points', parallelogramVertices(node).map((point) => `${point.x},${point.y}`).join(' '));
      break;
    case 'process':
    default:
      shape = document.createElementNS(SVG_NS, 'rect');
      shape.setAttribute('x', String(node.x - width / 2));
      shape.setAttribute('y', String(node.y - height / 2));
      shape.setAttribute('width', String(width));
      shape.setAttribute('height', String(height));
      shape.setAttribute('rx', '8');
      break;
  }
  return shape;
}

export function renderDiagram(svg, diagram, options = {}) {
  if (!svg || typeof document === 'undefined') {
    return;
  }

  svg.setAttribute('xmlns', SVG_NS);
  const viewport = normalizeViewport(diagram?.viewport);
  const viewBoxWidth = BASE_VIEWPORT_WIDTH / viewport.zoom;
  const viewBoxHeight = BASE_VIEWPORT_HEIGHT / viewport.zoom;
  svg.setAttribute('viewBox', `${viewport.x} ${viewport.y} ${viewBoxWidth} ${viewBoxHeight}`);
  svg.setAttribute('aria-label', 'Kanvas diagram DiagramForge');

  while (svg.firstChild) {
    svg.removeChild(svg.firstChild);
  }

  const defs = document.createElementNS(SVG_NS, 'defs');
  defs.appendChild(createArrowMarker('diagram-arrow', EDGE_DEFAULT_COLOR));
  defs.appendChild(createArrowMarker('diagram-arrow-selected', EDGE_SELECTED_COLOR));

  const gridPattern = document.createElementNS(SVG_NS, 'pattern');
  gridPattern.setAttribute('id', 'diagram-grid');
  gridPattern.setAttribute('width', '100');
  gridPattern.setAttribute('height', '100');
  gridPattern.setAttribute('patternUnits', 'userSpaceOnUse');

  const minorPath = document.createElementNS(SVG_NS, 'path');
  minorPath.setAttribute('d', 'M 20 0 V 100 M 40 0 V 100 M 60 0 V 100 M 80 0 V 100 M 0 20 H 100 M 0 40 H 100 M 0 60 H 100 M 0 80 H 100');
  minorPath.setAttribute('fill', 'none');
  minorPath.setAttribute('stroke', '#e4ecf5');
  minorPath.setAttribute('stroke-width', '0.9');
  gridPattern.appendChild(minorPath);

  const majorPath = document.createElementNS(SVG_NS, 'path');
  majorPath.setAttribute('d', 'M 100 0 L 0 0 0 100');
  majorPath.setAttribute('fill', 'none');
  majorPath.setAttribute('stroke', '#cbd8e7');
  majorPath.setAttribute('stroke-width', '1.1');
  gridPattern.appendChild(majorPath);
  defs.appendChild(gridPattern);

  svg.appendChild(defs);

  const bgMarginX = viewBoxWidth * 3;
  const bgMarginY = viewBoxHeight * 3;
  const bgX = viewport.x - bgMarginX;
  const bgY = viewport.y - bgMarginY;
  const bgWidth = viewBoxWidth * 7;
  const bgHeight = viewBoxHeight * 7;

  const background = document.createElementNS(SVG_NS, 'rect');
  background.setAttribute('x', String(bgX));
  background.setAttribute('y', String(bgY));
  background.setAttribute('width', String(bgWidth));
  background.setAttribute('height', String(bgHeight));
  background.setAttribute('fill', '#fafcff');
  svg.appendChild(background);

  const grid = document.createElementNS(SVG_NS, 'rect');
  grid.setAttribute('x', String(bgX));
  grid.setAttribute('y', String(bgY));
  grid.setAttribute('width', String(bgWidth));
  grid.setAttribute('height', String(bgHeight));
  grid.setAttribute('fill', 'url(#diagram-grid)');
  svg.appendChild(grid);

  const edgesGroup = document.createElementNS(SVG_NS, 'g');
  edgesGroup.setAttribute('class', 'diagram-edges');
  const nodesGroup = document.createElementNS(SVG_NS, 'g');
  nodesGroup.setAttribute('class', 'diagram-nodes');

  const nodes = Array.isArray(diagram?.nodes) ? diagram.nodes : [];
  const edges = Array.isArray(diagram?.edges) ? diagram.edges : [];
  const nodeMap = new Map(nodes.map((node) => [node.id, node]));

  for (const item of buildEdgeRenderList(edges, nodeMap)) {
    const { edge, geometry } = item;
    const isSelected = options.selectedEdgeId === edge.id;

    const edgeGroup = document.createElementNS(SVG_NS, 'g');
    edgeGroup.setAttribute('class', isSelected ? 'diagram-edge-group is-selected' : 'diagram-edge-group');
    edgeGroup.setAttribute('data-edge-id', edge.id);

    const hitPath = document.createElementNS(SVG_NS, 'path');
    hitPath.setAttribute('d', geometry.path);
    hitPath.setAttribute('fill', 'none');
    hitPath.setAttribute('stroke', 'transparent');
    hitPath.setAttribute('stroke-width', '16');
    hitPath.setAttribute('class', 'diagram-edge-hit');
    edgeGroup.appendChild(hitPath);

    const visiblePath = document.createElementNS(SVG_NS, 'path');
    visiblePath.setAttribute('d', geometry.path);
    visiblePath.setAttribute('fill', 'none');
    visiblePath.setAttribute('stroke', isSelected ? EDGE_SELECTED_COLOR : EDGE_DEFAULT_COLOR);
    visiblePath.setAttribute('stroke-width', isSelected ? '2.75' : '2');
    visiblePath.setAttribute('marker-end', isSelected ? 'url(#diagram-arrow-selected)' : 'url(#diagram-arrow)');
    visiblePath.setAttribute('class', isSelected ? 'diagram-edge is-selected' : 'diagram-edge');
    edgeGroup.appendChild(visiblePath);

    const trimmedLabel = String(edge.label ?? '').trim();
    if (trimmedLabel) {
      const labelMetrics = getEdgeLabelBoxMetrics(trimmedLabel, geometry.midpoint);
      const labelBg = document.createElementNS(SVG_NS, 'rect');
      labelBg.setAttribute('x', String(labelMetrics.x));
      labelBg.setAttribute('y', String(labelMetrics.y));
      labelBg.setAttribute('width', String(labelMetrics.width));
      labelBg.setAttribute('height', String(labelMetrics.height));
      labelBg.setAttribute('rx', '4');
      labelBg.setAttribute('fill', '#ffffff');
      labelBg.setAttribute('stroke', isSelected ? EDGE_SELECTED_COLOR : '#cbd8e7');
      labelBg.setAttribute('stroke-width', isSelected ? '1.5' : '1');
      labelBg.setAttribute('class', 'diagram-edge-label-bg');
      edgeGroup.appendChild(labelBg);

      const labelText = document.createElementNS(SVG_NS, 'text');
      labelText.setAttribute('x', String(labelMetrics.cx));
      labelText.setAttribute('y', String(labelMetrics.cy));
      labelText.setAttribute('text-anchor', 'middle');
      labelText.setAttribute('dominant-baseline', 'central');
      labelText.setAttribute('fill', isSelected ? EDGE_SELECTED_COLOR : '#0f172a');
      labelText.setAttribute('font-size', '12');
      labelText.setAttribute('font-weight', '600');
      labelText.setAttribute('font-family', '"Segoe UI", system-ui, -apple-system, sans-serif');
      labelText.setAttribute('class', 'diagram-edge-label');
      labelText.textContent = labelMetrics.text;
      edgeGroup.appendChild(labelText);
    }

    edgesGroup.appendChild(edgeGroup);
  }

  for (const node of nodes) {
    const group = document.createElementNS(SVG_NS, 'g');
    group.setAttribute('class', 'diagram-node');
    group.setAttribute('data-node-id', node.id);
    group.setAttribute('tabindex', '0');
    group.setAttribute('role', 'button');
    group.setAttribute('aria-label', node.text || node.type);

    const isSelected = options.selectedNodeId === node.id;
    const isConnectSource = options.connectSourceId === node.id;
    if (isSelected) {
      group.classList.add('is-selected');
    }
    if (isConnectSource) {
      group.classList.add('is-connect-source');
    }

    const shape = createNodeShapeElement(node);
    shape.setAttribute('class', 'diagram-node-shape');
    shape.setAttribute('fill', node.fill);
    shape.setAttribute('stroke', isConnectSource ? EDGE_SELECTED_COLOR : node.stroke);
    shape.setAttribute('stroke-width', isSelected || isConnectSource ? '2.75' : '2');
    group.appendChild(shape);

    const { width, height } = dimensionsFor(node);
    const lines = wrapDiagramText(node.text, node.type, width, height);
    const text = document.createElementNS(SVG_NS, 'text');
    text.setAttribute('x', String(node.x));
    text.setAttribute('y', String(node.y));
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('dominant-baseline', 'central');
    text.setAttribute('fill', node.textColor);
    text.setAttribute('font-size', String(NODE_FONT_SIZE));
    text.setAttribute('font-weight', '500');
    text.setAttribute('font-family', '"Segoe UI", system-ui, -apple-system, sans-serif');

    if (lines.length === 1) {
      text.textContent = lines[0];
    } else {
      const startDy = -((lines.length - 1) * NODE_LINE_HEIGHT) / 2;
      lines.forEach((line, index) => {
        const tspan = document.createElementNS(SVG_NS, 'tspan');
        tspan.setAttribute('x', String(node.x));
        tspan.setAttribute('dy', index === 0 ? String(startDy) : String(NODE_LINE_HEIGHT));
        tspan.textContent = line;
        text.appendChild(tspan);
      });
    }
    group.appendChild(text);

    nodesGroup.appendChild(group);
  }

  svg.appendChild(edgesGroup);
  svg.appendChild(nodesGroup);

  if (options.connectPreview?.fromNodeId && options.connectPreview?.point) {
    const sourceNode = nodeMap.get(options.connectPreview.fromNodeId);
    if (sourceNode) {
      const start = getNodeBoundaryPoint(sourceNode, options.connectPreview.point);
      if (start) {
        const previewLine = document.createElementNS(SVG_NS, 'line');
        previewLine.setAttribute('x1', String(start.x));
        previewLine.setAttribute('y1', String(start.y));
        previewLine.setAttribute('x2', String(options.connectPreview.point.x));
        previewLine.setAttribute('y2', String(options.connectPreview.point.y));
        previewLine.setAttribute('stroke', EDGE_SELECTED_COLOR);
        previewLine.setAttribute('stroke-width', '2');
        previewLine.setAttribute('stroke-dasharray', '6 4');
        previewLine.setAttribute('marker-end', 'url(#diagram-arrow-selected)');
        previewLine.setAttribute('pointer-events', 'none');
        previewLine.setAttribute('class', 'diagram-connect-preview');
        svg.appendChild(previewLine);
      }
    }
  }
}

export const getNodeBoundary = getNodeBoundaryPoint;
export const boundaryPoint = getNodeBoundaryPoint;
export const edgeEndpoints = getEdgeEndpoints;
export const calculateEdgeEndpoints = getEdgeEndpoints;
export const render = renderDiagram;
