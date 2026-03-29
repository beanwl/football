import type { CanonicalTeam } from "$lib/schema/team.schema";
import { assertNever } from "$lib/utils/assertNever";

import {
  defenseCallLabel,
  defenseFrontLabel,
  defenseModifiers,
  passCoverageLabel,
  type DefenseCall,
  type DefenseModifiers,
  type DefenseFrontId,
  type PassCoverageId,
  pickCpuDefense
} from "./defensePlaybook";
import {
  kickerDisplayName,
  pickRunningBackSlot,
  primaryQuarterbackName,
  punterDisplayName,
  runningBackDisplayName
} from "./rosterPick";
import { SeededRng } from "./rng";
import { formatDownDistance } from "./situation";
import type {
  DriveResult,
  GameLogEntry,
  GameLogState,
  GameSnapshot,
  PlayCategory,
  PossessionTeam,
  TeamGameStats
} from "./types";

export type MatchConfig = Pick<
  GameSnapshot,
  "awayControl" | "homeControl" | "starterQbSlotAway" | "starterQbSlotHome"
>;

export type { GameLogState };
export type { DefenseCall, DefenseFrontId, DefenseModifiers, PassCoverageId } from "./defensePlaybook";
export {
  BASIC_DEFENSE_PLAYBOOK,
  defenseCallLabel,
  defenseFrontLabel,
  defenseModifiers,
  DEFENSIVE_FRONT_MENU,
  PASS_COVERAGE_MENU,
  passCoverageLabel,
  pickCpuDefense
} from "./defensePlaybook";
export { formatDownDistance, type PreSnapSituation } from "./situation";
export {
  BASIC_OFFENSE_PLAYBOOK,
  basicPlayLabel,
  isPlayAllowedByCategory,
  mapBasicPlayIdToCategory,
  offenseMenuOptions,
  passPlaybook,
  resolveBasicPlaySelection,
  runPlaybook
} from "./playbook";

const QUARTER_SECONDS = 15 * 60;

function createStats(): TeamGameStats {
  return {
    firstDowns: 0,
    passingYards: 0,
    punts: 0,
    rushingYards: 0,
    sacks: 0,
    thirdDownAttempts: 0,
    thirdDownConversions: 0,
    turnovers: 0
  };
}

function formatClock(clockSeconds: number): string {
  const minutes = Math.floor(clockSeconds / 60);
  const seconds = clockSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function yardLineText(fieldPosition: number, possession: PossessionTeam): string {
  if (fieldPosition === 50) {
    return "50";
  }

  const side = fieldPosition > 50 ? (possession === "home" ? "AWAY" : "HOME") : possession === "home" ? "HOME" : "AWAY";
  const marker = fieldPosition > 50 ? 100 - fieldPosition : fieldPosition;
  return `${side} ${marker}`;
}

function offenseTeam(snapshot: GameSnapshot): CanonicalTeam {
  return snapshot.possession === "home" ? snapshot.home : snapshot.away;
}

function defenseTeam(snapshot: GameSnapshot): CanonicalTeam {
  return snapshot.possession === "home" ? snapshot.away : snapshot.home;
}

/** Offensive play types allowed for this down/distance (mirrors choosePlay 4th-down rules). */
export function getLegalOffensePlays(snapshot: GameSnapshot): PlayCategory[] {
  if (snapshot.down === 4 && snapshot.fieldPosition < 60) {
    return ["punt"];
  }

  if (snapshot.down === 4 && snapshot.fieldPosition >= 60) {
    return snapshot.yardsToGo <= 2 ? ["fieldGoal"] : ["punt"];
  }

  return ["run", "pass"];
}

export function isHumanOffense(snapshot: GameSnapshot): boolean {
  return snapshot.possession === "home"
    ? snapshot.homeControl === "human"
    : snapshot.awayControl === "human";
}

export function isHumanDefense(snapshot: GameSnapshot): boolean {
  return snapshot.possession === "home"
    ? snapshot.awayControl === "human"
    : snapshot.homeControl === "human";
}

/** Short label for a scrimmage play (web engine has four concepts, not full LH desktop playbook). */
export function playCategoryLabel(play: PlayCategory): string {
  switch (play) {
    case "run":
      return "Run";
    case "pass":
      return "Pass";
    case "punt":
      return "Punt";
    case "fieldGoal":
      return "Field goal";
    case "timeout":
      return "Timeout";
    default:
      assertNever(play, "play category");
  }
}

export const WEB_SCRIMMAGE_PLAYBOOK = "Web playbook (run / pass / punt / field goal)";

type PlayCallContext = {
  playName: string;
  playbookName: string;
};

function scrimmageCallPrefix(
  snapshot: GameSnapshot,
  call: PlayCallContext,
  defenseCall: DefenseCall
): string {
  const who = isHumanOffense(snapshot) ? "You" : "CPU";
  const defLab = defenseCallLabel(defenseCall);
  return `${who} · ${call.playbookName} · ${call.playName} vs ${defLab} — `;
}

function choosePlay(snapshot: GameSnapshot, rng: SeededRng): PlayCategory {
  const legal = getLegalOffensePlays(snapshot);
  if (legal.length === 1) {
    return legal[0];
  }

  const offense = offenseTeam(snapshot);
  let runWeight = Math.max(6, offense.ratings.teamRatings[1]);
  let passWeight = Math.max(6, offense.ratings.teamRatings[0]);

  if (snapshot.down <= 2) {
    runWeight *= 1.28;
  }
  if (snapshot.down === 3) {
    if (snapshot.yardsToGo >= 7) {
      passWeight *= 1.38;
    } else if (snapshot.yardsToGo <= 3) {
      runWeight *= 1.45;
    }
  }
  if (snapshot.fieldPosition >= 88 || snapshot.fieldPosition <= 12) {
    runWeight *= 1.15;
  }

  const runProb = runWeight / (runWeight + passWeight);
  return rng.chance(runProb) ? "run" : "pass";
}

function pickResolvedPlay(
  snapshot: GameSnapshot,
  rng: SeededRng,
  offensePlay: PlayCategory | null | undefined
): PlayCategory {
  if (!isHumanOffense(snapshot)) {
    return choosePlay(snapshot, rng);
  }

  const legal = getLegalOffensePlays(snapshot);
  if (offensePlay != null && legal.includes(offensePlay)) {
    return offensePlay;
  }

  return choosePlay(snapshot, rng);
}

function captureStateAfter(snapshot: GameSnapshot): GameLogState {
  return {
    awayScore: snapshot.awayScore,
    clockSeconds: snapshot.clockSeconds,
    down: snapshot.down,
    fieldPosition: snapshot.fieldPosition,
    homeScore: snapshot.homeScore,
    possession: snapshot.possession,
    quarter: snapshot.quarter,
    timeoutsAway: snapshot.timeoutsAway,
    timeoutsHome: snapshot.timeoutsHome,
    yardLineText: snapshot.yardLineText,
    yardsToGo: snapshot.yardsToGo
  };
}

type AddLogOpts = {
  offensivePossession?: PossessionTeam;
  playName?: string;
  playbook?: string;
  defensePlayName?: string;
};

function addLog(snapshot: GameSnapshot, play: PlayCategory, message: string, opts?: AddLogOpts) {
  const entry: GameLogEntry = {
    clock: formatClock(snapshot.clockSeconds),
    message,
    play,
    playName: opts?.playName,
    playbook: opts?.playbook,
    defensePlayName: opts?.defensePlayName,
    quarter: snapshot.quarter,
    stateAfter: captureStateAfter(snapshot),
    team: opts?.offensivePossession ?? snapshot.possession
  };
  snapshot.logs = [...snapshot.logs, entry];
}

function consumeClock(snapshot: GameSnapshot, rng: SeededRng) {
  snapshot.clockSeconds = Math.max(0, snapshot.clockSeconds - rng.nextInt(18, 42));
}

function changePossession(snapshot: GameSnapshot, fieldPosition = 100 - snapshot.fieldPosition) {
  snapshot.possession = snapshot.possession === "home" ? "away" : "home";
  snapshot.down = 1;
  snapshot.yardsToGo = 10;
  snapshot.fieldPosition = Math.max(20, Math.min(80, fieldPosition));
  snapshot.yardLineText = yardLineText(snapshot.fieldPosition, snapshot.possession);
}

function awardPoints(snapshot: GameSnapshot, result: DriveResult) {
  switch (result) {
    case "touchdown":
      if (snapshot.possession === "home") {
        snapshot.homeScore += 7;
      } else {
        snapshot.awayScore += 7;
      }
      break;
    case "fieldGoal":
      if (snapshot.possession === "home") {
        snapshot.homeScore += 3;
      } else {
        snapshot.awayScore += 3;
      }
      break;
    case "downs":
    case "endHalf":
    case "missedFieldGoal":
    case "punt":
    case "turnover":
      break;
    default:
      assertNever(result, "drive result");
  }
}

type ScrimmageResolutionContext = {
  situationPrefix: string;
  defenseCall: DefenseCall;
  mods: DefenseModifiers;
  runnerName: string;
  qbName: string;
};

function scrimmageLogOpts(
  call: PlayCallContext,
  defenseCall: DefenseCall
): Pick<AddLogOpts, "playName" | "playbook" | "defensePlayName"> {
  return {
    playName: call.playName,
    playbook: call.playbookName,
    defensePlayName: defenseCallLabel(defenseCall)
  };
}
function resolveRun(
  snapshot: GameSnapshot,
  rng: SeededRng,
  call: PlayCallContext,
  ctx: ScrimmageResolutionContext
): DriveResult | undefined {
  const offense = offenseTeam(snapshot);
  const defense = defenseTeam(snapshot);
  const rushEdge =
    offense.ratings.teamRatings[1] +
    offense.ratings.leagueRatings[3] -
    (defense.ratings.teamRatings[2] + defense.ratings.leagueRatings[1] + ctx.mods.rushDefenseBonus);
  const yards = rng.nextInt(-2, 12) + Math.round(rushEdge / 42);
  const nextFieldPosition = snapshot.fieldPosition + yards;

  snapshot.stats[snapshot.possession].rushingYards += yards;
  snapshot.fieldPosition = Math.max(1, Math.min(99, nextFieldPosition));
  snapshot.yardLineText = yardLineText(snapshot.fieldPosition, snapshot.possession);

  const line = `${ctx.situationPrefix} · ${scrimmageCallPrefix(snapshot, call, ctx.defenseCall)}${ctx.runnerName} runs for ${yards} yards.`;
  addLog(snapshot, "run", line, scrimmageLogOpts(call, ctx.defenseCall));

  if (nextFieldPosition >= 100) {
    return "touchdown";
  }

  return undefined;
}

function resolvePass(
  snapshot: GameSnapshot,
  rng: SeededRng,
  call: PlayCallContext,
  ctx: ScrimmageResolutionContext
): DriveResult | undefined {
  const offense = offenseTeam(snapshot);
  const defense = defenseTeam(snapshot);
  const passEdge =
    offense.ratings.teamRatings[0] - (defense.ratings.teamRatings[2] + ctx.mods.passDefenseBonus);
  let sackChance = Math.min(0.1, Math.max(0.03, 0.065 - passEdge / 650));
  sackChance = Math.min(0.14, sackChance * ctx.mods.sackChanceMult);
  let interceptionChance = Math.min(0.038, Math.max(0.011, 0.02 - passEdge / 950));
  interceptionChance = Math.min(0.055, interceptionChance * ctx.mods.interceptionChanceMult);

  if (rng.chance(sackChance)) {
    const loss = rng.nextInt(4, 10);
    snapshot.stats[snapshot.possession].sacks += 1;
    snapshot.fieldPosition = Math.max(1, snapshot.fieldPosition - loss);
    snapshot.yardLineText = yardLineText(snapshot.fieldPosition, snapshot.possession);
    const line = `${ctx.situationPrefix} · ${scrimmageCallPrefix(snapshot, call, ctx.defenseCall)}${ctx.qbName} is sacked for a ${loss}-yard loss.`;
    addLog(snapshot, "pass", line, scrimmageLogOpts(call, ctx.defenseCall));
    return undefined;
  }

  if (rng.chance(interceptionChance)) {
    snapshot.stats[snapshot.possession].turnovers += 1;
    return "turnover";
  }

  let completionP = Math.min(0.73, Math.max(0.51, 0.575 + passEdge / 320));
  completionP = Math.min(0.82, Math.max(0.44, completionP + ctx.mods.completionAdj));
  const completed = rng.chance(completionP);
  if (!completed) {
    const line = `${ctx.situationPrefix} · ${scrimmageCallPrefix(snapshot, call, ctx.defenseCall)}${ctx.qbName} throws incomplete.`;
    addLog(snapshot, "pass", line, scrimmageLogOpts(call, ctx.defenseCall));
    return undefined;
  }

  const yards = rng.nextInt(4, 25) + Math.round(passEdge / 45);
  const nextFieldPosition = snapshot.fieldPosition + yards;
  snapshot.stats[snapshot.possession].passingYards += yards;
  snapshot.fieldPosition = Math.max(1, Math.min(99, nextFieldPosition));
  snapshot.yardLineText = yardLineText(snapshot.fieldPosition, snapshot.possession);
  const line = `${ctx.situationPrefix} · ${scrimmageCallPrefix(snapshot, call, ctx.defenseCall)}${ctx.qbName} completes a pass for ${yards} yards.`;
  addLog(snapshot, "pass", line, scrimmageLogOpts(call, ctx.defenseCall));

  if (nextFieldPosition >= 100) {
    return "touchdown";
  }

  return undefined;
}

function starterQbSlotForPossession(snapshot: GameSnapshot): number | null {
  return snapshot.possession === "home" ? snapshot.starterQbSlotHome : snapshot.starterQbSlotAway;
}

const DEFAULT_MATCH: MatchConfig = {
  awayControl: "cpu",
  homeControl: "cpu",
  starterQbSlotAway: null,
  starterQbSlotHome: null
};

export function createGame(
  home: CanonicalTeam,
  away: CanonicalTeam,
  match: Partial<MatchConfig> = {}
): GameSnapshot {
  const { awayControl, homeControl, starterQbSlotAway, starterQbSlotHome } = { ...DEFAULT_MATCH, ...match };
  const snapshot: GameSnapshot = {
    away,
    awayControl,
    awayScore: 0,
    clockSeconds: QUARTER_SECONDS,
    down: 1,
    fieldPosition: 25,
    home,
    homeControl,
    homeScore: 0,
    logs: [],
    possession: "home",
    quarter: 1,
    stats: {
      away: createStats(),
      home: createStats()
    },
    starterQbSlotAway,
    starterQbSlotHome,
    timeoutsAway: 3,
    timeoutsHome: 3,
    yardLineText: "HOME 25",
    yardsToGo: 10
  };
  addLog(snapshot, "run", `Game start — ${home.identity.displayName} vs ${away.identity.displayName}.`);
  return snapshot;
}

export type SimulatePlayOptions = {
  offensePlay?: PlayCategory | null;
  offensePlayName?: string | null;
  offensePlaybook?: string | null;
  defenseFront?: DefenseFrontId | null;
  passCoverage?: PassCoverageId | null;
  rusherSlot?: number;
};

function resolvePlayCallContext(play: PlayCategory, options?: SimulatePlayOptions): PlayCallContext {
  const requestedMatchesResolved = options?.offensePlay != null && options.offensePlay === play;
  const playName =
    requestedMatchesResolved && options?.offensePlayName?.trim()
      ? options.offensePlayName.trim()
      : playCategoryLabel(play);
  const playbookName =
    requestedMatchesResolved && options?.offensePlaybook?.trim()
      ? options.offensePlaybook.trim()
      : WEB_SCRIMMAGE_PLAYBOOK;
  return { playName, playbookName };
}
export function simulatePlay(
  snapshot: GameSnapshot,
  rng: SeededRng,
  options?: SimulatePlayOptions
): GameSnapshot {
  if (snapshot.clockSeconds <= 0) {
    return snapshot;
  }

  const preSnap = {
    down: snapshot.down,
    fieldPosition: snapshot.fieldPosition,
    yardsToGo: snapshot.yardsToGo
  };
  const situationPrefix = formatDownDistance(preSnap);

  if (
    isHumanOffense(snapshot) &&
    (options?.offensePlay === undefined || options.offensePlay === null)
  ) {
    return snapshot;
  }

  if (
    isHumanDefense(snapshot) &&
    (
      options?.defenseFront === undefined ||
      options.defenseFront === null ||
      options?.passCoverage === undefined ||
      options.passCoverage === null
    )
  ) {
    return snapshot;
  }

  const defenseCall: DefenseCall = isHumanDefense(snapshot)
    ? {
        coverage: options!.passCoverage as PassCoverageId,
        front: options!.defenseFront as DefenseFrontId
      }
    : pickCpuDefense(snapshot, rng);

  const mods = defenseModifiers(defenseCall);
  const offense = offenseTeam(snapshot);
  const rusherSlot = pickRunningBackSlot(offense.roster, rng, options?.rusherSlot);
  const runnerName = runningBackDisplayName(offense.roster, rusherSlot);
  const qbName = primaryQuarterbackName(offense.roster, starterQbSlotForPossession(snapshot));

  const resolutionCtx: ScrimmageResolutionContext = {
    situationPrefix,
    defenseCall,
    mods,
    runnerName,
    qbName
  };

  const play = pickResolvedPlay(snapshot, rng, options?.offensePlay);
  const call = resolvePlayCallContext(play, options);
  const previousFieldPosition = snapshot.fieldPosition;
  let result: DriveResult | undefined;
  let puntYards: number | undefined;
  let fgAttemptYards: number | undefined;

  switch (play) {
    case "run":
      result = resolveRun(snapshot, rng, call, resolutionCtx);
      break;
    case "pass":
      result = resolvePass(snapshot, rng, call, resolutionCtx);
      break;
    case "punt": {
      puntYards = rng.nextInt(34, 52);
      snapshot.stats[snapshot.possession].punts += 1;
      result = "punt";
      break;
    }
    case "fieldGoal": {
      fgAttemptYards = 117 - snapshot.fieldPosition;
      const kicker = offenseTeam(snapshot).roster.kickers[0];
      const successChance = Math.max(
        0.15,
        Math.min(0.95, kicker.fieldGoalRating / 100 - fgAttemptYards / 140)
      );
      result = rng.chance(successChance) ? "fieldGoal" : "missedFieldGoal";
      break;
    }
    case "timeout":
      throw new Error("simulatePlay does not resolve timeouts; use callTeamTimeout instead.");
    default:
      assertNever(play, "play category");
  }

  consumeClock(snapshot, rng);

  if (result === "touchdown" || result === "fieldGoal") {
    const scoringPossession = snapshot.possession;
    const scoringTeam = offenseTeam(snapshot);
    const scorerName = scoringTeam.identity.displayName;
    const kName = kickerDisplayName(scoringTeam.roster);
    const callLead = scrimmageCallPrefix(snapshot, call, defenseCall);
    awardPoints(snapshot, result);
    snapshot.lastResult = result;
    changePossession(snapshot, 25);
    const msg =
      result === "touchdown"
        ? `${situationPrefix} · ${callLead}Touchdown, ${scorerName}!`
        : `${situationPrefix} · ${callLead}${kName} hits a ${fgAttemptYards}-yard field goal.`;
    const logPlay: PlayCategory = result === "touchdown" ? play : "fieldGoal";
    addLog(snapshot, logPlay, msg, {
      offensivePossession: scoringPossession,
      playName: call.playName,
      playbook: call.playbookName,
      defensePlayName: defenseCallLabel(defenseCall)
    });
    return snapshot;
  }

  if (result === "turnover") {
    const turnoverOffense = snapshot.possession;
    const callLead = scrimmageCallPrefix(snapshot, call, defenseCall);
    snapshot.lastResult = result;
    changePossession(snapshot);
    addLog(snapshot, "pass", `${situationPrefix} · ${callLead}${qbName} throws an interception.`, {
      offensivePossession: turnoverOffense,
      playName: call.playName,
      playbook: call.playbookName,
      defensePlayName: defenseCallLabel(defenseCall)
    });
    return snapshot;
  }

  if (result === "punt") {
    const puntingSide = snapshot.possession;
    const roster = offenseTeam(snapshot).roster;
    const punterNm = punterDisplayName(roster);
    const callLead = scrimmageCallPrefix(snapshot, call, defenseCall);
    snapshot.lastResult = result;
    changePossession(snapshot, Math.max(20, 100 - (previousFieldPosition + (puntYards ?? 40))));
    addLog(snapshot, "punt", `${situationPrefix} · ${callLead}${punterNm} punts ${puntYards} yards.`, {
      offensivePossession: puntingSide,
      playName: call.playName,
      playbook: call.playbookName,
      defensePlayName: defenseCallLabel(defenseCall)
    });
    return snapshot;
  }

  if (result === "missedFieldGoal") {
    const fgOffense = snapshot.possession;
    const roster = offenseTeam(snapshot).roster;
    const kName = kickerDisplayName(roster);
    const callLead = scrimmageCallPrefix(snapshot, call, defenseCall);
    snapshot.lastResult = result;
    changePossession(snapshot, Math.max(20, 100 - previousFieldPosition));
    addLog(
      snapshot,
      "fieldGoal",
      `${situationPrefix} · ${callLead}${kName} misses a ${fgAttemptYards}-yard field goal.`,
      {
        offensivePossession: fgOffense,
        playName: call.playName,
        playbook: call.playbookName,
        defensePlayName: defenseCallLabel(defenseCall)
      }
    );
    return snapshot;
  }

  const gained = snapshot.fieldPosition - previousFieldPosition;
  const gainedFirstDown = gained >= snapshot.yardsToGo || snapshot.fieldPosition >= 90;

  if (snapshot.down === 3) {
    snapshot.stats[snapshot.possession].thirdDownAttempts += 1;
    if (gainedFirstDown) {
      snapshot.stats[snapshot.possession].thirdDownConversions += 1;
    }
  }

  if (gainedFirstDown) {
    snapshot.stats[snapshot.possession].firstDowns += 1;
    snapshot.down = 1;
    snapshot.yardsToGo = Math.min(10, 100 - snapshot.fieldPosition);
  } else if (snapshot.down === 4) {
    snapshot.lastResult = "downs";
    const downsOffense = snapshot.possession;
    const offenseName = offenseTeam(snapshot).identity.displayName;
    const callLead = scrimmageCallPrefix(snapshot, call, defenseCall);
    changePossession(snapshot);
    addLog(snapshot, play, `${situationPrefix} · ${callLead}${offenseName} turns it over on downs.`, {
      offensivePossession: downsOffense,
      playName: call.playName,
      playbook: call.playbookName,
      defensePlayName: defenseCallLabel(defenseCall)
    });
  } else {
    snapshot.down += 1;
    snapshot.yardsToGo = Math.max(1, snapshot.yardsToGo - Math.max(gained, 0));
  }

  return snapshot;
}

const TIMEOUTS_PER_HALF = 3;

function resetTimeoutsForSecondHalf(snapshot: GameSnapshot) {
  snapshot.timeoutsHome = TIMEOUTS_PER_HALF;
  snapshot.timeoutsAway = TIMEOUTS_PER_HALF;
}

/** Which side may press timeout from the active play-caller UI (offense menu vs defense menu). */
export function timeoutCallingTeam(snapshot: GameSnapshot): PossessionTeam | null {
  if (isHumanOffense(snapshot)) {
    return snapshot.possession;
  }
  if (isHumanDefense(snapshot)) {
    return snapshot.possession === "home" ? "away" : "home";
  }
  return null;
}

export function timeoutsRemainingForTeam(snapshot: GameSnapshot, team: PossessionTeam): number {
  return team === "home" ? snapshot.timeoutsHome : snapshot.timeoutsAway;
}

/**
 * Burns a timeout for the human-controlled team on the current menu (offense or defense),
 * runs off game clock, and appends a log line. No scrimmage play.
 */
export function callTeamTimeout(snapshot: GameSnapshot, rng: SeededRng): GameSnapshot {
  if (snapshot.clockSeconds <= 0) {
    return snapshot;
  }

  const caller = timeoutCallingTeam(snapshot);
  if (caller == null) {
    return snapshot;
  }

  const remainingBefore = timeoutsRemainingForTeam(snapshot, caller);
  if (remainingBefore <= 0) {
    return snapshot;
  }

  if (caller === "home") {
    snapshot.timeoutsHome -= 1;
  } else {
    snapshot.timeoutsAway -= 1;
  }

  snapshot.clockSeconds = Math.max(0, snapshot.clockSeconds - rng.nextInt(32, 52));

  const teamCanon = caller === "home" ? snapshot.home : snapshot.away;
  const teamName = teamCanon.identity.displayName;
  const left = timeoutsRemainingForTeam(snapshot, caller);
  addLog(snapshot, "timeout", `Timeout — ${teamName}. ${left} timeout${left === 1 ? "" : "s"} left this half.`, {
    offensivePossession: caller
  });

  return snapshot;
}

export function simulateQuarter(snapshot: GameSnapshot, rng: SeededRng): GameSnapshot {
  while (snapshot.clockSeconds > 0) {
    simulatePlay(snapshot, rng);
  }

  return snapshot;
}

export function simulateRemainingGame(snapshot: GameSnapshot, rng: SeededRng): GameSnapshot {
  const finalLogged = snapshot.logs.at(-1)?.message.startsWith("Final score");
  if (snapshot.quarter > 4 || (snapshot.quarter === 4 && snapshot.clockSeconds <= 0 && finalLogged)) {
    return snapshot;
  }

  const startingQuarter = snapshot.quarter;
  if (snapshot.clockSeconds > 0) {
    simulateQuarter(snapshot, rng);
  }

  for (let quarter = startingQuarter + 1; quarter <= 4; quarter += 1) {
    snapshot.quarter = quarter;
    snapshot.clockSeconds = QUARTER_SECONDS;
    if (quarter === 3) {
      resetTimeoutsForSecondHalf(snapshot);
    }
    addLog(snapshot, "run", `Start of quarter ${quarter}.`);
    simulateQuarter(snapshot, rng);
  }

  if (!snapshot.logs.at(-1)?.message.startsWith("Final score")) {
    addLog(
      snapshot,
      "run",
      `Final score ${snapshot.home.identity.displayName} ${snapshot.homeScore}, ${snapshot.away.identity.displayName} ${snapshot.awayScore}.`
    );
  }

  return snapshot;
}

export function simulateGame(
  home: CanonicalTeam,
  away: CanonicalTeam,
  seed = 12345,
  match: Partial<MatchConfig> = {}
): GameSnapshot {
  const rng = new SeededRng(seed);
  const snapshot = createGame(home, away, match);

  for (let quarter = 1; quarter <= 4; quarter += 1) {
    snapshot.quarter = quarter;
    snapshot.clockSeconds = QUARTER_SECONDS;
    if (quarter === 3) {
      resetTimeoutsForSecondHalf(snapshot);
    }
    if (quarter > 1) {
      addLog(snapshot, "run", `Start of quarter ${quarter}.`);
    }
    simulateQuarter(snapshot, rng);
  }

  addLog(snapshot, "run", `Final score ${home.identity.displayName} ${snapshot.homeScore}, ${away.identity.displayName} ${snapshot.awayScore}.`);
  return snapshot;
}
