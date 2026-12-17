#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readTokscale } from './tokscale.mjs';
import { findOpenCodeDb, readOpenCodeDb } from './db.mjs';
import { buildWrapped, VERSION } from './lib/derive.mjs';
import { injectData } from './lib/render.mjs';
import { compact, comma, pct, usd } from './lib/format.mjs';

const USAGE = `opencode-wrapped ${VERSION}

A Spotify-Wrapped-style year in review for your OpenCode usage,
across every model you ran. Runs locally; nothing is uploaded.

Usage:
  node scripts/wrapped.mjs [options]

Options:
  -y, --year <YYYY>   Year to wrap (default: current year)
  -n, --name <name>   Name shown on the cover and share card
  -o, --out <dir>     Output folder (default: ~/opencode-wrapped)
      --db <path>     Path to opencode.db (default: auto-detected)
      --no-open       Do not open the page in the browser
      --no-tokscale   Skip TokScale and use only the local database
  -h, --help          Show this help
  -v, --version       Show version

Data:
  * OpenCode's local database (read-only) for sessions, agents, tools,
    model switches and your very first session.
  * TokScale (optional, run via its CLI) for token totals, list-price
    estimates and the daily contribution graph.
`;

function defaultName() {
  try {
    const user = os.userInfo().username || '';
    const first = user.split(/[._\s-]/).filter(Boolean)[0];
    if (!first) return 'Friend';
    return first.charAt(0).toUpperCase() + first.slice(1);
  } catch {
    return 'Friend';
  }
}

export function parseArgs(argv, now = new Date()) {
  const opts = {
    year: now.getFullYear(),
    name: null,
    out: path.join(os.homedir(), 'opencode-wrapped'),
    db: null,
    open: true,
    tokscale: true,
    help: false,
    version: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const next = () => {
      const v = argv[++i];
      if (v == null) throw new Error(`Missing value for ${arg}`);
      return v;
    };
    if (arg === '--help' || arg === '-h') opts.help = true;
    else if (arg === '--version' || arg === '-v') opts.version = true;
    else if (arg === '--no-open') opts.open = false;
    else if (arg === '--no-tokscale') opts.tokscale = false;
    else if (arg === '--year' || arg === '-y') opts.year = Number(next());
    else if (arg.startsWith('--year=')) opts.year = Number(arg.slice(7));
    else if (arg === '--name' || arg === '-n') opts.name = next();
    else if (arg.startsWith('--name=')) opts.name = arg.slice(7);
    else if (arg === '--out' || arg === '-o') opts.out = path.resolve(next());
    else if (arg.startsWith('--out=')) opts.out = path.resolve(arg.slice(6));
    else if (arg === '--db') opts.db = path.resolve(next());
    else if (arg.startsWith('--db=')) opts.db = path.resolve(arg.slice(5));
    else throw new Error(`Unknown option: ${arg}`);
  }
  if (!Number.isInteger(opts.year) || opts.year < 2000 || opts.year > 2100) {
    throw new Error('--year must be a four-digit year, e.g. 2026');
  }
  if (!opts.name) opts.name = defaultName();
  return opts;
}

function openFile(file) {
  try {
    if (process.platform === 'win32') {
      spawn('cmd', ['/c', 'start', '', file], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
    } else if (process.platform === 'darwin') {
      spawn('open', [file], { detached: true, stdio: 'ignore' }).unref();
    } else {
      spawn('xdg-open', [file], { detached: true, stdio: 'ignore' }).unref();
    }
  } catch {
    // opening the browser is best-effort
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    process.stdout.write(USAGE);
    return;
  }
  if (opts.version) {
    process.stdout.write(`opencode-wrapped ${VERSION}\n`);
    return;
  }
  const log = (line) => process.stderr.write(line + '\n');

  const dbPath = findOpenCodeDb(opts.db);
  let db = { available: false, schema: null };
  if (dbPath) {
    log(`› Reading your OpenCode history …`);
    db = await readOpenCodeDb(dbPath, { year: opts.year });
    if (!db.available) log(`! Could not fully read the database${db.error ? ` (${db.error})` : ''}.`);
  } else {
    log('! No local OpenCode database found. Relying on TokScale only.');
  }

  let tokscale = null;
  if (opts.tokscale) {
    log('› Asking TokScale for tokens, pricing and the daily graph …');
    try {
      tokscale = readTokscale({ year: opts.year, client: 'opencode' });
    } catch (err) {
      tokscale = { available: false, errors: [String(err?.message || err)] };
    }
    if (tokscale?.available && (tokscale.models || tokscale.graph)) {
      log(`✓ TokScale ${tokscale.version || ''} answered.`.replace(/\s+\./, '.'));
    } else {
      log('! TokScale is unavailable or returned nothing. Using the local database only.');
      tokscale = null;
    }
  }

  const wrapped = buildWrapped({
    year: opts.year,
    name: opts.name,
    now: new Date().toISOString(),
    tokscale,
    db,
  });

  if (!wrapped) {
    log(`No OpenCode usage found for ${opts.year}.`);
    process.exitCode = 1;
    return;
  }

  const templatePath = fileURLToPath(new URL('../assets/template.html', import.meta.url));
  const template = fs.readFileSync(templatePath, 'utf8');
  const html = injectData(template, wrapped);

  fs.mkdirSync(opts.out, { recursive: true });
  const base = `opencode-wrapped-${opts.year}`;
  const htmlPath = path.join(opts.out, `${base}.html`);
  const jsonPath = path.join(opts.out, `${base}.json`);
  fs.writeFileSync(htmlPath, html, 'utf8');
  fs.writeFileSync(jsonPath, JSON.stringify(wrapped, null, 2), 'utf8');

  const s = wrapped.summary;
  const top = wrapped.models[0];
  log('');
  log(`  ${wrapped.meta.name}'s ${opts.year} OpenCode Wrapped is ready.`);
  log(
    `  ${compact(s.totalTokens)} tokens · ${comma(s.messages)} messages · ${s.modelsUsed} models` +
      (top ? ` · top: ${top.display} (${pct(top.share)})` : '') +
      (s.totalCost > 0 ? ` · ${usd(s.totalCost)} API value` : ''),
  );
  log(`  Page: ${htmlPath}`);
  log(`  Data: ${jsonPath}`);

  process.stdout.write(htmlPath + '\n');
  if (opts.open) openFile(htmlPath);
}

const isEntry = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntry) {
  main().catch((err) => {
    process.stderr.write(`Error: ${err?.message || err}\n`);
    process.exitCode = 1;
  });
}
