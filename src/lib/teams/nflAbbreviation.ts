import type { CanonicalTeam } from "$lib/schema/team.schema";

function normalizedIdentity(team: CanonicalTeam): string {
  return [team.identity.city, team.identity.displayName, team.identity.mascot]
    .join(" ")
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** NFL franchise abbreviation for logo / helmet resolution (not necessarily current city name). */
export function resolveNflAbbreviation(team: CanonicalTeam): string | null {
  if (team.rules.family !== "nfl") {
    return null;
  }

  const text = normalizedIdentity(team);

  const pairs: Array<[string, string]> = [
    ["arizona cardinals", "ari"],
    ["atlanta falcons", "atl"],
    ["baltimore ravens", "bal"],
    ["buffalo bills", "buf"],
    ["carolina panthers", "car"],
    ["chicago bears", "chi"],
    ["cincinnati bengals", "cin"],
    ["cleveland browns", "cle"],
    ["dallas cowboys", "dal"],
    ["denver broncos", "den"],
    ["detroit lions", "det"],
    ["green bay packers", "gb"],
    ["houston texans", "hou"],
    ["indianapolis colts", "ind"],
    ["jacksonville jaguars", "jax"],
    ["kansas city chiefs", "kc"],
    ["las vegas raiders", "lv"],
    ["oakland raiders", "lv"],
    ["los angeles raiders", "lv"],
    ["los angeles chargers", "lac"],
    ["san diego chargers", "lac"],
    ["los angeles rams", "lar"],
    ["st louis rams", "lar"],
    ["miami dolphins", "mia"],
    ["minnesota vikings", "min"],
    ["new england patriots", "ne"],
    ["new orleans saints", "no"],
    ["new york giants", "nyg"],
    ["new york jets", "nyj"],
    ["philadelphia eagles", "phi"],
    ["pittsburgh steelers", "pit"],
    ["san francisco 49ers", "sf"],
    ["seattle seahawks", "sea"],
    ["tampa bay buccaneers", "tb"],
    ["tennessee titans", "ten"],
    ["houston oilers", "ten"],
    ["washington commanders", "wsh"],
    ["washington redskins", "wsh"],
    ["washington football team", "wsh"]
  ];

  const exact = pairs.find(([needle]) => text.includes(needle));
  if (exact) {
    return exact[1];
  }

  if (text.includes("cardinals")) return "ari";
  if (text.includes("falcons")) return "atl";
  if (text.includes("chiefs")) return "kc";
  if (text.includes("lions")) return "det";
  if (text.includes("titans") || text.includes("oilers")) return "ten";
  if (text.includes("texans")) return "hou";

  return null;
}
