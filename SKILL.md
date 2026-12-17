---
name: opencode-wrapped
description: Use when someone says "opencode wrapped", "/opencode-wrapped", "my OpenCode Wrapped", "my year in OpenCode", "wrap my OpenCode year", or asks for a Spotify Wrapped-style recap of their OpenCode usage across every model they used. Reads the local OpenCode database and the optional TokScale CLI, then builds a tap-through story page with a soundtrack, a complete ranked model lineup, a quiz, and a shareable 1080x1920 card. Nothing is uploaded.
argument-hint: "[--year 2026] [--name Jiko]"
---

# OpenCode Wrapped

One command turns local OpenCode history into a story like the ones on Instagram and Facebook: full-screen slides that advance on their own, with a synth soundtrack, every model the user ran, their top model, the day they started, agents, tools, a peak-hour quiz, and a shareable card in four color themes. Everything runs on the user's computer. No API key, no login, no upload.

## Run it

1. Check Node is there (22.5 or newer for the full database-powered experience):

   ```bash
   node --version
   ```

   If Node is missing, tell the user to install Node 22 LTS or newer from nodejs.org and stop.

2. Build the Wrapped. Forward any arguments the user gave (`--year`, `--name`). The name shown on the cover, in the copy and on the share card comes from `--name`. If the user did not give one, the script falls back to the first word of the OS account name, capitalized (for example `Isaiah Diga` becomes `Isaiah`); if they want a specific name, pass `--name <name>` (for example `--name Jiko`).

   ```bash
   node "<this skill folder>/scripts/wrapped.mjs" [--year 2026] [--name Jiko]
   ```

   - The script reads the local OpenCode database (read-only). If the `tokscale` CLI is installed, it also asks TokScale for token totals, list-price estimates and the daily contribution graph.
   - It prints progress to stderr, writes the page path to stdout (default `~/opencode-wrapped/opencode-wrapped-<year>.html`), and opens the page in the browser unless `--no-open` is passed.
   - `--name <name>` sets the display name (defaults to the OS username's first word). `--no-open` skips the browser. `--out <dir>` changes where files go. `--no-tokscale` skips TokScale. `--db <path>` points at a specific `opencode.db`.

3. Use the summary the script prints (top model, its share, token count, API value) for a short teaser without spoiling the rest. The page carries its data inside. Then give the page path and tell them to turn the sound on and tap through.

4. If `meta.sources.database` is false because no OpenCode database was found, say so in one line and mention `--db <path>` or `OPENCODE_DATA_DIR`. If `meta.sources.tokscale` is false, the page still works. The sticker price slide then reads "Logged spend" instead of an API list-price estimate.

## What's in the story

Cover (the year and a welcome), Day One (the date the user started, its weekday and time of day, and a seven-column calendar of that month with active days lit and day one ringed), time well spent (active hours, messages, active days, streak, sessions), the top model (share, messages, tokens, API value), the lineup (top five with share bars, the rest listed below), where the tokens went (cache reads vs new input vs output), the sticker price (list-price total, tokens total, tokens and list price per active day, the biggest model's share), a peak-hour quiz, when you code (time-of-day and day-of-week charts; longest streak only), the crew (one vertical stacked bar with each agent's share and role listed beside it), skills (the top five skills loaded this year, shown as slash names, when the database has them), the toolbox (tool mosaic), the receipts (colored tiles with facts that do not appear earlier: model switches, helper agents, longest run, biggest day tokens, free-token share, messages per session), and the share card (canvas, 1080x1920, four themes: Orng, Ink, Tokyo, Paper).

Story palettes are inspired by OpenCode's palette. The share card offers four palettes to choose how to share the wrapped: Orng, Ink, Tokyo and Paper.

Slides without data are skipped automatically. Slides advance on their own, each with a progress bar. The quiz waits for an answer. The share card stops the timer. Controls: tap the right side to go forward and the left side to go back. Press and hold to pause. Keys: arrows to move, `p` or space to pause, `m` to mute. `?mute=1` starts muted.

## Privacy

- Reads the local OpenCode SQLite database in read-only mode: `session_v2` / `session_message` / `session_part` rows (assistant replies) only. No prompts, no tool inputs, no file paths, no project names are read into the output.
- When TokScale is available it runs `tokscale models|graph|hourly|monthly --client opencode --year <year> --json --no-spinner` and reads stdout only.
- The page shows aggregates only: the name passed with `--name` (defaults to the OS username's first word), model names, counts and dates. The share card never includes prompts, project names or paths.
- Nothing is uploaded. The only network request is Google Fonts for the page styling; offline, it falls back to system fonts.

## Files

- `scripts/wrapped.mjs`: CLI entry point. Resolves args, reads the database and TokScale, builds the wrapped data, injects it into the template, writes the HTML, opens the browser.
- `scripts/db.mjs`: read-only SQLite adapter (Node 22.5+ `node:sqlite`, falls back to a legacy v1 layout best-effort). Finds `opencode.db` on Windows, macOS and Linux, or via `OPENCODE_DATA_DIR`.
- `scripts/tokscale.mjs`: optional TokScale CLI bridge. Parses JSON from stdout and ignores warning lines on stderr.
- `scripts/lib/derive.mjs`: pure stats layer. Ranking, shares, streaks, months, weekday and time-of-day buckets, token mix, sticker-price stats, quiz options, receipts, day-one math.
- `scripts/lib/models.mjs`: model display names and free/local model classification.
- `scripts/lib/format.mjs`: number, date and duration formatting.
- `scripts/lib/render.mjs`: safe data injection into the HTML template.
- `assets/template.html`: the story player (slides, animations, WebAudio soundtrack, canvas share card). The wrapped data is inlined, so the output is one self-contained HTML file.
- `test/`: Node test suite (`node --test`).
