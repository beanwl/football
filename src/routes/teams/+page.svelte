<script lang="ts">
  import { goto } from "$app/navigation";
  import { onMount } from "svelte";

  import { demoTeams } from "$lib/demo/teams";
  import type { CanonicalTeam } from "$lib/schema/team.schema";
  import { applySeasonLoad } from "$lib/teams/applySeasonLoad";

  type RosterSource = "demo" | "legacy-import" | "nflverse";

  type LoadedSide = {
    error: string | null;
    loading: boolean;
    notice: string | null;
    season: number;
    source: RosterSource;
    teams: CanonicalTeam[];
  };

  const [defaultHome, defaultAway] = demoTeams;

  let homeSeason = 2024;
  let awaySeason = 2024;
  let homeSeasonInput = "2024";
  let awaySeasonInput = "2024";
  let homeId = defaultHome.identity.id;
  let awayId = defaultAway.identity.id;

  let homeSide: LoadedSide = {
    error: null,
    loading: true,
    notice: null,
    season: homeSeason,
    source: "demo",
    teams: demoTeams
  };

  let awaySide: LoadedSide = {
    error: null,
    loading: true,
    notice: null,
    season: awaySeason,
    source: "demo",
    teams: demoTeams
  };

  function parseSeason(raw: string | null, fallback: number): number {
    const value = Number(raw);
    return Number.isFinite(value) && value >= 1900 && value <= 2100 ? value : fallback;
  }

  function parseSeasonInput(raw: string): number | null {
    const cleaned = raw.replace(/[^\d]/g, "").slice(0, 4);
    if (cleaned.length !== 4) {
      return null;
    }
    const value = Number(cleaned);
    return Number.isFinite(value) && value >= 1900 && value <= 2100 ? value : null;
  }

  function pickTeam(teams: CanonicalTeam[], id: string, fallbackIndex = 0): string {
    if (teams.some((team) => team.identity.id === id)) {
      return id;
    }
    return teams[Math.min(fallbackIndex, teams.length - 1)]?.identity.id ?? id;
  }

  async function loadSide(which: "home" | "away") {
    const requestedSeason = which === "home" ? parseSeasonInput(homeSeasonInput) : parseSeasonInput(awaySeasonInput);
    if (requestedSeason == null) {
      if (which === "home") {
        homeSide = { ...homeSide, notice: "Enter a 4-digit season between 1900 and 2100." };
      } else {
        awaySide = { ...awaySide, notice: "Enter a 4-digit season between 1900 and 2100." };
      }
      return;
    }

    if (which === "home") {
      homeSeason = requestedSeason;
      homeSeasonInput = String(requestedSeason);
      homeSide = { ...homeSide, loading: true, notice: `Loading ${requestedSeason}…` };
      const result = await applySeasonLoad(requestedSeason);
      homeSide = {
        error: result.rosterError,
        loading: false,
        notice:
          result.rosterSource === "nflverse"
            ? `Loaded ${result.activeTeams.length} built teams for ${requestedSeason}.`
            : result.rosterSource === "legacy-import"
              ? `Loaded ${result.activeTeams.length} imported teams for ${requestedSeason}.`
              : `No ${requestedSeason} bundle/import found, so the demo teams are shown instead.`,
        season: requestedSeason,
        source: result.rosterSource,
        teams: result.activeTeams
      };
      homeId = pickTeam(homeSide.teams, homeId, 0);
      return;
    }

    awaySeason = requestedSeason;
    awaySeasonInput = String(requestedSeason);
    awaySide = { ...awaySide, loading: true, notice: `Loading ${requestedSeason}…` };
    const result = await applySeasonLoad(requestedSeason);
    awaySide = {
      error: result.rosterError,
      loading: false,
      notice:
        result.rosterSource === "nflverse"
          ? `Loaded ${result.activeTeams.length} built teams for ${requestedSeason}.`
          : result.rosterSource === "legacy-import"
            ? `Loaded ${result.activeTeams.length} imported teams for ${requestedSeason}.`
            : `No ${requestedSeason} bundle/import found, so the demo teams are shown instead.`,
      season: requestedSeason,
      source: result.rosterSource,
      teams: result.activeTeams
    };
    awayId = pickTeam(awaySide.teams, awayId, 1);
  }

  function rosterBanner(side: LoadedSide): string {
    if (side.loading) {
      return "Loading rosters…";
    }
    if (side.source === "nflverse") {
      return `NFLverse season ${side.season} — ${side.teams.length} teams`;
    }
    if (side.source === "legacy-import") {
      return `LHFB import ${side.season} — ${side.teams.length} teams`;
    }
    if (side.error) {
      return `Using demo teams for ${side.season}. ${side.error}`;
    }
    return "Using demo teams.";
  }

  async function applySeasons() {
    await Promise.all([loadSide("home"), loadSide("away")]);
  }

  function openGame() {
    const params = new URLSearchParams({
      awayId,
      awaySeason: String(awaySeason),
      homeId,
      homeSeason: String(homeSeason)
    });
    goto(`/game?${params.toString()}`);
  }

  onMount(async () => {
    const params = new URLSearchParams(window.location.search);
    homeSeason = parseSeason(params.get("homeSeason"), 2024);
    awaySeason = parseSeason(params.get("awaySeason"), homeSeason);
    homeSeasonInput = String(homeSeason);
    awaySeasonInput = String(awaySeason);
    await applySeasons();
    homeId = pickTeam(homeSide.teams, params.get("homeId") ?? homeId, 0);
    awayId = pickTeam(awaySide.teams, params.get("awayId") ?? awayId, 1);
  });

  $: homeSeasonDirty = homeSeasonInput !== String(homeSeason);
  $: awaySeasonDirty = awaySeasonInput !== String(awaySeason);
  $: canOpenGame = !homeSide.loading && !awaySide.loading && !homeSeasonDirty && !awaySeasonDirty;
  $: homeTeamName =
    homeSide.teams.find((team) => team.identity.id === homeId)
      ? `${homeSide.teams.find((team) => team.identity.id === homeId)?.identity.displayName} ${homeSide.teams.find((team) => team.identity.id === homeId)?.identity.mascot}`.trim()
      : "";
  $: awayTeamName =
    awaySide.teams.find((team) => team.identity.id === awayId)
      ? `${awaySide.teams.find((team) => team.identity.id === awayId)?.identity.displayName} ${awaySide.teams.find((team) => team.identity.id === awayId)?.identity.mascot}`.trim()
      : "";
</script>

<section class="layout">
  <div class="card">
    <h2>Matchup Setup</h2>
    <p class="copy">
      Load the two sides independently here so a team from one year can play a team from a different
      year. Import old LHFB seasons on the <a href="/import">Import</a> page first, then come back here.
    </p>

    <div class="season-grid">
      <section class="side-card">
        <h3>Home</h3>
        <p class="roster-banner">{rosterBanner(homeSide)}</p>
        <label>
          Home season
          <div class="season-row">
            <input
              bind:value={homeSeasonInput}
              aria-label="Home season"
              autocomplete="off"
              inputmode="numeric"
              maxlength="4"
              spellcheck="false"
              type="text"
              on:keydown={(event) => event.key === "Enter" && (event.preventDefault(), loadSide("home"))}
            />
            <button type="button" disabled={homeSide.loading} on:click={() => loadSide("home")}>Load</button>
          </div>
        </label>
        <p class="side-note">{homeSide.notice}</p>
        {#if homeSide.source === "demo"}
          <p class="side-warning">Only the demo matchup is available until that season is built or imported.</p>
        {/if}
        <label>
          Home team
          <select bind:value={homeId} disabled={homeSide.loading}>
            {#each homeSide.teams as team}
              <option value={team.identity.id}>{team.identity.displayName} {team.identity.mascot}</option>
            {/each}
          </select>
        </label>
      </section>

      <section class="side-card">
        <h3>Away</h3>
        <p class="roster-banner">{rosterBanner(awaySide)}</p>
        <label>
          Away season
          <div class="season-row">
            <input
              bind:value={awaySeasonInput}
              aria-label="Away season"
              autocomplete="off"
              inputmode="numeric"
              maxlength="4"
              spellcheck="false"
              type="text"
              on:keydown={(event) => event.key === "Enter" && (event.preventDefault(), loadSide("away"))}
            />
            <button type="button" disabled={awaySide.loading} on:click={() => loadSide("away")}>Load</button>
          </div>
        </label>
        <p class="side-note">{awaySide.notice}</p>
        {#if awaySide.source === "demo"}
          <p class="side-warning">Only the demo matchup is available until that season is built or imported.</p>
        {/if}
        <label>
          Away team
          <select bind:value={awayId} disabled={awaySide.loading}>
            {#each awaySide.teams as team}
              <option value={team.identity.id}>{team.identity.displayName} {team.identity.mascot}</option>
            {/each}
          </select>
        </label>
      </section>
    </div>

    <div class="actions">
      <button type="button" on:click={applySeasons}>Reload both</button>
      <button
        type="button"
        class="primary"
        disabled={!canOpenGame}
        title={canOpenGame ? "" : "Click Load after changing a season."}
        on:click={openGame}
      >
        Open game: {homeTeamName || "Home"} vs {awayTeamName || "Away"}
      </button>
    </div>
  </div>
</section>

<style>
  .layout {
    display: grid;
    gap: 1rem;
  }

  .card,
  .side-card {
    background: #0d1f35;
    border: 1px solid #1e3757;
    border-radius: 0.75rem;
    padding: 1rem;
  }

  .copy {
    margin-top: 0;
    color: #cbd5e1;
    line-height: 1.45;
  }

  .season-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1rem;
  }

  .roster-banner {
    margin: 0 0 0.75rem;
    font-size: 0.8rem;
    padding: 0.45rem 0.5rem;
    border-radius: 0.35rem;
    background: #1e3a5f;
    color: #bfdbfe;
  }

  label {
    display: grid;
    gap: 0.35rem;
    margin-bottom: 0.75rem;
  }

  .season-row {
    display: flex;
    gap: 0.5rem;
  }

  .season-row input {
    flex: 1;
  }

  .side-note,
  .side-warning {
    margin: -0.2rem 0 0.75rem;
    font-size: 0.8rem;
    line-height: 1.35;
  }

  .side-note {
    color: #93c5fd;
  }

  .side-warning {
    color: #facc15;
  }

  input,
  select,
  button {
    background: #091423;
    color: #f3f7fb;
    border: 1px solid #35557d;
    border-radius: 0.5rem;
    padding: 0.6rem 0.75rem;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
  }

  .primary {
    background: #14532d;
    border-color: #22c55e;
  }

  @media (max-width: 900px) {
    .season-grid {
      grid-template-columns: 1fr;
    }
  }
</style>
