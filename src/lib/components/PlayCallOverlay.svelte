<script lang="ts">
  import { createEventDispatcher, onDestroy } from "svelte";

  import {
    BASIC_OFFENSE_PLAYBOOK,
    isPlayAllowedByCategory,
    offenseMenuOptions,
    passPlaybook,
    resolveBasicPlaySelection,
    runPlaybook,
    type BasicPassPlay,
    type BasicRunPlay,
    type OffenseMenuOption
  } from "$lib/engine/playbook";
  import type { PlayCategory } from "$lib/engine/types";

  type OverlayMode = "mainOffenseMenu" | "passMenu" | "runMenu" | "ballCarrierMenu";

  type BallCarrierOption = {
    label: string;
    number: number;
    slot: number;
  };

  type SelectEvent = {
    offensePlay: PlayCategory;
    offensePlayName: string;
    offensePlaybook: string;
    rusherSlot?: number;
  };

  export let disabled = false;
  export let inactiveHint: string | null = null;
  export let legalOffensePlays: PlayCategory[] = [];
  export let runningBackOptions: BallCarrierOption[] = [];
  /** Timeouts left for the team on offense (this overlay is offense-only). */
  export let timeoutsLeft = 0;
  export let teamName = "";

  const dispatch = createEventDispatcher<{ select: SelectEvent; showStats: void; timeout: void }>();

  let mode: OverlayMode = "mainOffenseMenu";
  let notice: string | null = null;
  let numericBuffer = "";
  let numericBufferTimer: ReturnType<typeof setTimeout> | null = null;
  let pendingRunPlay: BasicRunPlay | null = null;
  const availabilityNote =
    "Live now: run, pass, punt, field goal, timeouts, scroll-to stats (6), sub-plays, and ball-carrier pick. Other classic BASIC options are not wired into the web version yet.";

  $: if (disabled) {
    notice = null;
  }

  $: mainLeft = offenseMenuOptions.filter((option) => option.column === "left");
  $: mainRight = offenseMenuOptions.filter((option) => option.column === "right");
  $: mainFooter = offenseMenuOptions.filter((option) => option.column === "footer");

  $: runLeft = runPlaybook.filter((play) => play.number <= 8);
  $: runRight = runPlaybook.filter((play) => play.number >= 9);
  $: passLeft = passPlaybook.filter((play) => play.number <= 7);
  $: passRight = passPlaybook.filter((play) => play.number >= 8);
  $: carrierLeft = runningBackOptions.filter((option) => option.number <= 4);
  $: carrierRight = runningBackOptions.filter((option) => option.number >= 5);

  function setMode(next: OverlayMode) {
    clearNumericBuffer();
    mode = next;
    notice = null;
    if (next === "mainOffenseMenu") {
      pendingRunPlay = null;
    }
  }

  function clearNumericBuffer() {
    if (numericBufferTimer) {
      clearTimeout(numericBufferTimer);
      numericBufferTimer = null;
    }
    numericBuffer = "";
  }

  function optionIsEnabled(option: OffenseMenuOption): boolean {
    if (disabled) {
      return false;
    }
    if (option.action === "placeholder") {
      return false;
    }
    if (option.action === "openRunMenu") {
      return legalOffensePlays.includes("run");
    }
    if (option.action === "openPassMenu") {
      return legalOffensePlays.includes("pass");
    }
    if (option.action === "selectPlay" && option.playId) {
      return isPlayAllowedByCategory(option.playId, legalOffensePlays);
    }
    if (option.action === "callTimeout") {
      return timeoutsLeft > 0;
    }
    if (option.action === "showGameStats") {
      return true;
    }
    return true;
  }

  function chooseMainOption(option: OffenseMenuOption) {
    if (!optionIsEnabled(option)) {
      return;
    }
    if (option.action === "openRunMenu") {
      setMode("runMenu");
      return;
    }
    if (option.action === "openPassMenu") {
      setMode("passMenu");
      return;
    }
    if (option.action === "selectPlay" && option.playId) {
      dispatch("select", resolveBasicPlaySelection(option.playId));
      setMode("mainOffenseMenu");
      return;
    }
    if (option.action === "callTimeout") {
      if (timeoutsLeft <= 0) {
        notice = "No timeouts left this half.";
        return;
      }
      dispatch("timeout");
      notice = null;
      return;
    }
    if (option.action === "showGameStats") {
      dispatch("showStats");
      notice = null;
      return;
    }
    notice = `${option.label} is not available in the web version yet.`;
  }

  function chooseRunPlay(play: BasicRunPlay) {
    if (disabled || !legalOffensePlays.includes("run")) {
      return;
    }
    pendingRunPlay = play;
    setMode("ballCarrierMenu");
  }

  function choosePassPlay(play: BasicPassPlay) {
    if (disabled || !legalOffensePlays.includes("pass")) {
      return;
    }
    dispatch("select", resolveBasicPlaySelection(play.id));
    setMode("mainOffenseMenu");
  }

  function chooseBallCarrier(slot?: number) {
    if (disabled || !pendingRunPlay) {
      return;
    }
    dispatch("select", {
      ...resolveBasicPlaySelection(pendingRunPlay.id),
      rusherSlot: slot
    });
    setMode("mainOffenseMenu");
  }

  function evaluateNumericBuffer() {
    if (mode !== "runMenu" && mode !== "passMenu" && mode !== "ballCarrierMenu") {
      clearNumericBuffer();
      return;
    }

    const plays =
      mode === "runMenu" ? runPlaybook : mode === "passMenu" ? passPlaybook : runningBackOptions;
    const value = Number(numericBuffer);
    if (!Number.isFinite(value) || value < 0) {
      clearNumericBuffer();
      return;
    }

    if (mode === "ballCarrierMenu" && value === 0) {
      chooseBallCarrier();
      clearNumericBuffer();
      return;
    }

    const exact = plays.find((p) => p.number === value);
    const hasLongerCandidate = plays.some(
      (p) => String(p.number).startsWith(numericBuffer) && String(p.number).length > numericBuffer.length
    );

    if (exact && !hasLongerCandidate) {
      if (mode === "runMenu") {
        chooseRunPlay(exact as BasicRunPlay);
      } else if (mode === "passMenu") {
        choosePassPlay(exact as BasicPassPlay);
      } else {
        chooseBallCarrier((exact as BallCarrierOption).slot);
      }
      clearNumericBuffer();
      return;
    }

    if (exact && hasLongerCandidate) {
      if (numericBufferTimer) {
        clearTimeout(numericBufferTimer);
      }
      const expectedMode = mode;
      numericBufferTimer = setTimeout(() => {
        if (mode === expectedMode) {
          if (mode === "runMenu") {
            chooseRunPlay(exact as BasicRunPlay);
          } else if (mode === "passMenu") {
            choosePassPlay(exact as BasicPassPlay);
          } else {
            chooseBallCarrier((exact as BallCarrierOption).slot);
          }
        }
        clearNumericBuffer();
      }, 450);
      return;
    }

    if (!exact && hasLongerCandidate) {
      if (numericBufferTimer) {
        clearTimeout(numericBufferTimer);
      }
      numericBufferTimer = setTimeout(() => {
        clearNumericBuffer();
      }, 650);
      return;
    }

    notice = `No play #${numericBuffer} in this menu.`;
    clearNumericBuffer();
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.defaultPrevented || disabled || event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }

    const key = event.key;
    const keyUpper = key.toUpperCase();

    if (mode === "mainOffenseMenu") {
      const option = offenseMenuOptions.find((o) => o.hotkey === keyUpper);
      if (option) {
        event.preventDefault();
        if (!optionIsEnabled(option)) {
          if (option.action === "placeholder") {
            notice = `${option.label} is not available in the web version yet.`;
          } else if (option.action === "callTimeout") {
            notice = "No timeouts left this half.";
          }
          return;
        }
        chooseMainOption(option);
      }
      return;
    }

    if (key === "Escape") {
      event.preventDefault();
      if (mode === "ballCarrierMenu") {
        setMode("runMenu");
      } else {
        setMode("mainOffenseMenu");
      }
      return;
    }

    if (!/^\d$/.test(key)) {
      return;
    }

    event.preventDefault();
    numericBuffer = `${numericBuffer}${key}`.replace(/^0+(?=\d)/, "");
    evaluateNumericBuffer();
  }

  onDestroy(() => {
    clearNumericBuffer();
  });
</script>

<svelte:window on:keydown={handleKeyDown} />

<section class="overlay-wrap" aria-label="Play call selector">
  <div class="red-box">
    {#if mode === "mainOffenseMenu"}
      <h3>SELECT OFFENSE {teamName}</h3>
      <div class="menu-grid">
        <div class="menu-col">
          {#each mainLeft as option}
            <button
              class:menu-placeholder={option.action === "placeholder"}
              class="menu-line"
              type="button"
              disabled={!optionIsEnabled(option)}
              on:click={() => chooseMainOption(option)}
            >
              <span class="hotkey">{option.hotkey}</span>
              <span class="label">{option.label}</span>
            </button>
          {/each}
        </div>
        <div class="menu-col">
          {#each mainRight as option}
            <button
              class:menu-placeholder={option.action === "placeholder"}
              class="menu-line"
              type="button"
              disabled={!optionIsEnabled(option)}
              on:click={() => chooseMainOption(option)}
            >
              <span class="hotkey">{option.hotkey}</span>
              <span class="label">{option.label}</span>
            </button>
          {/each}
        </div>
      </div>
      <div class="footer-row">
        {#each mainFooter as option}
          <button
            class:menu-placeholder={option.action === "placeholder"}
            class="menu-line footer-line"
            type="button"
            disabled={!optionIsEnabled(option)}
            on:click={() => chooseMainOption(option)}
          >
            <span class="hotkey">{option.hotkey}</span>
            <span class="label">{option.label}</span>
          </button>
        {/each}
      </div>
      <p class="prompt">SELECT OPTION ?</p>
    {:else if mode === "runMenu"}
      <h3>SELECT RUNNING PLAY {teamName}</h3>
      <div class="menu-grid">
        <div class="menu-col">
          {#each runLeft as play}
            <button class="menu-line" type="button" disabled={disabled || !legalOffensePlays.includes("run")} on:click={() => chooseRunPlay(play)}>
              <span class="hotkey">{play.number}</span>
              <span class="label">{play.label}</span>
            </button>
          {/each}
        </div>
        <div class="menu-col">
          {#each runRight as play}
            <button class="menu-line" type="button" disabled={disabled || !legalOffensePlays.includes("run")} on:click={() => chooseRunPlay(play)}>
              <span class="hotkey">{play.number}</span>
              <span class="label">{play.label}</span>
            </button>
          {/each}
        </div>
      </div>
      <div class="controls-row">
        <button class="small-btn" type="button" on:click={() => setMode("mainOffenseMenu")}>Back</button>
      </div>
      <p class="prompt">SELECT PLAY ?</p>
    {:else if mode === "passMenu"}
      <h3>SELECT PASS PLAY {teamName}</h3>
      <div class="menu-grid">
        <div class="menu-col">
          {#each passLeft as play}
            <button class="menu-line" type="button" disabled={disabled || !legalOffensePlays.includes("pass")} on:click={() => choosePassPlay(play)}>
              <span class="hotkey">{play.number}</span>
              <span class="label">{play.label}</span>
            </button>
          {/each}
        </div>
        <div class="menu-col">
          {#each passRight as play}
            <button class="menu-line" type="button" disabled={disabled || !legalOffensePlays.includes("pass")} on:click={() => choosePassPlay(play)}>
              <span class="hotkey">{play.number}</span>
              <span class="label">{play.label}</span>
            </button>
          {/each}
        </div>
      </div>
      <div class="controls-row">
        <button class="small-btn" type="button" on:click={() => setMode("mainOffenseMenu")}>Back</button>
      </div>
      <p class="prompt">SELECT PLAY ?</p>
    {:else}
      <h3>SELECT BALL CARRIER {teamName}</h3>
      <div class="menu-grid">
        <div class="menu-col">
          <button class="menu-line" type="button" disabled={disabled} on:click={() => chooseBallCarrier()}>
            <span class="hotkey">0</span>
            <span class="label">AUTO / COMPUTER SELECT</span>
          </button>
          {#each carrierLeft as runner}
            <button class="menu-line" type="button" disabled={disabled} on:click={() => chooseBallCarrier(runner.slot)}>
              <span class="hotkey">{runner.number}</span>
              <span class="label">{runner.label}</span>
            </button>
          {/each}
        </div>
        <div class="menu-col">
          {#each carrierRight as runner}
            <button class="menu-line" type="button" disabled={disabled} on:click={() => chooseBallCarrier(runner.slot)}>
              <span class="hotkey">{runner.number}</span>
              <span class="label">{runner.label}</span>
            </button>
          {/each}
        </div>
      </div>
      <div class="controls-row">
        <button class="small-btn" type="button" on:click={() => setMode("runMenu")}>Back</button>
      </div>
      <p class="prompt">SELECT BALL CARRIER ?</p>
    {/if}

    <div class="status-row">
      <p class="playbook">{BASIC_OFFENSE_PLAYBOOK}</p>
      <p class="hint">{availabilityNote}</p>
      {#if inactiveHint}
        <p class="hint">{inactiveHint}</p>
      {/if}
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
    width: min(100%, 54rem);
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
    gap: 0.5rem 1rem;
  }

  .menu-col {
    display: grid;
    gap: 0.3rem;
  }

  .menu-line {
    display: flex;
    gap: 0.5rem;
    align-items: baseline;
    justify-content: flex-start;
    width: 100%;
    padding: 0.2rem 0.26rem;
    border: 1px solid transparent;
    background: transparent;
    color: inherit;
    font: inherit;
    font-size: clamp(0.8rem, 1.2vw, 0.94rem);
    text-align: left;
  }

  .menu-line:hover:not(:disabled),
  .menu-line:focus-visible:not(:disabled) {
    border-color: #fde68a;
    outline: none;
  }

  .menu-line:disabled {
    color: #fca5a5;
    opacity: 0.62;
    cursor: not-allowed;
  }

  .menu-placeholder {
    opacity: 0.45;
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
    margin-top: 0.35rem;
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
      width: 100%;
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
