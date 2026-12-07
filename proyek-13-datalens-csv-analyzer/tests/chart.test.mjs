import test from "node:test";
import assert from "node:assert/strict";

import { computeBarShare } from "../js/chart.js";

test("computeBarShare menghitung persentase batang terhadap total secara akurat", () => {
  assert.equal(computeBarShare(6, 24), 25);
  assert.equal(computeBarShare(0, 24), 0);
  assert.equal(computeBarShare(5, 0), 0);
  assert.equal(computeBarShare(5, -10), 0);
  assert.equal(computeBarShare(Number.NaN, 10), 0);
});
