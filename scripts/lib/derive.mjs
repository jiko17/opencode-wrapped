import {
  comma,
  compact,
  pct,
  usd,
  formatDuration,
  formatDateShort,
  daysBetween,
} from './format.mjs';
import { modelLabel, isFreeModel } from './models.mjs';

export const VERSION = '0.1.0';

const WEEKDAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const span = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

export const TIME_BANDS = [
  { key: 'night', label: 'Night', range: '10pm to 5am', hours: [22, 23, ...span(0, 4)] },
  { key: 'morning', label: 'Morning', range: '5am to noon', hours: span(5, 11) },
  { key: 'afternoon', label: 'Afternoon', range: 'noon to 6pm', hours: span(12, 17) },
  { key: 'evening', label: 'Evening', range: '6pm to 10pm', hours: span(18, 21) },
];

const AGENT_ROLES = {
  build: 'Writes and edits code. The default agent.',
  plan: 'Reads and plans before it changes anything.',
  general: 'Takes on open-ended research and side tasks.',
  explore: 'Searches and reads through your codebase.',
};

const TOOL_LABELS = {
  shell: 'Shell',
  read: 'Read files',
  edit: 'Edit files',
  write: 'Write files',
  grep: 'Search text',
  webfetch: 'Fetch pages',
  websearch: 'Web search',
  todowrite: 'Todo list',
  skill: 'Skills',
  question: 'Asked you',
};

const LINEUP_TOP = 5;

const n = (v) => {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
};

export function bandOf(hour) {
  if (hour == null || !Number.isFinite(Number(hour))) return null;
  const h = ((Math.round(Number(hour)) % 24) + 24) % 24;
  return TIME_BANDS.find((b) => b.hours.includes(h)) || null;
}

export function computeLongestStreak(dates) {
  const days = [...new Set((dates || []).filter(Boolean))].sort();
  if (!days.length) return 0;
  let best = 1;
  let run = 1;
  for (let i = 1; i < days.length; i++) {
    const gap = daysBetween(days[i - 1], days[i]);
    if (gap === 1) {
      run++;
      if (run > best) best = run;
    } else if (gap !== 0) {
      run = 1;
    }
  }
  return best;
}

export function buildQuiz(peakHour) {
  if (peakHour == null) return null;
  const offsets = [-2, -1, 0, 1, 2];
  const drop = [-2, 2, -1][peakHour % 3];
  const options = offsets
    .filter((off) => off !== drop)
    .map((off) => ((peakHour + off) % 24 + 24) % 24);
  return { peakHour, options, answerIndex: options.indexOf(peakHour) };
}

function weekdayIndex(iso) {
  const [y, m, d] = String(iso).split('-').map(Number);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

function weekdayName(iso) {
  const [y, m, d] = String(iso).split('-').map(Number);
  return WEEKDAY_NAMES[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

function normalizeModels(raw) {
  const ts = raw.tokscale;
  if (ts?.models?.entries?.length) {
    return ts.models.entries.map((e) => ({
      model: e.model,
      provider: e.provider,
      input: n(e.input),
      output: n(e.output),
      cacheRead: n(e.cacheRead),
      cacheWrite: n(e.cacheWrite),
      reasoning: n(e.reasoning),
      messages: n(e.messageCount),
      cost: n(e.cost),
      msPer1k: e.performance?.msPer1KTokens ?? null,
    }));
  }
  if (raw.db?.perModel?.length) {
    return raw.db.perModel.map((e) => ({
      model: e.model,
      provider: e.provider,
      input: n(e.input),
      output: n(e.output),
      cacheRead: n(e.cacheRead),
      cacheWrite: n(e.cacheWrite),
      reasoning: n(e.reasoning),
      messages: n(e.messages),
      cost: n(e.cost),
      msPer1k: null,
    }));
  }
  return [];
}

function normalizeDays(raw) {
  const contribs = raw.tokscale?.graph?.contributions;
  if (Array.isArray(contribs) && contribs.length) {
    return contribs
      .map((c) => {
        const models = {};
        for (const cl of c.clients || []) {
          const t = cl.tokens || {};
          const total = n(t.input) + n(t.output) + n(t.cacheRead) + n(t.cacheWrite);
          const key = cl.modelId;
          if (key) models[key] = (models[key] || 0) + total;
        }
        const totals = c.totals || {};
        return {
          date: c.date,
          tokens: n(totals.tokens),
          cost: n(totals.cost),
          messages: n(totals.messages),
          models,
        };
      })
      .sort((a, b) => a.date.localeCompare(b.date));
  }
  const daily = raw.db?.daily;
  if (Array.isArray(daily) && daily.length) {
    const map = new Map();
    for (const r of daily) {
      if (!r.date) continue;
      const total = n(r.input) + n(r.output) + n(r.cacheRead) + n(r.cacheWrite);
      let d = map.get(r.date);
      if (!d) {
        d = { date: r.date, tokens: 0, cost: 0, messages: 0, models: {} };
        map.set(r.date, d);
      }
      d.tokens += total;
      d.cost += n(r.cost);
      d.messages += n(r.messages);
      if (r.model) d.models[r.model] = (d.models[r.model] || 0) + total;
    }
    return [...map.values()].sort((a, b) => a.date.localeCompare(b.date));
  }
  return [];
}

function normalizeHours(raw) {
  const hours = Array.from({ length: 24 }, (_, hour) => ({ hour, messages: 0, tokens: 0, cost: 0 }));
  const entries = raw.tokscale?.hourly?.entries;
  if (Array.isArray(entries) && entries.length) {
    for (const e of entries) {
      const m = /(\d{2}):00\s*$/.exec(String(e.hour || ''));
      if (!m) continue;
      const h = Number(m[1]);
      if (!(h >= 0 && h <= 23)) continue;
      hours[h].messages += n(e.messageCount);
      hours[h].tokens += n(e.input) + n(e.output) + n(e.cacheRead) + n(e.cacheWrite);
      hours[h].cost += n(e.cost);
    }
    return hours;
  }
  for (const r of raw.db?.hourly || []) {
    const h = Number(r.hour);
    if (!(h >= 0 && h <= 23)) continue;
    hours[h].messages += n(r.messages);
    hours[h].tokens += n(r.tokens);
    hours[h].cost += n(r.cost);
  }
  return hours;
}

function normalizePairs(list, key, valueKey) {
  if (!Array.isArray(list)) return [];
  return list
    .map((r) => ({ [key]: r?.[key], [valueKey]: n(r?.[valueKey]) }))
    .filter((r) => r[key] != null && r[key] !== '' && r[valueKey] > 0)
    .sort((a, b) => b[valueKey] - a[valueKey] || String(a[key]).localeCompare(String(b[key])));
}

function buildWeekdays(days) {
  const totals = Array(7).fill(0);
  for (const d of days) totals[weekdayIndex(d.date)] += d.messages;
  const sum = totals.reduce((s, v) => s + v, 0);
  return WEEKDAY_SHORT.map((label, i) => ({
    label,
    messages: totals[i],
    share: sum > 0 ? totals[i] / sum : 0,
  }));
}

function buildTimeBands(hours) {
  const totals = TIME_BANDS.map((b) => ({
    key: b.key,
    label: b.label,
    range: b.range,
    messages: b.hours.reduce((s, h) => s + hours[h].messages, 0),
  }));
  const sum = totals.reduce((s, b) => s + b.messages, 0);
  return totals.map((b) => ({ ...b, share: sum > 0 ? b.messages / sum : 0 }));
}

function buildTokenMix(s) {
  const parts = [
    { key: 'cacheRead', label: 'Cache reads', tokens: s.cacheRead },
    { key: 'input', label: 'New input', tokens: s.input },
    { key: 'output', label: 'Output', tokens: s.output },
    { key: 'cacheWrite', label: 'Cache writes', tokens: s.cacheWrite },
  ];
  const sum = parts.reduce((t, p) => t + p.tokens, 0);
  return parts
    .filter((p) => p.tokens > 0)
    .map((p) => ({ ...p, share: sum > 0 ? p.tokens / sum : 0 }));
}

/**
 * Receipt facts are limited to numbers that do not appear on earlier slides.
 * Sessions live on Time well spent; tokens per active day live on Sticker price;
 * the busiest day date was pulled from When you code so it only shows here.
 */
function buildReceipts(s) {
  const facts = [];
  if (s.modelSwitches > 0) {
    facts.push({
      value: comma(s.modelSwitches),
      label: 'model switches',
      note: 'Times you changed models in the middle of a session.',
    });
  }
  if (s.subagents > 0) {
    facts.push({
      value: comma(s.subagents),
      label: 'helper agents',
      note: 'Side tasks you handed off to a sub-agent.',
    });
  }
  if (s.longestContinuousMs >= 60000) {
    facts.push({
      value: formatDuration(s.longestContinuousMs),
      label: 'longest run',
      note: 'Your longest stretch of nonstop work.',
    });
  }
  if (s.busiestDay) {
    facts.push({
      value: compact(s.busiestDay.tokens),
      label: `tokens on ${formatDateShort(s.busiestDay.date)}`,
      note: 'Your most token-heavy day.',
    });
  }
  if (s.freeModels > 0) {
    facts.push({
      value: pct(s.freeShare),
      label: 'of tokens ran free',
      note: `${s.freeModels} ${s.freeModels === 1 ? 'model' : 'models'} had a $0 price tag.`,
    });
  }
  if (s.messagesPerSession >= 1) {
    facts.push({
      value: comma(s.messagesPerSession),
      label: 'messages per session',
      note: 'Prompts and replies, on average.',
    });
  }
  if (facts.length < 6 && s.sessions > 0) {
    facts.push({
      value: comma(s.sessions),
      label: 'sessions',
      note: 'Conversations, from a quick question to a full build.',
    });
  }
  if (facts.length < 6 && s.modelsUsed > 0) {
    facts.push({
      value: comma(s.modelsUsed),
      label: 'models in the lineup',
      note: 'Every model that did real work.',
    });
  }
  return facts.slice(0, 6);
}

function buildMonths(days, modelMeta) {
  const map = new Map();
  for (const d of days) {
    const month = d.date.slice(0, 7);
    let m = map.get(month);
    if (!m) {
      m = { month, tokens: 0, cost: 0, messages: 0, modelTotals: new Map() };
      map.set(month, m);
    }
    m.tokens += d.tokens;
    m.cost += d.cost;
    m.messages += d.messages;
    for (const [id, t] of Object.entries(d.models || {})) {
      m.modelTotals.set(id, (m.modelTotals.get(id) || 0) + t);
    }
  }
  return [...map.values()]
    .sort((a, b) => a.month.localeCompare(b.month))
    .map((m) => {
      const live = [...m.modelTotals.entries()].filter(([, t]) => t > 0);
      const sumModels = live.reduce((s, [, v]) => s + v, 0);
      const models = live
        .map(([model, tokens]) => {
          const meta = modelMeta.get(model);
          return {
            model,
            display: meta?.display || modelLabel(model),
            rank: meta?.rank ?? null,
            tokens,
            share: sumModels > 0 ? tokens / sumModels : 0,
          };
        })
        .sort((a, b) => b.tokens - a.tokens || a.model.localeCompare(b.model));
      return { month: m.month, tokens: m.tokens, cost: m.cost, messages: m.messages, models };
    });
}

export function buildWrapped(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const year = n(raw.year) || new Date().getFullYear();
  const name = String(raw.name || 'Friend').trim() || 'Friend';
  const db = raw.db && typeof raw.db === 'object' ? raw.db : {};
  const now = raw.now || new Date().toISOString();

  // Models that only made zero-token side calls (titles, summaries) are not part of the lineup.
  const entries = normalizeModels(raw).filter(
    (e) => e.input + e.output + e.cacheRead + e.cacheWrite > 0,
  );
  const totalTokens = entries.reduce(
    (s, e) => s + e.input + e.output + e.cacheRead + e.cacheWrite,
    0,
  );
  if (!entries.length || totalTokens <= 0) return null;

  entries.sort(
    (a, b) =>
      b.input + b.output + b.cacheRead + b.cacheWrite - (a.input + a.output + a.cacheRead + a.cacheWrite) ||
      b.messages - a.messages ||
      a.model.localeCompare(b.model),
  );

  const totalCost = entries.reduce((s, e) => s + e.cost, 0);
  const totals = entries.reduce(
    (acc, e) => {
      acc.input += e.input;
      acc.output += e.output;
      acc.cacheRead += e.cacheRead;
      acc.cacheWrite += e.cacheWrite;
      acc.reasoning += e.reasoning;
      acc.messages += e.messages;
      return acc;
    },
    { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, reasoning: 0, messages: 0 },
  );

  const modelSessions = db.modelSessions || {};
  const models = entries.map((e, i) => {
    const tokens = e.input + e.output + e.cacheRead + e.cacheWrite;
    const free = isFreeModel(e.model, e.provider);
    return {
      rank: i + 1,
      model: e.model,
      display: modelLabel(e.model),
      provider: e.provider || '',
      free,
      tokens,
      input: e.input,
      output: e.output,
      cacheRead: e.cacheRead,
      cacheWrite: e.cacheWrite,
      reasoning: e.reasoning,
      messages: e.messages,
      cost: e.cost,
      share: tokens / totalTokens,
      messageShare: totals.messages > 0 ? e.messages / totals.messages : 0,
      sessions: modelSessions[e.model] != null ? n(modelSessions[e.model]) : null,
      msPer1k: e.msPer1k != null && Number.isFinite(Number(e.msPer1k)) ? Number(e.msPer1k) : null,
    };
  });

  const modelMeta = new Map(models.map((m) => [m.model, m]));
  const days = normalizeDays(raw);
  const months = buildMonths(days, modelMeta).map((m) => ({
    ...m,
    models: m.models.map((mm) => ({ ...mm, free: modelMeta.get(mm.model)?.free ?? isFreeModel(mm.model, '') })),
  }));
  const hours = normalizeHours(raw);
  const timeBands = buildTimeBands(hours);
  const weekdays = buildWeekdays(days);

  const activeDays = days.length;
  const firstDay = days[0]?.date ?? (db.startedAt ? String(db.startedAt).slice(0, 10) : null);
  const lastDay = days[days.length - 1]?.date ?? firstDay;
  const streak = computeLongestStreak(days.map((d) => d.date));
  const busiestDay = days.reduce((best, d) => {
    if (!best || d.tokens > best.tokens) {
      return { date: d.date, tokens: d.tokens, cost: d.cost, messages: d.messages };
    }
    return best;
  }, null);

  let peakHour = null;
  for (let h = 0; h < 24; h++) {
    if (hours[h].messages <= 0 && hours[h].tokens <= 0) continue;
    if (peakHour == null) {
      peakHour = h;
      continue;
    }
    const a = hours[h];
    const b = hours[peakHour];
    if (a.messages > b.messages || (a.messages === b.messages && a.tokens > b.tokens)) peakHour = h;
  }
  const peakBand = timeBands.reduce((best, b) => (!best || b.messages > best.messages ? b : best), null);

  const tm = raw.tokscale?.graph?.timeMetrics || {};
  const activeTimeMs = n(tm.totalActiveTimeMs) || null;
  const longestContinuousMs = n(tm.longestContinuousMs) || null;

  const startedAt = db.startedAt || (firstDay ? `${firstDay}T00:00:00` : null);
  const startedDay = startedAt ? String(startedAt).slice(0, 10) : firstDay;
  const startedHour = startedAt && /T(\d{2})/.test(String(startedAt))
    ? Number(/T(\d{2})/.exec(String(startedAt))[1])
    : null;
  let firstModel = db.firstModel || null;
  if (!firstModel && firstDay) {
    const firstDayModels = Object.entries(days.find((d) => d.date === firstDay)?.models || {});
    firstDayModels.sort((a, b) => b[1] - a[1]);
    firstModel = firstDayModels[0]?.[0] || models[0].model;
  }

  const totalDays = firstDay && lastDay ? daysBetween(firstDay, lastDay) + 1 : activeDays;
  const activeRate = totalDays > 0 ? Math.min(1, activeDays / totalDays) : 0;

  const freeModels = models.filter((m) => m.free);
  const freeTokens = freeModels.reduce((s, m) => s + m.tokens, 0);
  const paidTokens = totalTokens - freeTokens;

  const costed = models.filter((m) => m.cost > 0).sort((a, b) => b.cost - a.cost);
  const costLeader = costed[0]
    ? { model: costed[0].model, display: costed[0].display, cost: costed[0].cost, share: costed[0].cost / totalCost }
    : null;

  const sessionsCount = db.sessions != null ? n(db.sessions) : (tm.sessionCount != null ? n(tm.sessionCount) : null);
  const messagesPerSession = sessionsCount && sessionsCount > 0 ? totals.messages / sessionsCount : 0;

  const summary = {
    totalTokens,
    totalCost,
    input: totals.input,
    output: totals.output,
    cacheRead: totals.cacheRead,
    cacheWrite: totals.cacheWrite,
    reasoning: totals.reasoning,
    messages: totals.messages,
    modelsUsed: models.length,
    topFiveShare: models.slice(0, LINEUP_TOP).reduce((s, m) => s + m.share, 0),
    freeModels: freeModels.length,
    paidModels: models.length - freeModels.length,
    freeTokens,
    paidTokens,
    freeShare: freeTokens / totalTokens,
    cacheShare: totals.cacheRead / totalTokens,
    costLeader,
    costPerActiveDay: activeDays > 0 ? totalCost / activeDays : 0,
    tokensPerActiveDay: activeDays > 0 ? totalTokens / activeDays : 0,
    messagesPerSession,
    activeDays,
    totalDays,
    activeRate,
    firstDay,
    lastDay,
    streak,
    busiestDay,
    peakHour,
    peakBand: peakBand?.key ?? null,
    activeTimeMs,
    longestContinuousMs,
    sessions: sessionsCount,
    subagents: db.subagents != null ? n(db.subagents) : 0,
    modelSwitches: db.modelSwitches != null ? n(db.modelSwitches) : null,
    startedAt,
    startedDay,
    startedHour,
    startedBand: bandOf(startedHour)?.key ?? null,
    startedWeekday: startedDay ? weekdayName(startedDay) : null,
    startedInYear: startedDay ? String(startedDay).slice(0, 4) === String(year) : false,
    firstModel,
    firstModelDisplay: firstModel ? modelLabel(firstModel) : null,
  };

  const agents = normalizePairs(db.agents, 'agent', 'messages');
  const tools = normalizePairs(db.tools, 'tool', 'calls');
  const skills = normalizePairs(db.skills, 'skill', 'calls');
  const agentTotal = agents.reduce((s, a) => s + a.messages, 0);
  const toolTotal = tools.reduce((s, t) => s + t.calls, 0);
  const skillTotal = skills.reduce((s, x) => s + x.calls, 0);

  return {
    meta: {
      schema: 2,
      version: VERSION,
      generatedAt: now,
      year,
      name,
      sources: {
        tokscale: Boolean(raw.tokscale?.available),
        database: Boolean(raw.db?.available),
      },
      versions: {
        tokscale: raw.tokscale?.version || null,
        schema: db.schema || null,
      },
    },
    summary,
    models,
    lineup: {
      top: models.slice(0, LINEUP_TOP),
      rest: models.slice(LINEUP_TOP),
    },
    months,
    days,
    hours,
    timeBands,
    weekdays,
    tokenMix: buildTokenMix(summary),
    receipts: buildReceipts(summary),
    quiz: buildQuiz(peakHour),
    agents: agents.map((a, i) => ({
      agent: a.agent,
      rank: i + 1,
      messages: a.messages,
      share: agentTotal > 0 ? a.messages / agentTotal : 0,
      display: capitalize(a.agent),
      role: AGENT_ROLES[a.agent] || '',
    })),
    agentsTotal: agentTotal,
    tools: tools.map((t, i) => ({
      tool: t.tool,
      calls: t.calls,
      rank: i + 1,
      share: toolTotal > 0 ? t.calls / toolTotal : 0,
      display: TOOL_LABELS[t.tool] || t.tool,
    })),
    toolsTotal: toolTotal,
    skills: skills.map((x, i) => ({
      skill: x.skill,
      calls: x.calls,
      rank: i + 1,
      share: skillTotal > 0 ? x.calls / skillTotal : 0,
      display: '/' + x.skill,
    })),
    skillsTotal: skillTotal,
  };
}

function capitalize(s) {
  const v = String(s || '');
  return v.charAt(0).toUpperCase() + v.slice(1);
}
