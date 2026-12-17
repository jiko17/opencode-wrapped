import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { mergeSkillCounts } from './lib/skills.mjs';

const DB_NAMES = ['opencode.db', 'opencode-stable.db'];

function candidateFile(p) {
  if (!p) return null;
  try {
    const st = fs.statSync(p);
    if (st.isFile()) return p;
    if (st.isDirectory()) {
      for (const name of DB_NAMES) {
        const f = path.join(p, name);
        if (fs.existsSync(f)) return f;
      }
    }
  } catch {
    // ignore
  }
  return null;
}

/** Find the local OpenCode database without touching the network. */
export function findOpenCodeDb(override) {
  if (override) {
    const found = candidateFile(override);
    if (found) return found;
  }
  const home = os.homedir();
  const dirs = [];
  if (process.env.OPENCODE_DATA_DIR) dirs.push(process.env.OPENCODE_DATA_DIR);
  if (process.env.XDG_DATA_HOME) dirs.push(path.join(process.env.XDG_DATA_HOME, 'opencode'));
  if (process.platform === 'darwin') {
    dirs.push(path.join(home, 'Library', 'Application Support', 'opencode'));
  }
  if (process.platform === 'win32' && process.env.LOCALAPPDATA) {
    dirs.push(path.join(process.env.LOCALAPPDATA, 'opencode'));
  }
  dirs.push(path.join(home, '.local', 'share', 'opencode'));

  for (const dir of dirs) {
    for (const name of DB_NAMES) {
      const found = candidateFile(path.join(dir, name));
      if (found) return found;
    }
  }
  return null;
}

const pad = (v) => String(v).padStart(2, '0');

function localIso(ms) {
  const d = new Date(Number(ms));
  if (!Number.isFinite(d.getTime())) return null;
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

const EMPTY = (extra = {}) => ({
  available: false,
  schema: null,
  sessions: null,
  subagents: 0,
  startedAt: null,
  startedAtMs: null,
  firstModel: null,
  modelSwitches: null,
  modelSessions: {},
  perModel: [],
  daily: [],
  hourly: [],
  agents: [],
  tools: [],
  skills: [],
  ...extra,
});

function readV2(db, range) {
  const [start, end] = range;
  const safeAll = (sql, params) => {
    try {
      return db.prepare(sql).all(...params);
    } catch {
      return null;
    }
  };

  const perModelRows = safeAll(
    `select json_extract(data,'$.model.id') as model,
            json_extract(data,'$.model.providerID') as provider,
            count(*) as messages,
            sum(coalesce(json_extract(data,'$.tokens.input'),0)) as input,
            sum(coalesce(json_extract(data,'$.tokens.output'),0)) as output,
            sum(coalesce(json_extract(data,'$.tokens.cache.read'),0)) as cacheRead,
            sum(coalesce(json_extract(data,'$.tokens.cache.write'),0)) as cacheWrite,
            sum(coalesce(json_extract(data,'$.tokens.reasoning'),0)) as reasoning,
            sum(coalesce(json_extract(data,'$.cost'),0)) as cost
     from session_message
     where type = 'assistant'
       and json_extract(data,'$.model.id') is not null
       and time_created >= ? and time_created < ?
     group by 1, 2`,
    range,
  );
  if (!perModelRows) return EMPTY({ schema: 'v2', error: 'could not read assistant messages' });

  const perModel = perModelRows.map((r) => ({
    model: r.model,
    provider: r.provider || '',
    input: Number(r.input) || 0,
    output: Number(r.output) || 0,
    cacheRead: Number(r.cacheRead) || 0,
    cacheWrite: Number(r.cacheWrite) || 0,
    reasoning: Number(r.reasoning) || 0,
    messages: Number(r.messages) || 0,
    cost: Number(r.cost) || 0,
  }));

  const dailyRows = safeAll(
    `select date(time_created/1000,'unixepoch','localtime') as date,
            json_extract(data,'$.model.id') as model,
            count(*) as messages,
            sum(coalesce(json_extract(data,'$.tokens.input'),0)) as input,
            sum(coalesce(json_extract(data,'$.tokens.output'),0)) as output,
            sum(coalesce(json_extract(data,'$.tokens.cache.read'),0)) as cacheRead,
            sum(coalesce(json_extract(data,'$.tokens.cache.write'),0)) as cacheWrite,
            sum(coalesce(json_extract(data,'$.cost'),0)) as cost
     from session_message
     where type = 'assistant'
       and json_extract(data,'$.model.id') is not null
       and time_created >= ? and time_created < ?
     group by 1, 2
     order by 1`,
    range,
  ) || [];

  const hourly = (safeAll(
    `select cast(strftime('%H', time_created/1000,'unixepoch','localtime') as integer) as hour,
            json_extract(data,'$.model.id') as model,
            count(*) as messages,
            sum(coalesce(json_extract(data,'$.tokens.input'),0) + coalesce(json_extract(data,'$.tokens.output'),0)
              + coalesce(json_extract(data,'$.tokens.cache.read'),0) + coalesce(json_extract(data,'$.tokens.cache.write'),0)) as tokens,
            sum(coalesce(json_extract(data,'$.cost'),0)) as cost
     from session_message
     where type = 'assistant'
       and json_extract(data,'$.model.id') is not null
       and time_created >= ? and time_created < ?
     group by 1, 2`,
    range,
  ) || []).map((r) => ({
    hour: Number(r.hour) || 0,
    model: r.model,
    messages: Number(r.messages) || 0,
    tokens: Number(r.tokens) || 0,
    cost: Number(r.cost) || 0,
  }));

  const sessionRows = safeAll(
    `select count(*) as sessions,
            sum(case when parent_id is not null then 1 else 0 end) as subagents
     from session_v2
     where time_created >= ? and time_created < ?`,
    range,
  );
  const sessionRow = sessionRows?.[0] || {};

  const agentsRows = safeAll(
    `select coalesce(json_extract(data,'$.agent'),'unknown') as agent, count(*) as messages
     from session_message
     where type = 'assistant' and time_created >= ? and time_created < ?
     group by 1 order by messages desc`,
    range,
  ) || [];

  const toolsRows = safeAll(
    `select json_extract(data,'$.name') as tool, count(*) as calls
     from session_part
     where type = 'tool'
       and json_extract(data,'$.name') is not null
       and time_created >= ? and time_created < ?
     group by 1 order by calls desc`,
    range,
  ) || [];

  // Skills are recorded in up to three places; see scripts/lib/skills.mjs.
  const skillPartRows = safeAll(
    `select call_id as callId, json_extract(data,'$.state.input.id') as skill
     from session_part
     where type = 'tool'
       and json_extract(data,'$.name') = 'skill'
       and json_extract(data,'$.state.input.id') is not null
       and time_created >= ? and time_created < ?`,
    range,
  ) || [];

  // History from before session_part existed keeps tool parts inline on
  // assistant messages as content[].type = 'tool', name = 'skill'.
  const embeddedSkillRows = safeAll(
    `select json_extract(c.value,'$.id') as callId,
            json_extract(c.value,'$.state.input.id') as skill,
            m.id as messageId,
            c.key as "index"
     from session_message m, json_each(json_extract(m.data,'$.content')) c
     where m.type = 'assistant'
       and json_extract(c.value,'$.type') = 'tool'
       and json_extract(c.value,'$.name') = 'skill'
       and json_extract(c.value,'$.state.input.id') is not null
       and m.time_created >= ? and m.time_created < ?`,
    range,
  ) || [];

  // `@skill` mentions arrive attached to the user message instead of as a tool call.
  const attachedSkillRows = safeAll(
    `select m.id as messageId,
            coalesce(json_extract(s.value,'$.id'), json_extract(s.value,'$.name')) as skill
     from session_message m, json_each(json_extract(m.data,'$.skills')) s
     where m.type = 'user'
       and coalesce(json_extract(s.value,'$.id'), json_extract(s.value,'$.name')) is not null
       and m.time_created >= ? and m.time_created < ?`,
    range,
  ) || [];

  const skillRows = mergeSkillCounts({
    toolParts: skillPartRows,
    embedded: embeddedSkillRows,
    attached: attachedSkillRows,
  });

  const switchRows = safeAll(
    `select count(*) as n from session_message
     where type = 'model-switched' and time_created >= ? and time_created < ?`,
    range,
  );

  const modelSessionRows = safeAll(
    `select json_extract(data,'$.model.id') as model, count(distinct session_id) as sessions
     from session_message
     where type = 'assistant'
       and json_extract(data,'$.model.id') is not null
       and time_created >= ? and time_created < ?
     group by 1`,
    range,
  ) || [];

  // Earliest session ever, so "day one" survives even when the wrapped year is later.
  const earliestMsg = safeAll(
    `select json_extract(data,'$.model.id') as model, time_created
     from session_message
     where type = 'assistant'
       and json_extract(data,'$.model.id') is not null
     order by time_created asc limit 1`,
    [],
  );
  let earliest = earliestMsg?.[0] || null;
  if (!earliest) {
    const firstSession = safeAll(
      `select json_extract(model,'$.id') as model, time_created from session_v2 order by time_created asc limit 1`,
      [],
    );
    earliest = firstSession?.[0] || null;
  }

  const modelSessions = {};
  for (const r of modelSessionRows) {
    if (r.model) modelSessions[r.model] = Number(r.sessions) || 0;
  }

  return {
    available: true,
    schema: 'v2',
    sessions: Number(sessionRow.sessions) || 0,
    subagents: Number(sessionRow.subagents) || 0,
    startedAt: earliest ? localIso(earliest.time_created) : null,
    startedAtMs: earliest ? Number(earliest.time_created) : null,
    firstModel: earliest?.model || null,
    modelSwitches: switchRows ? Number(switchRows[0]?.n) || 0 : null,
    modelSessions,
    perModel,
    daily: dailyRows.map((r) => ({
      date: r.date,
      model: r.model,
      input: Number(r.input) || 0,
      output: Number(r.output) || 0,
      cacheRead: Number(r.cacheRead) || 0,
      cacheWrite: Number(r.cacheWrite) || 0,
      messages: Number(r.messages) || 0,
      cost: Number(r.cost) || 0,
    })),
    hourly,
    agents: agentsRows.map((r) => ({ agent: r.agent, messages: Number(r.messages) || 0 })),
    tools: toolsRows.map((r) => ({ tool: r.tool, calls: Number(r.calls) || 0 })),
    skills: skillRows.map((r) => ({ skill: r.skill, calls: Number(r.calls) || 0 })),
  };
}

function readV1(db, range) {
  const safeAll = (sql, params) => {
    try {
      return db.prepare(sql).all(...params);
    } catch {
      return null;
    }
  };
  const perModelRows = safeAll(
    `select json_extract(data,'$.modelID') as model,
            json_extract(data,'$.providerID') as provider,
            count(*) as messages,
            sum(coalesce(json_extract(data,'$.tokens.input'),0)) as input,
            sum(coalesce(json_extract(data,'$.tokens.output'),0)) as output,
            sum(coalesce(json_extract(data,'$.tokens.cache.read'),0)) as cacheRead,
            sum(coalesce(json_extract(data,'$.tokens.cache.write'),0)) as cacheWrite,
            sum(coalesce(json_extract(data,'$.tokens.reasoning'),0)) as reasoning,
            sum(coalesce(json_extract(data,'$.cost'),0)) as cost
     from message
     where json_extract(data,'$.role') = 'assistant'
       and json_extract(data,'$.modelID') is not null
       and time_created >= ? and time_created < ?
     group by 1, 2`,
    range,
  );
  if (!perModelRows) return EMPTY({ schema: 'v1', error: 'legacy database layout not readable' });

  const dailyRows = safeAll(
    `select date(time_created/1000,'unixepoch','localtime') as date,
            json_extract(data,'$.modelID') as model,
            count(*) as messages,
            sum(coalesce(json_extract(data,'$.tokens.input'),0)) as input,
            sum(coalesce(json_extract(data,'$.tokens.output'),0)) as output,
            sum(coalesce(json_extract(data,'$.tokens.cache.read'),0)) as cacheRead,
            sum(coalesce(json_extract(data,'$.tokens.cache.write'),0)) as cacheWrite,
            sum(coalesce(json_extract(data,'$.cost'),0)) as cost
     from message
     where json_extract(data,'$.role') = 'assistant'
       and json_extract(data,'$.modelID') is not null
       and time_created >= ? and time_created < ?
     group by 1, 2 order by 1`,
    range,
  ) || [];

  const hourlyRows = safeAll(
    `select cast(strftime('%H', time_created/1000,'unixepoch','localtime') as integer) as hour,
            json_extract(data,'$.modelID') as model,
            count(*) as messages,
            sum(coalesce(json_extract(data,'$.tokens.input'),0) + coalesce(json_extract(data,'$.tokens.output'),0)
              + coalesce(json_extract(data,'$.tokens.cache.read'),0) + coalesce(json_extract(data,'$.tokens.cache.write'),0)) as tokens,
            sum(coalesce(json_extract(data,'$.cost'),0)) as cost
     from message
     where json_extract(data,'$.role') = 'assistant'
       and json_extract(data,'$.modelID') is not null
       and time_created >= ? and time_created < ?
     group by 1, 2`,
    range,
  ) || [];

  const sessionRow = safeAll(
    `select count(*) as sessions, sum(case when parent_id is not null then 1 else 0 end) as subagents
     from session where time_created >= ? and time_created < ?`,
    range,
  )?.[0] || {};

  const agentsRows = safeAll(
    `select coalesce(json_extract(data,'$.agent'),'unknown') as agent, count(*) as messages
     from message
     where json_extract(data,'$.role') = 'assistant' and time_created >= ? and time_created < ?
     group by 1 order by messages desc`,
    range,
  ) || [];

  const earliest = safeAll(
    `select json_extract(data,'$.modelID') as model, time_created
     from message
     where json_extract(data,'$.role') = 'assistant' and json_extract(data,'$.modelID') is not null
     order by time_created asc limit 1`,
    [],
  )?.[0] || null;

  return {
    available: true,
    schema: 'v1',
    sessions: Number(sessionRow.sessions) || 0,
    subagents: Number(sessionRow.subagents) || 0,
    startedAt: earliest ? localIso(earliest.time_created) : null,
    startedAtMs: earliest ? Number(earliest.time_created) : null,
    firstModel: earliest?.model || null,
    modelSwitches: null,
    modelSessions: {},
    perModel: perModelRows.map((r) => ({
      model: r.model,
      provider: r.provider || '',
      input: Number(r.input) || 0,
      output: Number(r.output) || 0,
      cacheRead: Number(r.cacheRead) || 0,
      cacheWrite: Number(r.cacheWrite) || 0,
      reasoning: Number(r.reasoning) || 0,
      messages: Number(r.messages) || 0,
      cost: Number(r.cost) || 0,
    })),
    daily: dailyRows.map((r) => ({
      date: r.date,
      model: r.model,
      input: Number(r.input) || 0,
      output: Number(r.output) || 0,
      cacheRead: Number(r.cacheRead) || 0,
      cacheWrite: Number(r.cacheWrite) || 0,
      messages: Number(r.messages) || 0,
      cost: Number(r.cost) || 0,
    })),
    hourly: hourlyRows.map((r) => ({
      hour: Number(r.hour) || 0,
      model: r.model,
      messages: Number(r.messages) || 0,
      tokens: Number(r.tokens) || 0,
      cost: Number(r.cost) || 0,
    })),
    agents: agentsRows.map((r) => ({ agent: r.agent, messages: Number(r.messages) || 0 })),
    tools: [],
    skills: [],
  };
}

/**
 * Read aggregate usage facts straight from the local OpenCode SQLite database.
 * Opened read-only; works while OpenCode is running.
 */
export async function readOpenCodeDb(dbPath, { year = new Date().getFullYear() } = {}) {
  if (!dbPath || !fs.existsSync(dbPath)) return EMPTY();
  let DatabaseSync;
  try {
    ({ DatabaseSync } = await import('node:sqlite'));
  } catch {
    return EMPTY({ error: 'node:sqlite is not available in this Node version (need 22.5+)' });
  }
  let db;
  try {
    db = new DatabaseSync(dbPath, { readOnly: true });
  } catch (err) {
    return EMPTY({ error: String(err?.message || err) });
  }
  try {
    const tables = new Set(
      db.prepare("select name from sqlite_master where type = 'table'").all().map((r) => r.name),
    );
    const range = [new Date(year, 0, 1).getTime(), new Date(year + 1, 0, 1).getTime()];
    let result;
    if (tables.has('session_v2') && tables.has('session_message')) {
      result = readV2(db, range);
    } else if (tables.has('message') && tables.has('session')) {
      result = readV1(db, range);
    } else {
      result = EMPTY({ error: 'unsupported OpenCode database layout' });
    }
    return { ...result, path: dbPath };
  } catch (err) {
    return EMPTY({ path: dbPath, error: String(err?.message || err) });
  } finally {
    try {
      db.close();
    } catch {
      // ignore
    }
  }
}
