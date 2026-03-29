import { validateCanonicalTeam, type CanonicalTeam } from "$lib/schema/team.schema";

export type LhfbLeague = "college" | "pro";

export type LegacyImportRecord = {
  footFileName: string;
  importedAt: string;
  league: LhfbLeague;
  season: number;
  statsNote: string;
  teams: CanonicalTeam[];
};

const DB_NAME = "lhg-football-web";
const STORE = "legacy-imports";
const DB_VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB open failed"));
    request.onsuccess = () => resolve(request.result);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: "season" });
      }
    };
  });
}

export async function saveLegacyImport(record: LegacyImportRecord): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("IndexedDB write failed"));
    tx.objectStore(STORE).put(record);
  });
}

export async function loadLegacyImport(season: number): Promise<LegacyImportRecord | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const request = tx.objectStore(STORE).get(season);
    request.onsuccess = () => {
      const raw = request.result as LegacyImportRecord | undefined;
      if (!raw?.teams?.length) {
        resolve(null);
        return;
      }
      try {
        const teams = raw.teams.map((t) => validateCanonicalTeam(t));
        resolve({ ...raw, teams });
      } catch {
        resolve(null);
      }
    };
    request.onerror = () => reject(request.error ?? new Error("IndexedDB read failed"));
  });
}

export async function listLegacyImports(): Promise<LegacyImportRecord[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const request = tx.objectStore(STORE).getAll();
    request.onsuccess = () => {
      const rows = Array.isArray(request.result) ? (request.result as LegacyImportRecord[]) : [];
      resolve(
        rows
          .filter((row) => Array.isArray(row.teams) && row.teams.length > 0)
          .sort((a, b) => b.season - a.season)
      );
    };
    request.onerror = () => reject(request.error ?? new Error("IndexedDB read failed"));
  });
}

export async function clearLegacyImport(season: number): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("IndexedDB delete failed"));
    tx.objectStore(STORE).delete(season);
  });
}
