import { Buffer } from "node:buffer";

import {
  LEGACY_STADIUM_RECORD_SIZE,
  LEGACY_TEAM_RECORD_SIZE
} from "../../src/lib/constants/legacy";
import { validateCanonicalTeam, type CanonicalTeam } from "../../src/lib/schema/team.schema";

type BinaryCursor = {
  offset: number;
};

function writeFixedString(buffer: Buffer, cursor: BinaryCursor, value: string, length: number) {
  const trimmed = value.slice(0, length);
  buffer.write(trimmed, cursor.offset, length, "latin1");
  cursor.offset += length;
}

function writeInt16(buffer: Buffer, cursor: BinaryCursor, value: number) {
  buffer.writeInt16LE(value, cursor.offset);
  cursor.offset += 2;
}

function writeInt32(buffer: Buffer, cursor: BinaryCursor, value: number) {
  buffer.writeInt32LE(value, cursor.offset);
  cursor.offset += 4;
}

function writeTeamRecord(team: CanonicalTeam): Buffer {
  const valid = validateCanonicalTeam(team);
  const buffer = Buffer.alloc(LEGACY_TEAM_RECORD_SIZE);
  const cursor: BinaryCursor = { offset: 0 };

  writeFixedString(buffer, cursor, valid.identity.city, 15);
  writeFixedString(buffer, cursor, valid.identity.mascot, 15);

  for (const rating of valid.ratings.leagueRatings) {
    writeInt16(buffer, cursor, rating);
  }

  for (const rating of valid.ratings.teamRatings) {
    writeInt16(buffer, cursor, rating);
  }

  for (const player of valid.roster.runningBacks) {
    writeFixedString(buffer, cursor, player.name, 12);
    writeInt16(buffer, cursor, player.usage);
    writeInt16(buffer, cursor, player.average);
    writeInt16(buffer, cursor, player.receptions);
    writeInt16(buffer, cursor, player.receivingAverage);
  }

  for (const player of valid.roster.receivers) {
    writeFixedString(buffer, cursor, player.name, 12);
    writeInt16(buffer, cursor, player.usage);
    writeInt16(buffer, cursor, player.average);
  }

  for (const player of valid.roster.quarterbacks) {
    writeFixedString(buffer, cursor, player.name, 12);
    writeInt16(buffer, cursor, player.usage);
    writeInt16(buffer, cursor, player.completionPct);
    writeInt16(buffer, cursor, player.interceptionPct);
    writeInt16(buffer, cursor, player.armRating);
  }

  for (const player of valid.roster.kickReturners) {
    writeFixedString(buffer, cursor, player.name, 12);
    writeInt16(buffer, cursor, player.usage);
    writeInt16(buffer, cursor, player.average);
  }

  for (const player of valid.roster.puntReturners) {
    writeFixedString(buffer, cursor, player.name, 12);
    writeInt16(buffer, cursor, player.usage);
    writeInt16(buffer, cursor, player.average);
  }

  writeFixedString(buffer, cursor, valid.roster.punter.name, 12);
  writeInt16(buffer, cursor, valid.roster.punter.puntAverage);

  for (const player of valid.roster.kickers) {
    writeFixedString(buffer, cursor, player.name, 12);
    writeInt16(buffer, cursor, player.fieldGoalAttempts);
    writeInt16(buffer, cursor, player.fieldGoalRating);
    writeInt16(buffer, cursor, player.extraPointAttempts);
    writeInt16(buffer, cursor, player.extraPointRating);
  }

  writeInt16(buffer, cursor, valid.ratings.yardsPerCompletionAdjustment);

  for (const player of valid.roster.sackLeaders) {
    writeFixedString(buffer, cursor, player.name, 12);
    writeInt16(buffer, cursor, player.total);
  }

  for (const player of valid.roster.interceptionLeaders) {
    writeFixedString(buffer, cursor, player.name, 12);
    writeInt16(buffer, cursor, player.total);
  }

  return buffer;
}

function writeStadiumRecord(team: CanonicalTeam): Buffer {
  const valid = validateCanonicalTeam(team);
  const buffer = Buffer.alloc(LEGACY_STADIUM_RECORD_SIZE);
  const cursor: BinaryCursor = { offset: 0 };

  writeFixedString(buffer, cursor, valid.identity.city, 15);
  writeFixedString(buffer, cursor, valid.identity.stadium, 30);
  writeInt32(buffer, cursor, valid.identity.attendance);
  writeFixedString(buffer, cursor, "x", 1);

  return buffer;
}

export function exportLegacyFootSeason(teams: CanonicalTeam[]) {
  const validTeams = teams.map((team) => validateCanonicalTeam(team));
  const teamBuffer = Buffer.concat(validTeams.map((team) => writeTeamRecord(team)));
  const stadiumBuffer = Buffer.concat(validTeams.map((team) => writeStadiumRecord(team)));

  return {
    stadiumBuffer,
    teamBuffer
  };
}
