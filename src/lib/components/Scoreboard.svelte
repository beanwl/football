<script lang="ts">
  import type { PossessionTeam } from "$lib/engine/types";

  export let awayName: string;
  export let awayLogoUrl: string | null = null;
  export let awayScore: number;
  export let clock: string;
  export let downText: string;
  export let homeName: string;
  export let homeLogoUrl: string | null = null;
  export let homeScore: number;
  export let quarter: number;
  export let yardLine: string;
  /** Which side has the ball (for * marker). */
  export let possession: PossessionTeam;
  /** Render compact corner scoreboard style. */
  export let compact = false;

  /** Per-quarter points — placeholders until the engine tracks them. */
  export let awayByQuarter: [number, number, number, number] = [0, 0, 0, 0];
  export let homeByQuarter: [number, number, number, number] = [0, 0, 0, 0];

  function teamCode(name: string): string {
    const cleaned = name.trim().replace(/[^A-Za-z0-9 ]+/g, " ");
    const token = cleaned.split(/\s+/)[0] ?? "TEAM";
    return token.slice(0, 3).toUpperCase().padEnd(3, " ");
  }

  $: awayCode = teamCode(awayName);
  $: homeCode = teamCode(homeName);
</script>

{#if compact}
  <section class="score-bug" aria-label="Compact scoreboard">
    <div class="teams">
      <div class="team-row away-row" aria-label={`Away: ${awayName}`}>
        <span class="row-tag">VIS</span>
        <span class="poss-mini">{possession === "away" ? "*" : ""}</span>
        {#if awayLogoUrl}
          <img class="team-logo" alt={`${awayName} logo`} src={awayLogoUrl} />
        {:else}
          <span class="team-badge">{awayCode}</span>
        {/if}
        <span class="team-code">{awayCode}</span>
        <span class="team-score">{awayScore}</span>
      </div>
      <div class="team-row home-row" aria-label={`Home: ${homeName}`}>
        <span class="row-tag">HOM</span>
        <span class="poss-mini">{possession === "home" ? "*" : ""}</span>
        {#if homeLogoUrl}
          <img class="team-logo" alt={`${homeName} logo`} src={homeLogoUrl} />
        {:else}
          <span class="team-badge">{homeCode}</span>
        {/if}
        <span class="team-code">{homeCode}</span>
        <span class="team-score">{homeScore}</span>
      </div>
    </div>
    <div class="meta">
      <div class="meta-top">{clock} · Q{quarter}</div>
      <div class="meta-mid">{downText}</div>
      <div class="meta-bottom">{yardLine}</div>
    </div>
  </section>
{:else}
  <section class="gridiron-board" aria-label="Scoreboard">
    <div class="panel panel-away">
      <div class="team-block">
        <span class="poss-mark" aria-hidden="true">{possession === "away" ? "*" : ""}</span>
        <span class="team-name">{awayName}</span>
      </div>
      <div class="q-grid">
        <span class="qh">1</span><span class="qh">2</span><span class="qh">3</span><span class="qh">4</span><span class="qh">T</span>
        <span class="qv">{awayByQuarter[0]}</span>
        <span class="qv">{awayByQuarter[1]}</span>
        <span class="qv">{awayByQuarter[2]}</span>
        <span class="qv">{awayByQuarter[3]}</span>
        <span class="qv total">{awayScore}</span>
      </div>
    </div>

    <div class="panel panel-status">
      <div class="status-inner">
        <div><span class="lbl">TIME</span> {clock}</div>
        <div><span class="lbl">QUARTER</span> {quarter}</div>
        <div><span class="lbl">DOWN</span> {downText}</div>
        <div><span class="lbl">BALL</span> {yardLine}</div>
      </div>
    </div>

    <div class="panel panel-home">
      <div class="team-block">
        <span class="poss-mark" aria-hidden="true">{possession === "home" ? "*" : ""}</span>
        <span class="team-name">{homeName}</span>
      </div>
      <div class="q-grid">
        <span class="qh">1</span><span class="qh">2</span><span class="qh">3</span><span class="qh">4</span><span class="qh">T</span>
        <span class="qv">{homeByQuarter[0]}</span>
        <span class="qv">{homeByQuarter[1]}</span>
        <span class="qv">{homeByQuarter[2]}</span>
        <span class="qv">{homeByQuarter[3]}</span>
        <span class="qv total">{homeScore}</span>
      </div>
    </div>
  </section>
{/if}

<style>
  .score-bug {
    width: min(100%, 26rem);
    display: grid;
    grid-template-columns: 1fr auto;
    font-family: ui-monospace, "Cascadia Code", Consolas, monospace;
    text-transform: uppercase;
    border: 2px solid #111827;
    border-radius: 4px;
    overflow: hidden;
    box-shadow: 0 1px 0 rgba(15, 23, 42, 0.8);
  }

  .teams {
    display: grid;
  }

  .team-row {
    display: grid;
    grid-template-columns: 1.45rem 0.8rem auto 1fr auto;
    gap: 0.35rem;
    align-items: center;
    padding: 0.35rem 0.42rem;
    font-weight: 800;
  }

  .row-tag {
    font-size: 0.52rem;
    font-weight: 800;
    letter-spacing: 0.02em;
    opacity: 0.88;
    color: rgba(255, 255, 255, 0.92);
  }

  .team-logo,
  .team-badge {
    width: 1.4rem;
    height: 1.4rem;
    border-radius: 999px;
    object-fit: cover;
    background: rgba(15, 23, 42, 0.35);
    border: 1px solid rgba(255, 255, 255, 0.2);
  }

  .team-badge {
    display: grid;
    place-items: center;
    font-size: 0.48rem;
    letter-spacing: 0.02em;
  }

  .away-row {
    background: #dc2626;
    color: #fff7ed;
  }

  .home-row {
    background: #ef4444;
    color: #fff7ed;
  }

  .poss-mini {
    color: #fef08a;
    font-size: 0.74rem;
  }

  .team-code {
    font-size: 1rem;
    letter-spacing: 0.04em;
  }

  .team-score {
    font-size: 1.55rem;
    line-height: 1;
  }

  .meta {
    min-width: 7rem;
    background: #1f2937;
    color: #f3f4f6;
    padding: 0.32rem 0.42rem;
    display: grid;
    align-content: center;
    gap: 0.2rem;
    text-align: right;
  }

  .meta-top {
    font-size: 0.78rem;
    font-weight: 700;
    color: #e5e7eb;
  }

  .meta-mid,
  .meta-bottom {
    font-size: 0.68rem;
    font-weight: 700;
    color: #d1d5db;
  }

  .gridiron-board {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
    gap: 0;
    align-items: stretch;
    font-family: ui-monospace, "Cascadia Code", Consolas, monospace;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    border: 3px solid #d4af37;
    border-radius: 4px;
    overflow: hidden;
    box-shadow: 0 2px 0 #111827;
  }

  .panel {
    padding: 0.65rem 0.75rem;
    min-width: 0;
  }

  .panel-away {
    background: #1e3a5f;
    color: #f1f5f9;
    border-right: 2px solid #0f172a;
  }

  .panel-status {
    background: #7f1d1d;
    color: #fef2f2;
    min-width: 11rem;
    text-align: center;
    border-left: 2px solid #450a0a;
    border-right: 2px solid #450a0a;
  }

  .panel-home {
    background: #9a3412;
    color: #fff7ed;
    border-left: 2px solid #431407;
  }

  .team-block {
    display: flex;
    align-items: baseline;
    gap: 0.25rem;
    margin-bottom: 0.35rem;
    font-weight: 800;
    font-size: 0.72rem;
    line-height: 1.2;
  }

  .poss-mark {
    color: #fbbf24;
    font-weight: 900;
    width: 0.65rem;
    flex-shrink: 0;
  }

  .team-name {
    word-break: break-word;
  }

  .q-grid {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 0.15rem 0.25rem;
    font-size: 0.68rem;
    text-align: center;
  }

  .qh {
    color: rgba(255, 255, 255, 0.55);
    font-size: 0.58rem;
  }

  .qv {
    font-weight: 700;
  }

  .total {
    color: #fbbf24;
  }

  .panel-away .total {
    color: #93c5fd;
  }

  .status-inner {
    display: grid;
    gap: 0.2rem;
    font-size: 0.68rem;
    font-weight: 700;
  }

  .lbl {
    display: block;
    font-size: 0.52rem;
    font-weight: 600;
    opacity: 0.78;
    letter-spacing: 0.08em;
  }
</style>
