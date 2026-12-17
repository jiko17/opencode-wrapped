import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeSkillCounts } from '../scripts/lib/skills.mjs';

test('mergeSkillCounts combines tool parts, embedded parts and attached mentions', () => {
  const merged = mergeSkillCounts({
    toolParts: [
      { callId: 'c1', skill: 'pr' },
      { callId: 'c2', skill: 'orca-cli' },
    ],
    embedded: [
      { callId: 'old1', skill: 'graphify' },
      { callId: 'old2', skill: 'graphify' },
      { callId: 'old3', skill: 'tdd' },
    ],
    attached: [
      { messageId: 'm1', skill: 'logo-design' },
      { messageId: 'm2', skill: 'logo-design' },
      { messageId: 'm3', skill: 'stop-slop' },
    ],
  });
  assert.deepEqual(merged, [
    { skill: 'graphify', calls: 2 },
    { skill: 'logo-design', calls: 2 },
    { skill: 'orca-cli', calls: 1 },
    { skill: 'pr', calls: 1 },
    { skill: 'stop-slop', calls: 1 },
    { skill: 'tdd', calls: 1 },
  ]);
});

test('mergeSkillCounts dedupes a tool call recorded in both part storages', () => {
  const merged = mergeSkillCounts({
    toolParts: [{ callId: 'same', skill: 'tdd' }],
    embedded: [{ callId: 'same', skill: 'tdd' }, { callId: 'other', skill: 'tdd' }],
  });
  assert.deepEqual(merged, [{ skill: 'tdd', calls: 2 }]);
});

test('mergeSkillCounts counts an attached mention once per message and skill', () => {
  const merged = mergeSkillCounts({
    attached: [
      { messageId: 'm1', skill: 'logo-design' },
      { messageId: 'm1', skill: 'logo-design' },
      { messageId: 'm2', skill: 'logo-design' },
    ],
  });
  assert.deepEqual(merged, [{ skill: 'logo-design', calls: 2 }]);
});

test('mergeSkillCounts falls back to message/index keys when a call id is missing', () => {
  const merged = mergeSkillCounts({
    embedded: [
      { messageId: 'm1', index: 2, skill: 'graphify' },
      { messageId: 'm1', index: 3, skill: 'graphify' },
    ],
  });
  assert.deepEqual(merged, [{ skill: 'graphify', calls: 2 }]);
});

test('mergeSkillCounts ignores missing or blank skill ids and empty input', () => {
  assert.deepEqual(mergeSkillCounts(), []);
  assert.deepEqual(
    mergeSkillCounts({
      toolParts: [{ callId: 'a', skill: null }, { callId: 'b', skill: '  ' }],
      embedded: [null],
      attached: [undefined],
    }),
    [],
  );
});

test('mergeSkillCounts sorts by load count then skill name', () => {
  const merged = mergeSkillCounts({
    attached: [
      { messageId: 'm1', skill: 'zeta' },
      { messageId: 'm2', skill: 'alpha' },
      { messageId: 'm3', skill: 'mid' },
      { messageId: 'm4', skill: 'mid' },
    ],
  });
  assert.deepEqual(merged, [
    { skill: 'mid', calls: 2 },
    { skill: 'alpha', calls: 1 },
    { skill: 'zeta', calls: 1 },
  ]);
});
