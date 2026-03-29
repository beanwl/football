# Team Model

The web app does not use legacy LH football files as its runtime model. Instead, every team is
converted into a canonical JSON document with four top-level sections:

- `identity`: display name, season, stadium, attendance, and stable id.
- `rules`: rule family, era, overtime behavior, and weather defaults.
- `ratings`: the original eight league ratings, five team ratings, and yards-per-completion
  adjustment.
- `roster`: structured position-group arrays for quarterbacks, backs, receivers, returners,
  kicking, sacks, and interceptions.

## Why this shape

The original game stores a team in a fixed 934-byte `FOOT.<year>` random-access record. That format
is efficient for DOS BASIC, but brittle for a web app. The canonical JSON layer gives us:

- validation before simulation,
- easier UI rendering,
- compatibility with generated teams from NFLverse,
- optional export back to legacy files.

## Canonical sections

### Identity

- `id`: stable slug used by the web app and save files
- `season`: four-digit year
- `yearCode`: LH-style season code such as `15C`
- `city`
- `mascot`
- `displayName`
- `stadium`
- `attendance`

### Ratings

- `leagueRatings[8]`
- `teamRatings[5]`
- `yardsPerCompletionAdjustment`

These map directly to the legacy fields written in `TINPUT.BAS`.

### Roster groups

- `quarterbacks[4]`
- `runningBacks[10]`
- `receivers[6]`
- `kickReturners[3]`
- `puntReturners[3]`
- `punter`
- `kickers[2]`
- `sackLeaders[15]`
- `interceptionLeaders[10]`

Each group is typed so the engine can reason about play calling without re-parsing byte offsets.

## Provenance

Every imported or generated team should keep metadata about where it came from:

- `legacy-foot`: imported from `FOOT.<year>`
- `legacy-tms`: imported from legacy text-based conference/league metadata
- `nflverse`: generated from normalized nflverse snapshots
- `manual`: edited directly in the web app

This is important because generated teams and imported legacy teams do not always contain the same
level of detail.
