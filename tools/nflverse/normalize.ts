import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

type CsvRow = Record<string, string>;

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

function parseCsv(source: string): CsvRow[] {
  const rows: string[][] = [];
  let currentCell = "";
  let currentRow: string[] = [];
  let inQuotes = false;

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    const nextCharacter = source[index + 1];

    if (character === "\"") {
      if (inQuotes && nextCharacter === "\"") {
        currentCell += "\"";
        index += 1;
      } else {
        inQuotes = !inQuotes;
      }

      continue;
    }

    if (!inQuotes && character === ",") {
      currentRow.push(currentCell);
      currentCell = "";
      continue;
    }

    if (!inQuotes && (character === "\n" || character === "\r")) {
      if (character === "\r" && nextCharacter === "\n") {
        index += 1;
      }

      if (currentCell.length > 0 || currentRow.length > 0) {
        currentRow.push(currentCell);
        rows.push(currentRow);
      }

      currentCell = "";
      currentRow = [];
      continue;
    }

    currentCell += character;
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell);
    rows.push(currentRow);
  }

  if (rows.length === 0) {
    return [];
  }

  const [header, ...dataRows] = rows;
  return dataRows.map((row) => {
    const entry: CsvRow = {};

    for (let index = 0; index < header.length; index += 1) {
      entry[header[index]] = row[index] ?? "";
    }

    return entry;
  });
}

function readMaybeCompressed(fileBuffer: Buffer, fileName: string): string {
  if (fileName.endsWith(".csv")) {
    return fileBuffer.toString("utf8");
  }

  throw new Error(
    `Unsupported file format for normalization: ${fileName}. Fetch CSV assets or add decompression support.`
  );
}

function pickTeamCode(row: CsvRow): string | undefined {
  return (
    row.team ??
    row.team_abbr ??
    row.recent_team ??
    row.posteam ??
    row.home_team ??
    row.away_team
  );
}

function ensureTeam(snapshot: NormalizedSeasonSnapshot, teamCode: string): NormalizedTeamSnapshot {
  if (!snapshot.teams[teamCode]) {
    snapshot.teams[teamCode] = {
      playerStats: [],
      roster: [],
      schedules: [],
      teamCode,
      teamStats: []
    };
  }

  return snapshot.teams[teamCode];
}

function assignRows(
  snapshot: NormalizedSeasonSnapshot,
  datasetName: string,
  rows: CsvRow[]
) {
  for (const row of rows) {
    if (datasetName.startsWith("schedule")) {
      const home = pickTeamCode({ home_team: row.home_team });
      const away = pickTeamCode({ away_team: row.away_team });

      if (home) {
        ensureTeam(snapshot, home).schedules.push(row);
      }

      if (away) {
        ensureTeam(snapshot, away).schedules.push(row);
      }

      continue;
    }

    const teamCode = pickTeamCode(row);

    if (!teamCode) {
      continue;
    }

    const team = ensureTeam(snapshot, teamCode);

    switch (datasetName) {
      case "player_stats":
      case "player_stats_week":
        team.playerStats.push(row);
        break;
      case "roster":
      case "rosters":
        team.roster.push(row);
        break;
      case "team_stats":
      case "team_stats_week":
        team.teamStats.push(row);
        break;
      default:
        if (datasetName.startsWith("schedule")) {
          team.schedules.push(row);
          break;
        }

        throw new Error(`Unhandled nflverse dataset during normalization: ${datasetName}`);
    }
  }
}

function datasetNameFromFile(fileName: string): string {
  const baseName = fileName.replace(/\.(csv|csv\.gz|parquet)$/i, "");
  const lastUnderscore = baseName.lastIndexOf("_");

  if (lastUnderscore === -1) {
    return baseName;
  }

  const seasonSuffix = baseName.slice(lastUnderscore + 1);

  if (/^\d{4}$/.test(seasonSuffix)) {
    return baseName.slice(0, lastUnderscore);
  }

  return baseName;
}

export async function normalizeNflverseSeason(
  season: number,
  inputRoot = path.resolve("data", "raw"),
  outputRoot = path.resolve("data", "normalized")
) {
  const inputDirectory = path.join(inputRoot, String(season));
  const files = await readdir(inputDirectory);
  const snapshot: NormalizedSeasonSnapshot = {
    generatedAt: new Date().toISOString(),
    season,
    teams: {}
  };

  for (const fileName of files) {
    const filePath = path.join(inputDirectory, fileName);
    const fileBuffer = await readFile(filePath);
    const csvSource = readMaybeCompressed(fileBuffer, fileName);
    const rows = parseCsv(csvSource);
    const datasetName = datasetNameFromFile(fileName);

    assignRows(snapshot, datasetName, rows);
  }

  await mkdir(outputRoot, { recursive: true });
  const outputPath = path.join(outputRoot, `${season}.json`);
  await writeFile(outputPath, JSON.stringify(snapshot, null, 2));

  return {
    outputPath,
    snapshot
  };
}
