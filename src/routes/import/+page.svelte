<script lang="ts">
  import { goto } from "$app/navigation";
  import { onMount } from "svelte";

  import { importLegacyFootBuffers } from "$lib/import/legacyFoot";
  import {
    listLegacyImports,
    saveLegacyImport,
    type LegacyImportRecord
  } from "$lib/persistence/legacyImportCache";
  import type { CanonicalTeam } from "$lib/schema/team.schema";
  import {
    importFootCandidateToTeams,
    listFootCandidates,
    type FootCandidate
  } from "$lib/teams/lhfbBrowserImport";

  type WindowWithDirectoryPicker = Window & {
    showDirectoryPicker?: () => Promise<FileSystemDirectoryHandle>;
  };

  type ScannedSeason = {
    candidate: FootCandidate;
    footName: string;
    key: string;
    label: string;
    seasonYear: number;
  };

  let browserFolderSupported = false;
  let errorMessage = "";
  let folderLabel = "";
  let importing = false;
  let previewLoading = false;
  let previewTeamId = "";
  let previewTeams: CanonicalTeam[] = [];
  let savedImports: LegacyImportRecord[] = [];
  let savedSeason = "";
  let savedTeamId = "";
  let saveMessage = "";
  let scannedSeasons: ScannedSeason[] = [];
  let scanning = false;
  let selectedScanKey = "";
  let stadiumFile: File | null = null;
  let teamFile: File | null = null;
  let yearCode = "24";

  function yearCodeToSeason(code: string): number {
    if (/^\d{4}$/.test(code)) {
      return Number(code);
    }

    const yy = Number(code.slice(0, 2));
    return yy >= 60 ? 1900 + yy : 2000 + yy;
  }

  function candidateKey(candidate: FootCandidate): string {
    return `${candidate.footName}::${candidate.extension}`;
  }

  function topName(items: Array<{ name: string; usage?: number }>): string {
    const named = items.filter((item) => item.name.trim());
    named.sort((a, b) => (b.usage ?? 0) - (a.usage ?? 0));
    return named[0]?.name || "None";
  }

  async function refreshSavedImports() {
    savedImports = await listLegacyImports();
    if (!savedSeason && savedImports[0]) {
      savedSeason = String(savedImports[0].season);
    }
  }

  function clearMessages() {
    errorMessage = "";
    saveMessage = "";
  }

  async function previewSelectedScan() {
    clearMessages();
    const selected = scannedSeasons.find((entry) => entry.key === selectedScanKey);
    if (!selected) {
      previewTeams = [];
      previewTeamId = "";
      return;
    }

    previewLoading = true;
    try {
      previewTeams = await importFootCandidateToTeams({
        candidate: selected.candidate,
        leagueLabel: "pro",
        seasonYear: selected.seasonYear,
        statsNote: `Scanned from ${selected.footName}`
      });
      previewTeamId = previewTeams[0]?.identity.id ?? "";
    } catch (error) {
      previewTeams = [];
      previewTeamId = "";
      errorMessage = error instanceof Error ? error.message : "Unable to preview the scanned season.";
    } finally {
      previewLoading = false;
    }
  }

  async function chooseFolder() {
    clearMessages();
    const picker = (window as WindowWithDirectoryPicker).showDirectoryPicker;
    if (!picker) {
      errorMessage = "Folder scanning requires Chrome or Edge on localhost.";
      return;
    }

    scanning = true;
    try {
      const root = await picker();
      folderLabel = root.name;
      const candidates = await listFootCandidates(root);
      scannedSeasons = candidates.map((candidate) => {
        const seasonYear = yearCodeToSeason(candidate.extension);
        return {
          candidate,
          footName: candidate.footName,
          key: candidateKey(candidate),
          label: `${seasonYear} (${candidate.extension}) - ${candidate.footName}`,
          seasonYear
        };
      });

      if (scannedSeasons.length === 0) {
        previewTeams = [];
        previewTeamId = "";
        selectedScanKey = "";
        errorMessage = "No FOOT.* files were found under that folder.";
        return;
      }

      selectedScanKey = scannedSeasons[0].key;
      await previewSelectedScan();
    } catch (error) {
      errorMessage = error instanceof Error ? error.message : "Unable to scan the selected folder.";
    } finally {
      scanning = false;
    }
  }

  async function savePreviewToBrowser() {
    clearMessages();
    const selected = scannedSeasons.find((entry) => entry.key === selectedScanKey);
    if (!selected || previewTeams.length === 0) {
      errorMessage = "Scan a season first, then import it.";
      return;
    }

    importing = true;
    try {
      await saveLegacyImport({
        footFileName: selected.footName,
        importedAt: new Date().toISOString(),
        league: "pro",
        season: selected.seasonYear,
        statsNote: `Imported from scanned LHFB folder entry ${selected.footName}.`,
        teams: previewTeams
      });
      savedSeason = String(selected.seasonYear);
      await refreshSavedImports();
      saveMessage = `Imported ${previewTeams.length} teams for ${selected.seasonYear} into this browser.`;
    } catch (error) {
      errorMessage = error instanceof Error ? error.message : "Unable to save the imported season.";
    } finally {
      importing = false;
    }
  }

  async function handleManualImport() {
    clearMessages();

    if (!teamFile) {
      errorMessage = "Choose a FOOT season file first.";
      return;
    }

    importing = true;
    try {
      const teamBytes = new Uint8Array(await teamFile.arrayBuffer());
      const stadiumBytes = stadiumFile ? new Uint8Array(await stadiumFile.arrayBuffer()) : undefined;
      previewTeams = importLegacyFootBuffers(teamBytes, yearCode, stadiumBytes);
      previewTeamId = previewTeams[0]?.identity.id ?? "";
      const season = previewTeams[0]?.identity.season ?? yearCodeToSeason(yearCode);
      await saveLegacyImport({
        footFileName: teamFile.name,
        importedAt: new Date().toISOString(),
        league: "pro",
        season,
        statsNote: stadiumFile
          ? `Imported from uploaded ${teamFile.name} and ${stadiumFile.name}.`
          : `Imported from uploaded ${teamFile.name}.`,
        teams: previewTeams
      });
      savedSeason = String(season);
      await refreshSavedImports();
      saveMessage = `Imported ${previewTeams.length} teams for ${season} into this browser.`;
    } catch (error) {
      previewTeams = [];
      previewTeamId = "";
      errorMessage = error instanceof Error ? error.message : "Unable to import the selected files.";
    } finally {
      importing = false;
    }
  }

  function downloadImportedJson() {
    const blob = new Blob([JSON.stringify(previewTeams, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `lh-football-import-${previewTeams[0]?.identity.season ?? yearCode}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  function openSavedSeason() {
    if (!selectedSavedImport) {
      return;
    }
    goto(`/teams?homeSeason=${selectedSavedImport.season}&awaySeason=${selectedSavedImport.season}`);
  }

  onMount(async () => {
    browserFolderSupported = "showDirectoryPicker" in window;
    await refreshSavedImports();
  });

  $: if (previewTeams.length > 0 && !previewTeams.some((team) => team.identity.id === previewTeamId)) {
    previewTeamId = previewTeams[0].identity.id;
  }
  $: selectedPreviewTeam = previewTeams.find((team) => team.identity.id === previewTeamId) ?? previewTeams[0];
  $: selectedSavedImport = savedImports.find((entry) => String(entry.season) === savedSeason) ?? savedImports[0];
  $: if (
    selectedSavedImport &&
    !selectedSavedImport.teams.some((team) => team.identity.id === savedTeamId)
  ) {
    savedTeamId = selectedSavedImport.teams[0]?.identity.id ?? "";
  }
  $: selectedSavedTeam =
    selectedSavedImport?.teams.find((team) => team.identity.id === savedTeamId) ?? selectedSavedImport?.teams[0];
</script>

<section class="layout">
  <div class="stack">
    <div class="card">
      <h2>Import Legacy LH Files</h2>
      <p class="note">
        The old upload flow only parsed files in memory. This page now saves imported seasons into the
        browser cache that the rest of the app reads.
      </p>

      <section class="subsection">
        <h3>Scan LHFB Folder</h3>
        <p class="subtle">
          Pick your LHFB folder once, then choose a detected year and preview the teams before importing.
        </p>
        <div class="buttons">
          <button type="button" disabled={scanning || importing} on:click={chooseFolder}>
            {scanning ? "Scanning..." : "Choose LHFB folder"}
          </button>
          {#if scannedSeasons.length > 0}
            <button type="button" disabled={previewLoading || importing || previewTeams.length === 0} on:click={savePreviewToBrowser}>
              Import selected season to browser
            </button>
          {/if}
        </div>

        {#if folderLabel}
          <p class="subtle">Selected folder: <strong>{folderLabel}</strong></p>
        {/if}

        {#if scannedSeasons.length > 0}
          <label>
            Detected year
            <select bind:value={selectedScanKey} disabled={previewLoading || importing} on:change={() => void previewSelectedScan()}>
              {#each scannedSeasons as season}
                <option value={season.key}>{season.label}</option>
              {/each}
            </select>
          </label>
        {:else if !browserFolderSupported}
          <p class="subtle">Folder scanning requires Chrome or Edge on localhost.</p>
        {/if}
      </section>

      <section class="subsection">
        <h3>Manual File Fallback</h3>
        <p class="subtle">
          If you prefer, upload a <code>FOOT.&lt;year&gt;</code> file and optional
          <code>STADIUMS.&lt;year&gt;</code> file and it will also save to the browser cache.
        </p>

        <label>
          Year code
          <input bind:value={yearCode} maxlength="4" />
        </label>

        <label>
          Team file
          <input
            accept=".00,.01,.02,.03,.04,.05,.06,.07,.08,.09,.10,.11,.12,.13,.14,.15,.16,.17,.18,.19,.20,.21,.22,.23,.24,.25,.26,.27,.28,.29,.30,.31,.32,.33,.34,.35,.36,.37,.38,.39,.40,.41,.42,.43,.44,.45,.46,.47,.48,.49,.50,.51,.52,.53,.54,.55,.56,.57,.58,.59,.60,.61,.62,.63,.64,.65,.66,.67,.68,.69,.70,.71,.72,.73,.74,.75,.76,.77,.78,.79,.80,.81,.82,.83,.84,.85,.86,.87,.88,.89,.90,.91,.92,.93,.94,.95,.96,.97,.98,.99,.A,.B,.C,.D,.E,.F"
            type="file"
            on:change={(event) => (teamFile = (event.currentTarget as HTMLInputElement).files?.[0] ?? null)}
          />
        </label>

        <label>
          Stadium file
          <input type="file" on:change={(event) => (stadiumFile = (event.currentTarget as HTMLInputElement).files?.[0] ?? null)} />
        </label>

        <div class="buttons">
          <button type="button" disabled={importing} on:click={handleManualImport}>Import Files</button>
          <button type="button" disabled={previewTeams.length === 0} on:click={downloadImportedJson}>Download JSON</button>
        </div>
      </section>

      {#if errorMessage}
        <p class="error">{errorMessage}</p>
      {/if}
      {#if saveMessage}
        <p class="success">{saveMessage}</p>
      {/if}
    </div>

    <div class="card">
      <h2>Saved Imports</h2>
      {#if savedImports.length === 0}
        <p>No seasons imported into this browser yet.</p>
      {:else}
        <label>
          Imported season
          <select bind:value={savedSeason}>
            {#each savedImports as record}
              <option value={String(record.season)}>{record.season} - {record.teams.length} teams</option>
            {/each}
          </select>
        </label>

        {#if selectedSavedImport}
          <p class="subtle">{selectedSavedImport.footFileName} · {selectedSavedImport.teams.length} teams</p>
          <label>
            Team
            <select bind:value={savedTeamId}>
              {#each selectedSavedImport.teams as team}
                <option value={team.identity.id}>{team.identity.displayName} {team.identity.mascot}</option>
              {/each}
            </select>
          </label>
          {#if selectedSavedTeam}
            <div class="team-card">
              <h3>{selectedSavedTeam.identity.displayName} {selectedSavedTeam.identity.mascot}</h3>
              <p>Season {selectedSavedTeam.identity.season}</p>
              <p>Stadium: {selectedSavedTeam.identity.stadium || "Unknown"}</p>
            </div>
          {/if}
          <button type="button" on:click={openSavedSeason}>Use this season on Teams page</button>
        {/if}
      {/if}
    </div>
  </div>

  <div class="card">
    <h2>Season Preview</h2>
    {#if previewLoading}
      <p>Loading teams...</p>
    {:else if previewTeams.length === 0}
      <p>No preview yet. Scan a folder or import files to preview the season.</p>
    {:else}
      <label>
        Team
        <select bind:value={previewTeamId}>
          {#each previewTeams as team}
            <option value={team.identity.id}>{team.identity.displayName} {team.identity.mascot}</option>
          {/each}
        </select>
      </label>

      {#if selectedPreviewTeam}
        <div class="team-card">
          <h3>{selectedPreviewTeam.identity.displayName} {selectedPreviewTeam.identity.mascot}</h3>
          <p>Season {selectedPreviewTeam.identity.season}</p>
          <p>Stadium: {selectedPreviewTeam.identity.stadium || "Unknown"}</p>
          <p>Top QB: {topName(selectedPreviewTeam.roster.quarterbacks)}</p>
          <p>Top RB: {topName(selectedPreviewTeam.roster.runningBacks)}</p>
          <p>Top WR: {topName(selectedPreviewTeam.roster.receivers)}</p>
        </div>
      {/if}

      <h3>Imported teams</h3>
      <ul class="team-list">
        {#each previewTeams as team}
          <li>{team.identity.displayName} {team.identity.mascot}</li>
        {/each}
      </ul>
    {/if}
  </div>
</section>

<style>
  .layout {
    display: grid;
    grid-template-columns: minmax(0, 26rem) minmax(0, 1fr);
    gap: 1rem;
  }

  .stack {
    display: grid;
    gap: 1rem;
    align-content: start;
  }

  .card {
    background: #0d1f35;
    border: 1px solid #1e3757;
    border-radius: 0.75rem;
    padding: 1rem;
  }

  .subsection + .subsection {
    margin-top: 1rem;
    padding-top: 1rem;
    border-top: 1px solid #1e3757;
  }

  .note,
  .subtle {
    font-size: 0.85rem;
    color: #93c5fd;
    line-height: 1.45;
    margin: 0 0 0.75rem;
  }

  label {
    display: grid;
    gap: 0.35rem;
    margin-bottom: 0.75rem;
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

  .buttons {
    display: flex;
    gap: 0.5rem;
    flex-wrap: wrap;
    margin-bottom: 0.75rem;
  }

  .team-card {
    background: #102843;
    border: 1px solid #25476e;
    border-radius: 0.65rem;
    padding: 0.85rem;
    margin-bottom: 0.9rem;
  }

  .team-card h3 {
    margin: 0 0 0.45rem;
  }

  .team-card p {
    margin: 0.2rem 0;
  }

  .team-list {
    margin: 0;
    padding-left: 1rem;
    columns: 2;
    column-gap: 1.5rem;
  }

  .error {
    color: #ffb4b4;
    margin: 0.4rem 0 0;
  }

  .success {
    color: #86efac;
    margin: 0.4rem 0 0;
  }

  @media (max-width: 980px) {
    .layout {
      grid-template-columns: 1fr;
    }

    .team-list {
      columns: 1;
    }
  }
</style>
