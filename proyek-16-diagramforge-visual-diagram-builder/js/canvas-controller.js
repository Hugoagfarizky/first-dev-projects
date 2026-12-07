import {
  createDiagram,
  createNode,
  addNode,
  updateNode,
  removeNode,
  addEdge,
  removeEdge,
  updateEdge,
  updateDiagramName,
  NODE_TYPES,
  LIMITS,
} from './diagram-model.js';
import { DiagramHistory } from './history.js';
import { renderDiagram } from './svg-renderer.js';

const BASE_VIEWPORT_WIDTH = 1600;
const BASE_VIEWPORT_HEIGHT = 900;
const MIN_ZOOM = 0.25;
const MAX_ZOOM = 4;
const SNAP_STEP = 10;

const NODE_TYPE_LABELS = Object.freeze({
  startEnd: 'Start / End',
  process: 'Process',
  decision: 'Decision',
  inputOutput: 'Input / Output',
});

export const NODE_COLOR_PRESETS = Object.freeze([
  Object.freeze({ label: 'Biru Blueprint', fill: '#e8f0fe', stroke: '#1d4ed8', textColor: '#0f172a' }),
  Object.freeze({ label: 'Hijau Emerald', fill: '#e7f6ee', stroke: '#15803d', textColor: '#0f172a' }),
  Object.freeze({ label: 'Kuning Amber', fill: '#fef3c7', stroke: '#b45309', textColor: '#0f172a' }),
  Object.freeze({ label: 'Biru Langit', fill: '#e0f2fe', stroke: '#0369a1', textColor: '#0f172a' }),
  Object.freeze({ label: 'Teal Presisi', fill: '#e6f6f3', stroke: '#0f766e', textColor: '#0f172a' }),
  Object.freeze({ label: 'Slate Netral', fill: '#f1f5f9', stroke: '#334155', textColor: '#0f172a' }),
]);

export function clampZoom(zoom) {
  const numericZoom = Number(zoom);
  if (!Number.isFinite(numericZoom)) {
    return 1;
  }
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, numericZoom));
}

export function createDefaultViewport() {
  return { x: 0, y: 0, zoom: 1 };
}

export function normalizeViewport(viewport) {
  if (!viewport || typeof viewport !== 'object') {
    return createDefaultViewport();
  }
  return {
    x: Number.isFinite(viewport.x) ? viewport.x : 0,
    y: Number.isFinite(viewport.y) ? viewport.y : 0,
    zoom: clampZoom(viewport.zoom),
  };
}

export function zoomViewport(viewport, factor, anchor = null) {
  const current = normalizeViewport(viewport);
  const numericFactor = Number(factor);
  const safeFactor = Number.isFinite(numericFactor) && numericFactor > 0 ? numericFactor : 1;
  const nextZoom = clampZoom(current.zoom * safeFactor);
  if (nextZoom === current.zoom) {
    return current;
  }

  const currentWidth = BASE_VIEWPORT_WIDTH / current.zoom;
  const currentHeight = BASE_VIEWPORT_HEIGHT / current.zoom;
  const nextWidth = BASE_VIEWPORT_WIDTH / nextZoom;
  const nextHeight = BASE_VIEWPORT_HEIGHT / nextZoom;

  if (anchor && Number.isFinite(anchor.x) && Number.isFinite(anchor.y)) {
    const ratioX = nextWidth / currentWidth;
    const ratioY = nextHeight / currentHeight;
    return {
      x: anchor.x - (anchor.x - current.x) * ratioX,
      y: anchor.y - (anchor.y - current.y) * ratioY,
      zoom: nextZoom,
    };
  }

  const centerX = current.x + currentWidth / 2;
  const centerY = current.y + currentHeight / 2;
  return {
    x: centerX - nextWidth / 2,
    y: centerY - nextHeight / 2,
    zoom: nextZoom,
  };
}

export function panViewport(viewport, dx, dy) {
  const current = normalizeViewport(viewport);
  const safeDx = Number.isFinite(dx) ? dx : 0;
  const safeDy = Number.isFinite(dy) ? dy : 0;
  return {
    x: current.x - safeDx,
    y: current.y - safeDy,
    zoom: current.zoom,
  };
}

export function fitViewportToDiagram(diagram, baseWidth = BASE_VIEWPORT_WIDTH, baseHeight = BASE_VIEWPORT_HEIGHT, padding = 80) {
  const nodes = Array.isArray(diagram?.nodes) ? diagram.nodes : [];
  if (nodes.length === 0) {
    return createDefaultViewport();
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const node of nodes) {
    const width = Number.isFinite(node.width) ? node.width : 160;
    const height = Number.isFinite(node.height) ? node.height : 80;
    const halfWidth = width / 2;
    const halfHeight = height / 2;
    minX = Math.min(minX, node.x - halfWidth);
    maxX = Math.max(maxX, node.x + halfWidth);
    minY = Math.min(minY, node.y - halfHeight);
    maxY = Math.max(maxY, node.y + halfHeight);
  }

  const contentWidth = maxX - minX;
  const contentHeight = maxY - minY;
  const paddedWidth = Math.max(contentWidth + padding * 2, 1);
  const paddedHeight = Math.max(contentHeight + padding * 2, 1);
  const scale = Math.min(baseWidth / paddedWidth, baseHeight / paddedHeight, MAX_ZOOM);
  const zoom = clampZoom(Math.max(scale, MIN_ZOOM));
  const viewWidth = baseWidth / zoom;
  const viewHeight = baseHeight / zoom;
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;

  return {
    x: centerX - viewWidth / 2,
    y: centerY - viewHeight / 2,
    zoom,
  };
}

function clone(value) {
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if (typeof structuredClone === 'function') {
    return structuredClone(value);
  }
  return JSON.parse(JSON.stringify(value));
}

function deepEqual(a, b) {
  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch {
    return false;
  }
}

function nodeExists(diagram, nodeId) {
  return diagram.nodes.some((node) => node.id === nodeId);
}

function edgeExists(diagram, edgeId) {
  return diagram.edges.some((edge) => edge.id === edgeId);
}

function normalizeSelection(diagram, selection) {
  if (!selection) {
    return null;
  }
  if (selection.type === 'node' && nodeExists(diagram, selection.id)) {
    return selection;
  }
  if (selection.type === 'edge' && edgeExists(diagram, selection.id)) {
    return selection;
  }
  return null;
}

function toSvgPoint(svg, clientX, clientY) {
  if (!svg || typeof svg.createSVGPoint !== 'function') {
    return null;
  }
  const point = svg.createSVGPoint();
  point.x = clientX;
  point.y = clientY;
  const ctm = typeof svg.getScreenCTM === 'function' ? svg.getScreenCTM() : null;
  if (!ctm || typeof ctm.inverse !== 'function') {
    return null;
  }
  const transformed = point.matrixTransform(ctm.inverse());
  if (!Number.isFinite(transformed.x) || !Number.isFinite(transformed.y)) {
    return null;
  }
  return { x: transformed.x, y: transformed.y };
}

function parseHexColor(hex) {
  if (typeof hex !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(hex)) {
    return null;
  }
  return {
    r: Number.parseInt(hex.slice(1, 3), 16),
    g: Number.parseInt(hex.slice(3, 5), 16),
    b: Number.parseInt(hex.slice(5, 7), 16),
  };
}

function relativeLuminance(rgb) {
  const channels = [rgb.r, rgb.g, rgb.b].map((value) => {
    const srgb = value / 255;
    return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrastRatio(hexA, hexB) {
  const rgbA = parseHexColor(hexA);
  const rgbB = parseHexColor(hexB);
  if (!rgbA || !rgbB) {
    return 21;
  }
  const lumA = relativeLuminance(rgbA);
  const lumB = relativeLuminance(rgbB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

function setControlDisabled(button, disabled) {
  if (!button) {
    return;
  }
  if (typeof button.setAttribute === 'function') {
    button.setAttribute('aria-disabled', String(Boolean(disabled)));
  }
}

function setControlLabel(button, label) {
  if (!button) {
    return;
  }
  const labelEl = typeof button.querySelector === 'function' ? button.querySelector('.tool-label') : null;
  if (labelEl) {
    labelEl.textContent = label;
  } else if (typeof button.textContent === 'string') {
    button.textContent = label;
  }
}

function appendAll(parent, ...children) {
  for (const child of children) {
    if (child) {
      parent.appendChild(child);
    }
  }
}

function createFieldWrapper(id, labelText, counterText = '') {
  const field = document.createElement('div');
  field.className = 'inspector-field';

  const header = document.createElement('div');
  header.className = 'inspector-field-header';

  const label = document.createElement('label');
  label.setAttribute('for', id);
  label.textContent = labelText;
  header.appendChild(label);

  let counter = null;
  if (counterText) {
    counter = document.createElement('span');
    counter.className = 'char-counter';
    counter.textContent = counterText;
    header.appendChild(counter);
  }

  field.appendChild(header);
  return { field, counter };
}

export class DiagramController {
  constructor(config = {}) {
    this.svg = config.svg ?? config.canvas ?? null;
    this.statusEl = config.statusEl ?? config.status ?? null;
    this.infoEl = config.infoEl ?? config.info ?? null;
    this.titleEl = config.titleEl ?? config.title ?? null;
    this.modeBadgeEl = config.modeBadgeEl ?? config.modeBadge ?? null;
    this.inspectorEl = config.inspectorEl ?? config.inspector ?? null;
    this.emptyStateEl = config.emptyStateEl ?? config.emptyState ?? null;
    this.buttons = config.buttons ?? {};
    this.keyTarget = config.keyTarget ?? null;
    this.onLiveChange = typeof config.onLiveChange === 'function' ? config.onLiveChange : null;

    this.diagram = createDiagram();
    this.history = new DiagramHistory(this.diagram);
    this.selection = null;
    this.connectMode = false;
    this.connectSourceId = null;
    this.connectPreview = null;
    this.panMode = false;
    this.isPanning = false;
    this.spacePressed = false;
    this.panStart = null;
    this.drag = null;
    this.textEditBase = null;

    this.boundPointerDown = this.handlePointerDown.bind(this);
    this.boundPointerMove = this.handlePointerMove.bind(this);
    this.boundPointerUp = this.handlePointerUp.bind(this);
    this.boundPointerCancel = this.handlePointerCancel.bind(this);
    this.boundDoubleClick = this.handleDoubleClick.bind(this);
    this.boundKeyDown = this.handleKeyDown.bind(this);
    this.boundKeyUp = this.handleKeyUp.bind(this);
    this.boundWheel = this.handleWheel.bind(this);

    if (this.svg && typeof this.svg.addEventListener === 'function') {
      this.svg.addEventListener('pointerdown', this.boundPointerDown);
      this.svg.addEventListener('pointermove', this.boundPointerMove);
      this.svg.addEventListener('pointerup', this.boundPointerUp);
      this.svg.addEventListener('pointercancel', this.boundPointerCancel);
      this.svg.addEventListener('dblclick', this.boundDoubleClick);
      this.svg.addEventListener('wheel', this.boundWheel, { passive: false });
    }

    const keyTarget = config.keyTarget ?? (typeof document !== 'undefined' ? document : null);
    if (keyTarget && typeof keyTarget.addEventListener === 'function') {
      keyTarget.addEventListener('keydown', this.boundKeyDown);
      keyTarget.addEventListener('keyup', this.boundKeyUp);
    }

    this.renderAll();
  }

  get selectedNode() {
    if (this.selection?.type !== 'node') {
      return null;
    }
    return this.diagram.nodes.find((node) => node.id === this.selection.id) ?? null;
  }

  get selectedEdge() {
    if (this.selection?.type !== 'edge') {
      return null;
    }
    return this.diagram.edges.find((edge) => edge.id === this.selection.id) ?? null;
  }

  deepEqual(a, b) {
    return deepEqual(a, b);
  }

  renderCanvas() {
    if (!this.svg) {
      return;
    }
    const previousFocusId = typeof document !== 'undefined' ? document.activeElement?.dataset?.nodeId ?? null : null;
    renderDiagram(this.svg, this.diagram, {
      selectedNodeId: this.selection?.type === 'node' ? this.selection.id : null,
      selectedEdgeId: this.selection?.type === 'edge' ? this.selection.id : null,
      connectSourceId: this.connectSourceId,
      connectPreview: this.connectPreview,
    });

    if (this.svg.classList && typeof this.svg.classList.toggle === 'function') {
      this.svg.classList.toggle('is-connect-mode', this.connectMode);
      this.svg.classList.toggle('is-pan-mode', this.panMode);
    }

    if (previousFocusId && typeof document !== 'undefined') {
      const element = this.svg.querySelector(`[data-node-id="${previousFocusId}"]`);
      element?.focus();
    }
  }

  updateStatus(message = '') {
    const base = `${this.diagram.nodes.length} node, ${this.diagram.edges.length} edge`;
    const mode = this.connectMode
      ? (this.connectSourceId ? 'Mode konektor: pilih tujuan' : 'Mode konektor: pilih sumber')
      : this.panMode
        ? 'Mode pan'
        : 'Mode pilih';
    const zoomPercent = `${Math.round(this.diagram.viewport.zoom * 100)}%`;

    if (this.statusEl) {
      this.statusEl.textContent = message || `${base} · ${mode} · ${zoomPercent}`;
    }

    if (this.infoEl) {
      this.infoEl.textContent = base;
    }

    if (this.titleEl) {
      this.titleEl.textContent = this.diagram.name || 'Diagram tanpa judul';
    }

    if (this.modeBadgeEl) {
      this.modeBadgeEl.textContent = mode;
      if (this.modeBadgeEl.dataset) {
        this.modeBadgeEl.dataset.mode = this.connectMode ? 'connect' : this.panMode ? 'pan' : 'select';
      }
    }

    setControlDisabled(this.buttons?.undo, !this.history.canUndo());
    setControlDisabled(this.buttons?.redo, !this.history.canRedo());
    setControlDisabled(this.buttons?.delete, !this.selection);
    setControlDisabled(this.buttons?.zoomIn, this.diagram.viewport.zoom >= MAX_ZOOM);
    setControlDisabled(this.buttons?.zoomOut, this.diagram.viewport.zoom <= MIN_ZOOM);

    if (this.buttons?.connect) {
      this.buttons.connect.setAttribute?.('aria-pressed', String(this.connectMode));
    }
    if (this.buttons?.pan) {
      this.buttons.pan.setAttribute?.('aria-pressed', String(this.panMode));
    }
    if (this.buttons?.resetZoom) {
      setControlLabel(this.buttons.resetZoom, zoomPercent);
    }
  }

  updateEmptyState() {
    if (!this.emptyStateEl) {
      return;
    }
    this.emptyStateEl.hidden = this.diagram.nodes.length > 0;
  }

  updateInspector() {
    if (!this.inspectorEl || typeof document === 'undefined') {
      return;
    }

    const container = (typeof this.inspectorEl.querySelector === 'function'
      ? this.inspectorEl.querySelector('#inspector-body')
      : null) ?? this.inspectorEl;

    while (container.firstChild) {
      container.removeChild(container.firstChild);
    }

    if (container === this.inspectorEl) {
      const heading = document.createElement('h2');
      heading.textContent = 'Inspektor';
      container.appendChild(heading);
    }

    if (this.selection?.type === 'node') {
      const node = this.selectedNode;
      if (!node) {
        this.selection = null;
        this.renderAll();
        return;
      }

      const metaRow = document.createElement('div');
      metaRow.className = 'inspector-meta-row';
      const typeBadge = document.createElement('span');
      typeBadge.className = 'type-badge';
      typeBadge.textContent = NODE_TYPE_LABELS[node.type] ?? node.type;
      const idTag = document.createElement('span');
      idTag.className = 'id-tag';
      idTag.textContent = `#${node.id.slice(0, 8)}`;
      idTag.title = node.id;
      metaRow.appendChild(typeBadge);
      metaRow.appendChild(idTag);
      container.appendChild(metaRow);

      const { field: typeField } = createFieldWrapper('inspector-node-type', 'Tipe node');
      const typeSelect = document.createElement('select');
      typeSelect.id = 'inspector-node-type';
      for (const nodeType of NODE_TYPES) {
        const option = document.createElement('option');
        option.value = nodeType;
        option.textContent = NODE_TYPE_LABELS[nodeType] ?? nodeType;
        option.selected = node.type === nodeType;
        typeSelect.appendChild(option);
      }
      typeSelect.addEventListener('change', () => {
        try {
          const next = updateNode(this.diagram, node.id, { type: typeSelect.value });
          this.commitDiagram(next);
          this.updateStatus(`Tipe node diubah ke ${NODE_TYPE_LABELS[typeSelect.value] ?? typeSelect.value}.`);
        } catch (error) {
          this.updateStatus(`Gagal mengubah tipe: ${error?.message ?? 'kesalahan tidak diketahui'}`);
        }
      });
      typeField.appendChild(typeSelect);
      container.appendChild(typeField);

      const { field: textField, counter: textCounter } = createFieldWrapper(
        'inspector-node-text',
        'Teks node',
        `${node.text.length}/${LIMITS.maxTextLength}`,
      );
      const textInput = document.createElement('input');
      textInput.id = 'inspector-node-text';
      textInput.type = 'text';
      textInput.maxLength = LIMITS.maxTextLength;
      textInput.value = node.text;
      textField.appendChild(textInput);
      container.appendChild(textField);

      this.textEditBase = clone(this.diagram);

      textInput.addEventListener('focus', () => {
        this.textEditBase = clone(this.diagram);
      });

      textInput.addEventListener('input', () => {
        if (textCounter) {
          textCounter.textContent = `${textInput.value.length}/${LIMITS.maxTextLength}`;
        }
        try {
          this.diagram = updateNode(this.diagram, node.id, { text: textInput.value });
          this.renderCanvas();
          this.updateStatus();
          this.onLiveChange?.(this.diagram);
        } catch (error) {
          this.updateStatus(`Gagal mengubah teks: ${error?.message ?? 'kesalahan tidak diketahui'}`);
        }
      });

      textInput.addEventListener('blur', () => {
        if (this.textEditBase && !deepEqual(this.textEditBase, this.diagram)) {
          const pushed = this.history.push(this.diagram);
          if (pushed) {
            this.diagram = this.history.current();
          }
          this.textEditBase = clone(this.diagram);
          this.updateStatus('Teks node disimpan.');
        }
      });

      textInput.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          textInput.blur();
        }
      });

      const swatchLabelField = createFieldWrapper('inspector-swatches', 'Palet cepat');
      const swatchGrid = document.createElement('div');
      swatchGrid.id = 'inspector-swatches';
      swatchGrid.className = 'swatch-grid';
      swatchGrid.setAttribute('role', 'group');
      swatchGrid.setAttribute('aria-label', 'Pilihan warna cepat node');

      for (const preset of NODE_COLOR_PRESETS) {
        const swatch = document.createElement('button');
        swatch.type = 'button';
        swatch.className = 'swatch-button';
        swatch.title = preset.label;
        swatch.setAttribute('aria-label', preset.label);
        const isCurrent = node.fill.toLowerCase() === preset.fill && node.stroke.toLowerCase() === preset.stroke;
        swatch.setAttribute('aria-pressed', String(isCurrent));
        swatch.style.setProperty?.('--swatch-fill', preset.fill);
        swatch.style.setProperty?.('--swatch-stroke', preset.stroke);
        swatch.addEventListener('click', () => {
          try {
            const next = updateNode(this.diagram, node.id, {
              fill: preset.fill,
              stroke: preset.stroke,
              textColor: preset.textColor,
            });
            this.commitDiagram(next);
            this.textEditBase = clone(this.diagram);
            this.updateStatus(`Palet ${preset.label} diterapkan.`);
          } catch (error) {
            this.updateStatus(`Gagal menerapkan palet: ${error?.message ?? 'kesalahan tidak diketahui'}`);
          }
        });
        swatchGrid.appendChild(swatch);
      }
      swatchLabelField.field.appendChild(swatchGrid);
      container.appendChild(swatchLabelField.field);

      const appendColorControl = (id, labelText, currentHex, key, statusLabel) => {
        const { field } = createFieldWrapper(id, labelText);
        const row = document.createElement('div');
        row.className = 'color-row';
        const input = document.createElement('input');
        input.id = id;
        input.type = 'color';
        input.value = currentHex;
        const readout = document.createElement('span');
        readout.className = 'hex-readout';
        readout.textContent = currentHex.toUpperCase();
        appendAll(row, input, readout);
        field.appendChild(row);
        container.appendChild(field);

        input.addEventListener('change', () => {
          try {
            const next = updateNode(this.diagram, node.id, { [key]: input.value });
            this.commitDiagram(next);
            this.textEditBase = clone(this.diagram);
            this.updateStatus(`${statusLabel} diperbarui.`);
          } catch (error) {
            this.updateStatus(`Gagal mengubah warna: ${error?.message ?? 'kesalahan tidak diketahui'}`);
          }
        });
      };

      appendColorControl('inspector-fill', 'Warna isi', node.fill, 'fill', 'Warna isi');
      appendColorControl('inspector-stroke', 'Warna garis', node.stroke, 'stroke', 'Warna garis');
      appendColorControl('inspector-text-color', 'Warna teks', node.textColor, 'textColor', 'Warna teks');

      const ratio = contrastRatio(node.fill, node.textColor);
      if (ratio < 4.5) {
        const hint = document.createElement('p');
        hint.className = 'contrast-hint';
        hint.textContent = `Kontras teks rendah (${ratio.toFixed(1)}:1). Disarankan minimal 4.5:1 agar mudah dibaca.`;
        container.appendChild(hint);
      }

      const coordsGrid = document.createElement('div');
      coordsGrid.className = 'inspector-grid-2';

      const appendCoordField = (id, labelText, axis, value) => {
        const { field } = createFieldWrapper(id, labelText);
        const input = document.createElement('input');
        input.id = id;
        input.type = 'number';
        input.step = String(SNAP_STEP);
        input.value = String(Math.round(value));
        input.addEventListener('change', () => {
          const numeric = Number(input.value);
          if (!Number.isFinite(numeric)) {
            input.value = String(Math.round(value));
            return;
          }
          try {
            const next = updateNode(this.diagram, node.id, { [axis]: Math.round(numeric) });
            this.commitDiagram(next);
            this.textEditBase = clone(this.diagram);
          } catch (error) {
            this.updateStatus(`Gagal memindahkan node: ${error?.message ?? 'kesalahan tidak diketahui'}`);
          }
        });
        field.appendChild(input);
        coordsGrid.appendChild(field);
      };

      appendCoordField('inspector-pos-x', 'Posisi X', 'x', node.x);
      appendCoordField('inspector-pos-y', 'Posisi Y', 'y', node.y);
      container.appendChild(coordsGrid);

      const dimensions = document.createElement('p');
      dimensions.className = 'inspector-dimensions';
      dimensions.textContent = `Ukuran bentuk: ${node.width} × ${node.height} px`;
      container.appendChild(dimensions);

      const actions = document.createElement('div');
      actions.className = 'inspector-actions';

      const dupBtn = document.createElement('button');
      dupBtn.type = 'button';
      dupBtn.className = 'btn btn-secondary';
      dupBtn.textContent = 'Duplikat';
      dupBtn.addEventListener('click', () => this.duplicateSelection());

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-danger';
      delBtn.textContent = 'Hapus';
      delBtn.addEventListener('click', () => this.deleteSelection());

      appendAll(actions, dupBtn, delBtn);
      container.appendChild(actions);
    } else if (this.selection?.type === 'edge') {
      const edge = this.selectedEdge;
      if (!edge) {
        this.selection = null;
        this.renderAll();
        return;
      }

      const sourceNode = this.diagram.nodes.find((item) => item.id === edge.from);
      const targetNode = this.diagram.nodes.find((item) => item.id === edge.to);

      const metaRow = document.createElement('div');
      metaRow.className = 'inspector-meta-row';
      const typeBadge = document.createElement('span');
      typeBadge.className = 'type-badge';
      typeBadge.textContent = 'Konektor';
      const idTag = document.createElement('span');
      idTag.className = 'id-tag';
      idTag.textContent = `#${edge.id.slice(0, 8)}`;
      idTag.title = edge.id;
      metaRow.appendChild(typeBadge);
      metaRow.appendChild(idTag);
      container.appendChild(metaRow);

      const routeCard = document.createElement('div');
      routeCard.className = 'edge-route-card';
      const fromLine = document.createElement('span');
      const fromPrefix = document.createElement('span');
      fromPrefix.textContent = 'Dari: ';
      const fromStrong = document.createElement('strong');
      fromStrong.textContent = sourceNode?.text || edge.from;
      appendAll(fromLine, fromPrefix, fromStrong);

      const toLine = document.createElement('span');
      const toPrefix = document.createElement('span');
      toPrefix.textContent = 'Ke: ';
      const toStrong = document.createElement('strong');
      toStrong.textContent = targetNode?.text || edge.to;
      appendAll(toLine, toPrefix, toStrong);

      appendAll(routeCard, fromLine, toLine);
      container.appendChild(routeCard);

      const { field: labelField, counter: labelCounter } = createFieldWrapper(
        'inspector-edge-label',
        'Label konektor',
        `${edge.label.length}/${LIMITS.maxLabelLength}`,
      );
      const labelInput = document.createElement('input');
      labelInput.id = 'inspector-edge-label';
      labelInput.type = 'text';
      labelInput.maxLength = LIMITS.maxLabelLength;
      labelInput.placeholder = 'Misal: Ya, Tidak, Sukses';
      labelInput.value = edge.label;
      labelField.appendChild(labelInput);
      container.appendChild(labelField);

      this.textEditBase = clone(this.diagram);

      labelInput.addEventListener('focus', () => {
        this.textEditBase = clone(this.diagram);
      });

      labelInput.addEventListener('input', () => {
        if (labelCounter) {
          labelCounter.textContent = `${labelInput.value.length}/${LIMITS.maxLabelLength}`;
        }
        try {
          this.diagram = updateEdgeLabel(this.diagram, edge.id, labelInput.value);
          this.renderCanvas();
          this.updateStatus();
          this.onLiveChange?.(this.diagram);
        } catch (error) {
          this.updateStatus(`Gagal mengubah label: ${error?.message ?? 'kesalahan tidak diketahui'}`);
        }
      });

      labelInput.addEventListener('blur', () => {
        if (this.textEditBase && !deepEqual(this.textEditBase, this.diagram)) {
          const pushed = this.history.push(this.diagram);
          if (pushed) {
            this.diagram = this.history.current();
          }
          this.textEditBase = clone(this.diagram);
          this.updateStatus('Label konektor disimpan.');
        }
      });

      labelInput.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          labelInput.blur();
        }
      });

      const actions = document.createElement('div');
      actions.className = 'inspector-actions';

      const flipBtn = document.createElement('button');
      flipBtn.type = 'button';
      flipBtn.className = 'btn btn-secondary';
      flipBtn.textContent = 'Balik arah';
      flipBtn.addEventListener('click', () => this.reverseSelectedEdge());

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-danger';
      delBtn.textContent = 'Hapus';
      delBtn.addEventListener('click', () => this.deleteSelection());

      appendAll(actions, flipBtn, delBtn);
      container.appendChild(actions);
    } else {
      const { field: nameField, counter: nameCounter } = createFieldWrapper(
        'inspector-diagram-name',
        'Nama diagram',
        `${this.diagram.name.length}/${LIMITS.maxNameLength}`,
      );
      const nameInput = document.createElement('input');
      nameInput.id = 'inspector-diagram-name';
      nameInput.type = 'text';
      nameInput.maxLength = LIMITS.maxNameLength;
      nameInput.value = this.diagram.name;
      nameField.appendChild(nameInput);
      container.appendChild(nameField);

      nameInput.addEventListener('input', () => {
        if (nameCounter) {
          nameCounter.textContent = `${nameInput.value.length}/${LIMITS.maxNameLength}`;
        }
      });

      const commitName = () => {
        const trimmed = nameInput.value.trim();
        if (!trimmed) {
          nameInput.value = this.diagram.name;
          if (nameCounter) {
            nameCounter.textContent = `${this.diagram.name.length}/${LIMITS.maxNameLength}`;
          }
          return;
        }
        if (trimmed === this.diagram.name) {
          return;
        }
        try {
          const next = updateDiagramName(this.diagram, trimmed);
          this.commitDiagram(next);
          this.updateStatus('Nama diagram diperbarui.');
        } catch (error) {
          this.updateStatus(`Gagal mengubah nama: ${error?.message ?? 'kesalahan tidak diketahui'}`);
        }
      };

      nameInput.addEventListener('blur', commitName);
      nameInput.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          nameInput.blur();
        }
      });

      const empty = document.createElement('p');
      empty.className = 'inspector-note';
      empty.textContent = 'Pilih node atau konektor di kanvas (klik ganda untuk langsung mengedit teks).';
      container.appendChild(empty);

      const shortcutBox = document.createElement('div');
      shortcutBox.className = 'shortcut-box';
      const shortcutTitle = document.createElement('h3');
      shortcutTitle.textContent = 'Pintasan cepat';
      const list = document.createElement('ul');
      list.className = 'shortcut-list';
      const shortcuts = [
        ['Geser kanvas', 'Space + Seret'],
        ['Zoom kursor', 'Scroll / + -'],
        ['Fit diagram', '0'],
        ['Geser node 10px', 'Panah'],
        ['Duplikat node', 'Ctrl + D'],
        ['Undo / Redo', 'Ctrl + Z / Y'],
        ['Hapus pilihan', 'Delete'],
      ];
      for (const [labelText, keys] of shortcuts) {
        const item = document.createElement('li');
        const span = document.createElement('span');
        span.textContent = labelText;
        const kbd = document.createElement('kbd');
        kbd.textContent = keys;
        appendAll(item, span, kbd);
        list.appendChild(item);
      }
      appendAll(shortcutBox, shortcutTitle, list);
      container.appendChild(shortcutBox);
    }
  }

  renderAll() {
    this.renderCanvas();
    this.updateInspector();
    this.updateEmptyState();
    this.updateStatus();
  }

  commitDiagram(nextDiagram) {
    if (deepEqual(this.diagram, nextDiagram)) {
      this.renderAll();
      return false;
    }
    const pushed = this.history.push(nextDiagram);
    this.diagram = pushed ? this.history.current() : nextDiagram;
    this.renderAll();
    return pushed;
  }

  addNode(type) {
    const viewport = normalizeViewport(this.diagram.viewport);
    const viewWidth = BASE_VIEWPORT_WIDTH / viewport.zoom;
    const viewHeight = BASE_VIEWPORT_HEIGHT / viewport.zoom;
    const centerX = viewport.x + viewWidth / 2;
    const centerY = viewport.y + viewHeight / 2;
    const count = this.diagram.nodes.length;
    const offsetX = ((count % 5) - 2) * 30;
    const offsetY = ((Math.floor(count / 5) % 4) - 1.5) * 30;
    const x = Math.round((centerX + offsetX) / SNAP_STEP) * SNAP_STEP;
    const y = Math.round((centerY + offsetY) / SNAP_STEP) * SNAP_STEP;

    try {
      const node = createNode(type, x, y);
      const next = addNode(this.diagram, node);
      this.selection = { type: 'node', id: node.id };
      this.connectSourceId = null;
      this.connectPreview = null;
      this.commitDiagram(next);
      this.updateStatus(`Node ${NODE_TYPE_LABELS[type] ?? type} ditambahkan.`);
    } catch (error) {
      this.updateStatus(`Gagal menambah node: ${error?.message ?? 'kesalahan tidak diketahui'}.`);
    }
  }

  duplicateSelection() {
    const node = this.selectedNode;
    if (!node) {
      return false;
    }
    try {
      const copy = createNode(node.type, node.x + 30, node.y + 30, {
        text: node.text,
        fill: node.fill,
        stroke: node.stroke,
        textColor: node.textColor,
      });
      const next = addNode(this.diagram, copy);
      this.selection = { type: 'node', id: copy.id };
      this.commitDiagram(next);
      this.updateStatus('Node diduplikasi.');
      return true;
    } catch (error) {
      this.updateStatus(`Gagal menduplikasi node: ${error?.message ?? 'kesalahan tidak diketahui'}.`);
      return false;
    }
  }

  reverseSelectedEdge() {
    const edge = this.selectedEdge;
    if (!edge) {
      return false;
    }
    try {
      const withoutOld = removeEdge(this.diagram, edge.id);
      const next = addEdge(withoutOld, edge.to, edge.from, edge.label);
      const newEdge = next.edges[next.edges.length - 1];
      this.selection = newEdge ? { type: 'edge', id: newEdge.id } : null;
      this.commitDiagram(next);
      this.updateStatus('Arah konektor dibalik.');
      return true;
    } catch (error) {
      this.updateStatus(`Gagal membalik konektor: ${error?.message ?? 'kesalahan tidak diketahui'}.`);
      return false;
    }
  }

  deleteSelection() {
    if (this.selection?.type === 'node') {
      try {
        const next = removeNode(this.diagram, this.selection.id);
        this.selection = null;
        this.commitDiagram(next);
        this.updateStatus('Node dihapus.');
      } catch (error) {
        this.updateStatus(`Gagal menghapus node: ${error?.message ?? 'kesalahan tidak diketahui'}.`);
      }
      return;
    }

    if (this.selection?.type === 'edge') {
      try {
        const next = removeEdge(this.diagram, this.selection.id);
        this.selection = null;
        this.commitDiagram(next);
        this.updateStatus('Konektor dihapus.');
      } catch (error) {
        this.updateStatus(`Gagal menghapus konektor: ${error?.message ?? 'kesalahan tidak diketahui'}.`);
      }
      return;
    }

    this.updateStatus('Tidak ada node atau konektor yang dipilih.');
  }

  startConnectMode() {
    this.connectMode = true;
    this.panMode = false;
    this.connectSourceId = null;
    this.connectPreview = null;
    this.selection = null;
    this.renderAll();
    this.updateStatus('Mode konektor aktif. Pilih node sumber.');
  }

  cancelConnectMode() {
    if (this.connectMode || this.connectSourceId || this.connectPreview) {
      this.connectMode = false;
      this.connectSourceId = null;
      this.connectPreview = null;
      this.renderAll();
      this.updateStatus('Mode konektor dibatalkan.');
    }
  }

  toggleConnectMode() {
    if (this.connectMode) {
      this.cancelConnectMode();
    } else {
      this.startConnectMode();
    }
  }

  togglePanMode() {
    this.panMode = !this.panMode;
    if (this.panMode && this.connectMode) {
      this.connectMode = false;
      this.connectSourceId = null;
      this.connectPreview = null;
    }
    if (this.svg?.style) {
      this.svg.style.cursor = this.panMode ? 'grab' : '';
    }
    this.renderAll();
    this.updateStatus(this.panMode ? 'Mode pan aktif.' : 'Mode pan nonaktif.');
  }

  zoomIn() {
    this.setViewport(zoomViewport(this.diagram.viewport, 1.25));
  }

  zoomOut() {
    this.setViewport(zoomViewport(this.diagram.viewport, 1 / 1.25));
  }

  resetZoom() {
    this.setViewport(createDefaultViewport());
  }

  fitToView() {
    this.setViewport(fitViewportToDiagram(this.diagram));
  }

  setViewport(viewport) {
    const nextViewport = normalizeViewport(viewport);
    this.diagram = { ...this.diagram, viewport: nextViewport };
    this.renderCanvas();
    this.updateStatus();
  }

  handleWheel(event) {
    if (!this.svg) {
      return;
    }
    event.preventDefault();
    const factor = event.deltaY < 0 ? 1.1 : 1 / 1.1;
    const anchor = toSvgPoint(this.svg, event.clientX, event.clientY);
    this.setViewport(zoomViewport(this.diagram.viewport, factor, anchor));
  }

  handleDoubleClick(event) {
    if (!this.svg || typeof document === 'undefined') {
      return;
    }
    const nodeElement = typeof event.target?.closest === 'function' ? event.target.closest('[data-node-id]') : null;
    if (nodeElement) {
      this.selection = { type: 'node', id: nodeElement.dataset.nodeId };
      this.renderAll();
      const input = document.getElementById('inspector-node-text');
      input?.focus();
      input?.select?.();
      return;
    }

    const edgeElement = typeof event.target?.closest === 'function' ? event.target.closest('[data-edge-id]') : null;
    if (edgeElement) {
      this.selection = { type: 'edge', id: edgeElement.dataset.edgeId };
      this.renderAll();
      const input = document.getElementById('inspector-edge-label');
      input?.focus();
      input?.select?.();
    }
  }

  handleKeyUp(event) {
    if (event.code === 'Space' || event.key === ' ') {
      this.spacePressed = false;
      if (this.svg?.style) {
        this.svg.style.cursor = this.panMode ? 'grab' : '';
      }
      if (this.isPanning) {
        this.isPanning = false;
        this.panStart = null;
        this.updateStatus('Pan selesai.');
      }
    }
  }

  undo() {
    const next = this.history.undo();
    if (!next) {
      this.updateStatus('Tidak ada aksi yang dapat di-undo.');
      return;
    }
    this.diagram = next;
    this.selection = normalizeSelection(this.diagram, this.selection);
    this.connectSourceId = this.connectSourceId && nodeExists(this.diagram, this.connectSourceId) ? this.connectSourceId : null;
    this.connectPreview = null;
    this.renderAll();
    this.updateStatus('Undo berhasil.');
  }

  redo() {
    const next = this.history.redo();
    if (!next) {
      this.updateStatus('Tidak ada aksi yang dapat di-redo.');
      return;
    }
    this.diagram = next;
    this.selection = normalizeSelection(this.diagram, this.selection);
    this.connectSourceId = this.connectSourceId && nodeExists(this.diagram, this.connectSourceId) ? this.connectSourceId : null;
    this.connectPreview = null;
    this.renderAll();
    this.updateStatus('Redo berhasil.');
  }

  handleKeyDown(event) {
    const target = event.target;
    const isForm = Boolean(target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable));
    const isInteractiveControl = Boolean(target && (isForm || target.tagName === 'BUTTON' || target.tagName === 'A' || target.getAttribute?.('role') === 'button' || target.getAttribute?.('role') === 'link'));

    if (event.code === 'Space' || event.key === ' ') {
      if (isInteractiveControl) {
        return;
      }
      event.preventDefault();
      this.spacePressed = true;
      if (this.svg?.style) {
        this.svg.style.cursor = 'grab';
      }
      return;
    }

    if (event.key === 'Escape') {
      this.cancelConnectMode();
      this.selection = null;
      if (target && typeof target.blur === 'function' && target !== this.svg) {
        target.blur();
      }
      this.renderAll();
      this.updateStatus('Seleksi dibatalkan.');
      return;
    }

    if (isForm) {
      return;
    }

    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'd') {
      if (this.selection?.type === 'node') {
        event.preventDefault();
        this.duplicateSelection();
      }
      return;
    }

    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      if (event.shiftKey) {
        this.redo();
      } else {
        this.undo();
      }
      return;
    }

    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y') {
      event.preventDefault();
      this.redo();
      return;
    }

    if (!isForm && (event.key === '+' || event.key === '=')) {
      event.preventDefault();
      this.zoomIn();
      return;
    }

    if (!isForm && event.key === '-') {
      event.preventDefault();
      this.zoomOut();
      return;
    }

    if (!isForm && event.key === '0') {
      event.preventDefault();
      this.fitToView();
      return;
    }

    if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      this.deleteSelection();
      return;
    }

    if (this.selection?.type === 'node' && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) {
      event.preventDefault();
      const node = this.selectedNode;
      if (!node) {
        return;
      }
      const dx = event.key === 'ArrowRight' ? 10 : event.key === 'ArrowLeft' ? -10 : 0;
      const dy = event.key === 'ArrowDown' ? 10 : event.key === 'ArrowUp' ? -10 : 0;
      try {
        const next = updateNode(this.diagram, node.id, { x: node.x + dx, y: node.y + dy });
        this.commitDiagram(next);
        this.updateStatus('Node dipindahkan dengan keyboard.');
      } catch (error) {
        this.updateStatus(`Gagal memindahkan node: ${error?.message ?? 'kesalahan tidak diketahui'}.`);
      }
    }
  }

  handlePointerDown(event) {
    if (!this.svg) {
      return;
    }

    const isPanGesture = this.panMode || this.spacePressed || event.button === 1;
    if (isPanGesture) {
      this.isPanning = true;
      this.panStart = {
        clientX: event.clientX,
        clientY: event.clientY,
        viewport: clone(this.diagram.viewport),
      };
      if (this.svg.style) {
        this.svg.style.cursor = 'grabbing';
      }
      try {
        this.svg.setPointerCapture(event.pointerId);
      } catch {
        // Ignore environments without pointer capture.
      }
      this.updateStatus('Pan aktif.');
      return;
    }

    const point = toSvgPoint(this.svg, event.clientX, event.clientY);
    if (!point) {
      return;
    }

    const nodeElement = typeof event.target?.closest === 'function' ? event.target.closest('[data-node-id]') : null;
    const edgeElement = typeof event.target?.closest === 'function' ? event.target.closest('[data-edge-id]') : null;

    if (this.connectMode && nodeElement) {
      const nodeId = nodeElement.dataset.nodeId;
      if (this.connectSourceId === null) {
        this.connectSourceId = nodeId;
        this.connectPreview = { fromNodeId: nodeId, point };
        this.selection = { type: 'node', id: nodeId };
        this.renderAll();
        this.updateStatus('Node sumber dipilih. Pilih node tujuan.');
        return;
      }

      if (this.connectSourceId === nodeId) {
        this.connectSourceId = null;
        this.connectPreview = null;
        this.selection = { type: 'node', id: nodeId };
        this.renderAll();
        this.updateStatus('Pemilihan sumber konektor dibatalkan.');
        return;
      }

      const oldEdgeIds = new Set(this.diagram.edges.map((edge) => edge.id));
      try {
        const next = addEdge(this.diagram, this.connectSourceId, nodeId);
        const newEdge = next.edges.find((edge) => !oldEdgeIds.has(edge.id));
        this.connectSourceId = null;
        this.connectPreview = null;
        this.selection = newEdge ? { type: 'edge', id: newEdge.id } : null;
        this.commitDiagram(next);
        this.updateStatus('Konektor dibuat.');
      } catch (error) {
        this.updateStatus(`Gagal membuat konektor: ${error?.message ?? 'kesalahan tidak diketahui'}.`);
      }
      return;
    }

    if (nodeElement) {
      const nodeId = nodeElement.dataset.nodeId;
      this.selection = { type: 'node', id: nodeId };
      this.drag = {
        pointerId: event.pointerId,
        nodeId,
        start: point,
        baseDiagram: clone(this.diagram),
        latestDiagram: clone(this.diagram),
        moved: false,
      };
      try {
        this.svg.setPointerCapture(event.pointerId);
      } catch {
        // Browser or test environment may not support pointer capture.
      }
      this.renderAll();
      return;
    }

    if (edgeElement) {
      this.selection = { type: 'edge', id: edgeElement.dataset.edgeId };
      this.renderAll();
      return;
    }

    if (this.connectMode && this.connectSourceId) {
      this.connectSourceId = null;
      this.connectPreview = null;
      this.renderAll();
      this.updateStatus('Pemilihan sumber konektor dibatalkan.');
      return;
    }

    this.selection = null;
    if (typeof this.svg?.focus === 'function') {
      this.svg.focus();
    }
    this.renderAll();
  }

  handlePointerMove(event) {
    if (this.isPanning) {
      if (!this.panStart || !this.svg) {
        return;
      }
      const rect = typeof this.svg.getBoundingClientRect === 'function' ? this.svg.getBoundingClientRect() : null;
      if (!rect || rect.width <= 0 || rect.height <= 0) {
        return;
      }
      const viewport = this.diagram.viewport;
      const viewWidth = BASE_VIEWPORT_WIDTH / viewport.zoom;
      const viewHeight = BASE_VIEWPORT_HEIGHT / viewport.zoom;
      const scaleX = viewWidth / rect.width;
      const scaleY = viewHeight / rect.height;
      const dx = (event.clientX - this.panStart.clientX) * scaleX;
      const dy = (event.clientY - this.panStart.clientY) * scaleY;
      this.setViewport(panViewport(this.panStart.viewport, dx, dy));
      return;
    }

    if (this.connectMode && this.connectSourceId) {
      const point = toSvgPoint(this.svg, event.clientX, event.clientY);
      if (point) {
        this.connectPreview = { fromNodeId: this.connectSourceId, point };
        this.renderCanvas();
      }
      return;
    }

    if (!this.drag || event.pointerId !== this.drag.pointerId) {
      return;
    }

    const point = toSvgPoint(this.svg, event.clientX, event.clientY);
    if (!point) {
      return;
    }

    const dx = point.x - this.drag.start.x;
    const dy = point.y - this.drag.start.y;
    if (!this.drag.moved && Math.hypot(dx, dy) < 3) {
      return;
    }

    const baseNode = this.drag.baseDiagram.nodes.find((node) => node.id === this.drag.nodeId);
    if (!baseNode) {
      this.handlePointerCancel(event);
      return;
    }

    const snappedX = Math.round((baseNode.x + dx) / SNAP_STEP) * SNAP_STEP;
    const snappedY = Math.round((baseNode.y + dy) / SNAP_STEP) * SNAP_STEP;

    try {
      const next = updateNode(this.drag.baseDiagram, this.drag.nodeId, { x: snappedX, y: snappedY });
      this.drag.latestDiagram = next;
      this.drag.moved = true;
      this.diagram = next;
      this.renderCanvas();
    } catch (error) {
      this.updateStatus(`Gagal memindahkan node: ${error?.message ?? 'kesalahan tidak diketahui'}.`);
    }
  }

  handlePointerUp(event) {
    if (this.isPanning) {
      this.isPanning = false;
      this.panStart = null;
      if (this.svg.style) {
        this.svg.style.cursor = this.panMode ? 'grab' : '';
      }
      try {
        if (typeof this.svg.releasePointerCapture === 'function') {
          this.svg.releasePointerCapture(event.pointerId);
        }
      } catch {
        // Ignore environments without pointer capture.
      }
      this.updateStatus('Pan selesai.');
      return;
    }

    if (!this.drag || event.pointerId !== this.drag.pointerId) {
      return;
    }

    const drag = this.drag;
    this.drag = null;

    try {
      if (typeof this.svg.releasePointerCapture === 'function') {
        this.svg.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore environments without pointer capture.
    }

    if (drag.moved && drag.latestDiagram && !deepEqual(drag.baseDiagram, drag.latestDiagram)) {
      const pushed = this.history.push(drag.latestDiagram);
      this.diagram = pushed ? this.history.current() : drag.latestDiagram;
      this.selection = { type: 'node', id: drag.nodeId };
      this.updateStatus('Node dipindahkan.');
    } else {
      this.diagram = drag.baseDiagram;
      this.selection = { type: 'node', id: drag.nodeId };
    }

    this.renderAll();
  }

  handlePointerCancel(event) {
    if (this.isPanning) {
      this.isPanning = false;
      this.panStart = null;
      if (this.svg.style) {
        this.svg.style.cursor = this.panMode ? 'grab' : '';
      }
      this.updateStatus('Pan dibatalkan.');
      return;
    }

    if (!this.drag || (event && event.pointerId !== undefined && event.pointerId !== this.drag.pointerId)) {
      return;
    }

    const drag = this.drag;
    this.drag = null;
    this.diagram = drag.baseDiagram;
    this.selection = { type: 'node', id: drag.nodeId };
    this.renderAll();
    this.updateStatus('Drag dibatalkan.');
  }

  destroy() {
    if (this.svg && typeof this.svg.removeEventListener === 'function') {
      this.svg.removeEventListener('pointerdown', this.boundPointerDown);
      this.svg.removeEventListener('pointermove', this.boundPointerMove);
      this.svg.removeEventListener('pointerup', this.boundPointerUp);
      this.svg.removeEventListener('pointercancel', this.boundPointerCancel);
      this.svg.removeEventListener('dblclick', this.boundDoubleClick);
      this.svg.removeEventListener('wheel', this.boundWheel);
    }
    const keyTarget = this.keyTarget ?? (typeof document !== 'undefined' ? document : null);
    if (keyTarget && typeof keyTarget.removeEventListener === 'function') {
      keyTarget.removeEventListener('keydown', this.boundKeyDown);
      keyTarget.removeEventListener('keyup', this.boundKeyUp);
    }
  }
}

function updateEdgeLabel(diagram, edgeId, label) {
  return updateEdge(diagram, edgeId, { label });
}
