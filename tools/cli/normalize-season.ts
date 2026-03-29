import { normalizeNflverseSeason } from "../nflverse/normalize";

const season = Number(process.argv[2] ?? new Date().getFullYear());

normalizeNflverseSeason(season)
  .then((result) => {
    console.log(`Normalized nflverse season ${season} to ${result.outputPath}`);
  })
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
