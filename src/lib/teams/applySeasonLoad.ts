import { demoTeams } from "$lib/demo/teams";
import type { CanonicalTeam } from "$lib/schema/team.schema";
import { loadLegacyImport } from "$lib/persistence/legacyImportCache";

import { loadTeamsForSeason } from "./loadSeasonTeams";

export type ActiveRoster = {
  activeTeams: CanonicalTeam[];
  rosterError: string | null;
  rosterSource: "demo" | "legacy-import" | "nflverse";
};

export async function applySeasonLoad(seasonYear: number): Promise<ActiveRoster> {
  const { teams, error } = await loadTeamsForSeason(seasonYear);
  if (teams?.length) {
    return { activeTeams: teams, rosterError: null, rosterSource: "nflverse" };
  }
  const legacy = await loadLegacyImport(seasonYear);
  if (legacy?.teams.length) {
    return {
      activeTeams: legacy.teams,
      rosterError: null,
      rosterSource: "legacy-import"
    };
  }
  return {
    activeTeams: demoTeams,
    rosterError: error,
    rosterSource: "demo"
  };
}
