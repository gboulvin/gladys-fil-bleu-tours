import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig keeps user values over the defaults', () => {
  const config = normalizeConfig({ stops: 'Gare de Tours', lines: 'T', alert_minutes: 3 });
  assert.equal(config.stops, 'Gare de Tours');
  assert.equal(config.lines, 'T');
  assert.equal(config.alert_minutes, 3);
});

test('normalizeConfig coerces the numeric string of a form', () => {
  assert.equal(normalizeConfig({ alert_minutes: '10' }).alert_minutes, 10);
});

test('normalizeConfig falls back to the default for an invalid number', () => {
  assert.equal(
    normalizeConfig({ alert_minutes: 'abc' }).alert_minutes,
    DEFAULT_CONFIG.alert_minutes,
  );
});
