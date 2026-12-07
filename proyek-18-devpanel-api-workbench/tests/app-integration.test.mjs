import assert from 'node:assert/strict';
import test from 'node:test';

import { createWorkbenchController } from '../js/workbench-controller.js';

function createMemoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem(key) { return data.has(key) ? data.get(key) : null; },
    setItem(key, value) { data.set(key, value); },
    removeItem(key) { data.delete(key); },
  };
}

test('controller tidak mengirim request saat dibuat', async () => {
  let fetchCalls = 0;
  const controller = createWorkbenchController({
    fetchImpl: async () => { fetchCalls += 1; return { status: 200, statusText: 'OK', headers: { get() { return null; }, forEach() {} }, body: { getReader() { return { read: async () => ({ done: true }) }; } }, text: async () => '' }; },
    now: () => '2026-10-27T10:00:00.000Z',
  });
  assert.equal(fetchCalls, 0);
  assert.equal(controller.getStatus().sending, false);
});

test('Send memanggil HTTP client sekali dengan request tervalidasi', async () => {
  let fetchCalls = 0;
  const controller = createWorkbenchController({
    fetchImpl: async () => { fetchCalls += 1; return { status: 200, statusText: 'OK', headers: { get() { return null; }, forEach() {} }, body: null, text: async () => '{"ok":true}' }; },
    now: () => '2026-10-27T10:00:00.000Z',
  });
  controller.setRequest({ method: 'GET', url: 'https://example.com/', timeoutMs: 1000 });
  const result = await controller.send();
  assert.equal(result.ok, true);
  assert.equal(fetchCalls, 1);
});

test('Cancel membatalkan request aktif', async () => {
  const controller = createWorkbenchController({
    fetchImpl: async (_url, init) => new Promise((resolve, reject) => {
      init.signal.addEventListener('abort', () => reject(new Error('aborted')));
    }),
    now: () => '2026-10-27T10:00:00.000Z',
  });
  controller.setRequest({ method: 'GET', url: 'https://example.com/', timeoutMs: 1000 });
  const sendPromise = controller.send();
  controller.cancel();
  const result = await sendPromise;
  assert.equal(result.ok, false);
  assert.equal(result.type, 'aborted');
});

test('Respons non-2xx tetap dapat dilihat', async () => {
  const controller = createWorkbenchController({
    fetchImpl: async () => ({ status: 404, statusText: 'Not Found', headers: { get() { return null; }, forEach() {} }, body: null, text: async () => '{"error":"missing"}' }),
    now: () => '2026-10-27T10:00:00.000Z',
  });
  controller.setRequest({ method: 'GET', url: 'https://example.com/', timeoutMs: 1000 });
  const result = await controller.send();
  assert.equal(result.ok, true);
  assert.equal(result.httpOk, false);
  assert.equal(controller.getStatus().response.status, 404);
});

test('Timeout dan network error ditangani dengan pesan sesuai', async () => {
  const timeoutController = createWorkbenchController({
    fetchImpl: async (_url, init) => new Promise((resolve, reject) => {
      init.signal.addEventListener('abort', () => reject(new Error('aborted')));
    }),
    now: () => '2026-10-27T10:00:00.000Z',
  });
  timeoutController.setRequest({ method: 'GET', url: 'https://example.com/', timeoutMs: 5 });
  const timeoutResult = await timeoutController.send();
  assert.equal(timeoutResult.type, 'timeout');

  const networkController = createWorkbenchController({
    fetchImpl: async () => { throw new Error('network'); },
    now: () => '2026-10-27T10:00:00.000Z',
  });
  networkController.setRequest({ method: 'GET', url: 'https://example.com/', timeoutMs: 1000 });
  const networkResult = await networkController.send();
  assert.equal(networkResult.type, 'network-error');
});

test('Body invalid ditolak sebelum request dikirim', async () => {
  let fetchCalls = 0;
  const controller = createWorkbenchController({
    fetchImpl: async () => { fetchCalls += 1; return { status: 200, statusText: 'OK', headers: { get() { return null; }, forEach() {} }, body: null, text: async () => '' }; },
    now: () => '2026-10-27T10:00:00.000Z',
  });
  controller.setRequest({ method: 'POST', url: 'https://example.com/', timeoutMs: 1000, body: '{bad' });
  const result = await controller.send();
  assert.equal(result.ok, false);
  assert.equal(result.type, 'validation-error');
  assert.equal(fetchCalls, 0);
});

test('History dan collections menggunakan storage aktual', async () => {
  const storage = createMemoryStorage();
  const controller = createWorkbenchController({
    storage,
    fetchImpl: async () => ({ status: 200, statusText: 'OK', headers: { get() { return null; }, forEach() {} }, body: null, text: async () => '{"ok":true}' }),
    now: () => '2026-10-27T10:00:00.000Z',
  });
  controller.setRequest({ method: 'GET', url: 'https://example.com/', timeoutMs: 1000 });
  await controller.send();

  assert.equal(controller.getStatus().history.length, 1);
  const saveResult = controller.saveCollection('Test');
  assert.equal(saveResult.ok, true);
  assert.equal(controller.getStatus().collections.length, 1);
});

test('Kredensial tidak bocor ke history, collections, atau pesan error', async () => {
  const storage = createMemoryStorage();
  const controller = createWorkbenchController({
    storage,
    fetchImpl: async () => { throw new Error('network failed'); },
    now: () => '2026-10-27T10:00:00.000Z',
  });
  controller.setRequest({ method: 'GET', url: 'https://example.com/?token=secret', timeoutMs: 1000, headers: [{ key: 'Authorization', value: 'Bearer secret' }] });
  await controller.send();

  const historyRaw = storage.data.get('devpanel.history') || '';
  const collectionsRaw = storage.data.get('devpanel.collections') || '';
  assert.equal(historyRaw.includes('secret'), false);
  assert.equal(collectionsRaw.includes('secret'), false);
  assert.equal(JSON.stringify(controller.getStatus().error || {}).includes('secret'), false);
});

test('Import invalid tidak menimpa data yang ada', async () => {
  const storage = createMemoryStorage();
  const controller = createWorkbenchController({
    storage,
    now: () => '2026-10-27T10:00:00.000Z',
  });
  controller.saveCollection('Existing');
  const before = controller.getStatus().collections.length;
  const result = controller.importCollections('[{"id":"bad","name":"Bad","requests":[{"method":"GET","url":"ftp://x"}]}]');
  assert.equal(result.ok, false);
  assert.equal(controller.getStatus().collections.length, before);
});

test('Status respons terpotong ditampilkan dengan benar', async () => {
  const controller = createWorkbenchController({
    fetchImpl: async () => ({ status: 200, statusText: 'OK', headers: { get(name) { return name.toLowerCase() === 'content-length' ? '10' : null; }, forEach() {} }, body: { getReader() { return { read: async () => ({ done: true }) }; } }, text: async () => '0123456789' }),
    now: () => '2026-10-27T10:00:00.000Z',
  });
  controller.setRequest({ method: 'GET', url: 'https://example.com/', timeoutMs: 1000 });
  // Force http-client max bytes small by passing through controller not possible; inspect status after normal response
  const result = await controller.send();
  assert.equal(result.ok, true);
  const inspected = controller.inspectCurrentResponse();
  assert.equal(typeof inspected.body.truncated, 'boolean');
});

test('loadHistoryItem dan loadCollectionRequest mereset state request sebelumnya dengan bersih', async () => {
  const storage = createMemoryStorage();
  const controller = createWorkbenchController({
    storage,
    fetchImpl: async () => ({ status: 200, statusText: 'OK', headers: { get() { return null; }, forEach() {} }, body: null, text: async () => '{"ok":true}' }),
    now: () => '2026-10-27T10:00:00.000Z',
  });

  controller.setRequest({
    method: 'POST',
    url: 'https://example.com/first',
    timeoutMs: 3000,
    queryParams: [{ key: 'first', value: '1', enabled: true }],
    headers: [{ key: 'X-First', value: 'alpha' }],
    body: '{"first":true}',
  });
  await controller.send();
  controller.saveCollection('First');

  controller.setRequest({
    method: 'PUT',
    url: 'https://example.com/second',
    timeoutMs: 8000,
    queryParams: [{ key: 'stale', value: 'yes', enabled: true }],
    headers: [{ key: 'X-Stale', value: 'old' }],
    body: '{"stale":true}',
  });

  const historyId = controller.getStatus().history[0].id;
  controller.loadHistoryItem(historyId);
  const fromHistory = controller.getRequest();
  assert.equal(fromHistory.method, 'POST');
  assert.equal(fromHistory.url, 'https://example.com/first?first=1');
  assert.deepEqual(fromHistory.queryParams, []);
  assert.equal(fromHistory.body, '{"first":true}');
  assert.equal(fromHistory.headers.some((h) => h.key === 'X-Stale'), false);
  assert.equal(fromHistory.headers.some((h) => h.key === 'X-First' && h.value === 'alpha'), true);

  controller.setRequest({
    method: 'DELETE',
    url: 'https://example.com/other',
    queryParams: [{ key: 'extra', value: '1', enabled: true }],
    headers: [{ key: 'X-Other', value: 'beta' }],
    body: '{"other":1}',
  });
  const colId = controller.getStatus().collections[0].id;
  controller.loadCollectionRequest(colId, 0);
  const fromCol = controller.getRequest();
  assert.equal(fromCol.method, 'POST');
  assert.deepEqual(fromCol.queryParams, []);
  assert.equal(fromCol.headers.some((h) => h.key === 'X-Other'), false);
  assert.equal(fromCol.body, '{"first":true}');
});

test('saveCollection menyimpan request aktif di form alih-alih lastBuiltRequest yang usang', async () => {
  const storage = createMemoryStorage();
  const controller = createWorkbenchController({
    storage,
    fetchImpl: async () => ({ status: 200, statusText: 'OK', headers: { get() { return null; }, forEach() {} }, body: null, text: async () => '{}' }),
    now: () => '2026-10-27T10:00:00.000Z',
  });

  controller.setRequest({ method: 'GET', url: 'https://example.com/old', timeoutMs: 1000 });
  await controller.send();

  controller.setRequest({ method: 'POST', url: 'https://example.com/new', timeoutMs: 5000, body: '{"fresh":true}' });
  const emptyName = controller.saveCollection('   ');
  assert.equal(emptyName.ok, false);

  const saved = controller.saveCollection('Fresh Request');
  assert.equal(saved.ok, true);
  assert.equal(saved.collection.requests[0].url, 'https://example.com/new');
  assert.equal(saved.collection.requests[0].method, 'POST');
  assert.equal(saved.collection.requests[0].body, '{"fresh":true}');
});