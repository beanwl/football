import { browser } from "$app/environment";

import { getDefaultSeasonFromEnv } from "./loadSeasonTeams";

export const SEASON_STORAGE_KEY = "lhg-football-active-season";

export function readStoredSeason(): number | null {
  if (!browser) {
    return null;
  }
  const raw = localStorage.getItem(SEASON_STORAGE_KEY);
  if (!raw) {
    return null;
  }
  const n = Number(raw);
  if (Number.isFinite(n) && n >= 1920 && n <= 2100) {
    return n;
  }
  return null;
}

export function writeStoredSeason(season: number): void {
  if (browser) {
    localStorage.setItem(SEASON_STORAGE_KEY, String(season));
  }
}

/** URL ?season=2024 wins, then localStorage, then env default. */
export function resolveSeasonFromBrowser(searchParams: URLSearchParams): number {
  const q = searchParams.get("season");
  if (q) {
    const n = Number(q);
    if (Number.isFinite(n) && n >= 1920 && n <= 2100) {
      return n;
    }
  }
  return readStoredSeason() ?? getDefaultSeasonFromEnv();
}
