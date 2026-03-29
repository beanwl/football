import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

type DatasetConfig = {
  assetCandidates: string[];
  fileStem: (season: number) => string[];
  releaseTag: string;
};

type GitHubReleaseAsset = {
  browser_download_url: string;
  name: string;
};

type GitHubRelease = {
  assets: GitHubReleaseAsset[];
  tag_name: string;
};

export const NFLVERSE_DATASETS: Record<string, DatasetConfig> = {
  playerStats: {
    assetCandidates: ["csv", "csv.gz", "parquet"],
    fileStem: (season) => [`player_stats_${season}`, `player_stats_week_${season}`],
    releaseTag: "player_stats"
  },
  rosters: {
    assetCandidates: ["csv", "csv.gz", "parquet"],
    fileStem: (season) => [`roster_${season}`, `rosters_${season}`],
    releaseTag: "rosters"
  },
  schedules: {
    assetCandidates: ["csv", "csv.gz", "parquet"],
    fileStem: (season) => [`schedule_${season}`, `schedules_${season}`],
    releaseTag: "schedules"
  },
  teamStats: {
    assetCandidates: ["csv", "csv.gz", "parquet"],
    fileStem: (season) => [`team_stats_${season}`, `team_stats_week_${season}`],
    releaseTag: "team_stats"
  }
};

async function fetchGitHubRelease(tag: string): Promise<GitHubRelease> {
  const response = await fetch(`https://api.github.com/repos/nflverse/nflverse-data/releases/tags/${tag}`, {
    headers: {
      Accept: "application/vnd.github+json",
      "User-Agent": "lhg-football-web"
    }
  });

  if (!response.ok) {
    throw new Error(`Unable to load nflverse release tag "${tag}": ${response.status} ${response.statusText}`);
  }

  return (await response.json()) as GitHubRelease;
}

function pickAsset(assets: GitHubReleaseAsset[], config: DatasetConfig, season: number) {
  for (const stem of config.fileStem(season)) {
    for (const extension of config.assetCandidates) {
      const assetName = `${stem}.${extension}`;
      const asset = assets.find((candidate) => candidate.name === assetName);

      if (asset) {
        return asset;
      }
    }
  }

  return undefined;
}

async function downloadTextOrBinary(url: string) {
  const response = await fetch(url, {
    headers: {
      "User-Agent": "lhg-football-web"
    }
  });

  if (!response.ok) {
    throw new Error(`Unable to download ${url}: ${response.status} ${response.statusText}`);
  }

  return {
    arrayBuffer: await response.arrayBuffer(),
    contentType: response.headers.get("content-type") ?? "application/octet-stream"
  };
}

export async function fetchNflverseSeason(
  season: number,
  outputRoot = path.resolve("data", "raw")
) {
  const seasonOutputDir = path.join(outputRoot, String(season));
  await mkdir(seasonOutputDir, { recursive: true });

  const downloadedFiles: string[] = [];

  for (const [datasetName, config] of Object.entries(NFLVERSE_DATASETS)) {
    const release = await fetchGitHubRelease(config.releaseTag);
    const asset = pickAsset(release.assets, config, season);

    if (!asset) {
      throw new Error(`No nflverse asset found for ${datasetName} (${release.tag_name}, season ${season}).`);
    }

    const payload = await downloadTextOrBinary(asset.browser_download_url);
    const outputPath = path.join(seasonOutputDir, asset.name);

    await writeFile(outputPath, Buffer.from(payload.arrayBuffer));
    downloadedFiles.push(outputPath);
  }

  return {
    downloadedFiles,
    outputDirectory: seasonOutputDir,
    season
  };
}
