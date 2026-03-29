import { buildTeamsFromNormalizedSeason, exportLegacyBundleFromNormalizedSeason } from "../build/buildTeams";

const season = Number(process.argv[2] ?? new Date().getFullYear());
const exportLegacy = process.argv.includes("--legacy");

buildTeamsFromNormalizedSeason(season)
  .then(async (result) => {
    console.log(`Built ${result.teams.length} team bundles for ${season}. Manifest: ${result.manifestPath}`);

    if (exportLegacy) {
      const legacy = await exportLegacyBundleFromNormalizedSeason(season);
      console.log(`Exported legacy files to ${legacy.footPath} and ${legacy.stadiumPath}`);
    }
  })
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
