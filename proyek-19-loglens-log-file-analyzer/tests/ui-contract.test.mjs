import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  formatTimestampForDisplay,
  splitHighlightSegments,
} from '../js/ui.js';

const style = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');

test('the hidden attribute always suppresses display', () => {
  assert.match(
    style,
    /(?:^|\n)\[hidden\]\s*\{\s*display:\s*none\s*!important;\s*\}/,
  );
});

test('the cancel button starts hidden and follows the loading state', () => {
  assert.match(html, /<button[^>]*\bdata-cancel-load\b[^>]*\bhidden\b[^>]*>/);
  assert.match(
    app,
    /setHidden\(elements\.cancelLoad,\s*state\.load\.status\s*!==\s*'loading'\)/,
  );
});

test('time range errors use an accessible live region and are wired to state', () => {
  assert.match(
    html,
    /<p[^>]*\bid="time-range-error"[^>]*data-time-range-error[^>]*role="alert"[^>]*hidden[^>]*>/,
  );
  assert.match(
    app,
    /elements\.timeRangeError = document\.querySelector\('\[data-time-range-error\]'\)/,
  );
  assert.match(app, /setHidden\(elements\.timeRangeError,\s*!invalid\)/);
  assert.match(app, /aria-invalid/);
});

test('unhandled file drops do not navigate the browser', () => {
  assert.match(app, /document\.addEventListener\('dragover'/);
  assert.match(app, /document\.addEventListener\('drop'/);
  assert.match(app, /isFileDrag/);
  assert.match(app, /elements\.dropzone\.contains\(event\.target\)/);
});

test('export cleanup uses try/finally', () => {
  assert.match(app, /try\s*\{[\s\S]*link\.click\(\);[\s\S]*\}\s*finally\s*\{[\s\S]*URL\.revokeObjectURL\(url\)/);
});

test('footer landmark sits outside main and table container is keyboard-scrollable', () => {
  assert.match(html, /<\/main>\s*<footer class="app-footer">/);
  assert.match(html, /<div class="table-wrap"[^>]*\btabindex="0"[^>]*\brole="region"/);
});

test('CSP blocks network connections and style avoids 999px capsule slop', () => {
  assert.match(html, /connect-src 'none'/);
  assert.equal(/border-radius:\s*999px/.test(style), false);
});

test('sample dataset trigger and timezone toggle are wired in markup', () => {
  assert.match(html, /data-load-sample/);
  assert.match(html, /data-timezone-toggle/);
});

test('formatTimestampForDisplay supports utc and local formats safely', () => {
  const iso = '2026-12-07T08:15:02.114Z';
  const ms = Date.parse(iso);

  assert.equal(formatTimestampForDisplay(ms, iso, 'utc'), iso);
  assert.equal(formatTimestampForDisplay(null, null, 'local'), '-');

  const localFormatted = formatTimestampForDisplay(ms, iso, 'local');
  assert.match(localFormatted, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}\.\d{3} [+-]\d{2}:\d{2}$/);
});

test('splitHighlightSegments performs safe case-insensitive literal splitting', () => {
  assert.deepEqual(splitHighlightSegments('ERROR [db] timeout', '[DB]'), [
    { text: 'ERROR ', match: false },
    { text: '[db]', match: true },
    { text: ' timeout', match: false },
  ]);

  assert.deepEqual(splitHighlightSegments('no match here', ''), [
    { text: 'no match here', match: false },
  ]);

  assert.deepEqual(splitHighlightSegments('', 'abc'), []);
});
