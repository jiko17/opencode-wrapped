import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildWrapped, computeLongestStreak, buildQuiz, bandOf } from '../scripts/lib/derive.mjs';
import { modelLabel, isFreeModel } from '../scripts/lib/models.mjs';

test('modelLabel prettifies model ids', () => {
  assert.equal(modelLabel('deepseek-v4.1-flash'), 'DeepSeek V4.1 Flash');
  assert.equal(modelLabel('deepseek-v4.1-flash-free'), 'DeepSeek V4.1 Flash Free');
  assert.equal(modelLabel('big-pickle'), 'Big Pickle');
  assert.equal(modelLabel('claude-haiku-5-5'), 'Claude Haiku 5.5');
  assert.equal(modelLabel('glm-5.3-flash-free'), 'GLM 5.3 Flash Free');
  assert.equal(modelLabel('kimi-k2.7-code'), 'Kimi K2.7 Code');
  assert.equal(modelLabel('qwen3:4b'), 'Qwen3 4B');
  assert.equal(modelLabel('openrouter/auto'), 'OpenRouter Auto');
  assert.equal(modelLabel('thinkingmachines/inkling-small:free'), 'Thinking Machines Inkling Small Free');
});

test('isFreeModel spots free and local models', () => {
  assert.equal(isFreeModel('deepseek-v4.1-flash-free', 'opencode'), true);
  assert.equal(isFreeModel('thinkingmachines/inkling-small:free', 'openrouter'), true);
  assert.equal(isFreeModel('qwen3:4b', 'ollama'), true);
  assert.equal(isFreeModel('deepseek-v4.1-flash', 'opencode_go'), false);
  assert.equal(isFreeModel('big-pickle', 'opencode'), false);
  assert.equal(isFreeModel('openrouter/auto', 'openrouter'), false);
});

test('bandOf groups hours into time-of-day bands', () => {
  assert.equal(bandOf(23).key, 'night');
  assert.equal(bandOf(2).key, 'night');
  assert.equal(bandOf(5).key, 'morning');
  assert.equal(bandOf(12).key, 'afternoon');
  assert.equal(bandOf(19).key, 'evening');
  assert.equal(bandOf(null), null);
});

test('computeLongestStreak handles gaps, dupes and order', () => {
  assert.equal(computeLongestStreak(['2026-01-01', '2026-01-02', '2026-01-04']), 2);
  assert.equal(computeLongestStreak(['2026-01-04', '2026-01-02', '2026-01-03', '2026-01-03']), 3);
  assert.equal(computeLongestStreak([]), 0);
  assert.equal(computeLongestStreak(['2026-02-28', '2026-03-01']), 2);
});

test('buildQuiz offers four unique hours around the peak', () => {
  const q = buildQuiz(0);
  assert.equal(q.peakHour, 0);
  assert.equal(q.options.length, 4);
  assert.equal(new Set(q.options).size, 4);
  assert.equal(q.options[q.answerIndex], 0);
  assert.ok(q.options.every((h) => h >= 0 && h < 24));
  const q2 = buildQuiz(23);
  assert.equal(q2.options[q2.answerIndex], 23);
  assert.equal(new Set(q2.options).size, 4);
});

function makeModels() {
  const tiny = ['alpha-1', 'alpha-2', 'alpha-3', 'alpha-4', 'alpha-5'].map((model) => ({
    client: 'opencode',
    model,
    provider: 'opencode',
    input: 6,
    output: 4,
    cacheRead: 0,
    cacheWrite: 0,
    reasoning: 0,
    messageCount: 1,
    cost: 0,
    performance: { msPer1KTokens: 50 },
  }));
  return [
    {
      client: 'opencode', model: 'deepseek-v4.1-flash', provider: 'opencode_go',
      input: 100, output: 50, cacheRead: 850, cacheWrite: 0, reasoning: 20,
      messageCount: 40, cost: 24.5, performance: { msPer1KTokens: 70 },
    },
    {
      client: 'opencode', model: 'deepseek-v4.1-flash-free', provider: 'opencode',
      input: 200, output: 100, cacheRead: 200, cacheWrite: 0, reasoning: 10,
      messageCount: 30, cost: 0, performance: { msPer1KTokens: 60 },
    },
    {
      client: 'opencode', model: 'qwen3:4b', provider: 'ollama',
      input: 100, output: 0, cacheRead: 0, cacheWrite: 0, reasoning: 0,
      messageCount: 2, cost: 0,
    },
    {
      client: 'opencode', model: 'big-pickle', provider: 'opencode',
      input: 50, output: 25, cacheRead: 75, cacheWrite: 0, reasoning: 5,
      messageCount: 8, cost: 2.5, performance: { msPer1KTokens: 80 },
    },
    ...tiny,
  ];
}

function makeDays() {
  const c = (modelId, input, output, cacheRead, messages, cost, providerId = 'opencode_go') => ({
    client: 'opencode',
    modelId,
    providerId,
    tokens: { input, output, cacheRead, cacheWrite: 0, reasoning: 0 },
    cost,
    messages,
  });
  const sum = (clients) => clients.reduce((s, x) => s + x.tokens.input + x.tokens.output + x.tokens.cacheRead + x.tokens.cacheWrite, 0);
  const day = (date, clients) => ({
    date,
    totals: { tokens: sum(clients), cost: clients.reduce((s, x) => s + x.cost, 0), messages: clients.reduce((s, x) => s + x.messages, 0) },
    clients,
  });
  return [
    day('2026-10-30', [c('deepseek-v4.1-flash', 10, 5, 85, 3, 1)]),
    day('2026-10-31', [c('deepseek-v4.1-flash', 15, 15, 120, 5, 1), c('big-pickle', 20, 10, 20, 2, 0.5, 'opencode')]),
    day('2026-11-01', [c('deepseek-v4.1-flash-free', 100, 50, 150, 10, 0, 'opencode'), c('deepseek-v4.1-flash', 40, 20, 40, 4, 1)]),
    day('2026-11-02', [c('big-pickle', 30, 20, 0, 2, 0.5, 'opencode')]),
  ];
}

function makeRaw() {
  return {
    year: 2026,
    name: 'Alex',
    now: '2026-12-20T12:00:00.000Z',
    tokscale: {
      available: true,
      version: '4.20.1',
      models: { entries: makeModels(), totalCost: 27, totalMessages: 88 },
      graph: {
        summary: { totalTokens: 1800, totalCost: 27, totalDays: 4, activeDays: 4 },
        contributions: makeDays(),
        timeMetrics: { totalActiveTimeMs: 7200000, longestContinuousMs: 3600000, maxConcurrentSessions: 2, sessionCount: 99 },
      },
      hourly: {
        entries: [
          { hour: '2026-10-30 00:00', models: ['deepseek-v4.1-flash'], input: 10, output: 5, cacheRead: 85, cacheWrite: 0, messageCount: 30, cost: 1 },
          { hour: '2026-10-30 22:00', models: ['big-pickle'], input: 10, output: 5, cacheRead: 85, cacheWrite: 0, messageCount: 20, cost: 1 },
          { hour: '2026-10-31 01:00', models: ['big-pickle'], input: 10, output: 5, cacheRead: 85, cacheWrite: 0, messageCount: 10, cost: 1 },
          { hour: '2026-10-31 00:00', models: ['deepseek-v4.1-flash'], input: 10, output: 5, cacheRead: 85, cacheWrite: 0, messageCount: 5, cost: 1 },
        ],
      },
      monthly: { entries: [], totalCost: 27 },
    },
    db: {
      available: true,
      schema: 'v2',
      sessions: 5,
      subagents: 2,
      startedAt: '2026-10-17T19:21:24',
      startedAtMs: 1792236084000,
      firstModel: 'big-pickle',
      modelSwitches: 7,
      modelSessions: { 'deepseek-v4.1-flash': 4, 'big-pickle': 2 },
      perModel: [],
      daily: [],
      hourly: [],
      agents: [{ agent: 'build', messages: 38 }, { agent: 'plan', messages: 2 }],
      tools: [{ tool: 'shell', calls: 9 }, { tool: 'read', calls: 3 }],
      skills: [{ skill: 'orca-cli', calls: 3 }, { skill: 'tdd', calls: 2 }, { skill: 'pr', calls: 1 }],
    },
  };
}

test('buildWrapped ranks every model, with shares, labels and flags', () => {
  const w = buildWrapped(makeRaw());
  assert.ok(w);
  assert.equal(w.models.length, 9);
  assert.equal(w.models[0].model, 'deepseek-v4.1-flash');
  assert.equal(w.models[0].rank, 1);
  assert.equal(w.models[0].display, 'DeepSeek V4.1 Flash');
  assert.equal(w.models[0].tokens, 1000);
  assert.equal(w.models[1].model, 'deepseek-v4.1-flash-free');
  assert.equal(w.models[1].display, 'DeepSeek V4.1 Flash Free');
  assert.equal(w.models[2].model, 'big-pickle');
  assert.equal(w.models[3].model, 'qwen3:4b');
  assert.equal(w.models[0].free, false);
  assert.equal(w.models[1].free, true);
  assert.equal(w.models[3].free, true);
  assert.ok(Math.abs(w.models[0].share - 1000 / 1800) < 1e-9);
  assert.equal(w.models[0].sessions, 4);
  assert.equal(w.models[2].sessions, 2);
  assert.equal(w.models[4].sessions, null);
  assert.equal(w.models[0].msPer1k, 70);
  assert.equal(w.models[0].cost, 24.5);
});

test('buildWrapped summarises tokens, days, streak, peak hour and time', () => {
  const w = buildWrapped(makeRaw());
  assert.equal(w.summary.totalTokens, 1800);
  assert.equal(w.summary.totalCost, 27);
  assert.equal(w.summary.messages, 85);
  assert.equal(w.summary.modelsUsed, 9);
  assert.equal(w.summary.activeDays, 4);
  assert.equal(w.summary.firstDay, '2026-10-30');
  assert.equal(w.summary.lastDay, '2026-11-02');
  assert.equal(w.summary.streak, 4);
  assert.equal(w.summary.busiestDay.date, '2026-11-01');
  assert.equal(w.summary.busiestDay.tokens, 400);
  assert.equal(w.summary.peakHour, 0);
  assert.equal(w.summary.peakBand, 'night');
  assert.equal(w.summary.activeTimeMs, 7200000);
  assert.equal(w.summary.longestContinuousMs, 3600000);
  assert.equal(w.summary.sessions, 5);
  assert.equal(w.summary.modelSwitches, 7);
  assert.equal(w.summary.freeModels, 2);
  assert.equal(w.summary.paidModels, 7);
  assert.equal(w.summary.freeTokens, 600);
  assert.equal(w.summary.paidTokens, 1200);
  assert.ok(Math.abs(w.summary.freeShare - 600 / 1800) < 1e-9);
  assert.ok(Math.abs(w.summary.cacheShare - 1125 / 1800) < 1e-9);
  assert.ok(Math.abs(w.summary.topFiveShare - 1760 / 1800) < 1e-9);
  assert.equal(w.hours.length, 24);
  assert.equal(w.hours[0].messages, 35);
  assert.equal(w.hours[22].messages, 20);
  assert.equal(w.days.length, 4);
});

test('buildWrapped tells day one with weekday and time of day, not usage length', () => {
  const w = buildWrapped(makeRaw());
  assert.equal(w.summary.startedDay, '2026-10-17');
  assert.equal(w.summary.startedAt, '2026-10-17T19:21:24');
  assert.equal(w.summary.startedInYear, true);
  assert.equal(w.summary.startedWeekday, 'Saturday');
  assert.equal(w.summary.startedBand, 'evening');
  assert.equal(w.summary.firstModel, 'big-pickle');
  assert.equal(w.summary.firstModelDisplay, 'Big Pickle');
  assert.ok(Math.abs(w.summary.activeRate - 1) < 1e-9);

  const raw = makeRaw();
  raw.db.startedAt = '2025-06-01T08:00:00';
  const older = buildWrapped(raw);
  assert.equal(older.summary.startedInYear, false);
  assert.equal(older.summary.startedDay, '2025-06-01');
  assert.equal(older.summary.startedBand, 'morning');
  assert.equal(older.summary.firstModelDisplay, 'Big Pickle');
});

test('buildWrapped aggregates months and per-model month shares', () => {
  const w = buildWrapped(makeRaw());
  assert.equal(w.months.length, 2);
  const oct = w.months[0];
  assert.equal(oct.month, '2026-10');
  assert.equal(oct.tokens, 300);
  assert.equal(oct.models[0].model, 'deepseek-v4.1-flash');
  assert.equal(oct.models[0].tokens, 250);
  assert.ok(Math.abs(oct.models[0].share - 250 / 300) < 1e-9);
  assert.equal(oct.models[1].model, 'big-pickle');
  const nov = w.months[1];
  assert.equal(nov.month, '2026-11');
  assert.equal(nov.tokens, 450);
  assert.equal(nov.models[0].model, 'deepseek-v4.1-flash-free');
  assert.equal(nov.models[0].tokens, 300);
});

test('buildWrapped splits the lineup into a top five and the rest', () => {
  const w = buildWrapped(makeRaw());
  assert.equal(w.lineup.top.length, 5);
  assert.equal(w.lineup.rest.length, 4);
  assert.equal(w.lineup.top[0].rank, 1);
  assert.equal(w.lineup.rest[0].rank, 6);
  assert.equal(w.lineup.rest[3].rank, 9);
});

test('buildWrapped buckets activity by weekday and time of day', () => {
  const w = buildWrapped(makeRaw());
  assert.deepEqual(w.weekdays.map((d) => d.label), ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
  assert.equal(w.weekdays[0].messages, 2, 'Mon: Nov 2');
  assert.equal(w.weekdays[4].messages, 3, 'Fri: Oct 30');
  assert.equal(w.weekdays[5].messages, 7, 'Sat: Oct 31');
  assert.equal(w.weekdays[6].messages, 14, 'Sun: Nov 1');
  const weekTotal = w.weekdays.reduce((s, d) => s + d.share, 0);
  assert.ok(Math.abs(weekTotal - 1) < 1e-9);

  assert.deepEqual(w.timeBands.map((b) => b.key), ['night', 'morning', 'afternoon', 'evening']);
  assert.equal(w.timeBands[0].messages, 65);
  assert.equal(w.timeBands[0].share, 1);
  assert.equal(w.timeBands[1].messages, 0);
});

test('buildWrapped splits tokens into cache reads, new input and output', () => {
  const w = buildWrapped(makeRaw());
  assert.deepEqual(w.tokenMix.map((p) => p.key), ['cacheRead', 'input', 'output']);
  assert.equal(w.tokenMix[0].tokens, 1125);
  assert.ok(Math.abs(w.tokenMix[0].share - 1125 / 1800) < 1e-9);
  const total = w.tokenMix.reduce((s, p) => s + p.share, 0);
  assert.ok(Math.abs(total - 1) < 1e-9);
});

test('buildWrapped works out the sticker price leader and per-day cost', () => {
  const w = buildWrapped(makeRaw());
  assert.equal(w.summary.costLeader.display, 'DeepSeek V4.1 Flash');
  assert.ok(Math.abs(w.summary.costLeader.share - 24.5 / 27) < 1e-9);
  assert.ok(Math.abs(w.summary.costPerActiveDay - 27 / 4) < 1e-9);
  assert.ok(Math.abs(w.summary.tokensPerActiveDay - 1800 / 4) < 1e-9);
  assert.ok(Math.abs(w.summary.messagesPerSession - 85 / 5) < 1e-9);
});

test('buildWrapped builds receipts and quiz', () => {
  const w = buildWrapped(makeRaw());
  assert.deepEqual(w.receipts.map((r) => r.value), ['7', '2', '1h', '400', '33%', '17']);
  assert.equal(w.receipts[0].label, 'model switches');
  assert.equal(w.receipts[3].label, 'tokens on Nov 1');
  assert.equal(w.receipts[4].label, 'of tokens ran free');
  assert.equal(w.receipts[5].label, 'messages per session');
  assert.equal(w.quiz.peakHour, 0);
  assert.equal(w.quiz.options[w.quiz.answerIndex], 0);
  assert.equal(w.agents[0].agent, 'build');
  assert.equal(w.agents[0].display, 'Build');
  assert.ok(w.agents[0].role.length > 0);
  assert.equal(w.tools[0].tool, 'shell');
  assert.equal(w.tools[0].display, 'Shell');
  assert.equal(w.meta.sources.tokscale, true);
  assert.equal(w.meta.sources.database, true);
  assert.equal(w.meta.name, 'Alex');
  assert.equal(w.meta.year, 2026);
});

test('buildWrapped ranks skills and totals their calls', () => {
  const w = buildWrapped(makeRaw());
  assert.deepEqual(w.skills.map((s) => s.skill), ['orca-cli', 'tdd', 'pr']);
  assert.equal(w.skills[0].display, '/orca-cli');
  assert.equal(w.skills[1].display, '/tdd');
  assert.equal(w.skills[2].display, '/pr');
  assert.equal(w.skills[0].calls, 3);
  assert.ok(Math.abs(w.skills[0].share - 3 / 6) < 1e-9);
  assert.equal(w.skillsTotal, 6);
});

test('buildWrapped falls back to the database alone when tokscale is missing', () => {
  const raw = makeRaw();
  raw.tokscale = null;
  raw.db.perModel = [
    { model: 'kimi-k2.7-code', provider: 'opencode-go', input: 10, output: 5, cacheRead: 85, cacheWrite: 0, reasoning: 2, messages: 4, cost: 0.5 },
    { model: 'flint-40b-free', provider: 'opencode', input: 5, output: 5, cacheRead: 0, cacheWrite: 0, reasoning: 0, messages: 2, cost: 0 },
    { model: 'gpt-5.4-mini', provider: 'opencode', input: 0, output: 0, cacheRead: 0, cacheWrite: 0, reasoning: 0, messages: 1, cost: 0 },
  ];
  raw.db.daily = [
    { date: '2026-10-17', model: 'kimi-k2.7-code', input: 10, output: 5, cacheRead: 85, cacheWrite: 0, messages: 4, cost: 0.5 },
    { date: '2026-10-17', model: 'flint-40b-free', input: 5, output: 5, cacheRead: 0, cacheWrite: 0, messages: 2, cost: 0 },
    { date: '2026-10-17', model: 'gpt-5.4-mini', input: 0, output: 0, cacheRead: 0, cacheWrite: 0, messages: 1, cost: 0 },
    { date: '2026-10-18', model: 'kimi-k2.7-code', input: 10, output: 5, cacheRead: 85, cacheWrite: 0, messages: 4, cost: 0.5 },
  ];
  raw.db.hourly = [
    { hour: 14, model: 'kimi-k2.7-code', messages: 4, tokens: 100, cost: 0.5 },
    { hour: 14, model: 'flint-40b-free', messages: 2, tokens: 10, cost: 0 },
    { hour: 9, model: 'kimi-k2.7-code', messages: 4, tokens: 100, cost: 0.5 },
  ];
  const w = buildWrapped(raw);
  assert.ok(w);
  assert.equal(w.meta.sources.tokscale, false);
  assert.equal(w.meta.sources.database, true);
  assert.equal(w.summary.totalTokens, 110);
  assert.equal(w.models[0].model, 'kimi-k2.7-code');
  assert.equal(w.models[0].display, 'Kimi K2.7 Code');
  assert.equal(w.days.length, 2);
  assert.equal(w.months.length, 1);
  assert.equal(w.summary.peakHour, 14);
  assert.equal(w.summary.freeModels, 1);
  assert.equal(w.summary.streak, 2);
  assert.equal(w.quiz.peakHour, 14);
  assert.equal(w.models.length, 2, 'zero-token side-call models stay out of the lineup');
  assert.equal(w.months[0].models.length, 2);
  assert.equal(w.summary.totalCost, 0.5);
  assert.equal(w.summary.costLeader.display, 'Kimi K2.7 Code');
  assert.equal(w.meta.sources.tokscale, false, 'template labels the cost as logged spend');
  const freeFact = w.receipts.find((r) => r.label === 'of tokens ran free');
  assert.ok(freeFact, 'free-token receipt still works without TokScale');
  assert.equal(freeFact.value, '9%');
});

test('buildWrapped returns null when there is nothing to show', () => {
  const raw = makeRaw();
  raw.tokscale = null;
  raw.db = { available: false, schema: null, perModel: [], daily: [], hourly: [] };
  assert.equal(buildWrapped(raw), null);
});
