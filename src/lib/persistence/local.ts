const STORAGE_KEY = "lh-football-web";

export type StoredSeasonRecord = {
  awayScore: number;
  gameId: string;
  homeScore: number;
  playedAt: string;
  winner: string | "tie";
};

export type StoredSeason = {
  createdAt: string;
  games: StoredSeasonRecord[];
  id: string;
  season: number;
  teamIds: string[];
};

type StorageShape = {
  seasons: StoredSeason[];
};

function emptyStorage(): StorageShape {
  return {
    seasons: []
  };
}

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

export function loadAppStorage(): StorageShape {
  if (!isBrowser()) {
    return emptyStorage();
  }

  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return emptyStorage();
  }

  try {
    return JSON.parse(raw) as StorageShape;
  } catch {
    return emptyStorage();
  }
}

export function saveAppStorage(value: StorageShape) {
  if (!isBrowser()) {
    return;
  }

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
}

export function saveSeason(season: StoredSeason) {
  const storage = loadAppStorage();
  const seasons = storage.seasons.filter((entry) => entry.id !== season.id);
  seasons.push(season);
  saveAppStorage({ seasons });
}

export function listSavedSeasons(): StoredSeason[] {
  return loadAppStorage().seasons;
}
