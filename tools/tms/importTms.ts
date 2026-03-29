import { readFile } from "node:fs/promises";
import path from "node:path";

import {
  LEGACY_STADIUM_RECORD_SIZE,
  LEGACY_TEAM_RECORD_SIZE
} from "../../src/lib/constants/legacy";
import {
  createEmptyCanonicalTeam,
  validateCanonicalTeam,
  type CanonicalTeam
} from "../../src/lib/schema/team.schema";

type LegacyConferenceStatType = "college" | "pro";

type BinaryCursor = {
  offset: number;
};

type LegacyConferenceMembers = {
  divisionNames: string[];
  leagueName: string;
  members: string[];
  statType: LegacyConferenceStatType;
};

function decodeFixedString(buffer: Buffer, offset: number, length: number): string {
  const raw = buffer.subarray(offset, offset + length).toString("latin1");
  return raw.replace(/\0/g, "").trim();
}

function decodeInt16(buffer: Buffer, offset: number): number {
  return buffer.readInt16LE(offset);
}

function decodeInt32(buffer: Buffer, offset: number): number {
  return buffer.readInt32LE(offset);
}

function nextString(buffer: Buffer, cursor: BinaryCursor, length: number): string {
  const value = decodeFixedString(buffer, cursor.offset, length);
  cursor.offset += length;
  return value;
}

function nextInt16(buffer: Buffer, cursor: BinaryCursor): number {
  const value = decodeInt16(buffer, cursor.offset);
  cursor.offset += 2;
  return value;
}

function readTeamIdentity(record: Buffer, yearCode: string, teamIndex: number) {
  const cursor: BinaryCursor = { offset: 0 };
  const city = nextString(record, cursor, 15);
  const mascot = nextString(record, cursor, 15);
  const leagueRatings = Array.from({ length: 8 }, () => nextInt16(record, cursor));
  const teamRatings = Array.from({ length: 5 }, () => nextInt16(record, cursor));

  return {
    city,
    cursor,
    identity: {
      city,
      displayName: [city, mascot].filter(Boolean).join(" ").trim(),
      id: `${yearCode}-${teamIndex}-${slugify([city, mascot].filter(Boolean).join("-"))}`,
      mascot,
      season: seasonFromYearCode(yearCode),
      yearCode
    },
    leagueRatings,
    teamRatings
  };
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function seasonFromYearCode(yearCode: string): number {
  const trimmed = yearCode.trim();

  if (/^\d{4}$/.test(trimmed)) {
    return Number(trimmed);
  }

  const twoDigit = Number(trimmed.slice(0, 2));
  return twoDigit >= 60 ? 1900 + twoDigit : 2000 + twoDigit;
}

function applyStadiumRecord(team: CanonicalTeam, stadiumRecord?: Buffer): CanonicalTeam {
  if (!stadiumRecord) {
    return team;
  }

  const stadiumName = decodeFixedString(stadiumRecord, 15, 30);
  const attendance = decodeInt32(stadiumRecord, 45);

  return validateCanonicalTeam({
    ...team,
    identity: {
      ...team.identity,
      attendance,
      stadium: stadiumName
    }
  });
}

function parseRunningBacks(record: Buffer, cursor: BinaryCursor) {
  return Array.from({ length: 10 }, (_, slot) => ({
    average: nextInt16(record, cursor),
    group: "rb" as const,
    name: nextString(record, cursor, 12),
    receivingAverage: nextInt16(record, cursor),
    receptions: nextInt16(record, cursor),
    slot,
    usage: nextInt16(record, cursor)
  })).map((player) => ({
    ...player,
    average: player.usage,
    receivingAverage: player.receptions,
    receptions: player.average,
    usage: player.name ? player.average : player.usage
  }));
}

function parseReceivers(record: Buffer, cursor: BinaryCursor) {
  return Array.from({ length: 6 }, (_, slot) => {
    const name = nextString(record, cursor, 12);
    const usage = nextInt16(record, cursor);
    const average = nextInt16(record, cursor);

    return {
      average,
      group: "wr" as const,
      name,
      slot,
      usage
    };
  });
}

function parseQuarterbacks(record: Buffer, cursor: BinaryCursor) {
  return Array.from({ length: 4 }, (_, slot) => ({
    armRating: nextInt16(record, cursor),
    average: 0,
    completionPct: nextInt16(record, cursor),
    group: "qb" as const,
    interceptionPct: nextInt16(record, cursor),
    name: nextString(record, cursor, 12),
    slot,
    usage: nextInt16(record, cursor)
  })).map((player) => ({
    ...player,
    armRating: player.interceptionPct,
    completionPct: player.average,
    interceptionPct: player.armRating,
    usage: player.name ? player.usage : 0
  }));
}

function parseReturners(record: Buffer, cursor: BinaryCursor, group: "kr" | "pr") {
  return Array.from({ length: 3 }, (_, slot) => {
    const name = nextString(record, cursor, 12);
    const usage = nextInt16(record, cursor);
    const average = nextInt16(record, cursor);

    return {
      average,
      group,
      name,
      slot,
      usage
    };
  });
}

function parseKickers(record: Buffer, cursor: BinaryCursor) {
  return Array.from({ length: 2 }, (_, slot) => ({
    extraPointAttempts: nextInt16(record, cursor),
    extraPointRating: nextInt16(record, cursor),
    fieldGoalAttempts: nextInt16(record, cursor),
    fieldGoalRating: nextInt16(record, cursor),
    name: nextString(record, cursor, 12),
    slot
  })).map((player) => ({
    ...player,
    extraPointAttempts: player.fieldGoalRating,
    extraPointRating: player.extraPointAttempts,
    fieldGoalAttempts: player.name ? player.fieldGoalAttempts : 0,
    fieldGoalRating: player.extraPointRating
  }));
}

function parseDefenders(record: Buffer, cursor: BinaryCursor, count: number) {
  return Array.from({ length: count }, (_, slot) => ({
    name: nextString(record, cursor, 12),
    slot,
    total: nextInt16(record, cursor)
  }));
}

function parseTeamRecord(record: Buffer, yearCode: string, teamIndex: number): CanonicalTeam {
  const header = readTeamIdentity(record, yearCode, teamIndex);
  const team = createEmptyCanonicalTeam(header.identity.season, yearCode);
  const cursor = header.cursor;

  const runningBacks = Array.from({ length: 10 }, (_, slot) => {
    const name = nextString(record, cursor, 12);
    const usage = nextInt16(record, cursor);
    const average = nextInt16(record, cursor);
    const receptions = nextInt16(record, cursor);
    const receivingAverage = nextInt16(record, cursor);

    return {
      average,
      group: "rb" as const,
      name,
      receivingAverage,
      receptions,
      slot,
      usage
    };
  });

  const receivers = parseReceivers(record, cursor);

  const quarterbacks = Array.from({ length: 4 }, (_, slot) => {
    const name = nextString(record, cursor, 12);
    const usage = nextInt16(record, cursor);
    const completionPct = nextInt16(record, cursor);
    const interceptionPct = nextInt16(record, cursor);
    const armRating = nextInt16(record, cursor);

    return {
      armRating,
      average: completionPct,
      completionPct,
      group: "qb" as const,
      interceptionPct,
      name,
      slot,
      usage
    };
  });

  const kickReturners = parseReturners(record, cursor, "kr");
  const puntReturners = parseReturners(record, cursor, "pr");
  const punter = {
    name: nextString(record, cursor, 12),
    puntAverage: nextInt16(record, cursor),
    slot: 0
  };

  const kickers = Array.from({ length: 2 }, (_, slot) => {
    const name = nextString(record, cursor, 12);
    const fieldGoalAttempts = nextInt16(record, cursor);
    const fieldGoalRating = nextInt16(record, cursor);
    const extraPointAttempts = nextInt16(record, cursor);
    const extraPointRating = nextInt16(record, cursor);

    return {
      extraPointAttempts,
      extraPointRating,
      fieldGoalAttempts,
      fieldGoalRating,
      name,
      slot
    };
  });

  const yardsPerCompletionAdjustment = nextInt16(record, cursor);
  const sackLeaders = parseDefenders(record, cursor, 15);
  const interceptionLeaders = parseDefenders(record, cursor, 10);

  return validateCanonicalTeam({
    ...team,
    identity: {
      ...team.identity,
      city: header.identity.city,
      displayName: header.identity.displayName,
      id: header.identity.id,
      mascot: header.identity.mascot
    },
    metadata: {
      generatedFrom: "legacy-import",
      provenance: {
        notes: [`Imported from ${LEGACY_TEAM_RECORD_SIZE}-byte FOOT record`],
        source: "legacy-foot",
        sourceSeason: header.identity.season
      },
      tags: ["legacy"]
    },
    ratings: {
      leagueRatings: header.leagueRatings,
      teamRatings: header.teamRatings,
      yardsPerCompletionAdjustment
    },
    roster: {
      interceptionLeaders,
      kickReturners,
      kickers,
      punter,
      puntReturners,
      quarterbacks,
      receivers,
      runningBacks,
      sackLeaders
    }
  });
}

export async function importLegacyFootSeason(teamFilePath: string, stadiumFilePath?: string) {
  const teamBuffer = await readFile(teamFilePath);
  const stadiumBuffer = stadiumFilePath ? await readFile(stadiumFilePath) : undefined;
  const yearCode = path.basename(teamFilePath).split(".").at(-1) ?? "0000";
  const teams: CanonicalTeam[] = [];

  for (let offset = 0, teamIndex = 1; offset + LEGACY_TEAM_RECORD_SIZE <= teamBuffer.length; offset += LEGACY_TEAM_RECORD_SIZE, teamIndex += 1) {
    const record = teamBuffer.subarray(offset, offset + LEGACY_TEAM_RECORD_SIZE);
    const parsedTeam = parseTeamRecord(record, yearCode, teamIndex);
    const stadiumRecord = stadiumBuffer
      ? stadiumBuffer.subarray(
          (teamIndex - 1) * LEGACY_STADIUM_RECORD_SIZE,
          teamIndex * LEGACY_STADIUM_RECORD_SIZE
        )
      : undefined;

    teams.push(applyStadiumRecord(parsedTeam, stadiumRecord));
  }

  return teams;
}

function tokenizeLegacyInput(source: string): string[] {
  const tokens: string[] = [];
  let current = "";
  let inQuotes = false;

  for (const char of source) {
    if (char === "\"") {
      inQuotes = !inQuotes;
      continue;
    }

    if (!inQuotes && (char === "," || char === "\n" || char === "\r")) {
      const trimmed = current.trim();

      if (trimmed.length > 0) {
        tokens.push(trimmed);
      }

      current = "";
      continue;
    }

    current += char;
  }

  const trimmed = current.trim();

  if (trimmed.length > 0) {
    tokens.push(trimmed);
  }

  return tokens;
}

export function parseLegacyConferenceMembers(
  source: string,
  statType: LegacyConferenceStatType
): LegacyConferenceMembers {
  const tokens = tokenizeLegacyInput(source);
  const divisionCount = statType === "pro" ? 4 : 2;
  const memberCount = statType === "pro" ? 40 : 20;
  const leagueName = tokens.shift() ?? "";
  const divisionNames = tokens.splice(0, divisionCount);
  const members = tokens.splice(0, memberCount);

  return {
    divisionNames,
    leagueName,
    members,
    statType
  };
}
