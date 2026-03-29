import { validateCanonicalTeam, type CanonicalTeam } from "$lib/schema/team.schema";

export type TeamManifestEntry = {
  displayName: string;
  id: string;
  outputPath: string;
  season: number;
};

export type LoadSeasonTeamsResult = {
  error: string | null;
  teams: CanonicalTeam[] | null;
};

export function getDefaultSeasonFromEnv(): number {
  const raw = import.meta.env.PUBLIC_DEFAULT_SEASON;
  const n = Number(raw);
  if (Number.isFinite(n) && n >= 1900 && n <= 2100) {
    return n;
  }
  return 2024;
}

export async function fetchManifest(season: number): Promise<TeamManifestEntry[] | null> {
  const response = await fetch(`/teams/${season}/manifest.json`);
  if (!response.ok) {
    return null;
  }
  const data = (await response.json()) as unknown;
  if (!Array.isArray(data)) {
    return null;
  }
  return data as TeamManifestEntry[];
}

/**
 * Load all teams for a built NFLverse season from static assets.
 * Fails the whole load if any team JSON is missing or invalid.
 */
export async function loadTeamsForSeason(season: number): Promise<LoadSeasonTeamsResult> {
  try {
    const manifest = await fetchManifest(season);
    if (!manifest || manifest.length === 0) {
      return {
        error: `No team bundle found for ${season}. Run: npm run data:fetch -- ${season} && npm run data:normalize -- ${season} && npm run data:build-teams -- ${season}`,
        teams: null
      };
    }

    const responses = await Promise.all(
      manifest.map((entry) =>
        fetch(entry.outputPath).then((r) => {
          if (!r.ok) {
            throw new Error(`Failed to load ${entry.outputPath} (${r.status})`);
          }
          return r.json();
        })
      )
    );

    const teams = responses.map((raw) => validateCanonicalTeam(raw));
    return { error: null, teams };
  } catch (e) {
    const message = e instanceof Error ? e.message : "Unable to load season teams.";
    return { error: message, teams: null };
  }
}
