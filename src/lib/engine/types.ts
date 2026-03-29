import type { CanonicalTeam } from "$lib/schema/team.schema";

export type PossessionTeam = "home" | "away";
export type Controller = "human" | "cpu";
export type PlayCategory = "run" | "pass" | "punt" | "fieldGoal" | "timeout";
export type DriveResult =
  | "touchdown"
  | "fieldGoal"
  | "turnover"
  | "downs"
  | "punt"
  | "missedFieldGoal"
  | "endHalf";

/** Board/field state after this log line (for replay UI). */
export type GameLogState = {
  awayScore: number;
  clockSeconds: number;
  down: number;
  fieldPosition: number;
  homeScore: number;
  possession: PossessionTeam;
  quarter: number;
  timeoutsAway: number;
  timeoutsHome: number;
  yardLineText: string;
  yardsToGo: number;
};

export type GameLogEntry = {
  clock: string;
  message: string;
  play: PlayCategory;
  /** Selected named play (for BASIC-style menu parity), when available. */
  playName?: string;
  /** Playbook family/name associated with playName, when available. */
  playbook?: string;
  /** Defensive call label for this snap, when available. */
  defensePlayName?: string;
  quarter: number;
  stateAfter: GameLogState;
  team: PossessionTeam;
};

export type TeamGameStats = {
  firstDowns: number;
  passingYards: number;
  punts: number;
  rushingYards: number;
  sacks: number;
  thirdDownAttempts: number;
  thirdDownConversions: number;
  turnovers: number;
};

export type GameSnapshot = {
  away: CanonicalTeam;
  /** Who calls plays for away on offense. */
  awayControl: Controller;
  awayScore: number;
  clockSeconds: number;
  down: number;
  fieldPosition: number;
  home: CanonicalTeam;
  /** Who calls plays for home on offense. */
  homeControl: Controller;
  homeScore: number;
  lastResult?: DriveResult;
  logs: GameLogEntry[];
  possession: PossessionTeam;
  quarter: number;
  /** Timeouts left this half (NFL-style reset at start of Q3). */
  timeoutsAway: number;
  timeoutsHome: number;
  stats: Record<PossessionTeam, TeamGameStats>;
  /** When set, pass logs use this roster slot for the QB name; null = lowest filled QB slot. */
  starterQbSlotAway: number | null;
  starterQbSlotHome: number | null;
  yardLineText: string;
  yardsToGo: number;
};
