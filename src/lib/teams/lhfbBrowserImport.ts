import { importLegacyFootBuffers, retagTeamsSeason } from "$lib/import/legacyFoot";
import type { CanonicalTeam } from "$lib/schema/team.schema";

type FsDir = FileSystemDirectoryHandle & {
  entries(): AsyncIterableIterator<[string, FileSystemDirectoryHandle | FileSystemFileHandle]>;
};

async function* iterateDirectory(
  dir: FileSystemDirectoryHandle
): AsyncGenerator<[string, FileSystemDirectoryHandle | FileSystemFileHandle]> {
  for await (const entry of (dir as FsDir).entries()) {
    yield entry;
  }
}

export type FootCandidate = {
  extension: string;
  /** Display path relative to chosen root, e.g. `FOOT.15E` or `TEAMS\\FOOT.24` */
  footName: string;
  file: FileSystemFileHandle;
  parent: FileSystemDirectoryHandle;
};

async function collectFromDir(
  dir: FileSystemDirectoryHandle,
  prefix: string
): Promise<FootCandidate[]> {
  const candidates: FootCandidate[] = [];
  for await (const [name, handle] of iterateDirectory(dir)) {
    if (handle.kind === "file" && /^FOOT\./i.test(name)) {
      const file = handle;
      candidates.push({
        extension: name.slice(5),
        footName: prefix ? `${prefix}/${name}` : name,
        file,
        parent: dir
      });
    } else if (handle.kind === "directory") {
      const sub = handle;
      const nextPrefix = prefix ? `${prefix}/${name}` : name;
      candidates.push(...(await collectFromDir(sub, nextPrefix)));
    }
  }
  return candidates;
}

/**
 * Find all FOOT.* files under a directory the user selected (recursive).
 */
export async function listFootCandidates(root: FileSystemDirectoryHandle): Promise<FootCandidate[]> {
  const all = await collectFromDir(root, "");
  return all.sort((a, b) => a.footName.localeCompare(b.footName));
}

async function readFileBytes(handle: FileSystemFileHandle): Promise<Uint8Array> {
  const file = await handle.getFile();
  return new Uint8Array(await file.arrayBuffer());
}

async function tryStadiumBytes(
  parent: FileSystemDirectoryHandle,
  extension: string
): Promise<Uint8Array | undefined> {
  const upper = `STADIUMS.${extension}`;
  for (const name of [upper, upper.toLowerCase()]) {
    try {
      const h = await parent.getFileHandle(name);
      return readFileBytes(h);
    } catch {
      /* try next */
    }
  }
  return undefined;
}

export type LhfbFolderImportParams = {
  candidate: FootCandidate;
  leagueLabel: "college" | "pro";
  seasonYear: number;
  statsNote: string;
};

export async function importFootCandidateToTeams(
  params: LhfbFolderImportParams
): Promise<CanonicalTeam[]> {
  const { candidate, seasonYear } = params;
  const teamBytes = await readFileBytes(candidate.file);
  const stadiumBytes = await tryStadiumBytes(candidate.parent, candidate.extension);
  const teams = importLegacyFootBuffers(teamBytes, candidate.extension, stadiumBytes);
  return retagTeamsSeason(teams, seasonYear);
}
