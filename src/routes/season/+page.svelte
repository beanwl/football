<script lang="ts">
  import { onMount } from "svelte";
  import { get } from "svelte/store";

  import { page } from "$app/stores";
  import { demoTeams } from "$lib/demo/teams";
  import type { CanonicalTeam } from "$lib/schema/team.schema";
  import { applySeasonLoad } from "$lib/teams/applySeasonLoad";
  import { resolveSeasonFromBrowser, writeStoredSeason } from "$lib/teams/rosterPreferences";
  import { listSavedSeasons, saveSeason, type StoredSeason } from "$lib/persistence/local";
  import { buildStandings, runSeason } from "$lib/season";

  let activeTeams: CanonicalTeam[] = demoTeams;
  let rosterLoading = true;
  let rosterError: string | null = null;
  let rosterSource: "demo" | "legacy-import" | "nflverse" = "demo";
  let seasonYear = 2024;

  let saved: StoredSeason[] = listSavedSeasons();
  let selectedSeason = saved.at(-1) ?? null;

  async function loadRoster() {
    rosterLoading = true;
    rosterError = null;
    const result = await applySeasonLoad(seasonYear);
    activeTeams = result.activeTeams;
    rosterError = result.rosterError;
    rosterSource = result.rosterSource;
    rosterLoading = false;
  }

  async function onSeasonApply() {
    writeStoredSeason(seasonYear);
    await loadRoster();
  }

  onMount(async () => {
    seasonYear = resolveSeasonFromBrowser(get(page).url.searchParams);
    await loadRoster();
  });

  function simulateSeason() {
    const season = runSeason(activeTeams);
    saveSeason(season);
    saved = listSavedSeasons();
    selectedSeason = season;
  }

  $: standings = selectedSeason ? buildStandings(activeTeams, selectedSeason) : [];
</script>

<section class="layout">
  <div class="card">
    <h2>Season Simulator</h2>
    <p>Run a simple round-robin using NFLverse-built teams from <code>static/teams/&lt;year&gt;/</code> when available, otherwise demo teams.</p>

    {#if rosterLoading}
      <p class="roster-banner roster-loading">Loading rosters…</p>
    {:else if rosterSource === "nflverse"}
      <p class="roster-banner roster-ok">NFLverse season {seasonYear} — {activeTeams.length} teams</p>
    {:else if rosterSource === "legacy-import"}
      <p class="roster-banner roster-ok">LHFB / legacy import — season {seasonYear} — {activeTeams.length} teams</p>
    {:else if rosterError}
      <p class="roster-banner roster-warn">Using demo teams. {rosterError}</p>
    {:else}
      <p class="roster-banner roster-warn">Using demo teams.</p>
    {/if}

    <label>
      Season year
      <div class="season-row">
        <input bind:value={seasonYear} min="1920" max="2100" type="number" />
        <button type="button" on:click={onSeasonApply}>Load season</button>
      </div>
    </label>

    <button disabled={rosterLoading} on:click={simulateSeason}>Simulate season</button>

    <h3>Saved seasons</h3>
    <div class="saved">
      {#if saved.length === 0}
        <p>No saved seasons yet.</p>
      {:else}
        {#each saved as season}
          <button
            class:selected={selectedSeason?.id === season.id}
            on:click={() => (selectedSeason = season)}
            type="button"
          >
            {season.season} season {season.id}
          </button>
        {/each}
      {/if}
    </div>
  </div>

  <div class="card">
    <h2>Standings</h2>
    {#if selectedSeason}
      <table>
        <thead>
          <tr>
            <th>Team</th>
            <th>W</th>
            <th>L</th>
            <th>T</th>
            <th>PF</th>
            <th>PA</th>
          </tr>
        </thead>
        <tbody>
          {#each standings as row}
            <tr>
              <td>{row.teamName}</td>
              <td>{row.wins}</td>
              <td>{row.losses}</td>
              <td>{row.ties}</td>
              <td>{row.pointsFor}</td>
              <td>{row.pointsAgainst}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    {:else}
      <p>Simulate a season to populate standings.</p>
    {/if}
  </div>
</section>

<style>
  .layout {
    display: grid;
    grid-template-columns: 320px 1fr;
    gap: 1rem;
  }

  .card {
    background: #0d1f35;
    border: 1px solid #1e3757;
    border-radius: 0.75rem;
    padding: 1rem;
  }

  .roster-banner {
    margin: 0 0 0.75rem;
    font-size: 0.8rem;
    padding: 0.45rem 0.5rem;
    border-radius: 0.35rem;
  }

  .roster-loading {
    background: #1e3a5f;
    color: #bfdbfe;
  }

  .roster-ok {
    background: #14532d;
    color: #bbf7d0;
  }

  .roster-warn {
    background: #422006;
    color: #fed7aa;
  }

  label {
    display: grid;
    gap: 0.35rem;
    margin-bottom: 0.75rem;
  }

  .season-row {
    display: flex;
    gap: 0.5rem;
    align-items: center;
  }

  .season-row input {
    flex: 1;
  }

  .saved {
    display: grid;
    gap: 0.5rem;
  }

  button {
    background: #091423;
    color: #f3f7fb;
    border: 1px solid #35557d;
    border-radius: 0.5rem;
    padding: 0.6rem 0.75rem;
    text-align: left;
  }

  button:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  button.selected {
    border-color: #8bd3ff;
  }

  table {
    width: 100%;
    border-collapse: collapse;
  }

  th,
  td {
    border-bottom: 1px solid #1e3757;
    padding: 0.5rem 0.25rem;
    text-align: left;
  }

  @media (max-width: 900px) {
    .layout {
      grid-template-columns: 1fr;
    }
  }
</style>
