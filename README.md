<div align="center">

# OpenCode Wrapped

**OpenCode has a Wrapped now, too.**

OpenCode stores your sessions in `opencode.db` alongside the models you ran and the tools you reached for. OpenCode Wrapped reads that database and builds one HTML page that replays your year as auto-advancing slides: your top model, the ranked lineup, where the tokens went, a peak-hour quiz, and a 1080×1920 share card. Run it with one command on Node 22.5 or newer. Nothing leaves your machine.

[![License](https://img.shields.io/badge/License-MIT-blue.svg?style=for-the-badge)](LICENSE)
[![Node](https://img.shields.io/badge/Node-22.5%2B-3c873a.svg?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![GitHub Stars](https://img.shields.io/github/stars/jiko17/opencode-wrapped?style=for-the-badge)](https://github.com/jiko17/opencode-wrapped/stargazers)

[Quick start](#quick-start) · [Share cards](#share-it-with-a-theme) · [How it works](#how-it-works) · [Credits](#credits)

</div>

## What you get

<div align="center">

<img src="docs/cover.jpg" alt="Cover slide" width="150"> <img src="docs/journey.jpg" alt="Day one calendar slide" width="150"> <img src="docs/top-model.jpg" alt="Top model slide" width="150"> <img src="docs/lineup.jpg" alt="Lineup slide" width="150"> <img src="docs/sticker.jpg" alt="Sticker price slide" width="150">

<img src="docs/crew.jpg" alt="Your crew slide" width="150"> <img src="docs/skills.jpg" alt="Skills slide" width="150"> <img src="docs/when-you-code.jpg" alt="When you code slide" width="150"> <img src="docs/receipts.jpg" alt="The receipts slide" width="150"> <img src="docs/share-card.jpg" alt="Share card slide" width="150">

</div>

One command produces one self-contained HTML page and a JSON copy of its data. Open the page and the story plays:

- **Cover.** The year and a welcome.
- **Day one.** The date you started, the weekday and time of day, the first model in bold, and a seven-column calendar of that month. Active days are filled; day one has a ring.
- **Time well spent.** Active hours, messages, active days, streak and sessions.
- **Top model.** Your number one model, its share of the tokens you ran, and its messages, tokens and API value.
- **Lineup.** Your top five models with share bars. The rest appear below as a two-column list.
- **Where the tokens went.** Cache reads against new input and output, on one stacked bar.
- **Sticker price.** The list-price total, tokens in total, tokens and list price per active day, and the share of the bill that came from your costliest model.
- **Quiz.** Guess your peak hour. The slide waits for your answer.
- **When you code.** Share of messages by time of day and by day of the week, with labeled axes.
- **Your crew.** One vertical stacked bar split by agent, with each agent's share and role listed beside it.
- **Skills.** The top five skills you loaded this year, ranked by load count and shown by their slash name (like `/agent-reach`). Skipped if there are none.
- **The toolbox.** Your most-used tools, sized by how often you called them.
- **The receipts.** Six numbers that do not appear earlier in the story: model switches, helper agents, longest run, biggest day tokens, the share of tokens that ran free, and messages per session.
- **Share card.** A 1080×1920 PNG in four themes, with a Save PNG button.

### Controls

Slides advance on their own, and each slide shows a progress bar. Tap the right side to skip ahead and the left side to go back. Press and hold a slide to pause.

| Input | Action |
|---|---|
| Tap right / left | Next / previous slide |
| Press and hold | Pause while held |
| `P` or Space | Pause or resume |
| `M` | Mute or unmute |
| Arrow keys | Move between slides |

The browser synthesizes the soundtrack with WebAudio, so the page ships without audio files. Open it with `?mute=1` to start muted.

## Share it with a theme

| <img src="docs/card-orng.jpg" alt="Orng theme share card" width="170"> | <img src="docs/card-ink.jpg" alt="Ink theme share card" width="170"> | <img src="docs/card-tokyo.jpg" alt="Tokyo theme share card" width="170"> | <img src="docs/card-paper.jpg" alt="Paper theme share card" width="170"> |
|:---:|:---:|:---:|:---:|
| **Orng** | **Ink** | **Tokyo** | **Paper** |

Pick a theme on the last slide and save the PNG. The four share card themes are Orng, Ink, Tokyo and Paper. The story slides draw their palettes from OpenCode's shipped themes: default dark and light, Catppuccin, orng, Tokyo Night, Everforest and Rosé Pine.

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

Ask OpenCode for `/opencode-wrapped`, or type "make my OpenCode wrapped". The skill runs the script, builds the page and opens it.

### Standalone

```bash
git clone https://github.com/jiko17/opencode-wrapped.git
cd opencode-wrapped
node scripts/wrapped.mjs
```

OpenCode Wrapped needs Node 22.5 or newer and uses the built-in `node:sqlite` module.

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

The script writes two files to `~/opencode-wrapped/`:

- `opencode-wrapped-<year>.html`: the story. It is self-contained, so you can reopen it later.
- `opencode-wrapped-<year>.json`: the data behind it.

## Data sources

**OpenCode's local database** (`opencode.db`, opened read-only) supplies the sessions, assistant replies per model, agent and tool calls, model-switch events, skill loads, and per-model session counts. It also holds the earliest session on record, which sets day one and the first model.

The script looks for the database at `~/.local/share/opencode/opencode.db`, at `$XDG_DATA_HOME/opencode/opencode.db`, at `~/Library/Application Support/opencode/` on macOS, or wherever `OPENCODE_DATA_DIR` or `--db` points. If your install uses the older layout, the script runs a legacy query set. The page skips slides it cannot fill, and the run completes.

**TokScale** is optional and worth installing. It supplies token totals, the daily activity graph, hourly buckets, active-time metrics and list-price estimates. The script runs these commands if `tokscale` is on your PATH (or `TOKSCALE_BIN` points at it):

```bash
tokscale --version
tokscale models  --client opencode --year <year> --json --no-spinner
tokscale graph   --client opencode --year <year> --no-spinner
tokscale hourly  --client opencode --year <year> --json --no-spinner
tokscale monthly --client opencode --year <year> --json --no-spinner
```

Without TokScale, the page builds from the database alone. Tokens, lineup, agents, tools, quiz, charts and share card work; the sticker price slide reads "Logged spend" and drops the list-price estimate.

### Accuracy notes

- **Day one** marks the earliest session in your local history. If you cleared or reinstalled OpenCode, your first use came earlier.
- **Dollar figures** estimate what the year would cost at TokScale list prices. Your plan sets what you pay.
- **Free models** carry `free` in the model id (for example `deepseek-v4.1-flash-free`) or run through a local provider such as `ollama`, `lmstudio`, `llamacpp` or `local`.
- **Active time** counts working time and cuts gaps longer than 10 minutes.
- **Zero-token side calls** such as title or summary generation stay out of the lineup. The model count covers models that did real work.
- **Peak hour** goes to the hour with the most messages. A tie goes to the hour with more tokens.

## Privacy

The tool runs on your machine and uploads nothing.

- The database opens read-only. Prompts, tool inputs, file paths, project names and chat titles never reach the output.
- The page and JSON hold aggregates: your name (as passed or derived), model names, counts and dates.
- The share card holds no prompts, project names or paths. It is safe to post.
- The page requests Google Fonts (Anton, Space Grotesk, Space Mono). Offline, it falls back to system fonts.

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

The build splits into two independent halves. `scripts/` is plain Node with no dependencies. `assets/template.html` is one browser file with a single `__WRAPPED_DATA__` placeholder. The script escapes the wrapped JSON and inlines it at that placeholder, so the output works offline (fonts aside) and needs no server.

## Tests

```bash
node --test
```

The suite covers formatting, model labels and free detection, streaks, quiz options, ranking and shares, the top-five lineup split, weekday and time-of-day buckets, the token mix, sticker-price stats, tokens per active day, messages per session, skills, de-duplicated receipts, the TokScale-less database fallback, zero-token filtering, and template injection.

## Limitations

- Built and tested on OpenCode 2.x (`session_v2`, `session_message`, `session_part`). The legacy v1 layout runs on a best-effort query set. On an older install without TokScale, the page skips the slides it cannot fill.
- Model names come from the id: `deepseek-v4.1-flash-free` becomes "DeepSeek V4.1 Flash Free". Unknown ids get generic title casing.
- The soundtrack loops one 4-chord pattern in the browser and adds layers as the story progresses. It ignores your data.
- Google Fonts needs a network connection on first load. Other files are local.

## Credits

- [TokScale](https://github.com/junhoyeo/tokscale) supplies token totals, the daily graph and list-price estimates when installed. It is optional and carries its own license.
- [nateherkai/claude-wrapped](https://github.com/nateherkai/claude-wrapped) inspired this project. Its Claude Code take showed that a year in review can be a story you tap through with music and a share card. OpenCode Wrapped is an independent build for OpenCode; the template, copy, visual system, soundtrack and data layer are original and MIT licensed.

## Disclaimer

OpenCode Wrapped is a fan-made, independent project. It is not affiliated with, endorsed by, or sponsored by OpenCode, TokScale, Anthropic, or any other company, brand, or project mentioned in this repository.

## License

[MIT](LICENSE)
