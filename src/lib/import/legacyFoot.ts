import { createEmptyCanonicalTeam, validateCanonicalTeam, type CanonicalTeam } from "$lib/schema/team.schema";

const TEAM_RECORD_SIZE = 934;
const STADIUM_RECORD_SIZE = 50;

function decodeString(bytes: Uint8Array, offset: number, length: number): string {
  return new TextDecoder("latin1").decode(bytes.slice(offset, offset + length)).replace(/\0/g, "").trim();
}

function readInt16(bytes: Uint8Array, offset: number): number {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getInt16(offset, true);
}

function readInt32(bytes: Uint8Array, offset: number): number {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getInt32(offset, true);
}

function yearCodeToSeason(yearCode: string): number {
  if (/^\d{4}$/.test(yearCode)) {
    return Number(yearCode);
  }

  const yy = Number(yearCode.slice(0, 2));
  return yy >= 60 ? 1900 + yy : 2000 + yy;
}

function slugify(input: string): string {
  return input.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

function nonNeg(n: number): number {
  return Math.max(0, Math.trunc(n));
}

function pct0to100(n: number): number {
  return Math.min(100, Math.max(0, Math.trunc(n)));
}

/**
 * FOOT.* binaries often fill unused roster slots with -1 or other negatives.
 * Zod expects >= 0 (and 0–100 for QB percentages).
 */
function sanitizeLegacyTeam(team: ReturnType<typeof createEmptyCanonicalTeam>): void {
  team.identity.attendance = nonNeg(team.identity.attendance);

  for (const qb of team.roster.quarterbacks) {
    qb.usage = nonNeg(qb.usage);
    qb.armRating = nonNeg(qb.armRating);
    qb.completionPct = pct0to100(qb.completionPct);
    qb.interceptionPct = pct0to100(qb.interceptionPct);
    qb.average = nonNeg(qb.average);
  }

  for (const rb of team.roster.runningBacks) {
    rb.usage = nonNeg(rb.usage);
    rb.average = nonNeg(rb.average);
    rb.receptions = nonNeg(rb.receptions);
    rb.receivingAverage = nonNeg(rb.receivingAverage);
  }

  for (const wr of team.roster.receivers) {
    wr.usage = nonNeg(wr.usage);
    wr.average = nonNeg(wr.average);
  }

  for (const row of [...team.roster.kickReturners, ...team.roster.puntReturners]) {
    row.usage = nonNeg(row.usage);
    row.average = nonNeg(row.average);
  }

  team.roster.punter.puntAverage = nonNeg(team.roster.punter.puntAverage);

  for (const k of team.roster.kickers) {
    k.fieldGoalAttempts = nonNeg(k.fieldGoalAttempts);
    k.fieldGoalRating = nonNeg(k.fieldGoalRating);
    k.extraPointAttempts = nonNeg(k.extraPointAttempts);
    k.extraPointRating = nonNeg(k.extraPointRating);
  }

  for (const d of [...team.roster.sackLeaders, ...team.roster.interceptionLeaders]) {
    d.total = nonNeg(d.total);
  }
}

/** Normalize calendar season on imported teams (for cache / static folder key). */
export function retagTeamsSeason(teams: CanonicalTeam[], season: number): CanonicalTeam[] {
  return teams.map((team) => ({
    ...team,
    identity: { ...team.identity, season }
  }));
}

export function importLegacyFootBuffers(
  teamBytes: Uint8Array,
  yearCode: string,
  stadiumBytes?: Uint8Array
): CanonicalTeam[] {
  const teams: CanonicalTeam[] = [];
  const season = yearCodeToSeason(yearCode);

  for (let offset = 0, index = 1; offset + TEAM_RECORD_SIZE <= teamBytes.length; offset += TEAM_RECORD_SIZE, index += 1) {
    const record = teamBytes.slice(offset, offset + TEAM_RECORD_SIZE);
    let cursor = 0;

    const cityRaw = decodeString(record, cursor, 15).trim();
    cursor += 15;
    const mascotRaw = decodeString(record, cursor, 15).trim();
    cursor += 15;

    if (!cityRaw && !mascotRaw) {
      continue;
    }

    const city = cityRaw || "Unknown";
    const mascot = mascotRaw || "Team";

    const team = createEmptyCanonicalTeam(season, yearCode);
    team.identity = {
      ...team.identity,
      city,
      displayName: [cityRaw || city, mascotRaw || mascot].filter(Boolean).join(" ").trim(),
      id: `${yearCode}-${index}-${slugify([city, mascot].filter(Boolean).join("-"))}`,
      mascot
    };

    team.ratings.leagueRatings = Array.from({ length: 8 }, () => {
      const value = readInt16(record, cursor);
      cursor += 2;
      return value;
    });

    team.ratings.teamRatings = Array.from({ length: 5 }, () => {
      const value = readInt16(record, cursor);
      cursor += 2;
      return value;
    });

    team.roster.runningBacks = team.roster.runningBacks.map((player, slot) => {
      const name = decodeString(record, cursor, 12);
      cursor += 12;
      const usage = readInt16(record, cursor);
      cursor += 2;
      const average = readInt16(record, cursor);
      cursor += 2;
      const receptions = readInt16(record, cursor);
      cursor += 2;
      const receivingAverage = readInt16(record, cursor);
      cursor += 2;

      return { ...player, average, name, receivingAverage, receptions, slot, usage };
    });

    team.roster.receivers = team.roster.receivers.map((player, slot) => {
      const name = decodeString(record, cursor, 12);
      cursor += 12;
      const usage = readInt16(record, cursor);
      cursor += 2;
      const average = readInt16(record, cursor);
      cursor += 2;

      return { ...player, average, name, slot, usage };
    });

    team.roster.quarterbacks = team.roster.quarterbacks.map((player, slot) => {
      const name = decodeString(record, cursor, 12);
      cursor += 12;
      const usage = readInt16(record, cursor);
      cursor += 2;
      const completionPct = readInt16(record, cursor);
      cursor += 2;
      const interceptionPct = readInt16(record, cursor);
      cursor += 2;
      const armRating = readInt16(record, cursor);
      cursor += 2;

      return { ...player, armRating, completionPct, interceptionPct, name, slot, usage };
    });

    for (const group of [team.roster.kickReturners, team.roster.puntReturners]) {
      group.forEach((player, slot) => {
        const name = decodeString(record, cursor, 12);
        cursor += 12;
        const usage = readInt16(record, cursor);
        cursor += 2;
        const average = readInt16(record, cursor);
        cursor += 2;
        Object.assign(player, { average, name, slot, usage });
      });
    }

    team.roster.punter = {
      name: decodeString(record, cursor, 12),
      puntAverage: readInt16(record, cursor + 12),
      slot: 0
    };
    cursor += 14;

    team.roster.kickers = team.roster.kickers.map((player, slot) => {
      const name = decodeString(record, cursor, 12);
      cursor += 12;
      const fieldGoalAttempts = readInt16(record, cursor);
      cursor += 2;
      const fieldGoalRating = readInt16(record, cursor);
      cursor += 2;
      const extraPointAttempts = readInt16(record, cursor);
      cursor += 2;
      const extraPointRating = readInt16(record, cursor);
      cursor += 2;

      return {
        ...player,
        extraPointAttempts,
        extraPointRating,
        fieldGoalAttempts,
        fieldGoalRating,
        name,
        slot
      };
    });

    team.ratings.yardsPerCompletionAdjustment = readInt16(record, cursor);
    cursor += 2;

    team.roster.sackLeaders = team.roster.sackLeaders.map((player, slot) => {
      const name = decodeString(record, cursor, 12);
      cursor += 12;
      const total = readInt16(record, cursor);
      cursor += 2;
      return { ...player, name, slot, total };
    });

    team.roster.interceptionLeaders = team.roster.interceptionLeaders.map((player, slot) => {
      const name = decodeString(record, cursor, 12);
      cursor += 12;
      const total = readInt16(record, cursor);
      cursor += 2;
      return { ...player, name, slot, total };
    });

    if (stadiumBytes && stadiumBytes.length >= index * STADIUM_RECORD_SIZE) {
      const stadiumRecord = stadiumBytes.slice((index - 1) * STADIUM_RECORD_SIZE, index * STADIUM_RECORD_SIZE);
      team.identity.stadium = decodeString(stadiumRecord, 15, 30);
      team.identity.attendance = readInt32(stadiumRecord, 45);
    }

    team.metadata = {
      generatedFrom: "legacy-import",
      provenance: {
        importedAt: new Date().toISOString(),
        notes: ["Imported from browser-uploaded LH FOOT/STADIUMS files."],
        source: "legacy-foot",
        sourceSeason: season
      },
      tags: ["imported"]
    };

    sanitizeLegacyTeam(team);
    teams.push(validateCanonicalTeam(team));
  }

  return teams;
}
