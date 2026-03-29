<script lang="ts">
  import { createEventDispatcher } from "svelte";

  import {
    BASIC_DEFENSE_PLAYBOOK,
    DEFENSIVE_FRONT_MENU,
    PASS_COVERAGE_MENU,
    type DefenseFrontId,
    type PassCoverageId
  } from "$lib/engine/defensePlaybook";

  type OverlayMode = "frontMenu" | "coverageMenu";

  type SelectEvent = {
    defenseFront: DefenseFrontId;
    passCoverage: PassCoverageId;
  };

  export let disabled = false;
  export let goalLineEnabled = false;
  /** Timeouts left for the defending team (this overlay is defense-only). */
  export let timeoutsLeft = 0;
  export let teamName = "";

  const dispatch = createEventDispatcher<{ select: SelectEvent; timeout: void }>();

  let mode: OverlayMode = "frontMenu";
  let notice: string | null = null;
  let selectedFront: DefenseFrontId | null = null;

  $: frontLeft = DEFENSIVE_FRONT_MENU.filter((row) => ["0", "1", "2", "3", "4"].includes(row.hotkey));
  $: frontRight = DEFENSIVE_FRONT_MENU.filter((row) => ["5", "6", "7", "8", "9"].includes(row.hotkey));
  $: coverageLeft = PASS_COVERAGE_MENU.filter((row) => ["0", "1", "2", "3", "4"].includes(row.hotkey));
  $: coverageRight = PASS_COVERAGE_MENU.filter((row) => !["0", "1", "2", "3", "4"].includes(row.hotkey));

  function resetToFront() {
    mode = "frontMenu";
    selectedFront = null;
  }

  function chooseFront(front: DefenseFrontId) {
    if (disabled) {
      return;
    }
    if (front === "goalLine" && !goalLineEnabled) {
      notice = "Goal line is available only inside the 5.";
      return;
    }
    selectedFront = front;
    mode = "coverageMenu";
    notice = null;
  }

  function chooseCoverage(coverage: PassCoverageId) {
    if (disabled || !selectedFront) {
      return;
    }
    dispatch("select", { defenseFront: selectedFront, passCoverage: coverage });
    resetToFront();
  }

  function requestTimeout() {
    if (disabled) {
      return;
    }
    if (timeoutsLeft <= 0) {
      notice = "No timeouts left this half.";
      return;
    }
    notice = null;
    dispatch("timeout");
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.defaultPrevented || disabled || event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }

    const key = event.key.toUpperCase();
    if (mode === "frontMenu") {
      if (key === "T") {
        event.preventDefault();
        requestTimeout();
        return;
      }
      const row = DEFENSIVE_FRONT_MENU.find((entry) => entry.hotkey === key);
      if (row) {
        event.preventDefault();
        chooseFront(row.id);
      }
      return;
    }

    if (key === "ESCAPE") {
      event.preventDefault();
      resetToFront();
      notice = null;
      return;
    }

    const coverage = PASS_COVERAGE_MENU.find((entry) => entry.hotkey === key);
    if (coverage) {
      event.preventDefault();
      chooseCoverage(coverage.id);
    }
  }
</script>

<svelte:window on:keydown={handleKeyDown} />

<section class="overlay-wrap" aria-label="Defense call selector">
  <div class="red-box">
    {#if mode === "frontMenu"}
      <h3>SELECT DEFENSIVE LINE PLAY {teamName}</h3>
      <div class="menu-grid">
        <div class="menu-col">
          {#each frontLeft as row}
            <button class="menu-line" type="button" disabled={disabled} on:click={() => chooseFront(row.id)}>
              <span class="hotkey">{row.hotkey}</span>
              <span class="label">{row.label}</span>
            </button>
          {/each}
        </div>
        <div class="menu-col">
          {#each frontRight as row}
            <button class="menu-line" type="button" disabled={disabled} on:click={() => chooseFront(row.id)}>
              <span class="hotkey">{row.hotkey}</span>
              <span class="label">{row.label}</span>
            </button>
          {/each}
        </div>
      </div>
      <div class="footer-row">
        <button class="menu-line footer-line" type="button" disabled={disabled || !goalLineEnabled} on:click={() => chooseFront("goalLine")}>
          <span class="hotkey">G</span>
          <span class="label">GOAL LINE (5 YL AND IN)</span>
        </button>
        <button
          class="menu-line footer-line"
          type="button"
          disabled={disabled || timeoutsLeft <= 0}
          on:click={requestTimeout}
        >
          <span class="hotkey">T</span>
          <span class="label">CALL TIMEOUT</span>
        </button>
      </div>
      <p class="prompt">SELECT OPTION ?</p>
    {:else}
      <h3>SELECT PASS COVERAGE {teamName}</h3>
      <div class="menu-grid">
        <div class="menu-col">
          {#each coverageLeft as row}
            <button class="menu-line" type="button" disabled={disabled} on:click={() => chooseCoverage(row.id)}>
              <span class="hotkey">{row.hotkey}</span>
              <span class="label">{row.label}</span>
            </button>
          {/each}
        </div>
        <div class="menu-col">
          {#each coverageRight as row}
            <button class="menu-line" type="button" disabled={disabled} on:click={() => chooseCoverage(row.id)}>
              <span class="hotkey">{row.hotkey}</span>
              <span class="label">{row.label}</span>
            </button>
          {/each}
        </div>
      </div>
      <div class="controls-row">
        <button class="small-btn" type="button" on:click={resetToFront}>Back</button>
      </div>
      <p class="prompt">SELECT COVERAGE ?</p>
    {/if}

    <div class="status-row">
      <p class="playbook">{BASIC_DEFENSE_PLAYBOOK}</p>
      {#if notice}
        <p class="hint">{notice}</p>
      {/if}
    </div>
  </div>
</section>

<style>
  .overlay-wrap {
    display: grid;
    place-items: center;
    margin: 0;
  }

  .red-box {
    width: min(100%, 56rem);
    background: #9a1010;
    border: 3px solid #f8fafc;
    box-shadow:
      inset 0 0 0 2px #f8fafc,
      0 0 0 3px rgba(15, 23, 42, 0.65);
    color: #fff7ed;
    font-family: ui-monospace, "Cascadia Code", Consolas, monospace;
    padding: 0.85rem 0.9rem 0.65rem;
    text-transform: uppercase;
    letter-spacing: 0.03em;
  }

  h3 {
    margin: 0 0 0.5rem;
    text-align: center;
    font-size: 1rem;
  }

  .menu-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.35rem 0.9rem;
  }

  .menu-col {
    display: grid;
    gap: 0.28rem;
  }

  .menu-line {
    display: flex;
    gap: 0.5rem;
    align-items: baseline;
    width: 100%;
    padding: 0.2rem 0.26rem;
    border: 1px solid transparent;
    background: transparent;
    color: inherit;
    font: inherit;
    font-size: clamp(0.82rem, 1.15vw, 0.94rem);
    text-align: left;
  }

  .menu-line:hover:not(:disabled),
  .menu-line:focus-visible:not(:disabled) {
    border-color: #fde68a;
    outline: none;
  }

  .menu-line:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .hotkey {
    min-width: 1.2rem;
    font-weight: 700;
    color: #fde047;
  }

  .label {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .footer-row {
    margin-top: 0.4rem;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.65rem;
  }

  .footer-line {
    justify-content: center;
    border-color: rgba(250, 204, 21, 0.25);
  }

  .controls-row {
    margin-top: 0.4rem;
    display: flex;
    justify-content: center;
  }

  .small-btn {
    background: #7f1d1d;
    color: #fff7ed;
    border: 1px solid #fed7aa;
    border-radius: 3px;
    padding: 0.25rem 0.6rem;
    font: inherit;
    text-transform: uppercase;
  }

  .prompt {
    margin: 0.45rem 0 0;
    text-align: center;
    font-size: 0.95rem;
    color: #fef9c3;
    letter-spacing: 0.08em;
  }

  .status-row {
    margin-top: 0.45rem;
    border-top: 1px solid rgba(254, 215, 170, 0.35);
    padding-top: 0.35rem;
    text-align: center;
    text-transform: none;
  }

  .playbook {
    margin: 0;
    color: #ffedd5;
    font-size: 0.76rem;
  }

  .hint {
    margin: 0.25rem 0 0;
    color: #fde68a;
    font-size: 0.76rem;
  }

  @media (max-width: 880px) {
    .red-box {
      padding: 0.75rem 0.7rem 0.55rem;
    }

    .menu-grid,
    .footer-row {
      grid-template-columns: 1fr;
    }

    h3 {
      font-size: 0.9rem;
    }
  }
</style>
