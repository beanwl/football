export const LEGACY_TEAM_RECORD_SIZE = 934;
export const LEGACY_STADIUM_RECORD_SIZE = 50;
export const LEGACY_TEAM_FILE_PREFIX = "FOOT";
export const LEGACY_STADIUM_FILE_PREFIX = "STADIUMS";

export const LEGACY_SLOT_COUNTS = {
  quarterbacks: 4,
  runningBacks: 10,
  receivers: 6,
  kickReturners: 3,
  puntReturners: 3,
  kickers: 2,
  sackLeaders: 15,
  interceptionLeaders: 10
} as const;

export const LEGACY_TEAM_FIELD_ORDER = [
  { key: "teamName", type: "string", length: 15 },
  { key: "mascot", type: "string", length: 15 },
  { key: "leagueRatings", type: "int16[]", length: 16, count: 8 },
  { key: "teamRatings", type: "int16[]", length: 10, count: 5 },
  { key: "runningBacks", type: "rb[]", count: LEGACY_SLOT_COUNTS.runningBacks },
  { key: "receivers", type: "wr[]", count: LEGACY_SLOT_COUNTS.receivers },
  { key: "quarterbacks", type: "qb[]", count: LEGACY_SLOT_COUNTS.quarterbacks },
  { key: "kickReturners", type: "returner[]", count: LEGACY_SLOT_COUNTS.kickReturners },
  { key: "puntReturners", type: "returner[]", count: LEGACY_SLOT_COUNTS.puntReturners },
  { key: "punter", type: "punter", count: 1 },
  { key: "kickers", type: "kicker[]", count: LEGACY_SLOT_COUNTS.kickers },
  { key: "yardsPerCompletionAdjustment", type: "int16", length: 2 },
  { key: "sackLeaders", type: "defender[]", count: LEGACY_SLOT_COUNTS.sackLeaders },
  { key: "interceptionLeaders", type: "defender[]", count: LEGACY_SLOT_COUNTS.interceptionLeaders }
] as const;

export const LEGACY_RULE_OPTIONS = {
  gameType: ["college", "nfl", "usfl", "afl", "wfl", "wlaf"],
  overtime: [
    "none",
    "oneQuarter",
    "competeToWin",
    "ncaa1996to2018",
    "ncaa2019to2020",
    "ncaa2021plus",
    "nfl2012to2016",
    "nfl2017plus",
    "nflPost2010plus"
  ],
  weather: ["good", "bad", "terrible", "auto"]
} as const;

export type LegacyRuleGameType = (typeof LEGACY_RULE_OPTIONS.gameType)[number];
export type LegacyOvertimeOption = (typeof LEGACY_RULE_OPTIONS.overtime)[number];
export type LegacyWeatherOption = (typeof LEGACY_RULE_OPTIONS.weather)[number];
