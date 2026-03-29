export type CsvRow = Record<string, string>;

export type NormalizedTeamSnapshot = {
  playerStats: CsvRow[];
  roster: CsvRow[];
  schedules: CsvRow[];
  teamCode: string;
  teamStats: CsvRow[];
};

export type NormalizedSeasonSnapshot = {
  generatedAt: string;
  season: number;
  teams: Record<string, NormalizedTeamSnapshot>;
};
