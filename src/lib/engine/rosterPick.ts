import type { CanonicalTeam } from "$lib/schema/team.schema";

import type { SeededRng } from "./rng";

function nonEmptyName(name: string | undefined): string | null {
  const t = name?.trim();
  return t ? t : null;
}

export function pickRunningBackSlot(
  roster: CanonicalTeam["roster"],
  rng: SeededRng,
  preferSlot?: number
): number {
  const backs = roster.runningBacks;
  if (preferSlot != null && backs[preferSlot]) {
    return preferSlot;
  }

  let total = 0;
  for (const rb of backs) {
    total += Math.max(1, rb.usage);
  }
  let roll = rng.nextInt(1, total);
  for (let i = 0; i < backs.length; i += 1) {
    const w = Math.max(1, backs[i].usage);
    if (roll <= w) {
      return i;
    }
    roll -= w;
  }
  return 0;
}

export function runningBackDisplayName(roster: CanonicalTeam["roster"], slot: number): string {
  const rb = roster.runningBacks[slot];
  return nonEmptyName(rb?.name) ?? "Runner";
}

export function primaryQuarterbackName(
  roster: CanonicalTeam["roster"],
  preferredSlot?: number | null
): string {
  if (preferredSlot != null) {
    const picked = roster.quarterbacks.find((q) => q.slot === preferredSlot);
    const name = nonEmptyName(picked?.name);
    if (name) {
      return name;
    }
  }

  const named = roster.quarterbacks.filter((q) => nonEmptyName(q?.name));
  if (named.length === 0) {
    return "Quarterback";
  }
  named.sort((a, b) => a.slot - b.slot);
  return nonEmptyName(named[0]?.name) ?? "Quarterback";
}

export function punterDisplayName(roster: CanonicalTeam["roster"]): string {
  return nonEmptyName(roster.punter?.name) ?? "Punter";
}

export function kickerDisplayName(roster: CanonicalTeam["roster"]): string {
  const k = roster.kickers[0];
  return nonEmptyName(k?.name) ?? "Kicker";
}
