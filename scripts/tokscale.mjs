import { spawnSync } from 'node:child_process';

const SAFE_ARG = /^[A-Za-z0-9_.,:/\\-]+$/;
const CLIENT_RE = /^[a-z0-9_,-]+$/i;

function quote(arg) {
  const s = String(arg);
  if (SAFE_ARG.test(s)) return s;
  return `"${s.replace(/"/g, '\\"')}"`;
}

export function runTokscale(bin, args, { timeout = 120000 } = {}) {
  const cmd = [quote(bin), ...args.map(quote)].join(' ');
  const res = spawnSync(cmd, {
    shell: true,
    encoding: 'utf8',
    maxBuffer: 128 * 1024 * 1024,
    timeout,
    windowsHide: true,
  });
  return {
    ok: res.status === 0 && !res.error,
    status: res.status,
    stdout: res.stdout || '',
    stderr: res.stderr || '',
    error: res.error ? String(res.error.message || res.error) : null,
  };
}

export function parseJsonOutput(text) {
  const trimmed = String(text || '').trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed);
  } catch {
    // fall through
  }
  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start >= 0 && end > start) {
    try {
      return JSON.parse(trimmed.slice(start, end + 1));
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * Pull structured usage reports from TokScale for one client and year.
 * Returns { available, version, models, graph, hourly, monthly, errors }.
 */
export function readTokscale({ bin = process.env.TOKSCALE_BIN || 'tokscale', year, client = 'opencode', timeout } = {}) {
  if (!CLIENT_RE.test(client)) throw new Error(`Invalid client name: ${client}`);
  const errors = [];
  const versionRes = runTokscale(bin, ['--version'], { timeout: Math.min(timeout || 15000, 15000) });
  if (!versionRes.ok) {
    return {
      available: false,
      version: null,
      models: null,
      graph: null,
      hourly: null,
      monthly: null,
      errors: [versionRes.error || versionRes.stderr.trim() || 'tokscale not found'],
    };
  }
  const version = (versionRes.stdout.match(/\d+\.\d+\.\d+/) || [null])[0];
  const filters = ['--client', client, '--year', String(year)];

  function run(name, args) {
    const res = runTokscale(bin, args, { timeout });
    if (!res.ok) {
      errors.push(`${name}: ${res.error || `exit ${res.status}`}`);
      return null;
    }
    const parsed = parseJsonOutput(res.stdout);
    if (!parsed) errors.push(`${name}: could not parse output`);
    return parsed;
  }

  const models = run('models', ['models', ...filters, '--json', '--no-spinner']);
  const graph = run('graph', ['graph', ...filters, '--no-spinner']);
  const hourly = run('hourly', ['hourly', ...filters, '--json', '--no-spinner']);
  const monthly = run('monthly', ['monthly', ...filters, '--json', '--no-spinner']);

  return {
    available: Boolean(models || graph || hourly || monthly),
    version,
    models,
    graph,
    hourly,
    monthly,
    errors,
  };
}
