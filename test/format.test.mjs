import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  comma,
  compact,
  pct,
  usd,
  formatDuration,
  formatDateLong,
  formatDateShort,
  formatMonth,
  formatClock,
  hourLabel,
  monthDay,
} from '../scripts/lib/format.mjs';

test('comma adds thousands separators', () => {
  assert.equal(comma(7529), '7,529');
  assert.equal(comma(1234567), '1,234,567');
  assert.equal(comma(0), '0');
});

test('compact abbreviates large token counts', () => {
  assert.equal(compact(1812241543), '1.81B');
  assert.equal(compact(195608323), '195.6M');
  assert.equal(compact(17292154), '17.3M');
  assert.equal(compact(629989), '630K');
  assert.equal(compact(6217), '6.2K');
  assert.equal(compact(999), '999');
  assert.equal(compact(0), '0');
  assert.equal(compact(999999), '1M');
});

test('pct rounds shares and keeps tiny ones visible', () => {
  assert.equal(pct(0.863), '86%');
  assert.equal(pct(0.005), '1%');
  assert.equal(pct(0), '0%');
  assert.equal(pct(0.0004), '<1%');
  assert.equal(pct(1), '100%');
});

test('usd formats estimated costs', () => {
  assert.equal(usd(31.9734), '$31.97');
  assert.equal(usd(0.86), '$0.86');
  assert.equal(usd(0), '$0');
  assert.equal(usd(0.004), '<$0.01');
  assert.equal(usd(1234.5), '$1,235');
});

test('formatDuration turns milliseconds into hours and minutes', () => {
  assert.equal(formatDuration(187944657), '52.2h');
  assert.equal(formatDuration(43493521), '12.1h');
  assert.equal(formatDuration(90 * 60 * 1000), '1.5h');
  assert.equal(formatDuration(45 * 60 * 1000), '45m');
  assert.equal(formatDuration(0), '0m');
});

test('date formatters', () => {
  assert.equal(formatDateLong('2026-10-17'), 'October 17, 2026');
  assert.equal(formatDateShort('2026-11-01'), 'Nov 1');
  assert.equal(formatMonth('2026-10'), 'October');
  assert.equal(monthDay('2026-10'), 'Oct');
  assert.equal(formatClock(0), '00:00');
  assert.equal(formatClock(22), '22:00');
});

test('hourLabel names the time of day', () => {
  assert.equal(hourLabel(0), 'Night owl');
  assert.equal(hourLabel(22), 'Night owl');
  assert.equal(hourLabel(7), 'Early bird');
  assert.equal(hourLabel(14), 'Afternoon shipper');
  assert.equal(hourLabel(20), 'Evening coder');
});
