import { createEmptyCanonicalTeam, validateCanonicalTeam, type CanonicalTeam } from "$lib/schema/team.schema";
import type { CsvRow, NormalizedSeasonSnapshot, NormalizedTeamSnapshot } from "$lib/types/nflverse";

function toNumber(value: string | undefined): number {
  const parsed = Number(value ?? "");
  return Number.isFinite(parsed) ? parsed : 0;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function pickNumber(row: CsvRow, keys: string[]): number {
  for (const key of keys) {
    if (key in row && row[key] !== "") {
      return toNumber(row[key]);
    }
  }

  return 0;
}

function pickText(row: CsvRow, keys: string[]): string {
  for (const key of keys) {
    if (key in row && row[key] !== "") {
      return row[key];
    }
  }

  return "";
}

function sortDescending(rows: CsvRow[], keys: string[]): CsvRow[] {
  return [...rows].sort((left, right) => pickNumber(right, keys) - pickNumber(left, keys));
}

function inferRuleFamily(season: number): CanonicalTeam["rules"]["family"] {
  if (season >= 2022) {
    return "nfl";
  }

  if (season >= 1991) {
    return "nfl";
  }

  return "nfl";
}

function inferEraKey(season: number): string {
  if (season >= 2025) {
    return "2025+";
  }

  if (season >= 2024) {
    return "2024";
  }

  if (season >= 2023) {
    return "2023";
  }

  if (season >= 2018) {
    return "2018-2022";
  }

  if (season >= 2016) {
    return "2016-2017";
  }

  if (season >= 2011) {
    return "2011-2015";
  }

  if (season >= 2008) {
    return "2008-2010";
  }

  if (season >= 1994) {
    return "1994-2007";
  }

  if (season >= 1978) {
    return "1978-1993";
  }

  if (season >= 1974) {
    return "1974-1977";
  }

  if (season >= 1962) {
    return "1962-1973";
  }

  return "PRE-1962";
}

function inferOvertime(season: number): CanonicalTeam["rules"]["overtime"] {
  if (season >= 2017) {
    return "nfl2017plus";
  }

  if (season >= 2012) {
    return "nfl2012to2016";
  }

  if (season >= 1974) {
    return "oneQuarter";
  }

  return "none";
}

function yearCodeFromSeason(season: number): string {
  return String(season).slice(-2);
}

function normalizeMetric(value: number, baseline: number, scale: number): number {
  return clamp(Math.round(50 + ((value - baseline) / Math.max(scale, 1)) * 15), 1, 99);
}

function teamStrengths(team: NormalizedTeamSnapshot) {
  const teamStatsRow = team.teamStats[0] ?? {};
  const pointsFor = pickNumber(teamStatsRow, ["points", "pts", "points_for"]);
  const pointsAgainst = pickNumber(teamStatsRow, ["points_allowed", "pts_allowed", "points_against"]);
  const passYards = pickNumber(teamStatsRow, ["passing_yards", "pass_yards", "pass_yds"]);
  const rushYards = pickNumber(teamStatsRow, ["rushing_yards", "rush_yards", "rush_yds"]);
  const turnovers = pickNumber(teamStatsRow, ["turnovers", "giveaways"]);
  const takeaways = pickNumber(teamStatsRow, ["takeaways", "turnovers_gained"]);
  const sacks = pickNumber(teamStatsRow, ["sacks", "sacks_def"]);
  const interceptions = pickNumber(teamStatsRow, ["interceptions", "def_interceptions"]);

  return {
    interceptions,
    passYards,
    pointsAgainst,
    pointsFor,
    rushYards,
    sacks,
    takeaways,
    turnovers
  };
}

function selectTopRows(team: NormalizedTeamSnapshot, positions: string[], count: number): CsvRow[] {
  const rows = team.roster.filter((row) => positions.includes((row.position ?? row.pos ?? "").toUpperCase()));
  return rows.slice(0, count);
}

function populateRoster(team: CanonicalTeam, snapshot: NormalizedTeamSnapshot) {
  const quarterbacks = sortDescending(
    snapshot.playerStats.filter((row) => ["QB"].includes((row.position ?? row.pos ?? "").toUpperCase())),
    ["attempts", "pass_att", "passing_att"]
  ).slice(0, team.roster.quarterbacks.length);

  team.roster.quarterbacks = team.roster.quarterbacks.map((player, slot) => {
    const row = quarterbacks[slot] ?? {};
    const attempts = pickNumber(row, ["attempts", "pass_att", "passing_att"]);
    const completions = pickNumber(row, ["completions", "pass_cmp", "passing_cmp"]);
    const interceptions = pickNumber(row, ["interceptions", "pass_int"]);
    const airYards = pickNumber(row, ["passing_yards", "pass_yards", "yards"]);

    return {
      ...player,
      armRating: normalizeMetric(airYards, 2800, 1200),
      completionPct: attempts > 0 ? clamp(Math.round((completions / attempts) * 100), 1, 99) : 0,
      interceptionPct: attempts > 0 ? clamp(Math.round((interceptions / attempts) * 100), 0, 99) : 0,
      name: pickText(row, ["player_name", "full_name", "player_display_name"]) || player.name,
      usage: attempts
    };
  });

  const runningBacks = sortDescending(
    snapshot.playerStats.filter((row) =>
      ["RB", "HB", "FB"].includes((row.position ?? row.pos ?? "").toUpperCase())
    ),
    ["carries", "rushing_att", "attempts"]
  ).slice(0, team.roster.runningBacks.length);

  team.roster.runningBacks = team.roster.runningBacks.map((player, slot) => {
    const row = runningBacks[slot] ?? {};
    const carries = pickNumber(row, ["carries", "rushing_att", "attempts"]);
    const rushingYards = pickNumber(row, ["rushing_yards", "rush_yards", "yards"]);
    const receptions = pickNumber(row, ["receptions", "targets_receptions", "rec"]);
    const receivingYards = pickNumber(row, ["receiving_yards", "rec_yards"]);

    return {
      ...player,
      average: carries > 0 ? clamp(Math.round((rushingYards / carries) * 10), 0, 99) : 0,
      name: pickText(row, ["player_name", "full_name", "player_display_name"]) || player.name,
      receivingAverage: receptions > 0 ? clamp(Math.round((receivingYards / receptions) * 10), 0, 99) : 0,
      receptions,
      usage: carries
    };
  });

  const receivers = sortDescending(
    snapshot.playerStats.filter((row) =>
      ["WR", "TE", "RB"].includes((row.position ?? row.pos ?? "").toUpperCase())
    ),
    ["receptions", "targets_receptions", "rec"]
  ).slice(0, team.roster.receivers.length);

  team.roster.receivers = team.roster.receivers.map((player, slot) => {
    const row = receivers[slot] ?? {};
    const receptions = pickNumber(row, ["receptions", "targets_receptions", "rec"]);
    const receivingYards = pickNumber(row, ["receiving_yards", "rec_yards"]);

    return {
      ...player,
      average: receptions > 0 ? clamp(Math.round((receivingYards / receptions) * 10), 0, 99) : 0,
      name: pickText(row, ["player_name", "full_name", "player_display_name"]) || player.name,
      usage: receptions
    };
  });

  const returnCandidates = sortDescending(snapshot.playerStats, ["kick_returns", "punt_returns", "returns"]);

  team.roster.kickReturners = team.roster.kickReturners.map((player, slot) => {
    const row = returnCandidates[slot] ?? {};
    const returns = pickNumber(row, ["kick_returns", "returns", "kick_ret"]);
    const returnYards = pickNumber(row, ["kick_return_yards", "return_yards", "kick_ret_yards"]);

    return {
      ...player,
      average: returns > 0 ? clamp(Math.round((returnYards / returns) * 10), 0, 99) : 0,
      name: pickText(row, ["player_name", "full_name", "player_display_name"]) || player.name,
      usage: returns
    };
  });

  team.roster.puntReturners = team.roster.puntReturners.map((player, slot) => {
    const row = returnCandidates[slot] ?? {};
    const returns = pickNumber(row, ["punt_returns", "returns", "punt_ret"]);
    const returnYards = pickNumber(row, ["punt_return_yards", "return_yards", "punt_ret_yards"]);

    return {
      ...player,
      average: returns > 0 ? clamp(Math.round((returnYards / returns) * 10), 0, 99) : 0,
      name: pickText(row, ["player_name", "full_name", "player_display_name"]) || player.name,
      usage: returns
    };
  });

  const kickers = sortDescending(
    snapshot.playerStats.filter((row) => ["K"].includes((row.position ?? row.pos ?? "").toUpperCase())),
    ["field_goals_att", "fg_att", "attempts"]
  ).slice(0, team.roster.kickers.length);

  team.roster.kickers = team.roster.kickers.map((player, slot) => {
    const row = kickers[slot] ?? {};
    const fgAtt = pickNumber(row, ["field_goals_att", "fg_att", "attempts"]);
    const fgMade = pickNumber(row, ["field_goals_made", "fg_made", "made"]);
    const xpAtt = pickNumber(row, ["extra_points_att", "xp_att"]);
    const xpMade = pickNumber(row, ["extra_points_made", "xp_made"]);

    return {
      ...player,
      extraPointAttempts: xpAtt,
      extraPointRating: xpAtt > 0 ? clamp(Math.round((xpMade / xpAtt) * 100), 0, 99) : 0,
      fieldGoalAttempts: fgAtt,
      fieldGoalRating: fgAtt > 0 ? clamp(Math.round((fgMade / fgAtt) * 100), 0, 99) : 0,
      name: pickText(row, ["player_name", "full_name", "player_display_name"]) || player.name
    };
  });

  const punters = sortDescending(
    snapshot.playerStats.filter((row) => ["P"].includes((row.position ?? row.pos ?? "").toUpperCase())),
    ["punts", "punt_att", "attempts"]
  );
  const punter = punters[0] ?? {};
  const puntAtt = pickNumber(punter, ["punts", "punt_att", "attempts"]);
  const puntYards = pickNumber(punter, ["punt_yards", "punting_yards", "yards"]);

  team.roster.punter = {
    ...team.roster.punter,
    name: pickText(punter, ["player_name", "full_name", "player_display_name"]) || team.roster.punter.name,
    puntAverage: puntAtt > 0 ? clamp(Math.round((puntYards / puntAtt) * 10), 0, 99) : 0
  };

  const passRushCandidates = selectTopRows(snapshot, ["DE", "DT", "LB", "OLB", "ILB"], team.roster.sackLeaders.length);
  team.roster.sackLeaders = team.roster.sackLeaders.map((player, slot) => {
    const row = passRushCandidates[slot] ?? {};
    return {
      ...player,
      name: pickText(row, ["player_name", "full_name", "player_display_name"]) || player.name,
      total: pickNumber(row, ["sacks", "def_sacks"])
    };
  });

  const coverageCandidates = selectTopRows(
    snapshot,
    ["CB", "S", "FS", "SS", "DB", "LB"],
    team.roster.interceptionLeaders.length
  );
  team.roster.interceptionLeaders = team.roster.interceptionLeaders.map((player, slot) => {
    const row = coverageCandidates[slot] ?? {};
    return {
      ...player,
      name: pickText(row, ["player_name", "full_name", "player_display_name"]) || player.name,
      total: pickNumber(row, ["interceptions", "def_interceptions", "ints"])
    };
  });
}

export function buildCanonicalTeamFromNflverse(
  snapshot: NormalizedTeamSnapshot,
  season: number
): CanonicalTeam {
  const team = createEmptyCanonicalTeam(season, yearCodeFromSeason(season));
  const stats = teamStrengths(snapshot);
  const teamName = pickText(snapshot.teamStats[0] ?? {}, ["team_name", "team", "team_abbr"]) || snapshot.teamCode;

  team.identity = {
    ...team.identity,
    city: teamName,
    displayName: teamName,
    id: `${season}-${snapshot.teamCode.toLowerCase()}`,
    mascot: "",
    yearCode: yearCodeFromSeason(season)
  };

  team.rules = {
    eraKey: inferEraKey(season),
    family: inferRuleFamily(season),
    overtime: inferOvertime(season),
    weatherDefault: "auto"
  };

  team.ratings = {
    leagueRatings: [
      normalizeMetric(stats.pointsFor, 350, 120),
      normalizeMetric(stats.pointsAgainst * -1, -350, 120),
      normalizeMetric(stats.passYards, 3800, 1000),
      normalizeMetric(stats.rushYards, 1800, 500),
      normalizeMetric(stats.takeaways - stats.turnovers, 0, 12),
      normalizeMetric(stats.sacks, 40, 15),
      normalizeMetric(stats.interceptions, 14, 8),
      normalizeMetric(stats.pointsFor - stats.pointsAgainst, 0, 120)
    ],
    teamRatings: [
      normalizeMetric(stats.passYards, 3800, 1000),
      normalizeMetric(stats.rushYards, 1800, 500),
      normalizeMetric(stats.pointsAgainst * -1, -350, 120),
      normalizeMetric(stats.takeaways, 22, 10),
      normalizeMetric(stats.turnovers * -1, -22, 10)
    ],
    yardsPerCompletionAdjustment: clamp(Math.round((stats.passYards / Math.max(1, stats.pointsFor || 1)) * 3), 0, 99)
  };

  team.metadata = {
    generatedFrom: "nflverse-build",
    provenance: {
      importedAt: new Date().toISOString(),
      notes: ["Generated from normalized nflverse season snapshot."],
      source: "nflverse",
      sourceSeason: season
    },
    tags: ["generated", snapshot.teamCode]
  };

  populateRoster(team, snapshot);
  return validateCanonicalTeam(team);
}

export function buildCanonicalTeamsFromSeason(snapshot: NormalizedSeasonSnapshot): CanonicalTeam[] {
  return Object.values(snapshot.teams).map((team) => buildCanonicalTeamFromNflverse(team, snapshot.season));
}
