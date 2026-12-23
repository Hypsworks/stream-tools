const { test } = require('node:test');
const assert = require('node:assert/strict');
const { formatTime } = require('./logic.js');

test('shows minutes and seconds, and stops at zero', () => {
  assert.equal(formatTime(300000), '5:00');
  assert.equal(formatTime(9001), '0:10');
  assert.equal(formatTime(-5000), '0:00');
});
