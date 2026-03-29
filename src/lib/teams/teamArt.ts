import type { CanonicalTeam } from "$lib/schema/team.schema";

import { eraHelmetDataUrl } from "$lib/teams/eraHelmet";

const artCache = new Map<string, string | null>();

function trim(value: string | undefined): string {
  return value?.trim() ?? "";
}

function candidateTitles(team: CanonicalTeam): string[] {
  const city = trim(team.identity.city);
  const displayName = trim(team.identity.displayName);
  const mascot = trim(team.identity.mascot);
  const joined = [displayName, mascot].filter(Boolean).join(" ");
  const cityMascot = [city, mascot].filter(Boolean).join(" ");

  return [
    `${joined} football`,
    joined,
    `${cityMascot} football`,
    cityMascot,
    displayName,
    `${displayName} football`
  ].filter(Boolean);
}

function candidateLogoQueries(team: CanonicalTeam): string[] {
  const city = trim(team.identity.city);
  const displayName = trim(team.identity.displayName);
  const mascot = trim(team.identity.mascot);
  const joined = [displayName, mascot].filter(Boolean).join(" ");
  const cityMascot = [city, mascot].filter(Boolean).join(" ");

  return [
    `${joined} logo`,
    `${joined} wordmark`,
    `${cityMascot} logo`,
    `${cityMascot} wordmark`,
    `${displayName} logo`,
    `${displayName} football logo`
  ].filter(Boolean);
}

function initials(team: CanonicalTeam): string {
  const raw = [team.identity.displayName, team.identity.mascot].filter(Boolean).join(" ").trim();
  const tokens = raw.split(/\s+/).filter(Boolean);
  return (tokens[0]?.[0] ?? "T") + (tokens.at(-1)?.[0] ?? "M");
}

function fallbackColor(seed: string): string {
  let hash = 0;
  for (const ch of seed) {
    hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  }

  const palette = ["#0f766e", "#1d4ed8", "#7c3aed", "#b45309", "#be123c", "#166534"];
  return palette[hash % palette.length];
}

function buildFallbackBadge(team: CanonicalTeam): string {
  const label = initials(team).toUpperCase();
  const fill = fallbackColor(`${team.identity.season}:${team.identity.id}`);
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160">
      <rect width="160" height="160" rx="24" fill="${fill}" />
      <circle cx="80" cy="80" r="56" fill="rgba(255,255,255,0.14)" />
      <text
        x="80"
        y="94"
        fill="#f8fafc"
        font-size="56"
        font-family="Arial, Helvetica, sans-serif"
        font-weight="700"
        text-anchor="middle"
      >${label}</text>
    </svg>
  `.trim();

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

async function fetchThumb(title: string): Promise<string | null> {
  const url = new URL("https://commons.wikimedia.org/w/api.php");
  url.searchParams.set("action", "query");
  url.searchParams.set("format", "json");
  url.searchParams.set("origin", "*");
  url.searchParams.set("generator", "search");
  url.searchParams.set("gsrnamespace", "6");
  url.searchParams.set("gsrsearch", title);
  url.searchParams.set("prop", "imageinfo");
  url.searchParams.set("iiprop", "url");
  url.searchParams.set("iiurlwidth", "180");

  const res = await fetch(url.toString());
  if (!res.ok) {
    return null;
  }

  const data = (await res.json()) as {
    query?: {
      pages?: Record<string, { thumbnail?: { source?: string } }>;
    };
  };

  const pages = Object.values(data.query?.pages ?? {});
  for (const page of pages) {
    const source = (page as { imageinfo?: { thumburl?: string; url?: string }[] }).imageinfo?.[0];
    const thumb = source?.thumburl?.trim() || source?.url?.trim();
    if (thumb) {
      return thumb;
    }
  }

  return null;
}

async function fetchPageThumb(title: string): Promise<string | null> {
  const url = new URL("https://en.wikipedia.org/w/api.php");
  url.searchParams.set("action", "query");
  url.searchParams.set("format", "json");
  url.searchParams.set("origin", "*");
  url.searchParams.set("prop", "pageimages");
  url.searchParams.set("pithumbsize", "200");
  url.searchParams.set("redirects", "1");
  url.searchParams.set("titles", title);

  const res = await fetch(url.toString());
  if (!res.ok) {
    return null;
  }

  const data = (await res.json()) as {
    query?: {
      pages?: Record<string, { thumbnail?: { source?: string } }>;
    };
  };

  const pages = Object.values(data.query?.pages ?? {});
  for (const page of pages) {
    const source = page.thumbnail?.source?.trim();
    if (source) {
      return source;
    }
  }

  return null;
}

export async function loadTeamArt(team: CanonicalTeam): Promise<string | null> {
  const cacheKey = `${team.identity.season}:${team.identity.id}`;
  if (artCache.has(cacheKey)) {
    return artCache.get(cacheKey) ?? null;
  }

  const eraHelmet = eraHelmetDataUrl(team);
  if (eraHelmet) {
    artCache.set(cacheKey, eraHelmet);
    return eraHelmet;
  }

  for (const query of candidateLogoQueries(team)) {
    try {
      const source = await fetchThumb(query);
      if (source) {
        artCache.set(cacheKey, source);
        return source;
      }
    } catch {
      // Fall through to the next candidate query.
    }
  }

  for (const title of candidateTitles(team)) {
    try {
      const source = await fetchPageThumb(title);
      if (source) {
        artCache.set(cacheKey, source);
        return source;
      }
    } catch {
      // Fall through to the next candidate title.
    }
  }

  const fallback = buildFallbackBadge(team);
  artCache.set(cacheKey, fallback);
  return fallback;
}
