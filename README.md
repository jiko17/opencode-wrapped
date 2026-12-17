<div align="center">

# OpenCode Wrapped

**OpenCode has a Wrapped now, too.**

OpenCode stores your sessions in `opencode.db` alongside the models you ran and the tools you reached for. OpenCode Wrapped reads that database and builds one HTML page that replays your year: your top model, the ranked lineup, where the tokens went, a peak-hour quiz, and a share card. Run it, then share it.

[What you get](#what-you-get) · [Share it with a theme](#share-it-with-a-theme) · [Run it](#run-it) · [Customize it](#customize-it) · [Requirements](#requirements) · [Privacy](#privacy) · [Credits](#credits) · [Disclaimer](#disclaimer)

</div>

## What you get

<div align="center">

<img src="docs/cover.jpg" alt="Cover slide" width="150"> <img src="docs/journey.jpg" alt="Day one calendar slide" width="150"> <img src="docs/top-model.jpg" alt="Top model slide" width="150"> <img src="docs/lineup.jpg" alt="Lineup slide" width="150"> <img src="docs/sticker.jpg" alt="Sticker price slide" width="150">

<img src="docs/crew.jpg" alt="Your crew slide" width="150"> <img src="docs/skills.jpg" alt="Skills slide" width="150"> <img src="docs/when-you-code.jpg" alt="When you code slide" width="150"> <img src="docs/receipts.jpg" alt="The receipts slide" width="150"> <img src="docs/share-card.jpg" alt="Share card slide" width="150">

</div>

One command produces one self-contained HTML file. Open it and the story plays:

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
- **Skills.** The top five skills you loaded this year, ranked by load count and shown by their slash name (like `/agent-reach`). Counts `skill` tool calls (including older history stored inline on assistant messages) and `@skill` mentions attached to your messages. Skipped if there are none.
- **The toolbox.** Your most-used tools, sized by how often you called them.
- **The receipts.** Six numbers that do not appear earlier in the story: model switches, helper agents, longest run, biggest day tokens, the share of tokens that ran free, and messages per session.
- **Share card.** A PNG in four themes (Orng, Ink, Tokyo and Paper), with a Save PNG button.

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

Pick a theme on the last slide and save the PNG. The four palettes are **Orng**, **Ink**, **Tokyo** and **Paper**, inspired by OpenCode's palette — choose the one that matches how you want to share your wrapped.

## Run it

Three ways to run OpenCode Wrapped. Pick whichever fits.

### 1. Ask OpenCode

Open OpenCode with the model you want to use, paste the repo link, and ask it to run the wrapped:

> Run OpenCode Wrapped from https://github.com/jiko17/opencode-wrapped

OpenCode clones the repo, runs the script, and opens your page.

### 2. Install it yourself

Clone the repo into your OpenCode skills folder.

**macOS / Linux**

```bash
git clone https://github.com/jiko17/opencode-wrapped.git ~/.config/opencode/skills/opencode-wrapped
```

**Windows (PowerShell)**

```powershell
git clone https://github.com/jiko17/opencode-wrapped.git "$env:USERPROFILE\.config\opencode\skills\opencode-wrapped"
```

Restart OpenCode if it is already running, then call the skill with `@opencode-wrapped` in your message. You can also type `/opencode-wrapped` or say "make my OpenCode wrapped".

### 3. Run it from the terminal

```bash
git clone https://github.com/jiko17/opencode-wrapped.git
cd opencode-wrapped
node scripts/wrapped.mjs
```

The script saves the page to `~/opencode-wrapped/opencode-wrapped-<year>.html` and opens it in your browser. The HTML carries its data, so you can reopen it or send the file to someone.

## Customize it

| What you want | How |
|---|---|
| A different display name | `--name Jiko`, or ask OpenCode for "make my OpenCode wrapped as Jiko" |
| Another year | `--year 2025` |
| Save the page elsewhere | `--out <dir>` |
| Skip opening the browser | `--no-open` |
| Skip TokScale | `--no-tokscale` |
| Point at a specific database | `--db <path>` or `OPENCODE_DATA_DIR` |
| Start the page muted | Add `?mute=1` to the page URL |
| Pick how you share it | Choose Orng, Ink, Tokyo or Paper on the share card and save the PNG |

Without `--name`, the page uses the first word of your computer account's name, capitalized: `Isaiah Diga` becomes `Isaiah`. Pass `--name Jiko` to put that name on the cover, in the copy and on the share card.

## Requirements

- **Node 22.5 or newer.** The script uses the built-in `node:sqlite` module.
- **A local OpenCode 2.x database.** The script reads `~/.local/share/opencode/opencode.db` (`~/Library/Application Support/opencode/` on macOS) or the path in `OPENCODE_DATA_DIR` or `--db`. The older layout runs on a best-effort query set and skips slides it cannot fill.
- **TokScale (optional).** With the `tokscale` CLI on your PATH (or `TOKSCALE_BIN` pointing at it), the page adds token totals, list-price estimates, active-time metrics and the daily graph. Without TokScale, the page builds from the database and the sticker price slide reads "Logged spend".
- **Network on first view.** The page requests Google Fonts (Anton, Space Grotesk, Space Mono) and falls back to system fonts offline.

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
- The page holds aggregates: your name (as passed or derived), model names, counts and dates.
- The share card holds no prompts, project names or paths. It is safe to post.

## Credits

- [TokScale](https://github.com/junhoyeo/tokscale) supplies token totals, the daily graph and list-price estimates when installed. It is optional and carries its own license.
- [nateherkai/claude-wrapped](https://github.com/nateherkai/claude-wrapped) inspired this project. Its Claude Code take showed that a year in review can be a story you tap through with music and a share card. OpenCode Wrapped is an independent build for OpenCode; the template, copy, visual system, soundtrack and data layer are original and MIT licensed.

## Disclaimer

OpenCode Wrapped is a fan-made, independent project. It is not affiliated with, endorsed by, or sponsored by OpenCode, TokScale, Anthropic, or any other company, brand, or project mentioned in this repository.

## License

[MIT](LICENSE)
