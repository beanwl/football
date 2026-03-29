<script lang="ts">
  import { browser } from "$app/environment";
  import { onDestroy, onMount } from "svelte";
  import { get } from "svelte/store";

  import { page } from "$app/stores";
  import DefenseCallOverlay from "$lib/components/DefenseCallOverlay.svelte";
  import GridironField from "$lib/components/GridironField.svelte";
  import PlayCallOverlay from "$lib/components/PlayCallOverlay.svelte";
  import Scoreboard from "$lib/components/Scoreboard.svelte";
  import { demoTeams } from "$lib/demo/teams";
  import {
    BASIC_DEFENSE_PLAYBOOK,
    callTeamTimeout,
    createGame,
    formatDownDistance,
    getLegalOffensePlays,
    isHumanDefense,
    isHumanOffense,
    playCategoryLabel,
    simulateGame,
    simulateRemainingGame,
    simulatePlay,
    WEB_SCRIMMAGE_PLAYBOOK
  } from "$lib/engine";
  import { SeededRng } from "$lib/engine/rng";
  import { primaryQuarterbackName } from "$lib/engine/rosterPick";
  import type { DefenseFrontId, PassCoverageId } from "$lib/engine";
  import type { GameLogEntry, GameLogState, GameSnapshot, PlayCategory } from "$lib/engine/types";
  import type { CanonicalTeam } from "$lib/schema/team.schema";
  import { applySeasonLoad } from "$lib/teams/applySeasonLoad";
  import { loadTeamArt } from "$lib/teams/teamArt";
  import { resolveSeasonFromBrowser } from "$lib/teams/rosterPreferences";

  const [defaultHome, defaultAway] = demoTeams;

  const LS_COL_LEFT = "lhg-game-col-left";
  const LS_COL_RIGHT = "lhg-game-col-right";
  const LEFT_COL_MIN = 220;
  const LEFT_COL_MAX = 560;
  const RIGHT_COL_MIN = 220;
  const RIGHT_COL_MAX = 640;
  const LEFT_COL_DEFAULT = 320;
  const RIGHT_COL_DEFAULT = 360;

  function clampLayout(n: number, lo: number, hi: number): number {
    return Math.min(hi, Math.max(lo, n));
  }

  let leftColPx = LEFT_COL_DEFAULT;
  let rightColPx = RIGHT_COL_DEFAULT;
  let resizeMode: "left" | "right" | null = null;
  let resizeStartX = 0;
  let resizeStartLeft = 0;
  let resizeStartRight = 0;

  function persistLayoutWidths() {
    if (!browser) {
      return;
    }
    try {
      localStorage.setItem(LS_COL_LEFT, String(leftColPx));
      localStorage.setItem(LS_COL_RIGHT, String(rightColPx));
    } catch {
      /* ignore quota / private mode */
    }
  }

  function onLeftResizeDown(event: MouseEvent) {
    event.preventDefault();
    resizeMode = "left";
    resizeStartX = event.clientX;
    resizeStartLeft = leftColPx;
    window.addEventListener("mousemove", onResizeMove);
    window.addEventListener("mouseup", onResizeUp);
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
  }

  function onRightResizeDown(event: MouseEvent) {
    event.preventDefault();
    resizeMode = "right";
    resizeStartX = event.clientX;
    resizeStartRight = rightColPx;
    window.addEventListener("mousemove", onResizeMove);
    window.addEventListener("mouseup", onResizeUp);
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
  }

  function onResizeMove(event: MouseEvent) {
    if (resizeMode === "left") {
      const dx = event.clientX - resizeStartX;
      leftColPx = clampLayout(resizeStartLeft + dx, LEFT_COL_MIN, LEFT_COL_MAX);
    } else if (resizeMode === "right") {
      const dx = event.clientX - resizeStartX;
      rightColPx = clampLayout(resizeStartRight + dx, RIGHT_COL_MIN, RIGHT_COL_MAX);
    }
  }

  function onResizeUp() {
    window.removeEventListener("mousemove", onResizeMove);
    window.removeEventListener("mouseup", onResizeUp);
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
    if (resizeMode != null) {
      persistLayoutWidths();
    }
    resizeMode = null;
  }

  onMount(() => {
    if (!browser) {
      return;
    }
    try {
      const rawL = localStorage.getItem(LS_COL_LEFT);
      const rawR = localStorage.getItem(LS_COL_RIGHT);
      if (rawL != null) {
        const n = Number(rawL);
        if (Number.isFinite(n)) {
          leftColPx = clampLayout(n, LEFT_COL_MIN, LEFT_COL_MAX);
        }
      }
      if (rawR != null) {
        const n = Number(rawR);
        if (Number.isFinite(n)) {
          rightColPx = clampLayout(n, RIGHT_COL_MIN, RIGHT_COL_MAX);
        }
      }
    } catch {
      /* ignore */
    }
  });

  onDestroy(() => {
    window.removeEventListener("mousemove", onResizeMove);
    window.removeEventListener("mouseup", onResizeUp);
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
  });

  type MatchupMode = "cpuCpu" | "humanCpu" | "cpuHuman" | "humanHuman";
  type RosterSource = "demo" | "legacy-import" | "nflverse";
  type RunnerOption = {
    label: string;
    number: number;
    slot: number;
  };
  type HumanPlaySelection = {
    offensePlay: PlayCategory;
    offensePlayName: string;
    offensePlaybook: string;
    rusherSlot?: number;
  };
  type DefenseSelection = {
    defenseFront: DefenseFrontId;
    passCoverage: PassCoverageId;
  };
  type LiveQuarterbackSummary = {
    attempts: number;
    completions: number;
    interceptions: number;
    name: string;
    sacks: number;
    yards: number;
  };
  type LiveRusherSummary = {
    carries: number;
    name: string;
    yards: number;
  };
  type LivePlayerSummary = {
    qb: LiveQuarterbackSummary;
    recent: string;
    rusher: LiveRusherSummary;
  };
  type FieldEffect = {
    bigPlayLabel: string | null;
    previousFieldPosition: number | null;
    showFirstDownSignal: boolean;
  };

  let homeTeams: CanonicalTeam[] = demoTeams;
  let awayTeams: CanonicalTeam[] = demoTeams;
  let homeSource: RosterSource = "demo";
  let awaySource: RosterSource = "demo";
  let homeRosterError: string | null = null;
  let awayRosterError: string | null = null;
  let matchupLoading = true;

  let homeSeason = 2024;
  let awaySeason = 2024;
  let homeId = defaultHome.identity.id;
  let awayId = defaultAway.identity.id;

  let matchMode: MatchupMode = "cpuCpu";
  let seed = 12345;
  let rng = new SeededRng(seed);
  /** "auto" = depth chart (lowest QB slot); else roster slot number as string */
  let starterQbHome = "auto";
  let starterQbAway = "auto";

  function starterSlotFromPicker(raw: string): number | null {
    return raw === "auto" ? null : Number(raw);
  }

  function qbCandidates(team: CanonicalTeam) {
    return team.roster.quarterbacks.filter((q) => q.name.trim());
  }

  function matchConfigForNewGame() {
    return {
      ...controlsForMode(matchMode),
      starterQbSlotAway: starterSlotFromPicker(starterQbAway),
      starterQbSlotHome: starterSlotFromPicker(starterQbHome)
    };
  }

  function formatTeamHeader(team: CanonicalTeam): string {
    const d = team.identity.displayName.trim();
    const m = team.identity.mascot.trim();
    if (!m) {
      return d;
    }
    const dl = d.toLowerCase();
    const ml = m.toLowerCase();
    if (dl.includes(ml) || ml.includes(dl)) {
      return d;
    }
    return `${d} ${m}`.trim();
  }

  let snapshot = createGame(defaultHome, defaultAway, matchConfigForNewGame());
  let replayIndex = 0;
  let pendingOffenseSelection: HumanPlaySelection | null = null;
  let liveStatsAnchor: HTMLElement | undefined;
  let statsHighlight = false;
  let statsHighlightTimer: ReturnType<typeof setTimeout> | null = null;

  let homeArtUrl: string | null = null;
  let awayArtUrl: string | null = null;
  let artLoadToken = 0;

  function controlsForMode(mode: MatchupMode) {
    switch (mode) {
      case "cpuCpu":
        return { awayControl: "cpu" as const, homeControl: "cpu" as const };
      case "humanCpu":
        return { awayControl: "cpu" as const, homeControl: "human" as const };
      case "cpuHuman":
        return { awayControl: "human" as const, homeControl: "cpu" as const };
      case "humanHuman":
        return { awayControl: "human" as const, homeControl: "human" as const };
    }
  }

  function parseSeason(raw: string | null, fallback: number): number {
    const value = Number(raw);
    return Number.isFinite(value) && value >= 1900 && value <= 2100 ? value : fallback;
  }

  function selectTeam(teams: CanonicalTeam[], id: string, fallbackIndex = 0): CanonicalTeam {
    return teams.find((team) => team.identity.id === id) ?? teams[Math.min(fallbackIndex, teams.length - 1)];
  }

  function getSelectedHomeTeam(): CanonicalTeam {
    return selectTeam(homeTeams, homeId, 0);
  }

  function getSelectedAwayTeam(): CanonicalTeam {
    return selectTeam(awayTeams, awayId, 0);
  }

  function syncIdsToLoadedTeams() {
    homeId = getSelectedHomeTeam().identity.id;
    awayId = getSelectedAwayTeam().identity.id;

    if (homeSeason === awaySeason && homeId === awayId && awayTeams.length > 1) {
      const other = awayTeams.find((team) => team.identity.id !== homeId);
      if (other) {
        awayId = other.identity.id;
      }
    }
  }

  function snapshotBoard(s: GameSnapshot): GameLogState {
    return {
      awayScore: s.awayScore,
      clockSeconds: s.clockSeconds,
      down: s.down,
      fieldPosition: s.fieldPosition,
      homeScore: s.homeScore,
      possession: s.possession,
      quarter: s.quarter,
      timeoutsAway: s.timeoutsAway,
      timeoutsHome: s.timeoutsHome,
      yardLineText: s.yardLineText,
      yardsToGo: s.yardsToGo
    };
  }

  function onShowLiveStats() {
    liveStatsAnchor?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    statsHighlight = true;
    if (statsHighlightTimer) {
      clearTimeout(statsHighlightTimer);
    }
    statsHighlightTimer = setTimeout(() => {
      statsHighlight = false;
      statsHighlightTimer = null;
    }, 1600);
  }

  function onCallTimeoutFromOverlay() {
    callTeamTimeout(snapshot, rng);
    flushSnapshot();
  }

  async function refreshTeamArt() {
    const token = ++artLoadToken;
    const [homeUrl, awayUrl] = await Promise.all([
      loadTeamArt(snapshot.home),
      loadTeamArt(snapshot.away)
    ]);

    if (token !== artLoadToken) {
      return;
    }

    homeArtUrl = homeUrl;
    awayArtUrl = awayUrl;
  }

  async function loadMatchupFromQuery() {
    matchupLoading = true;
    const params = get(page).url.searchParams;
    const defaultSeason = resolveSeasonFromBrowser(params);
    homeSeason = parseSeason(params.get("homeSeason"), defaultSeason);
    awaySeason = parseSeason(params.get("awaySeason"), homeSeason);

    const [homeResult, awayResult] = await Promise.all([
      applySeasonLoad(homeSeason),
      applySeasonLoad(awaySeason)
    ]);

    homeTeams = homeResult.activeTeams;
    awayTeams = awayResult.activeTeams;
    homeSource = homeResult.rosterSource;
    awaySource = awayResult.rosterSource;
    homeRosterError = homeResult.rosterError;
    awayRosterError = awayResult.rosterError;

    homeId = params.get("homeId") ?? homeId;
    awayId = params.get("awayId") ?? awayId;
    syncIdsToLoadedTeams();
    starterQbHome = "auto";
    starterQbAway = "auto";
    resetGame();
    matchupLoading = false;
    await refreshTeamArt();
  }

  function resetGame() {
    rng = new SeededRng(seed);
    snapshot = createGame(getSelectedHomeTeam(), getSelectedAwayTeam(), matchConfigForNewGame());
    pendingOffenseSelection = null;
    replayIndex = 0;
  }

  function onHomeStarterQbPickChange() {
    if (snapshot.logs.length > 1) {
      return;
    }
    snapshot.starterQbSlotHome = starterSlotFromPicker(starterQbHome);
    flushSnapshot();
  }

  function onAwayStarterQbPickChange() {
    if (snapshot.logs.length > 1) {
      return;
    }
    snapshot.starterQbSlotAway = starterSlotFromPicker(starterQbAway);
    flushSnapshot();
  }

  function onMatchModeChange() {
    resetGame();
  }

  function onTeamChange() {
    syncIdsToLoadedTeams();
    resetGame();
    void refreshTeamArt();
  }

  function onHomeTeamSelect(event: Event) {
    homeId = (event.currentTarget as HTMLSelectElement).value;
    starterQbHome = "auto";
    onTeamChange();
  }

  function onAwayTeamSelect(event: Event) {
    awayId = (event.currentTarget as HTMLSelectElement).value;
    starterQbAway = "auto";
    onTeamChange();
  }

  function flushSnapshot() {
    snapshot = { ...snapshot };
    replayIndex = Math.max(0, snapshot.logs.length - 1);
  }

  function runCpuPlay() {
    if (humanOnDefense) {
      return;
    }
    simulatePlay(snapshot, rng);
    flushSnapshot();
  }

  function onOffenseSelect(selection: HumanPlaySelection) {
    if (humanOnDefense) {
      pendingOffenseSelection = selection;
      return;
    }
    simulatePlay(snapshot, rng, selection);
    flushSnapshot();
  }

  function onDefenseSelect(selection: DefenseSelection) {
    const options =
      pendingOffenseSelection != null ? { ...pendingOffenseSelection, ...selection } : selection;
    simulatePlay(snapshot, rng, options);
    pendingOffenseSelection = null;
    flushSnapshot();
  }

  function runFullGame() {
    snapshot = simulateGame(getSelectedHomeTeam(), getSelectedAwayTeam(), seed);
    replayIndex = Math.max(0, snapshot.logs.length - 1);
  }

  function finishWithCpu() {
    pendingOffenseSelection = null;
    snapshot.homeControl = "cpu";
    snapshot.awayControl = "cpu";
    snapshot = simulateRemainingGame(snapshot, rng);
    replayIndex = Math.max(0, snapshot.logs.length - 1);
  }

  function formatClock(totalSeconds: number): string {
    const sec = Math.max(0, totalSeconds);
    const minutes = Math.floor(sec / 60);
    const seconds = sec % 60;
    return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }

  function rosterBanner(source: RosterSource, season: number, error: string | null): string {
    if (source === "nflverse") {
      return `NFLverse ${season}`;
    }
    if (source === "legacy-import") {
      return `LHFB import ${season}`;
    }
    return error ? `Demo ${season} (${error})` : `Demo ${season}`;
  }

  function topByUsage<T extends { name: string; usage: number }>(items: T[], count = 2): T[] {
    return [...items]
      .filter((item) => item.name.trim())
      .sort((a, b) => b.usage - a.usage)
      .slice(0, count);
  }

  function runningBackOptionsFor(team: CanonicalTeam): RunnerOption[] {
    return topByUsage(team.roster.runningBacks, 8).map((runner, index) => ({
      label: `${runner.name} (${runner.usage} carries)`,
      number: index + 1,
      slot: runner.slot
    }));
  }

  function yardsFromLog(log: GameLogEntry): number | null {
    const gain = log.message.match(/for (-?\d+) yards?\./i);
    if (gain) {
      return Number(gain[1]);
    }
    const loss = log.message.match(/for a (\d+)-yard loss\./i);
    if (loss) {
      return -Number(loss[1]);
    }
    return null;
  }

  function buildLivePlayerSummary(
    teamKey: "home" | "away",
    team: CanonicalTeam,
    starterSlot: number | null
  ): LivePlayerSummary {
    const qbDefault = primaryQuarterbackName(team.roster, starterSlot);
    const rbDefault = topByUsage(team.roster.runningBacks, 1)[0]?.name || "No RB yet";
    const qbs = new Map<string, LiveQuarterbackSummary>();
    const rushers = new Map<string, LiveRusherSummary>();
    let recent = `Waiting for ${formatTeamHeader(team)}`;

    function ensureQb(name: string): LiveQuarterbackSummary {
      if (!qbs.has(name)) {
        qbs.set(name, {
          attempts: 0,
          completions: 0,
          interceptions: 0,
          name,
          sacks: 0,
          yards: 0
        });
      }
      return qbs.get(name)!;
    }

    function ensureRusher(name: string): LiveRusherSummary {
      if (!rushers.has(name)) {
        rushers.set(name, {
          carries: 0,
          name,
          yards: 0
        });
      }
      return rushers.get(name)!;
    }

    for (const log of snapshot.logs) {
      if (log.team !== teamKey) {
        continue;
      }

      recent = log.message;

      let match = log.message.match(/—\s(.+?) completes a pass for (-?\d+) yards\./);
      if (match) {
        const qb = ensureQb(match[1]);
        qb.attempts += 1;
        qb.completions += 1;
        qb.yards += Number(match[2]);
        continue;
      }

      match = log.message.match(/—\s(.+?) throws incomplete\./);
      if (match) {
        ensureQb(match[1]).attempts += 1;
        continue;
      }

      match = log.message.match(/—\s(.+?) throws an interception\./);
      if (match) {
        const qb = ensureQb(match[1]);
        qb.attempts += 1;
        qb.interceptions += 1;
        continue;
      }

      match = log.message.match(/—\s(.+?) is sacked for a (\d+)-yard loss\./);
      if (match) {
        const qb = ensureQb(match[1]);
        qb.attempts += 1;
        qb.sacks += 1;
        continue;
      }

      match = log.message.match(/—\s(.+?) runs for (-?\d+) yards\./);
      if (match) {
        const runner = ensureRusher(match[1]);
        runner.carries += 1;
        runner.yards += Number(match[2]);
      }
    }

    const qb =
      [...qbs.values()].sort((a, b) => b.attempts - a.attempts || b.yards - a.yards)[0] ?? {
        attempts: 0,
        completions: 0,
        interceptions: 0,
        name: qbDefault,
        sacks: 0,
        yards: 0
      };
    const rusher =
      [...rushers.values()].sort((a, b) => b.yards - a.yards || b.carries - a.carries)[0] ?? {
        carries: 0,
        name: rbDefault,
        yards: 0
      };

    return { qb, recent, rusher };
  }

  function buildFieldEffect(logs: GameLogEntry[], index: number): FieldEffect {
    const log = logs[index];
    if (!log) {
      return { bigPlayLabel: null, previousFieldPosition: null, showFirstDownSignal: false };
    }

    const previousFieldPosition = index > 0 ? logs[index - 1]?.stateAfter.fieldPosition ?? 25 : 25;
    const samePossession = log.stateAfter.possession === log.team;
    const yards = yardsFromLog(log);
    const bigPlayLabel = samePossession && yards != null && yards >= 15 ? `${yards} YARD GAIN` : null;
    const showFirstDownSignal =
      samePossession &&
      log.play !== "punt" &&
      log.play !== "fieldGoal" &&
      log.play !== "timeout" &&
      log.stateAfter.down === 1 &&
      !/Game start|Start of quarter|Final score|Touchdown|interception|turns it over|punts|field goal|misses|Timeout/i.test(
        log.message
      );

    return {
      bigPlayLabel,
      previousFieldPosition,
      showFirstDownSignal
    };
  }

  function logCallText(log: GameLogEntry): string | null {
    const parts = [];
    if (log.playName) {
      parts.push(`Offense: ${log.playName}`);
    }
    if (log.defensePlayName) {
      parts.push(`Defense: ${log.defensePlayName}`);
    }
    return parts.length > 0 ? parts.join(" · ") : null;
  }

  onMount(async () => {
    await loadMatchupFromQuery();
  });

  $: gameHomeTeam = snapshot.home;
  $: gameAwayTeam = snapshot.away;
  $: offenseTeam = snapshot.possession === "home" ? snapshot.home : snapshot.away;
  $: teamSetupHref = `/teams?homeSeason=${homeSeason}&awaySeason=${awaySeason}&homeId=${homeId}&awayId=${awayId}`;

  $: maxLogIdx = Math.max(0, snapshot.logs.length - 1);
  $: replayIdxClamped = Math.min(Math.max(0, replayIndex), maxLogIdx);
  $: board = snapshot.logs[replayIdxClamped]?.stateAfter ?? snapshotBoard(snapshot);
  $: currentEntry = snapshot.logs[replayIdxClamped];

  $: bothControllersCpu = snapshot.homeControl === "cpu" && snapshot.awayControl === "cpu";
  $: humanOnOffense = isHumanOffense(snapshot);
  $: humanOnDefense = isHumanDefense(snapshot);
  $: possessionTeamName =
    snapshot.possession === "home"
      ? `${snapshot.home.identity.displayName} ${snapshot.home.identity.mascot}`.trim()
      : `${snapshot.away.identity.displayName} ${snapshot.away.identity.mascot}`.trim();
  $: defendingTeamName =
    snapshot.possession === "home"
      ? `${snapshot.away.identity.displayName} ${snapshot.away.identity.mascot}`.trim()
      : `${snapshot.home.identity.displayName} ${snapshot.home.identity.mascot}`.trim();
  $: showDefenseOverlay =
    !bothControllersCpu && humanOnDefense && (!humanOnOffense || pendingOffenseSelection != null);
  $: legalOffensePlays = getLegalOffensePlays(snapshot);
  $: playActionsDisabled = matchupLoading || snapshot.clockSeconds <= 0;
  $: turnSummary = humanOnOffense
    ? `You call offense for ${possessionTeamName} (${WEB_SCRIMMAGE_PLAYBOOK}).`
    : `CPU calls offense for ${possessionTeamName}.`;
  $: defenseSummary = humanOnDefense
    ? `You call defense for ${defendingTeamName} (${BASIC_DEFENSE_PLAYBOOK}). Pick a line call, then coverage.`
    : `CPU calls defense for ${defendingTeamName}.`;
  $: overlayInactiveHint = humanOnOffense
    ? pendingOffenseSelection
      ? `Offense selected. Choose the defensive line call and pass coverage for ${defendingTeamName}.`
      : null
    : humanOnDefense
      ? `CPU controls ${possessionTeamName} on offense. Pick a defensive line call, then pass coverage, to run the snap.`
      : `CPU controls ${possessionTeamName} on offense. Use Run CPU play to advance.`;
  $: downText = formatDownDistance({
    down: board.down,
    fieldPosition: board.fieldPosition,
    yardsToGo: board.yardsToGo
  });
  $: tickerShowScrimmagePlay =
    currentEntry &&
    currentEntry.play !== "timeout" &&
    !currentEntry.message.includes("Game start") &&
    !currentEntry.message.startsWith("Start of quarter") &&
    !currentEntry.message.startsWith("Final score");
  $: offenseTimeoutsLeft =
    snapshot.possession === "home" ? snapshot.timeoutsHome : snapshot.timeoutsAway;
  $: defenseTimeoutsLeft =
    snapshot.possession === "home" ? snapshot.timeoutsAway : snapshot.timeoutsHome;
  $: playLogRows = snapshot.logs.map((log, index) => ({ index, log })).reverse();
  $: liveHomeStats = { ...snapshot.stats.home };
  $: liveAwayStats = { ...snapshot.stats.away };
  $: teamStatsRows = [
    { label: "First downs", home: liveHomeStats.firstDowns, away: liveAwayStats.firstDowns },
    { label: "Passing yards", home: liveHomeStats.passingYards, away: liveAwayStats.passingYards },
    { label: "Rushing yards", home: liveHomeStats.rushingYards, away: liveAwayStats.rushingYards },
    { label: "Turnovers", home: liveHomeStats.turnovers, away: liveAwayStats.turnovers },
    { label: "Punts", home: liveHomeStats.punts, away: liveAwayStats.punts },
    {
      label: "3rd downs",
      home: `${liveHomeStats.thirdDownConversions}/${liveHomeStats.thirdDownAttempts}`,
      away: `${liveAwayStats.thirdDownConversions}/${liveAwayStats.thirdDownAttempts}`
    },
    { label: "Sacks", home: liveHomeStats.sacks, away: liveAwayStats.sacks }
  ];
  $: qbPickerLocked = snapshot.logs.length > 1;
  $: homeLivePlayer = buildLivePlayerSummary("home", gameHomeTeam, snapshot.starterQbSlotHome);
  $: awayLivePlayer = buildLivePlayerSummary("away", gameAwayTeam, snapshot.starterQbSlotAway);
  $: fieldEffect = buildFieldEffect(snapshot.logs, replayIdxClamped);
  $: runCarrierOptions = runningBackOptionsFor(offenseTeam);

  function jumpReplayStart() {
    replayIndex = 0;
  }

  function jumpReplayEnd() {
    replayIndex = maxLogIdx;
  }

  function stepReplay(delta: number) {
    replayIndex = Math.min(Math.max(0, replayIndex + delta), maxLogIdx);
  }
</script>

<section
  class="layout"
  style="--game-left-col: {leftColPx}px; --game-right-col: {rightColPx}px;"
>
  <div class="controls card">
    <h2>Play game</h2>
    <p class="roster-banner roster-ok">
      Home: {rosterBanner(homeSource, homeSeason, homeRosterError)} · Away: {rosterBanner(awaySource, awaySeason, awayRosterError)}
    </p>
    <a class="teams-link" href={teamSetupHref}>Change teams / years</a>
    <p class="hint">
      Years and imports move through the <strong>Teams</strong> page now, so this screen stays focused on the live game.
    </p>

    <label>
      Home team
      <select bind:value={homeId} on:change={onHomeTeamSelect} disabled={matchupLoading}>
        {#each homeTeams as team}
          <option value={team.identity.id}>{team.identity.displayName} {team.identity.mascot}</option>
        {/each}
      </select>
    </label>

    <label>
      Away team
      <select bind:value={awayId} on:change={onAwayTeamSelect} disabled={matchupLoading}>
        {#each awayTeams as team}
          <option value={team.identity.id}>{team.identity.displayName} {team.identity.mascot}</option>
        {/each}
      </select>
    </label>

    <label>
      Home starting QB
      <select
        bind:value={starterQbHome}
        disabled={matchupLoading || qbPickerLocked}
        on:change={onHomeStarterQbPickChange}
      >
        <option value="auto">Depth chart (lowest roster slot)</option>
        {#each qbCandidates(getSelectedHomeTeam()) as qb}
          <option value={String(qb.slot)}>{qb.name.trim()}</option>
        {/each}
      </select>
    </label>

    <label>
      Away starting QB
      <select
        bind:value={starterQbAway}
        disabled={matchupLoading || qbPickerLocked}
        on:change={onAwayStarterQbPickChange}
      >
        <option value="auto">Depth chart (lowest roster slot)</option>
        {#each qbCandidates(getSelectedAwayTeam()) as qb}
          <option value={String(qb.slot)}>{qb.name.trim()}</option>
        {/each}
      </select>
    </label>

    <p class="hint helmet-hint">
      NFL teams use stylized <strong>era helmets</strong> from franchise + season (original SVGs inspired by references such as
      <a href="https://www.nationalchamps.net/Helmet_Project/" rel="noreferrer" target="_blank">The Helmet Project</a>).
    </p>

    <label>
      Matchup mode
      <select bind:value={matchMode} on:change={onMatchModeChange} disabled={matchupLoading}>
        <option value="cpuCpu">CPU vs CPU</option>
        <option value="humanCpu">Human (home) vs CPU</option>
        <option value="cpuHuman">CPU vs Human (away)</option>
        <option value="humanHuman">Human vs Human (hot-seat)</option>
      </select>
    </label>

    <p class="turn-line">{turnSummary}</p>
    {#if !bothControllersCpu}
      <p class="turn-line defense-line">{defenseSummary}</p>
    {/if}

    <label>
      Seed
      <input bind:value={seed} type="number" />
    </label>

    <div class="buttons">
      <button type="button" disabled={matchupLoading} on:click={resetGame}>Reset</button>

      {#if bothControllersCpu}
        <button type="button" disabled={playActionsDisabled} on:click={runCpuPlay}>Run play</button>
      {:else if !humanOnOffense}
        <button
          type="button"
          disabled={playActionsDisabled || humanOnDefense}
          title={humanOnDefense ? "Pick a defensive call in the play caller panel first." : ""}
          on:click={runCpuPlay}
        >
          Run CPU play — {possessionTeamName}
        </button>
      {:else}
        <p class="turn-wait your-possession">
          <strong>Your drive:</strong> use the center red box to call offense.
        </p>
      {/if}

      <button
        type="button"
        disabled={matchupLoading || !bothControllersCpu}
        title={bothControllersCpu ? "" : "Available only when both teams are controlled by the CPU."}
        on:click={runFullGame}
      >
        Run full game
      </button>

      <button
        type="button"
        disabled={playActionsDisabled}
        title="Switch both sides to CPU and finish the current game."
        on:click={finishWithCpu}
      >
        CPU play rest of game
      </button>
    </div>

    <div class="replay-tools">
      <h3>Play-by-play replay</h3>
      <label class="scrub">
        Play {replayIdxClamped + 1} / {snapshot.logs.length}
        <input
          type="range"
          min="0"
          max={maxLogIdx}
          bind:value={replayIndex}
          aria-label="Scrub through play log"
        />
      </label>
      <div class="step-row">
        <button type="button" on:click={jumpReplayStart}>Jump to start</button>
        <button type="button" on:click={() => stepReplay(-1)} disabled={replayIdxClamped <= 0}>Prev</button>
        <button type="button" on:click={() => stepReplay(1)} disabled={replayIdxClamped >= maxLogIdx}>Next</button>
        <button type="button" on:click={jumpReplayEnd}>Jump to end</button>
      </div>
    </div>
  </div>

  <button
    type="button"
    class="col-resize col-resize-outer"
    aria-label="Drag to resize the controls column"
    title="Drag to resize"
    on:mousedown={onLeftResizeDown}
  ></button>

  <div class="sim">
    <div class="stage-grid">
      <div class="stage-main">
        <section class="card field-card">
          <GridironField
            animationToken={currentEntry ? `${replayIdxClamped}-${currentEntry.clock}-${currentEntry.message}` : "idle"}
            awayArtUrl={awayArtUrl}
            awayLabel={gameAwayTeam.identity.mascot || gameAwayTeam.identity.displayName}
            bigPlayLabel={fieldEffect.bigPlayLabel}
            fieldPosition={board.fieldPosition}
            homeArtUrl={homeArtUrl}
            homeLabel={gameHomeTeam.identity.mascot || gameHomeTeam.identity.displayName}
            possession={board.possession}
            previousFieldPosition={fieldEffect.previousFieldPosition}
            showFirstDownSignal={fieldEffect.showFirstDownSignal}
            yardLineText={board.yardLineText}
          />
        </section>

        {#if !bothControllersCpu}
          <section class="card call-panel">
            <h3>Play caller</h3>
            {#if showDefenseOverlay}
              <div class="call-panel-box">
                <DefenseCallOverlay
                  disabled={playActionsDisabled}
                  goalLineEnabled={snapshot.fieldPosition >= 95}
                  timeoutsLeft={defenseTimeoutsLeft}
                  teamName={defendingTeamName}
                  on:select={(event) => onDefenseSelect(event.detail)}
                  on:timeout={onCallTimeoutFromOverlay}
                />
              </div>
            {/if}
            <div class:play-panel-disabled={!humanOnOffense} class="call-panel-box">
              <PlayCallOverlay
                disabled={playActionsDisabled || !humanOnOffense || pendingOffenseSelection != null}
                inactiveHint={overlayInactiveHint}
                legalOffensePlays={legalOffensePlays}
                runningBackOptions={runCarrierOptions}
                timeoutsLeft={offenseTimeoutsLeft}
                teamName={possessionTeamName}
                on:select={(event) => onOffenseSelect(event.detail)}
                on:showStats={onShowLiveStats}
                on:timeout={onCallTimeoutFromOverlay}
              />
            </div>
          </section>
        {/if}

        <div
          class="ticker"
          class:ticker-big-play={fieldEffect.bigPlayLabel != null}
          class:ticker-first-down={fieldEffect.showFirstDownSignal}
        >
          {#if currentEntry}
            <p class="ticker-main">........ {currentEntry.message} ........</p>
            <p class="ticker-meta">
              {#if tickerShowScrimmagePlay}
                <span class="ticker-call">
                  {currentEntry.playName ?? playCategoryLabel(currentEntry.play)}
                  {#if currentEntry.defensePlayName}
                    · {currentEntry.defensePlayName}
                  {/if}
                </span>
                ·
              {/if}
              Q{currentEntry.quarter} {currentEntry.clock} · Log {replayIdxClamped + 1} / {snapshot.logs.length}
            </p>
          {:else}
            <p class="ticker-main">........ Select teams and run a play or full game. ........</p>
          {/if}
        </div>

        {#key snapshot.logs.length}
          <div
            bind:this={liveStatsAnchor}
            class="detail-grid live-bottom"
            class:stats-pulse={statsHighlight}
          >
            <section class="card stats-card">
              <h3>Live team stats</h3>
              <p class="stats-note">These totals update as each snap is logged.</p>
              <table>
                <thead>
                  <tr>
                    <th>Stat</th>
                    <th>Home</th>
                    <th>Away</th>
                  </tr>
                </thead>
                <tbody>
                  {#each teamStatsRows as row}
                    <tr><td>{row.label}</td><td>{row.home}</td><td>{row.away}</td></tr>
                  {/each}
                </tbody>
              </table>
            </section>

            <section class="card player-card">
              <h3>Live player stats</h3>
              <p class="stats-note">Current game QB and lead-rusher numbers for each side.</p>
              <div class="player-grid">
                <div class="player-summary">
                  <h4>{formatTeamHeader(gameHomeTeam)}</h4>
                  <table>
                    <tbody>
                      <tr><td>QB</td><td>{homeLivePlayer.qb.name}</td></tr>
                      <tr><td>Comp-Att</td><td>{homeLivePlayer.qb.completions}-{homeLivePlayer.qb.attempts}</td></tr>
                      <tr><td>Pass yards</td><td>{homeLivePlayer.qb.yards}</td></tr>
                      <tr><td>INT / sacks</td><td>{homeLivePlayer.qb.interceptions} / {homeLivePlayer.qb.sacks}</td></tr>
                      <tr><td>Lead rusher</td><td>{homeLivePlayer.rusher.name}</td></tr>
                      <tr><td>Rush line</td><td>{homeLivePlayer.rusher.carries} carries · {homeLivePlayer.rusher.yards} yds</td></tr>
                      <tr><td>Latest</td><td>{homeLivePlayer.recent}</td></tr>
                    </tbody>
                  </table>
                </div>
                <div class="player-summary">
                  <h4>{formatTeamHeader(gameAwayTeam)}</h4>
                  <table>
                    <tbody>
                      <tr><td>QB</td><td>{awayLivePlayer.qb.name}</td></tr>
                      <tr><td>Comp-Att</td><td>{awayLivePlayer.qb.completions}-{awayLivePlayer.qb.attempts}</td></tr>
                      <tr><td>Pass yards</td><td>{awayLivePlayer.qb.yards}</td></tr>
                      <tr><td>INT / sacks</td><td>{awayLivePlayer.qb.interceptions} / {awayLivePlayer.qb.sacks}</td></tr>
                      <tr><td>Lead rusher</td><td>{awayLivePlayer.rusher.name}</td></tr>
                      <tr><td>Rush line</td><td>{awayLivePlayer.rusher.carries} carries · {awayLivePlayer.rusher.yards} yds</td></tr>
                      <tr><td>Latest</td><td>{awayLivePlayer.recent}</td></tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          </div>
        {/key}
      </div>

      <button
        type="button"
        class="col-resize col-resize-stage"
        aria-label="Drag to resize the scoreboard and play log column"
        title="Drag to resize"
        on:mousedown={onRightResizeDown}
      ></button>

      <aside class="stage-side">
        <div class="score-corner">
          <Scoreboard
            compact
            awayLogoUrl={awayArtUrl}
            awayName={`${gameAwayTeam.identity.displayName} ${gameAwayTeam.identity.mascot}`.trim()}
            awayScore={board.awayScore}
            clock={formatClock(board.clockSeconds)}
            downText={downText}
            homeLogoUrl={homeArtUrl}
            homeName={`${gameHomeTeam.identity.displayName} ${gameHomeTeam.identity.mascot}`.trim()}
            homeScore={board.homeScore}
            quarter={board.quarter}
            yardLine={board.yardLineText}
            possession={board.possession}
          />
        </div>

        <section class="card play-log-card">
          <h3>Play log</h3>
          <div class="log">
            {#each playLogRows as row (row.index)}
              <article class:log-active={row.index === replayIdxClamped}>
                <strong>Q{row.log.quarter} {row.log.clock}</strong>
                {#if logCallText(row.log)}
                  <p class="log-call">{logCallText(row.log)}</p>
                {/if}
                <p>{row.log.message}</p>
              </article>
            {/each}
          </div>
        </section>
      </aside>
    </div>
  </div>
</section>

<style>
  .layout {
    display: grid;
    grid-template-columns: var(--game-left-col) 10px minmax(0, 1fr);
    gap: 0 0.75rem;
    align-items: start;
  }

  .col-resize {
    margin: 0;
    padding: 0;
    border: none;
    width: 10px;
    cursor: col-resize;
    justify-self: center;
    align-self: stretch;
    min-height: 12rem;
    background: transparent;
    border-radius: 4px;
    position: relative;
    z-index: 2;
    flex-shrink: 0;
  }

  .col-resize::after {
    content: "";
    position: absolute;
    top: 0;
    bottom: 0;
    left: 50%;
    width: 3px;
    transform: translateX(-50%);
    border-radius: 2px;
    background: rgba(148, 163, 184, 0.28);
    transition: background 0.15s ease;
  }

  .col-resize:hover::after,
  .col-resize:focus-visible::after {
    background: rgba(125, 211, 252, 0.55);
  }

  .col-resize:focus-visible {
    outline: 2px solid #38bdf8;
    outline-offset: 2px;
  }

  .col-resize-outer {
    min-height: calc(100vh - 2.5rem);
  }

  .col-resize-stage {
    min-height: min(70vh, 36rem);
  }

  .card {
    background: #0d1f35;
    border: 1px solid #1e3757;
    border-radius: 0.75rem;
    padding: 1rem;
  }

  .controls {
    display: grid;
    gap: 0.75rem;
    align-content: start;
    position: sticky;
    top: 1rem;
    max-height: calc(100vh - 2rem);
    overflow: auto;
  }

  .roster-banner {
    margin: 0;
    font-size: 0.8rem;
    padding: 0.45rem 0.5rem;
    border-radius: 0.35rem;
  }

  .roster-ok {
    background: #14532d;
    color: #bbf7d0;
  }

  .teams-link {
    display: inline-flex;
    justify-content: center;
    align-items: center;
    background: #14532d;
    color: #ecfccb;
    border: 1px solid #4ade80;
    border-radius: 0.5rem;
    padding: 0.65rem 0.75rem;
    font-weight: 700;
  }

  .hint {
    margin: 0;
    font-size: 0.72rem;
    color: #93c5fd;
    line-height: 1.35;
  }

  .helmet-hint a {
    color: #7dd3fc;
  }

  .controls h3 {
    margin: 0.5rem 0 0.25rem;
    font-size: 0.95rem;
    color: #8bd3ff;
  }

  label {
    display: grid;
    gap: 0.35rem;
  }

  .scrub {
    font-size: 0.85rem;
  }

  .scrub input[type="range"] {
    width: 100%;
    margin-top: 0.35rem;
  }

  .replay-tools {
    padding-top: 0.5rem;
    border-top: 1px solid #1e3757;
    display: grid;
    gap: 0.65rem;
  }

  .step-row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
  }

  select,
  input,
  button {
    background: #091423;
    color: #f3f7fb;
    border: 1px solid #35557d;
    border-radius: 0.5rem;
    padding: 0.6rem 0.75rem;
  }

  button:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .turn-line {
    margin: 0;
    font-size: 0.85rem;
    color: #e0f2fe;
    line-height: 1.35;
  }

  .turn-wait {
    margin: 0;
    font-size: 0.78rem;
    color: #e0f2fe;
    line-height: 1.35;
  }

  .your-possession {
    color: #bef264;
  }

  .call-panel,
  .field-card {
    min-width: 0;
  }

  .call-panel {
    display: grid;
    gap: 0.75rem;
  }

  .call-panel-box {
    display: grid;
    justify-items: center;
    width: 100%;
  }

  .defense-line {
    color: #93c5fd;
    font-size: 0.8rem;
  }

  .play-panel-disabled {
    opacity: 0.88;
  }

  .ticker-call {
    color: #fde047;
    font-weight: 700;
  }

  .buttons {
    display: grid;
    gap: 0.5rem;
  }

  .sim {
    display: grid;
    gap: 0.9rem;
    min-width: 0;
  }

  .stage-grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 10px var(--game-right-col);
    gap: 0 0.75rem;
    align-items: stretch;
    min-width: 0;
  }

  .stage-main,
  .stage-side {
    display: grid;
    gap: 0.9rem;
    min-width: 0;
  }

  .score-corner {
    justify-self: stretch;
  }

  .play-log-card {
    padding: 0.75rem 0.9rem;
    min-width: 0;
  }

  .play-log-card h3,
  .stats-card h3,
  .player-card h3 {
    margin: 0 0 0.45rem;
    color: #8bd3ff;
  }

  .ticker {
    background: #062d72;
    border: solid #facc15;
    border-width: 3px 0;
    padding: 0.4rem 0.75rem;
    border-radius: 0;
    transition:
      background 0.25s ease,
      border-color 0.25s ease,
      box-shadow 0.25s ease;
  }

  .ticker.ticker-big-play {
    background: linear-gradient(90deg, #7c2d12, #b45309 35%, #92400e 100%);
    border-color: #fef08a;
    box-shadow: 0 0 18px rgba(250, 204, 21, 0.2);
  }

  .ticker.ticker-first-down {
    background: linear-gradient(90deg, #0f3c7a, #1453a6 45%, #0f3c7a 100%);
    border-color: #93c5fd;
  }

  .ticker-main {
    margin: 0;
    color: #fef08a;
    font-family: ui-monospace, "Cascadia Code", Consolas, monospace;
    font-weight: 700;
    font-size: 0.74rem;
    line-height: 1.25;
    text-align: center;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    text-shadow: 0 1px 0 rgba(15, 23, 42, 0.75);
  }

  .ticker-meta {
    margin: 0.2rem 0 0;
    text-align: center;
    font-size: 0.68rem;
    color: #bfdbfe;
  }

  .log {
    max-height: 20rem;
    overflow: auto;
    display: grid;
    gap: 0.55rem;
  }

  article {
    padding: 0.4rem 0.5rem;
    border-radius: 0.35rem;
    border: 1px solid transparent;
  }

  article.log-active {
    border-color: #facc15;
    background: rgba(250, 204, 21, 0.08);
  }

  article p {
    margin: 0.22rem 0 0;
    line-height: 1.35;
    font-size: 0.82rem;
  }

  .log-call {
    color: #93c5fd;
    font-size: 0.72rem;
    text-transform: uppercase;
    letter-spacing: 0.03em;
  }

  .detail-grid {
    display: grid;
    grid-template-columns: minmax(0, 1.3fr) minmax(0, 0.9fr);
    gap: 1rem;
    min-width: 0;
  }

  .live-bottom {
    align-items: start;
    scroll-margin-top: 0.75rem;
    border-radius: 0.5rem;
    transition:
      box-shadow 0.35s ease,
      outline-color 0.35s ease;
  }

  .live-bottom.stats-pulse {
    outline: 2px solid #38bdf8;
    box-shadow: 0 0 0 3px rgba(56, 189, 248, 0.25);
  }

  .player-grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 1rem;
  }

  .player-summary {
    min-width: 0;
  }

  h4 {
    margin: 0 0 0.35rem;
    color: #f8fafc;
  }

  .stats-note {
    font-size: 0.75rem;
    color: #93c5fd;
    margin: 0 0 0.5rem;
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
    vertical-align: top;
  }

  @media (max-width: 1100px) {
    .detail-grid,
    .player-grid {
      grid-template-columns: 1fr;
    }
  }

  @media (max-width: 1080px) {
    .layout {
      grid-template-columns: 1fr;
    }

    .controls {
      position: static;
      max-height: none;
      overflow: visible;
    }
  }

  @media (max-width: 1180px) {
    .stage-grid {
      grid-template-columns: 1fr;
    }

    .score-corner {
      justify-self: start;
    }
  }
</style>
