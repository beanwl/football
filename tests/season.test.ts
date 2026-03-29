import { describe, expect, it } from "vitest";

import { demoTeams } from "../src/lib/demo/teams";
import { buildStandings, roundRobinSchedule, runSeason } from "../src/lib/season";

describe("season flow", () => {
  it("builds a round robin schedule", () => {
    const schedule = roundRobinSchedule(demoTeams.map((team) => team.identity.id));
    expect(schedule.length).toBe(1);
  });

  it("simulates a season and builds standings", () => {
    const season = runSeason(demoTeams, 999);
    const standings = buildStandings(demoTeams, season);

    expect(season.games.length).toBeGreaterThan(0);
    expect(standings).toHaveLength(demoTeams.length);
  });
});
