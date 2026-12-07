import assert from 'node:assert/strict';
import test from 'node:test';

import {
  formatMoney,
  formatSignedMoney,
  formatCompactMoney,
  formatPercent,
  formatDateTime,
  renderMarketTable,
} from '../js/ui.js';
import { getStockCatalog } from '../js/market-data.js';

function createMockElement(tagName) {
  const el = {
    tagName: tagName.toUpperCase(),
    className: '',
    textContent: '',
    scope: '',
    type: '',
    children: [],
    attributes: new Map(),
    classList: {
      tokens: new Set(),
      add(token) {
        this.tokens.add(token);
      },
      contains(token) {
        return this.tokens.has(token);
      },
    },
    setAttribute(name, value) {
      this.attributes.set(name, String(value));
    },
    getAttribute(name) {
      return this.attributes.get(name) ?? null;
    },
    append(...nodes) {
      for (const node of nodes) {
        this.children.push(node);
      }
    },
    appendChild(node) {
      this.children.push(node);
      return node;
    },
    replaceChildren(...nodes) {
      this.children = [...nodes];
    },
    addEventListener() {},
  };
  return el;
}

function withMockDocument(fn) {
  const previousDocument = globalThis.document;
  globalThis.document = {
    createElement: (tag) => createMockElement(tag),
    createElementNS: (_ns, tag) => createMockElement(tag),
    createTextNode: (text) => ({ nodeType: 3, textContent: String(text) }),
  };
  try {
    return fn();
  } finally {
    globalThis.document = previousDocument;
  }
}

test('formatMoney dan formatSignedMoney memformat rupiah dengan benar', () => {
  assert.match(formatMoney(12500), /Rp\s*12\.500/);
  assert.match(formatSignedMoney(25000), /^\+Rp\s*25\.000/);
  assert.match(formatSignedMoney(-10000), /^-Rp\s*10\.000/);
  assert.match(formatSignedMoney(0), /^Rp\s*0$/);
});

test('formatCompactMoney dan formatPercent memformat angka ringkas dan persentase', () => {
  assert.equal(formatCompactMoney(12500), 'Rp 12,5rb');
  assert.equal(formatCompactMoney(1500000), 'Rp 1,5jt');
  assert.equal(formatPercent(1.234), '+1.23%');
  assert.equal(formatPercent(-0.5), '-0.50%');
  assert.equal(formatPercent(0), '0.00%');
});

test('formatDateTime menangani timestamp valid dan invalid dengan aman', () => {
  assert.equal(formatDateTime(''), '—');
  assert.equal(formatDateTime('bukan-tanggal'), 'bukan-tanggal');
  const formatted = formatDateTime('2026-10-27T10:00:00.000Z');
  assert.ok(formatted.includes('2026'));
});

test('renderMarketTable merender satu table pada wrapper dan tidak nested table di TBODY', () => {
  const stocks = getStockCatalog().slice(0, 3);

  withMockDocument(() => {
    const wrapper = createMockElement('div');
    renderMarketTable(wrapper, stocks, 'TLAB', () => {});
    assert.equal(wrapper.children.length, 1);
    assert.equal(wrapper.children[0].tagName, 'TABLE');
    const tbody = wrapper.children[0].children.find((child) => child.tagName === 'TBODY');
    assert.equal(tbody.children.length, 3);
    assert.ok(tbody.children[0].classList.contains('is-selected'));

    const directTbody = createMockElement('tbody');
    renderMarketTable(directTbody, stocks, 'BKPI', () => {});
    assert.equal(directTbody.children.length, 3);
    assert.ok(directTbody.children.every((child) => child.tagName === 'TR'));
    assert.ok(directTbody.children[1].classList.contains('is-selected'));
  });
});
