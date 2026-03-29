# LH Football Web

Web-first modernization of LH Football using:

- legacy LH football file compatibility
- canonical JSON team packages
- nflverse as the primary stats source
- SvelteKit for the browser UI
- Cloudflare Pages for free hosting

## Why this project exists

The upstream LH Games football source is available with permission and under AGPL, and the maintainer
has been modernizing the original desktop releases while preserving the games' legacy and data files.
The stated long-term direction includes loading game data from database-like sources instead of only
flat files, which aligns well with this web-based approach.

## Current capabilities

- import legacy `FOOT.<year>` and `STADIUMS.<year>` team files
- normalize nflverse season snapshots
- generate canonical team JSON and browser-ready team bundles
- export legacy FOOT/STADIUMS bundles from generated teams
- run a deterministic single-game simulator in the browser
- simulate and save a simple season locally

On the **Game** page you can play **CPU vs CPU**, **human vs CPU** (either side), or **human vs human** hot-seat. When it is your turn on offense you choose **run**, **pass**, **punt**, or **field goal** according to the same down/distance rules as the CPU—not the full offensive playbook from [LHG_Football](https://github.com/jleonard2099/LHG_Football) (QB64 `src` with many formations and play concepts). This web engine keeps four abstract outcomes for v1; matching that desktop playbook would be a deliberate port of its resolution logic under AGPL, not a single UI change.

## Project structure

- `src/lib/schema`: canonical types and validation
- `src/lib/import`: browser-side legacy file parsing
- `src/lib/ratings`: nflverse-to-team rating generation
- `src/lib/engine`: simulation engine
- `src/lib/season`: schedule + standings logic
- `tools/tms`: node-side legacy import/export
- `tools/nflverse`: data fetch + normalization pipeline
- `tools/build`: team bundle generation

## Local setup

Node.js is required to install dependencies and run the Svelte app.

```bash
npm install
npm run check
npm run test
npm run dev
```

## nflverse workflow

```bash
npm run data:fetch -- 2024
npm run data:normalize -- 2024
npm run data:build-teams -- 2024
```

To also write legacy binary output:

```bash
npm run data:build-teams -- 2024 --legacy
```

That writes per-team JSON and `manifest.json` under `static/teams/<season>/`. After you run the commands (or after CI refreshes data), **Game**, **Season**, and **Export** load those files from the dev server or deployed site. If no bundle exists for the selected year, the app falls back to the two demo teams.

### LHFB / legacy `FOOT.*` folder

If you keep desktop LH Football data under a folder such as `D:\Games\LHGames2026\LHFB` (with `FOOT.15E`, `STADIUMS.15E`, etc.):

- **Browser (Chrome/Edge):** On **Game**, set the season year, use **Import LHFB / legacy FOOT** → **Choose LHFB folder…**, pick the folder, select which `FOOT.*` file if there are several, then **Import selected → this browser**. Teams are stored in IndexedDB for that season. Deployed Cloudflare builds cannot read your `D:` drive; this path is for local play or static output below.
- **CLI → `static/teams` (works for deploy):** From the project root, set `LHFB_ROOT` if needed, then:

```bash
npm run import:lhfb -- --season 2015 --code 15E
npm run import:lhfb -- --season 2004 --root D:\Games\LHGames2026\LHFB
```

Omit `--code` to auto-pick the first `FOOT.*` in that folder or one level of subfolders. Then use **Load season** with the same calendar year. **NFLverse** bundles in `static/teams/<year>/` take priority over a legacy browser import when both exist.

Optional `.env` for local dev:

```bash
PUBLIC_DEFAULT_SEASON=2024
```

The default season is also read from `?season=2024` in the URL and from `localStorage` after you click **Load season** on those pages.

## Deployment

The project is configured for Cloudflare Pages through the SvelteKit Cloudflare adapter. Add your
Cloudflare token, account id, and project name as GitHub secrets to use the included workflows.

### Push this repo to GitHub

From the project root (after `npm run build` passes):

1. On GitHub, create a **new empty repository** (no README/license) under your account, e.g. `lhg-football-web`.
2. Add the remote and push:

```bash
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
git push -u origin main
```

Use your GitHub username and repo name in place of `YOUR_USERNAME`/`YOUR_REPO`. If you use SSH, replace the URL with `git@github.com:YOUR_USERNAME/YOUR_REPO.git`.

## License

This project should remain AGPL-compatible because it builds on AGPL upstream source and concepts.
