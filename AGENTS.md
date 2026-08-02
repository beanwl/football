# AGENTS.md

## Cursor Cloud specific instructions

LH Football Web is a single SvelteKit app (Node 22). All standard commands live in
`package.json` scripts: `dev`, `build`, `preview`, `check`, `test`, `lint`, plus the
`data:*` / `import:lhfb` data-pipeline scripts. Prefer those over ad-hoc commands.

Non-obvious notes for developing/running this codebase:

- Run the dev server with `npm run dev`. The interactive pages (`/game`, `/import`,
  `/export`, `/teams`, `/season`) use browser-only globals (`window`, `document`,
  `localStorage`, `indexedDB`). A direct/hard load of those routes fails SSR with a 500
  (e.g. `ReferenceError: window is not defined`). Exercise them the way a user does:
  load `/` first, then click the nav links so navigation happens client-side (CSR).
- No NFLverse team bundle ships in `static/teams/<year>/`. Until you run the
  `data:fetch` → `data:normalize` → `data:build-teams` pipeline (which needs network
  access to nflverse), the app falls back to the two built-in demo teams, and a 404 for
  `teams/<year>/manifest.json` in the console is expected, not a bug.
- Quick end-to-end smoke test: open `/`, click **Game**, leave matchup mode on
  **CPU vs CPU**, click **Run full game**, and confirm the scoreboard shows a final
  score and the play log populates.
- `npm run lint` currently reports pre-existing errors (Svelte `<script lang="ts">`
  parsing config and a few unused-vars) in the app source. These are code issues, not
  environment issues, and lint is not part of CI. CI runs `check`, `test`, then `build`.
