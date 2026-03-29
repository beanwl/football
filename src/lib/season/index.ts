import { simulateGame } from "$lib/engine";
import type { CanonicalTeam } from "$lib/schema/team.schema";

import type { StoredSeason, StoredSeasonRecord } from "../persistence/local";

export type ScheduledGame = {
  awayId: string;
  homeId: string;
  id: string;
  week: number;
};

export type SeasonStandingsRow = {
  losses: number;
  pointsAgainst: number;
  pointsFor: number;
  teamId: string;
  teamName: string;
  ties: number;
  wins: number;
};

export function roundRobinSchedule(teamIds: string[]): ScheduledGame[] {
  const games: ScheduledGame[] = [];
  let week = 1;

  for (let homeIndex = 0; homeIndex < teamIds.length; homeIndex += 1) {
    for (let awayIndex = homeIndex + 1; awayIndex < teamIds.length; awayIndex += 1) {
      games.push({
        awayId: teamIds[awayIndex],
        homeId: teamIds[homeIndex],
        id: `wk${week}__${teamIds[homeIndex]}__${teamIds[awayIndex]}`,
        week
      });
      week += 1;
    }
  }

  return games;
}

export function runSeason(teams: CanonicalTeam[], seed = 12345): StoredSeason {
  const byId = new Map(teams.map((team) => [team.identity.id, team]));
  const schedule = roundRobinSchedule(teams.map((team) => team.identity.id));
  const games: StoredSeasonRecord[] = [];

  schedule.forEach((game, index) => {
    const home = byId.get(game.homeId);
    const away = byId.get(game.awayId);

    if (!home || !away) {
      return;
    }

    const result = simulateGame(home, away, seed + index);
    const winner =
      result.homeScore === result.awayScore
        ? "tie"
        : result.homeScore > result.awayScore
          ? home.identity.id
          : away.identity.id;

    games.push({
      awayScore: result.awayScore,
      gameId: game.id,
      homeScore: result.homeScore,
      playedAt: new Date().toISOString(),
      winner
    });
  });

  return {
    createdAt: new Date().toISOString(),
    games,
    id: `season-${teams[0]?.identity.season ?? 0}-${Date.now()}`,
    season: teams[0]?.identity.season ?? 0,
    teamIds: teams.map((team) => team.identity.id)
  };
}

export function buildStandings(teams: CanonicalTeam[], season: StoredSeason): SeasonStandingsRow[] {
  const map = new Map(
    teams.map((team) => [
      team.identity.id,
      {
        losses: 0,
        pointsAgainst: 0,
        pointsFor: 0,
        teamId: team.identity.id,
        teamName: `${team.identity.displayName} ${team.identity.mascot}`.trim(),
        ties: 0,
        wins: 0
      }
    ])
  );

  season.games.forEach((game) => {
    const [, homeId, awayId] = game.gameId.split("__");
    const home = map.get(homeId);
    const away = map.get(awayId);

    if (!home || !away) {
      return;
    }

    home.pointsFor += game.homeScore;
    home.pointsAgainst += game.awayScore;
    away.pointsFor += game.awayScore;
    away.pointsAgainst += game.homeScore;

    if (game.winner === "tie") {
      home.ties += 1;
      away.ties += 1;
      return;
    }

    if (game.winner === home.teamId) {
      home.wins += 1;
      away.losses += 1;
    } else {
      away.wins += 1;
      home.losses += 1;
    }
  });

  return [...map.values()].sort(
    (left, right) =>
      right.wins - left.wins ||
      left.losses - right.losses ||
      right.pointsFor - right.pointsAgainst - (left.pointsFor - left.pointsAgainst)
  );
}
