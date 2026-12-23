const { test } = require('node:test');
const assert = require('node:assert/strict');
const { formatTime } = require('./logic.js');

test('shows minutes and seconds, and stops at zero', () => {
  assert.equal(formatTime(300000), '5:00');
  assert.equal(formatTime(9001), '0:10');
  assert.equal(formatTime(-5000), '0:00');
});

test('shows hours from one hour up', () => {
  assert.equal(formatTime(90 * 60000), '1:30:00');
  assert.equal(formatTime(3600000), '1:00:00');
  assert.equal(formatTime(3599001), '1:00:00');
  assert.equal(formatTime(3599000), '59:59');
  assert.equal(formatTime(3909000), '1:05:09');
  assert.equal(formatTime(36000000), '10:00:00');
});
