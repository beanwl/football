import { fetchNflverseSeason } from "../nflverse/fetch";

const season = Number(process.argv[2] ?? new Date().getFullYear());

fetchNflverseSeason(season)
  .then((result) => {
    console.log(`Downloaded nflverse assets for ${result.season} into ${result.outputDirectory}`);
  })
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
