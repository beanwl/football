<script lang="ts">
  import type { PossessionTeam } from "$lib/engine/types";

  export let animationToken: string | number = "idle";
  export let awayArtUrl: string | null = null;
  export let awayLabel = "Away";
  export let bigPlayLabel: string | null = null;
  /** Field position 1-99; offense drives toward 100. */
  export let fieldPosition: number;
  export let homeArtUrl: string | null = null;
  export let homeLabel = "Home";
  export let possession: PossessionTeam;
  export let previousFieldPosition: number | null = null;
  export let showFirstDownSignal = false;
  export let yardLineText: string;

  const viewW = 900;
  const viewH = 220;
  const pad = 14;
  const ezW = 52;
  const fieldX0 = pad + ezW;
  const fieldW = viewW - 2 * pad - 2 * ezW;
  const fieldY = 50;
  const fieldH = viewH - 70;

  $: fp = Math.min(99, Math.max(1, fieldPosition));
  $: previousFp = Math.min(99, Math.max(1, previousFieldPosition ?? fieldPosition));
  $: ballX = fieldX0 + (fp / 100) * fieldW;
  $: previousBallX = fieldX0 + (previousFp / 100) * fieldW;
  $: ballPct = `${(ballX / viewW) * 100}%`;
  $: previousBallPct = `${(previousBallX / viewW) * 100}%`;
  $: ballTopPct = `${((fieldY + fieldH * 0.5) / viewH) * 100}%`;
  $: showAwayLabel = !awayArtUrl;
  $: showHomeLabel = !homeArtUrl;
</script>

<div class="gridiron-wrap">
  <div class="conditions">
    <span>WIND: NONE</span>
    <span>WEATHER: GOOD</span>
  </div>

  <div class="field-stage">
    <svg
      class="field-svg"
      viewBox="0 0 {viewW} {viewH}"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Football field"
    >
      <rect x={pad} y={fieldY} width={ezW} height={fieldH} class="endzone endzone-left" rx="2" />
      {#if awayArtUrl}
        <image
          href={awayArtUrl}
          x={pad + 8}
          y={fieldY + 20}
          width={ezW - 16}
          height={fieldH - 40}
          preserveAspectRatio="xMidYMid meet"
          opacity="0.82"
        />
      {/if}
      <rect x={fieldX0} y={fieldY} width={fieldW} height={fieldH} class="turf" rx="2" />
      <rect
        x={fieldX0 + fieldW}
        y={fieldY}
        width={ezW}
        height={fieldH}
        class="endzone endzone-right"
        rx="2"
      />
      {#if homeArtUrl}
        <image
          href={homeArtUrl}
          x={fieldX0 + fieldW + 8}
          y={fieldY + 20}
          width={ezW - 16}
          height={fieldH - 40}
          preserveAspectRatio="xMidYMid meet"
          opacity="0.82"
        />
      {/if}

      {#if showAwayLabel}
        <text
          x={pad + ezW / 2}
          y={fieldY + fieldH / 2}
          class="endzone-label"
          transform={`rotate(-90 ${pad + ezW / 2} ${fieldY + fieldH / 2})`}
        >
          {awayLabel}
        </text>
      {/if}
      {#if showHomeLabel}
        <text
          x={fieldX0 + fieldW + ezW / 2}
          y={fieldY + fieldH / 2}
          class="endzone-label"
          transform={`rotate(90 ${fieldX0 + fieldW + ezW / 2} ${fieldY + fieldH / 2})`}
        >
          {homeLabel}
        </text>
      {/if}

      {#each [10, 20, 30, 40, 50] as yd (yd)}
        {@const xL = fieldX0 + (yd / 100) * fieldW}
        {@const xR = fieldX0 + ((100 - yd) / 100) * fieldW}
        <line x1={xL} y1={fieldY} x2={xL} y2={fieldY + fieldH} class="yard-line" />
        {#if yd < 50}
          <line x1={xR} y1={fieldY} x2={xR} y2={fieldY + fieldH} class="yard-line" />
        {/if}
        <text x={xL} y={fieldY - 8} class="yard-num">{yd}</text>
        {#if yd < 50}
          <text x={xR} y={fieldY - 8} class="yard-num">{yd}</text>
        {/if}
      {/each}

      {#each Array(20) as _, hi (hi)}
        {@const hx = fieldX0 + ((hi + 0.5) / 20) * fieldW}
        <line x1={hx} y1={fieldY + fieldH * 0.35} x2={hx} y2={fieldY + fieldH * 0.42} class="hash" />
        <line x1={hx} y1={fieldY + fieldH * 0.58} x2={hx} y2={fieldY + fieldH * 0.65} class="hash" />
      {/each}
    </svg>

    <div
      class="ball-token"
      style={`left:${ballPct}; top:${ballTopPct};`}
      aria-label={`${yardLineText} - ${possession} ball`}
      role="img"
    >
      <svg class="ball-icon" viewBox="0 0 160 100">
        <g transform="rotate(-18 80 50)">
          <path
            class="ball-fill"
            d="M20 54 C26 22, 59 8, 98 8 C126 9, 147 22, 152 43 C148 73, 115 91, 74 93 C42 94, 22 82, 20 54 Z"
          />
          <path class="ball-highlight" d="M32 33 C50 17, 70 12, 90 12" />
          <path class="ball-seam" d="M34 64 C49 45, 62 36, 83 28" />
          <path class="ball-seam" d="M48 71 C61 53, 75 43, 95 35" />
          <path class="ball-stripe" d="M24 61 L42 86 L52 80 L33 55 Z" />
          <path class="ball-stripe" d="M110 17 L135 34 L128 42 L103 24 Z" />
          <path class="ball-lace" d="M58 27 L70 38" />
          <path class="ball-lace" d="M48 33 L61 45" />
          <path class="ball-lace" d="M39 40 L52 51" />
          <path class="ball-lace" d="M31 47 L45 59" />
          <path class="ball-lace" d="M23 56 L36 67" />
          <path class="ball-outline" d="M20 54 C26 22, 59 8, 98 8 C126 9, 147 22, 152 43 C148 73, 115 91, 74 93 C42 94, 22 82, 20 54 Z" />
        </g>
      </svg>
    </div>

    {#key animationToken}
      {#if bigPlayLabel || showFirstDownSignal}
        <div class="effect-layer">
          {#if bigPlayLabel}
            <div class="flight-football" style={`--from:${previousBallPct}; --to:${ballPct};`} aria-hidden="true">
              <svg class="ball-icon" viewBox="0 0 160 100">
                <g transform="rotate(-18 80 50)">
                  <path
                    class="ball-fill"
                    d="M20 54 C26 22, 59 8, 98 8 C126 9, 147 22, 152 43 C148 73, 115 91, 74 93 C42 94, 22 82, 20 54 Z"
                  />
                  <path class="ball-highlight" d="M32 33 C50 17, 70 12, 90 12" />
                  <path class="ball-seam" d="M34 64 C49 45, 62 36, 83 28" />
                  <path class="ball-seam" d="M48 71 C61 53, 75 43, 95 35" />
                  <path class="ball-stripe" d="M24 61 L42 86 L52 80 L33 55 Z" />
                  <path class="ball-stripe" d="M110 17 L135 34 L128 42 L103 24 Z" />
                  <path class="ball-lace" d="M58 27 L70 38" />
                  <path class="ball-lace" d="M48 33 L61 45" />
                  <path class="ball-lace" d="M39 40 L52 51" />
                  <path class="ball-lace" d="M31 47 L45 59" />
                  <path class="ball-lace" d="M23 56 L36 67" />
                  <path class="ball-outline" d="M20 54 C26 22, 59 8, 98 8 C126 9, 147 22, 152 43 C148 73, 115 91, 74 93 C42 94, 22 82, 20 54 Z" />
                </g>
              </svg>
            </div>
            <div class="effect-banner big-play-banner">{bigPlayLabel}</div>
          {/if}

          {#if showFirstDownSignal}
            <svg class="ref-signal" style={`left:${ballPct};`} viewBox="0 0 92 186" aria-hidden="true">
              <circle cx="25" cy="16" r="11" class="ref-solid" />
              <path class="ref-solid" d="M17 30 L34 27 L43 37 L34 47 L18 42 Z" />
              <path class="ref-solid" d="M26 42 C18 55, 16 71, 23 85 L21 122 L31 176 L45 176 L43 129 L51 93 L58 142 L71 142 L66 88 C73 76, 82 68, 89 64 L87 52 C76 54, 66 58, 55 63 L51 53 L39 40 Z" />
              <path class="ref-solid" d="M22 56 L7 34 L13 30 L28 49 Z" />
              <path class="ref-solid" d="M57 62 C71 56, 82 53, 90 55 L90 66 C79 66, 69 68, 58 73 Z" />
              <path class="ref-shadow" d="M24 88 L20 122 L30 176" />
              <path class="ref-shadow" d="M51 93 L58 142 L66 142" />
            </svg>
            <div class="effect-banner first-down-banner">FIRST DOWN</div>
          {/if}
        </div>
      {/if}
    {/key}
  </div>

  <p class="yard-caption">BALL ON {yardLineText.replace(/_/g, " ")}</p>
</div>

<style>
  .gridiron-wrap {
    display: grid;
    gap: 0.35rem;
    font-family: ui-monospace, "Cascadia Code", Consolas, monospace;
  }

  .conditions {
    display: flex;
    gap: 1.5rem;
    justify-content: center;
    font-size: 0.7rem;
    letter-spacing: 0.06em;
    color: #c8e6c9;
    text-transform: uppercase;
  }

  .field-stage {
    position: relative;
  }

  .field-svg {
    width: 100%;
    max-width: 66rem;
    height: auto;
    display: block;
    margin: 0 auto;
    background: #0a1a10;
    border: 3px solid #d4af37;
    border-radius: 4px;
    box-sizing: border-box;
  }

  .turf {
    fill: #2d7a3e;
    stroke: #1a472a;
    stroke-width: 2;
  }

  .endzone {
    fill: #6b7280;
    stroke: #374151;
    stroke-width: 1.5;
  }

  .endzone-label {
    fill: rgba(255, 255, 255, 0.82);
    font-size: 12px;
    font-weight: 700;
    text-anchor: middle;
    letter-spacing: 0.08em;
    font-family: inherit;
    text-transform: uppercase;
  }

  .yard-line {
    stroke: rgba(255, 255, 255, 0.88);
    stroke-width: 1.2;
  }

  .yard-num {
    fill: #f8fafc;
    font-size: 13px;
    font-weight: 700;
    text-anchor: middle;
    font-family: inherit;
  }

  .hash {
    stroke: rgba(255, 255, 255, 0.35);
    stroke-width: 0.8;
  }

  .ball-token {
    position: absolute;
    left: 0;
    top: 0;
    width: clamp(1.9rem, 2.6vw, 2.6rem);
    transform: translate(-50%, -50%);
    transition:
      left 0.55s cubic-bezier(0.22, 1, 0.36, 1),
      top 0.55s cubic-bezier(0.22, 1, 0.36, 1);
    filter: drop-shadow(0 2px 3px rgba(15, 23, 42, 0.45));
    pointer-events: none;
    z-index: 2;
  }

  .ball-icon {
    display: block;
    width: 100%;
    height: auto;
    overflow: visible;
  }

  .ball-fill {
    fill: #9c3c09;
  }

  .ball-outline {
    fill: none;
    stroke: #5d2408;
    stroke-width: 4.2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .ball-highlight {
    fill: none;
    stroke: rgba(255, 255, 255, 0.3);
    stroke-width: 3;
    stroke-linecap: round;
  }

  .ball-seam {
    fill: none;
    stroke: rgba(73, 24, 5, 0.75);
    stroke-width: 2.2;
    stroke-linecap: round;
  }

  .ball-stripe {
    fill: #fffaf5;
  }

  .ball-lace {
    fill: none;
    stroke: #fffaf5;
    stroke-width: 4.5;
    stroke-linecap: round;
  }

  .effect-layer {
    position: absolute;
    inset: 0;
    pointer-events: none;
    overflow: hidden;
  }

  .effect-banner {
    position: absolute;
    left: 50%;
    top: 0.8rem;
    transform: translateX(-50%);
    padding: 0.35rem 0.7rem;
    border-radius: 999px;
    font-size: 0.76rem;
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    box-shadow: 0 8px 20px rgba(15, 23, 42, 0.28);
    animation: banner-pop 950ms ease;
  }

  .big-play-banner {
    background: rgba(249, 115, 22, 0.92);
    color: #fff7ed;
    border: 1px solid rgba(254, 240, 138, 0.65);
  }

  .first-down-banner {
    background: rgba(30, 64, 175, 0.92);
    color: #eff6ff;
    border: 1px solid rgba(191, 219, 254, 0.7);
    top: 2.9rem;
  }

  .flight-football {
    position: absolute;
    left: var(--from);
    top: 52%;
    width: clamp(2rem, 2.7vw, 2.8rem);
    box-shadow:
      0 0 18px rgba(250, 204, 21, 0.45);
    transform: translate(-50%, -50%) rotate(-28deg);
    animation: football-fly 1150ms cubic-bezier(0.17, 0.84, 0.44, 1);
  }

  .ref-signal {
    position: absolute;
    bottom: 0.6rem;
    width: 4.4rem;
    height: auto;
    transform: translateX(-50%);
    filter: drop-shadow(0 8px 18px rgba(15, 23, 42, 0.45));
    animation: ref-pop 1050ms ease;
  }

  .ref-solid {
    fill: #0f0f10;
  }

  .ref-shadow {
    fill: none;
    stroke: rgba(255, 255, 255, 0.12);
    stroke-width: 3.2;
    stroke-linecap: round;
  }

  .yard-caption {
    margin: 0;
    text-align: center;
    font-size: 0.75rem;
    letter-spacing: 0.05em;
    color: #fde68a;
    text-transform: uppercase;
  }

  @keyframes banner-pop {
    0% {
      opacity: 0;
      transform: translateX(-50%) translateY(-10px) scale(0.86);
    }

    18% {
      opacity: 1;
      transform: translateX(-50%) translateY(0) scale(1);
    }

    100% {
      opacity: 1;
      transform: translateX(-50%) translateY(0) scale(1);
    }
  }

  @keyframes football-fly {
    0% {
      left: var(--from);
      top: 58%;
      opacity: 0;
      transform: translate(-50%, -50%) scale(0.74) rotate(-38deg);
    }

    14% {
      opacity: 1;
    }

    55% {
      left: calc((var(--from) + var(--to)) / 2);
      top: 28%;
      transform: translate(-50%, -50%) scale(1.08) rotate(160deg);
    }

    100% {
      left: var(--to);
      top: 50%;
      opacity: 0;
      transform: translate(-50%, -50%) scale(0.9) rotate(330deg);
    }
  }

  @keyframes ref-pop {
    0% {
      opacity: 0;
      transform: translateX(-50%) translateY(18px) scale(0.72);
    }

    18% {
      opacity: 1;
      transform: translateX(-50%) translateY(0) scale(1);
    }

    42% {
      transform: translateX(-50%) translateY(-3px) scale(1.04);
    }

    100% {
      opacity: 1;
      transform: translateX(-50%) translateY(0) scale(1);
    }
  }
</style>
