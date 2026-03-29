/**
 * Stylized era-inspired helmet SVGs for NFL teams (original artwork).
 * Year ranges follow public references such as [The Helmet Project](https://www.nationalchamps.net/Helmet_Project/).
 */

import type { CanonicalTeam } from "$lib/schema/team.schema";

import { resolveNflAbbreviation } from "./nflAbbreviation";

/** Data URL suitable for <img src> / SVG <image href>. */
export function eraHelmetDataUrl(team: CanonicalTeam): string | null {
  if (team.rules.family !== "nfl") {
    return null;
  }
  const abbr = resolveNflAbbreviation(team);
  if (!abbr) {
    return null;
  }
  const svg = buildNflHelmetSvg(abbr, team.identity.season);
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function buildNflHelmetSvg(abbr: string, season: number): string {
  switch (abbr) {
    case "sf":
      return helmet49ers(season);
    case "sea":
      return helmetSeahawks(season);
    default:
      return helmetGeneric(abbr);
  }
}

/** San Francisco — silver (pre-1964) vs gold shell with classic striping (1964+ incl. 1989). */
function helmet49ers(season: number): string {
  if (season < 1964) {
    return domeHelmet({
      shellTop: "#d4d4d4",
      shellBottom: "#9ca3af",
      centerStripe: "#b91c1c",
      stripeWidth: 5,
      mask: "#9ca3af",
      label: "SF"
    });
  }

  return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 118" width="100" height="118">
  <defs>
    <linearGradient id="sfGold" x1="0" x2="0" y1="0" y2="1">
      <stop offset="0" stop-color="#e8c547"/>
      <stop offset="0.55" stop-color="#c9a019"/>
      <stop offset="1" stop-color="#a67c00"/>
    </linearGradient>
  </defs>
  <ellipse cx="50" cy="54" rx="36" ry="42" fill="url(#sfGold)" stroke="#5c4a12" stroke-width="1.2"/>
  <line x1="50" y1="14" x2="50" y2="94" stroke="#b91c1c" stroke-width="9" stroke-linecap="round"/>
  <line x1="50" y1="18" x2="50" y2="90" stroke="#ffffff" stroke-width="3.5" stroke-linecap="round"/>
  <ellipse cx="50" cy="48" rx="15" ry="11" fill="#991b1b" stroke="#1f2937" stroke-width="0.8"/>
  <text x="50" y="52" text-anchor="middle" font-size="10" fill="#fefce8" font-family="system-ui,Segoe UI,sans-serif" font-weight="800">SF</text>
  <path d="M 18 56 Q 50 96 82 56" fill="none" stroke="#9ca3af" stroke-width="3.2" stroke-linecap="round"/>
  <line x1="30" y1="60" x2="70" y2="60" stroke="#9ca3af" stroke-width="2.8" stroke-linecap="round"/>
  <line x1="34" y1="68" x2="66" y2="68" stroke="#9ca3af" stroke-width="2.4" stroke-linecap="round"/>
</svg>`.trim();
}

/** Seattle — era shell / mask colors by season (1976–1982 silver, 1983–2001 silver + blue mask, etc.). */
function helmetSeahawks(season: number): string {
  if (season <= 1982) {
    return domeHelmet({
      shellTop: "#d1d5db",
      shellBottom: "#9ca3af",
      centerStripe: "#00685e",
      stripeWidth: 4,
      mask: "#9ca3af",
      label: "SEA",
      accentOrb: { fill: "#0c4a6e", ring: "#15803d" }
    });
  }
  if (season <= 2001) {
    return domeHelmet({
      shellTop: "#e5e7eb",
      shellBottom: "#9ca3af",
      centerStripe: "#003594",
      stripeWidth: 4,
      mask: "#003594",
      label: "SEA",
      accentOrb: { fill: "#0c4a6e", ring: "#15803d" }
    });
  }
  if (season <= 2011) {
    return domeHelmet({
      shellTop: "#3b82c4",
      shellBottom: "#1e3a5f",
      centerStripe: "#69c3dd",
      stripeWidth: 5,
      mask: "#0f172a",
      label: "SEA"
    });
  }
  return domeHelmet({
    shellTop: "#1e293b",
    shellBottom: "#0f172a",
    centerStripe: "#64748b",
    stripeWidth: 4,
    mask: "#0f172a",
    label: "SEA",
    accentOrb: { fill: "#16a34a", ring: "#22c55e" }
  });
}

type DomeOpts = {
  shellTop: string;
  shellBottom: string;
  centerStripe: string;
  stripeWidth: number;
  mask: string;
  label: string;
  accentOrb?: { fill: string; ring: string };
};

function domeHelmet(o: DomeOpts): string {
  const orb = o.accentOrb
    ? `<circle cx="50" cy="44" r="9" fill="${o.accentOrb.fill}" stroke="${o.accentOrb.ring}" stroke-width="1.2"/>`
    : `<text x="50" y="48" text-anchor="middle" font-size="11" fill="#f8fafc" font-family="system-ui,sans-serif" font-weight="800" opacity="0.92">${escapeXml(
        o.label
      )}</text>`;

  return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 118" width="100" height="118">
  <defs>
    <linearGradient id="domeG" x1="0" x2="0" y1="0" y2="1">
      <stop offset="0" stop-color="${o.shellTop}"/>
      <stop offset="1" stop-color="${o.shellBottom}"/>
    </linearGradient>
  </defs>
  <ellipse cx="50" cy="54" rx="36" ry="42" fill="url(#domeG)" stroke="#1f2937" stroke-width="1.1"/>
  <line x1="50" y1="14" x2="50" y2="92" stroke="${o.centerStripe}" stroke-width="${o.stripeWidth}" stroke-linecap="round" opacity="0.9"/>
  ${orb}
  <path d="M 18 56 Q 50 96 82 56" fill="none" stroke="${o.mask}" stroke-width="3.2" stroke-linecap="round"/>
  <line x1="30" y1="60" x2="70" y2="60" stroke="${o.mask}" stroke-width="2.8" stroke-linecap="round"/>
</svg>`.trim();
}

const GENERIC_PALETTE: Record<string, { shellTop: string; shellBottom: string; stripe: string }> = {
  ari: { shellTop: "#b91c1c", shellBottom: "#7f1d1d", stripe: "#facc15" },
  atl: { shellTop: "#dc2626", shellBottom: "#7f1d1d", stripe: "#000" },
  bal: { shellTop: "#1e3a5f", shellBottom: "#0f172a", stripe: "#7c3aed" },
  buf: { shellTop: "#1d4ed8", shellBottom: "#1e3a8a", stripe: "#dc2626" },
  car: { shellTop: "#0369a1", shellBottom: "#0c4a6e", stripe: "#000" },
  chi: { shellTop: "#1e3a8a", shellBottom: "#172554", stripe: "#f97316" },
  cin: { shellTop: "#f97316", shellBottom: "#c2410c", stripe: "#000" },
  cle: { shellTop: "#7f1d1d", shellBottom: "#450a0a", stripe: "#f97316" },
  dal: { shellTop: "#e5e7eb", shellBottom: "#9ca3af", stripe: "#1e3a8a" },
  den: { shellTop: "#ea580c", shellBottom: "#9a3412", stripe: "#1e3a8a" },
  det: { shellTop: "#2563eb", shellBottom: "#1e3a8a", stripe: "#c2410c" },
  gb: { shellTop: "#166534", shellBottom: "#14532d", stripe: "#facc15" },
  hou: { shellTop: "#0f766e", shellBottom: "#115e59", stripe: "#dc2626" },
  ind: { shellTop: "#e5e7eb", shellBottom: "#94a3b8", stripe: "#1e3a8a" },
  jax: { shellTop: "#0f766e", shellBottom: "#134e4a", stripe: "#eab308" },
  kc: { shellTop: "#dc2626", shellBottom: "#991b1b", stripe: "#facc15" },
  lac: { shellTop: "#38bdf8", shellBottom: "#0369a1", stripe: "#facc15" },
  lar: { shellTop: "#2563eb", shellBottom: "#1d4ed8", stripe: "#facc15" },
  lv: { shellTop: "#1f2937", shellBottom: "#000", stripe: "#d1d5db" },
  mia: { shellTop: "#06b6d4", shellBottom: "#0e7490", stripe: "#15803d" },
  min: { shellTop: "#4f46e5", shellBottom: "#312e81", stripe: "#facc15" },
  ne: { shellTop: "#1e3a8a", shellBottom: "#172554", stripe: "#dc2626" },
  no: { shellTop: "#d4d4d8", shellBottom: "#a1a1aa", stripe: "#000" },
  nyg: { shellTop: "#1e3a8a", shellBottom: "#172554", stripe: "#dc2626" },
  nyj: { shellTop: "#166534", shellBottom: "#14532d", stripe: "#000" },
  phi: { shellTop: "#1e3a8a", shellBottom: "#172554", stripe: "#64748b" },
  pit: { shellTop: "#000", shellBottom: "#171717", stripe: "#facc15" },
  tb: { shellTop: "#7f1d1d", shellBottom: "#450a0a", stripe: "#f97316" },
  ten: { shellTop: "#1d4ed8", shellBottom: "#1e3a8a", stripe: "#60a5fa" },
  wsh: { shellTop: "#7f1d1d", shellBottom: "#450a0a", stripe: "#facc15" }
};

function helmetGeneric(abbr: string): string {
  const pal = GENERIC_PALETTE[abbr] ?? {
    shellTop: "#475569",
    shellBottom: "#1e293b",
    stripe: "#94a3b8"
  };
  return domeHelmet({
    shellTop: pal.shellTop,
    shellBottom: pal.shellBottom,
    centerStripe: pal.stripe,
    stripeWidth: 5,
    mask: "#6b7280",
    label: abbr.toUpperCase()
  });
}

function escapeXml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
}
