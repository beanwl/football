<script lang="ts">
  import { onMount } from "svelte";
  import { get } from "svelte/store";

  import { page } from "$app/stores";
  import { demoTeams } from "$lib/demo/teams";
  import type { CanonicalTeam } from "$lib/schema/team.schema";
  import { applySeasonLoad } from "$lib/teams/applySeasonLoad";
  import { resolveSeasonFromBrowser, writeStoredSeason } from "$lib/teams/rosterPreferences";

  let activeTeams: CanonicalTeam[] = demoTeams;
  let rosterLoading = true;
  let rosterError: string | null = null;
  let rosterSource: "demo" | "legacy-import" | "nflverse" = "demo";
  let seasonYear = 2024;

  let selectedId = demoTeams[0].identity.id;

  async function loadRoster() {
    rosterLoading = true;
    rosterError = null;
    const result = await applySeasonLoad(seasonYear);
    activeTeams = result.activeTeams;
    rosterError = result.rosterError;
    rosterSource = result.rosterSource;
    rosterLoading = false;
    if (!activeTeams.some((t) => t.identity.id === selectedId)) {
      selectedId = activeTeams[0].identity.id;
    }
  }

  async function onSeasonApply() {
    writeStoredSeason(seasonYear);
    await loadRoster();
  }

  onMount(async () => {
    seasonYear = resolveSeasonFromBrowser(get(page).url.searchParams);
    await loadRoster();
  });

  $: selectedTeam = activeTeams.find((team) => team.identity.id === selectedId) ?? activeTeams[0];

  function downloadJson() {
    const blob = new Blob([JSON.stringify(selectedTeam, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${selectedTeam.identity.id}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }
</script>

<section class="layout">
  <div class="card">
    <h2>Export teams</h2>
    <p>
      Download browser-ready JSON for any loaded team. Build NFLverse bundles with the README
      <code>data:*</code> workflow; legacy FOOT/STADIUMS export is available in
      <code>tools/build/buildTeams.ts</code>.
    </p>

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

    <label>
      Team
      <select bind:value={selectedId} disabled={rosterLoading}>
        {#each activeTeams as team}
          <option value={team.identity.id}>{team.identity.displayName} {team.identity.mascot}</option>
        {/each}
      </select>
    </label>

    <button disabled={rosterLoading} on:click={downloadJson} type="button">Download JSON</button>
  </div>

  <div class="card">
    <h2>Preview</h2>
    <pre>{JSON.stringify(selectedTeam, null, 2)}</pre>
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

  select,
  button {
    background: #091423;
    color: #f3f7fb;
    border: 1px solid #35557d;
    border-radius: 0.5rem;
    padding: 0.6rem 0.75rem;
  }

  button:disabled,
  select:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  pre {
    white-space: pre-wrap;
    word-break: break-word;
    max-height: 560px;
    overflow: auto;
    margin: 0;
  }

  @media (max-width: 900px) {
    .layout {
      grid-template-columns: 1fr;
    }
  }
</style>
