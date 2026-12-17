<div align="center">

# OpenCode Wrapped

**OpenCode can have a Wrapped, too.**

Claude Code has one. Spotify hands you one every December. OpenCode quietly records every session in a local database and never says a word about it. OpenCode Wrapped reads that history and turns your year into a story you tap through.

[![License](https://img.shields.io/badge/License-MIT-blue.svg?style=for-the-badge)](LICENSE)
[![Node](https://img.shields.io/badge/Node-22.5%2B-3c873a.svg?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![GitHub Stars](https://img.shields.io/github/stars/jiko17/opencode-wrapped?style=for-the-badge)](https://github.com/jiko17/opencode-wrapped/stargazers)

[Quick start](#quick-start) · [Share cards](#share-it-with-a-theme) · [How it works](#how-it-works) · [Credits](#credits)

<img src="docs/cover.jpg" alt="Cover slide" width="165"> <img src="docs/journey.jpg" alt="Day one calendar slide" width="165"> <img src="docs/top-model.jpg" alt="Top model slide" width="165"> <img src="docs/lineup.jpg" alt="Lineup slide" width="165">

</div>

One command turns your local OpenCode history into a story that plays itself: your top model, every model that did the work, the night you started, the agents behind it, the tools you leaned on, and a 1080×1920 share card ready to post. Everything runs on your computer. No login, no API key, no upload.

## Why OpenCode Wrapped?

OpenCode users switch models. A paid workhorse for the hard refactors, a free model for quick questions, something local for a late-night experiment. A single usage table flattens all of that into rows.

OpenCode Wrapped keeps the shape of the year. It ranks your lineup, shows where the tokens went, counts the hours, draws the month you started, and hands you a quiz for your peak hour. Slides advance on their own with a synthesized soundtrack. Tap to skip, press and hold to pause, and save a share card when the story ends.

## What you get

A single self-contained HTML page plus a JSON copy of the data. Open it and the story plays.

- **Cover.** The year and a welcome.
- **Day one.** The date you started, the weekday and time of day, the first model in bold, and a seven-column calendar of that month. Active days are filled; day one has a ring.
- **Time well spent.** Active hours, messages, active days, streak and sessions.
- **Top model.** Your number one model, its share of everything you ran, and its messages, tokens and API value.
- **Lineup.** Your top five models with share bars. The rest of your models sit below in a two-column list.
- **Where the tokens went.** Cache reads against new input and output, on one stacked bar.
- **Sticker price.** The list-price total, tokens in total, tokens and list price per active day, and how much of it one model accounted for.
- **Quiz.** Guess your peak hour. The slide waits for your answer.
- **When you code.** Share of messages by time of day and by day of the week, with labeled axes.
- **Your crew.** One vertical stacked bar split by agent, with each agent's share and role listed beside it.
- **Skills.** The top five skills you loaded this year, ranked by load count and shown by their slash name (like `/agent-reach`). Skipped if there are none.
- **The toolbox.** Your most-used tools, sized by how often you called them.
- **The receipts.** Six numbers that do not appear earlier in the story: model switches, helper agents, longest run, biggest day tokens, the share of tokens that ran free, and messages per session.
- **Share card.** A 1080×1920 PNG in four themes, with a Save PNG button.

<div align="center">

<img src="docs/sticker.jpg" alt="Sticker price slide" width="165"> <img src="docs/crew.jpg" alt="Your crew slide" width="165"> <img src="docs/skills.jpg" alt="Skills slide" width="165"> <img src="docs/receipts.jpg" alt="The receipts slide" width="165"> <img src="docs/when-you-code.jpg" alt="When you code slide" width="165">

</div>

### Controls

Slides advance automatically and each one shows a progress bar. Tap the right side to skip ahead and the left side to go back. Press and hold anywhere on a slide to pause.

| Input | Action |
|---|---|
| Tap right / left | Next / previous slide |
| Press and hold | Pause while held |
| `P` or Space | Pause or resume |
| `M` | Mute or unmute |
| Arrow keys | Move between slides |

The soundtrack is synthesized in the browser with WebAudio, so there are no audio files. It builds as the story goes. Start the page with `?mute=1` to begin muted.

## Share it with a theme

<img src="docs/share-themes.jpg" alt="Four OpenCode Wrapped share card themes: Orng, Ink, Tokyo and Paper">

Pick a theme at the end of the story and save the PNG. The four share card themes are **Orng**, **Ink**, **Tokyo** and **Paper**. Each slide in the story already runs on a matching palette from OpenCode's shipped themes: the default dark and light themes, Catppuccin, orng, Tokyo Night, Everforest and Rosé Pine.

## Quick start

### As an OpenCode skill

Clone the repo into your OpenCode skills folder:

```bash
# macOS / Linux
git clone https://github.com/jiko17/opencode-wrapped.git ~/.config/opencode/skills/opencode-wrapped
```

```powershell
# Windows (PowerShell)
git clone https://github.com/jiko17/opencode-wrapped.git "$env:USERPROFILE\.config\opencode\skills\opencode-wrapped"
```

Then ask OpenCode for `/opencode-wrapped`, or say "make my OpenCode wrapped". The skill runs the script, builds the page and opens it.

### Standalone

```bash
git clone https://github.com/jiko17/opencode-wrapped.git
cd opencode-wrapped
node scripts/wrapped.mjs
```

You need **Node 22.5 or newer**. The script uses the built-in `node:sqlite` module.

## Options

```text
node scripts/wrapped.mjs [options]

  -y, --year <YYYY>   Year to wrap (default: current year)
  -n, --name <name>   Name on the cover and share card (default: first word of your OS username)
  -o, --out <dir>     Output folder (default: ~/opencode-wrapped)
      --db <path>     Path to opencode.db (default: auto-detected)
      --no-open       Do not open the browser
      --no-tokscale   Skip TokScale and use only the local database
  -h, --help          Show help
  -v, --version       Show version
```

The output goes to `~/opencode-wrapped/`:

- `opencode-wrapped-<year>.html`: the story. It is self-contained, so you can reopen it any time.
- `opencode-wrapped-<year>.json`: the data behind it.

## Where the data comes from

**OpenCode's local database** (`opencode.db`, opened read-only) is the main source. It provides:

- sessions, helper-agent sessions, and the earliest session on record (for day one and the first model)
- assistant replies per model, per agent and per tool call
- model-switch events, skill loads and per-model session counts

The script finds the database at `~/.local/share/opencode/opencode.db`, at `$XDG_DATA_HOME/opencode/opencode.db`, at `~/Library/Application Support/opencode/` on macOS, or wherever `OPENCODE_DATA_DIR` or `--db` points. If your database uses the older layout, the script tries a legacy query set. Anything it cannot read drops its slides. The run does not fail.

**TokScale** is optional, and it is worth installing. It adds token totals, list-price estimates, the daily graph, hourly buckets and active-time metrics. When the `tokscale` CLI is on your PATH (or `TOKSCALE_BIN` points at it), the script runs:

```bash
tokscale --version
tokscale models  --client opencode --year <year> --json --no-spinner
tokscale graph   --client opencode --year <year> --no-spinner
tokscale hourly  --client opencode --year <year> --json --no-spinner
tokscale monthly --client opencode --year <year> --json --no-spinner
```

Without TokScale the page still builds from the database alone. Tokens, lineup, agents, tools, quiz, charts and share card all work. The sticker price slide then reads "Logged spend" and drops the list-price estimate.

### Notes on accuracy

- **Day one** is the earliest session in your local history. If you cleared or reinstalled OpenCode, your real first use may be earlier.
- **Dollar figures** are TokScale list-price estimates. They are not a bill. Your plan sets what you actually pay.
- **Free models** are detected from `free` in the model id (for example `deepseek-v4.1-flash-free`) or from a local provider such as `ollama`, `lmstudio`, `llamacpp` or `local`.
- **Active time** is working time with gaps longer than 10 minutes cut out.
- **Zero-token side calls**, such as title or summary generation, are left out of the lineup. The model count covers models that did real work.
- **Peak hour** is the hour with the most messages. Ties go to the hour with more tokens.

## Privacy

Everything runs on your computer. Nothing is uploaded.

- The database opens read-only. Prompts, tool inputs, file paths, project names and chat titles never reach the output.
- The page and the JSON hold aggregates only: your name (as passed or derived), model names, counts and dates.
- The share card holds no prompts, project names or paths, so it is safe to post.
- The only external request is Google Fonts (Anton, Space Grotesk, Space Mono). Offline, the page falls back to system fonts and still works.

## How it works

```text
opencode-wrapped/
├─ SKILL.md               OpenCode skill definition
├─ scripts/
│  ├─ wrapped.mjs         CLI: args, read DB and TokScale, derive, render HTML and JSON, open
│  ├─ db.mjs              read-only SQLite adapter (node:sqlite, v2 schema, best-effort legacy)
│  ├─ tokscale.mjs        optional TokScale CLI bridge (stdout JSON only)
│  └─ lib/
│     ├─ derive.mjs       pure stats: ranking, shares, streaks, weekdays, time bands, token mix, receipts
│     ├─ models.mjs       model display names and free/local detection
│     ├─ format.mjs       number, date and duration formatting
│     └─ render.mjs       safe data injection into the template
├─ assets/
│  └─ template.html       story player, auto-advance, animations, WebAudio soundtrack, canvas share card
├─ test/                  node:test suite
└─ docs/                  README screenshots
```

The build has two halves that do not depend on each other. `scripts/` is plain Node with no dependencies. `assets/template.html` is one browser file with a single `__WRAPPED_DATA__` placeholder. The script escapes the data as JSON and inlines it into that placeholder. The result works offline (except for fonts) and needs no server.

## Tests

```bash
node --test
```

The suite covers formatting, model labels and free detection, streaks, quiz options, ranking and shares, the top-five lineup split, weekday and time-of-day buckets, the token mix, sticker-price stats, tokens per active day, messages per session, skills, de-duplicated receipts, the TokScale-less database fallback, zero-token filtering, and template injection.

## Limitations

- Built and tested on OpenCode 2.x (`session_v2`, `session_message`, `session_part`). The older v1 layout is best-effort. On an older install without TokScale, the page skips the slides it cannot fill.
- Model names come from the id: `deepseek-v4.1-flash-free` becomes "DeepSeek V4.1 Flash Free". Unknown ids are title-cased.
- The soundtrack is generated, and it loops the same way every time. Its energy rises slide by slide. It does not change with your data.
- Google Fonts needs a network connection on first load. Everything else is local.

## Credits

- [TokScale](https://github.com/junhoyeo/tokscale) supplies token totals, the daily graph and list-price estimates when installed. It is optional and has its own license.
- [nateherkai/claude-wrapped](https://github.com/nateherkai/claude-wrapped) is the inspiration for this project. Its take on a Claude Code wrapped showed that a year in review can be a story you tap through with music and a share card. OpenCode Wrapped is an independent build for OpenCode. The template, copy, visual system, soundtrack and data layer are original and MIT licensed.

## License

[MIT](LICENSE)
