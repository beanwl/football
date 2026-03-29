#!/usr/bin/env npx tsx
/**
 * Import legacy FOOT.* (+ optional STADIUMS.*) from a local LHFB-style folder into
 * static/teams/<season>/ for the web app (same layout as nflverse build).
 *
 * Example:
 *   npm run import:lhfb -- --season 2015 --code 15E
 *   npm run import:lhfb -- --season 2004 --root D:\Games\LHGames2026\LHFB
 *
 * With --code omitted, picks the first FOOT.* found in the root or one level of subfolders.
 */

import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";

import { importLegacyFootBuffers, retagTeamsSeason } from "../../src/lib/import/legacyFoot";
import { writeCanonicalTeamBundle } from "../build/buildTeams";

type ResolvedFoot = {
  ext: string;
  footPath: string;
  stadiumPath?: string;
};

function parseArgs() {
  const args = process.argv.slice(2);
  let root = process.env.LHFB_ROOT ?? "D:\\Games\\LHGames2026\\LHFB";
  let code: string | null = null;
  let season: number | null = null;
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === "--root" && args[i + 1]) {
      root = args[i + 1];
      i += 1;
      continue;
    }
    if (args[i] === "--code" && args[i + 1]) {
      code = args[i + 1];
      i += 1;
      continue;
    }
    if (args[i] === "--season" && args[i + 1]) {
      season = Number(args[i + 1]);
      i += 1;
    }
  }
  return { code, root, season };
}

async function tryDir(dir: string, codeArg: string | null): Promise<ResolvedFoot | null> {
  const names = await readdir(dir);
  const footName = codeArg
    ? names.find((n) => n.toUpperCase() === `FOOT.${codeArg}`.toUpperCase())
    : names.find((n) => /^FOOT\./i.test(n));
  if (!footName) {
    return null;
  }
  const ext = footName.slice(5);
  const stadiumName = names.find((n) => n.toUpperCase() === `STADIUMS.${ext}`.toUpperCase());

  return {
    ext,
    footPath: path.join(dir, footName),
    stadiumPath: stadiumName ? path.join(dir, stadiumName) : undefined
  };
}

async function resolveFootPaths(root: string, codeArg: string | null): Promise<ResolvedFoot> {
  const hit = await tryDir(root, codeArg);
  if (hit) {
    return hit;
  }

  const names = await readdir(root);
  for (const name of names) {
    const sub = path.join(root, name);
    try {
      const st = await stat(sub);
      if (st.isDirectory()) {
        const inner = await tryDir(sub, codeArg);
        if (inner) {
          return inner;
        }
      }
    } catch {
      /* skip */
    }
  }

  throw new Error(
    `No FOOT${codeArg ? `.${codeArg}` : ".*"} found under ${root}. Try --code 15E or check the folder.`
  );
}

async function main() {
  const { code: codeArg, root, season } = parseArgs();
  if (season == null || !Number.isFinite(season)) {
    console.error("Usage: npm run import:lhfb -- --season <year> [--code 15E] [--root <path>]");
    process.exit(1);
  }

  const resolved = await resolveFootPaths(root, codeArg);
  const teamBytes = new Uint8Array(await readFile(resolved.footPath));
  const stadiumBytes = resolved.stadiumPath
    ? new Uint8Array(await readFile(resolved.stadiumPath))
    : undefined;

  let teams = importLegacyFootBuffers(teamBytes, resolved.ext, stadiumBytes);
  teams = retagTeamsSeason(teams, season);

  const { manifestPath } = await writeCanonicalTeamBundle(season, teams);
  console.log(`Wrote ${teams.length} teams → ${manifestPath}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
