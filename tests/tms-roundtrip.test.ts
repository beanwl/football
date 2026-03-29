import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { demoTeams } from "../src/lib/demo/teams";
import { exportLegacyFootSeason } from "../tools/tms/exportTms";
import { importLegacyFootSeason } from "../tools/tms/importTms";

let tempDir = "";

afterEach(async () => {
  if (tempDir) {
    await rm(tempDir, { force: true, recursive: true });
    tempDir = "";
  }
});

describe("legacy FOOT import/export", () => {
  it("round-trips exported teams back into canonical JSON", async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), "lh-football-web-"));
    const season = exportLegacyFootSeason(demoTeams);
    const footPath = path.join(tempDir, "FOOT.24");
    const stadiumPath = path.join(tempDir, "STADIUMS.24");

    await writeFile(footPath, season.teamBuffer);
    await writeFile(stadiumPath, season.stadiumBuffer);

    const imported = await importLegacyFootSeason(footPath, stadiumPath);

    expect(imported).toHaveLength(demoTeams.length);
    expect(imported[0].identity.displayName).toContain("Detroit");
    expect(imported[1].identity.displayName).toContain("Kansas City");
  });
});
