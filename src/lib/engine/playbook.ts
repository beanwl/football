import type { PlayCategory } from "./types";

export const BASIC_OFFENSE_PLAYBOOK = "BASIC offense menu (Milestone 1)";

export type BasicRunPlayId =
  | "blast"
  | "dive"
  | "offTackle"
  | "tossSweep"
  | "optionRun"
  | "drawPlay"
  | "trapMisdirection"
  | "qbSneak"
  | "powerSweep"
  | "quickPitch"
  | "quickTrap"
  | "isolation"
  | "sprintDraw"
  | "overTheTop"
  | "counter";

export type BasicPassPlayId =
  | "threeStepDrop"
  | "shortPass"
  | "mediumPass"
  | "longPass"
  | "screenPass"
  | "medPlayActionPass"
  | "longPlayActionPass"
  | "sidelinePass"
  | "rolloutPass"
  | "bootlegPass"
  | "cross"
  | "curlPass"
  | "deepPost"
  | "deepCorner";

export type BasicDirectPlayId = "punt" | "fieldGoalAttempt";

export type BasicPlayId = BasicRunPlayId | BasicPassPlayId | BasicDirectPlayId;

export type BasicRunPlay = {
  id: BasicRunPlayId;
  label: string;
  number: number;
};

export type BasicPassPlay = {
  id: BasicPassPlayId;
  label: string;
  number: number;
};

export const runPlaybook: readonly BasicRunPlay[] = [
  { id: "blast", label: "BLAST", number: 1 },
  { id: "dive", label: "DIVE", number: 2 },
  { id: "offTackle", label: "OFF TACKLE", number: 3 },
  { id: "tossSweep", label: "TOSS SWEEP", number: 4 },
  { id: "optionRun", label: "OPTION RUN", number: 5 },
  { id: "drawPlay", label: "DRAW PLAY", number: 6 },
  { id: "trapMisdirection", label: "TRAP/MISDIRECTION", number: 7 },
  { id: "qbSneak", label: "QB SNEAK", number: 8 },
  { id: "powerSweep", label: "POWER SWEEP", number: 9 },
  { id: "quickPitch", label: "QUICK PITCH", number: 10 },
  { id: "quickTrap", label: "QUICK TRAP", number: 11 },
  { id: "isolation", label: "ISOLATION", number: 12 },
  { id: "sprintDraw", label: "SPRINT DRAW", number: 13 },
  { id: "overTheTop", label: "OVER THE TOP", number: 14 },
  { id: "counter", label: "COUNTER", number: 15 }
];

export const passPlaybook: readonly BasicPassPlay[] = [
  { id: "threeStepDrop", label: "3 STEP DROP", number: 1 },
  { id: "shortPass", label: "SHORT PASS", number: 2 },
  { id: "mediumPass", label: "MEDIUM PASS", number: 3 },
  { id: "longPass", label: "LONG PASS", number: 4 },
  { id: "screenPass", label: "SCREEN PASS", number: 5 },
  { id: "medPlayActionPass", label: "MED PLAY ACT PASS", number: 6 },
  { id: "longPlayActionPass", label: "LONG PLAY ACT PASS", number: 7 },
  { id: "sidelinePass", label: "SIDELINE PASS", number: 8 },
  { id: "rolloutPass", label: "ROLLOUT PASS", number: 9 },
  { id: "bootlegPass", label: "BOOTLEG PASS", number: 10 },
  { id: "cross", label: "CROSS", number: 11 },
  { id: "curlPass", label: "CURL PASS", number: 12 },
  { id: "deepPost", label: "DEEP POST", number: 13 },
  { id: "deepCorner", label: "DEEP CORNER", number: 14 }
];

export type OffenseMenuOption = {
  action:
    | "callTimeout"
    | "openPassMenu"
    | "openRunMenu"
    | "placeholder"
    | "selectPlay"
    | "showGameStats";
  column: "footer" | "left" | "right";
  hotkey: string;
  id:
    | "callTimeout"
    | "changeSelectKicker"
    | "changeSelectQb"
    | "fieldGoalAttempt"
    | "gadgetPlay"
    | "pass"
    | "punt"
    | "qbKneelDown"
    | "run"
    | "scoutingReport"
    | "showGameStats"
    | "tenMinuteTicker";
  label: string;
  playId?: BasicPlayId;
};

/**
 * Mirrors the BASIC SELECT OFFENSE red-box options.
 * Some actions are placeholders for later parity phases.
 */
export const offenseMenuOptions: readonly OffenseMenuOption[] = [
  { action: "openRunMenu", column: "left", hotkey: "0", id: "run", label: "RUN" },
  { action: "openPassMenu", column: "left", hotkey: "1", id: "pass", label: "PASS" },
  { action: "selectPlay", column: "left", hotkey: "2", id: "punt", label: "PUNT", playId: "punt" },
  {
    action: "selectPlay",
    column: "left",
    hotkey: "3",
    id: "fieldGoalAttempt",
    label: "FIELD GOAL ATTEMPT",
    playId: "fieldGoalAttempt"
  },
  { action: "placeholder", column: "left", hotkey: "4", id: "scoutingReport", label: "SCOUTING REPORT" },
  { action: "placeholder", column: "right", hotkey: "5", id: "changeSelectQb", label: "CHANGE/SELECT QB" },
  { action: "showGameStats", column: "right", hotkey: "6", id: "showGameStats", label: "SHOW GAME STATS" },
  { action: "placeholder", column: "right", hotkey: "7", id: "qbKneelDown", label: "QB KNEEL DOWN" },
  { action: "placeholder", column: "right", hotkey: "8", id: "tenMinuteTicker", label: "TEN MINUTE TICKER" },
  { action: "placeholder", column: "right", hotkey: "9", id: "changeSelectKicker", label: "CHANGE/SELECT KICKER" },
  { action: "placeholder", column: "footer", hotkey: "G", id: "gadgetPlay", label: "GADGET PLAY" },
  { action: "callTimeout", column: "footer", hotkey: "T", id: "callTimeout", label: "CALL TIMEOUT" }
];

const BASIC_PLAY_CATEGORY_BY_ID: Readonly<Record<BasicPlayId, PlayCategory>> = {
  blast: "run",
  bootlegPass: "pass",
  counter: "run",
  cross: "pass",
  curlPass: "pass",
  deepCorner: "pass",
  deepPost: "pass",
  dive: "run",
  drawPlay: "run",
  fieldGoalAttempt: "fieldGoal",
  isolation: "run",
  longPass: "pass",
  longPlayActionPass: "pass",
  medPlayActionPass: "pass",
  mediumPass: "pass",
  offTackle: "run",
  optionRun: "run",
  overTheTop: "run",
  powerSweep: "run",
  punt: "punt",
  qbSneak: "run",
  quickPitch: "run",
  quickTrap: "run",
  rolloutPass: "pass",
  screenPass: "pass",
  shortPass: "pass",
  sidelinePass: "pass",
  sprintDraw: "run",
  threeStepDrop: "pass",
  tossSweep: "run",
  trapMisdirection: "run"
};

const BASIC_PLAY_LABEL_BY_ID: Readonly<Record<BasicPlayId, string>> = {
  blast: "BLAST",
  bootlegPass: "BOOTLEG PASS",
  counter: "COUNTER",
  cross: "CROSS",
  curlPass: "CURL PASS",
  deepCorner: "DEEP CORNER",
  deepPost: "DEEP POST",
  dive: "DIVE",
  drawPlay: "DRAW PLAY",
  fieldGoalAttempt: "FIELD GOAL ATTEMPT",
  isolation: "ISOLATION",
  longPass: "LONG PASS",
  longPlayActionPass: "LONG PLAY ACT PASS",
  medPlayActionPass: "MED PLAY ACT PASS",
  mediumPass: "MEDIUM PASS",
  offTackle: "OFF TACKLE",
  optionRun: "OPTION RUN",
  overTheTop: "OVER THE TOP",
  powerSweep: "POWER SWEEP",
  punt: "PUNT",
  qbSneak: "QB SNEAK",
  quickPitch: "QUICK PITCH",
  quickTrap: "QUICK TRAP",
  rolloutPass: "ROLLOUT PASS",
  screenPass: "SCREEN PASS",
  shortPass: "SHORT PASS",
  sidelinePass: "SIDELINE PASS",
  sprintDraw: "SPRINT DRAW",
  threeStepDrop: "3 STEP DROP",
  tossSweep: "TOSS SWEEP",
  trapMisdirection: "TRAP/MISDIRECTION"
};

export function mapBasicPlayIdToCategory(playId: BasicPlayId): PlayCategory {
  return BASIC_PLAY_CATEGORY_BY_ID[playId];
}

export function basicPlayLabel(playId: BasicPlayId): string {
  return BASIC_PLAY_LABEL_BY_ID[playId];
}

export function isPlayAllowedByCategory(playId: BasicPlayId, legal: readonly PlayCategory[]): boolean {
  const mapped = mapBasicPlayIdToCategory(playId);
  return legal.includes(mapped);
}

export type EnginePlaySelection = {
  offensePlay: PlayCategory;
  offensePlayName: string;
  offensePlaybook: string;
};

export function resolveBasicPlaySelection(playId: BasicPlayId): EnginePlaySelection {
  return {
    offensePlay: mapBasicPlayIdToCategory(playId),
    offensePlayName: basicPlayLabel(playId),
    offensePlaybook: BASIC_OFFENSE_PLAYBOOK
  };
}
