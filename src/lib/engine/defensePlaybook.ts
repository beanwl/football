import type { SeededRng } from "./rng";
import type { GameSnapshot } from "./types";

export type DefenseFrontId =
  | "fourThreeRead"
  | "fiveTwoRead"
  | "fourThreePinch"
  | "fiveTwoPinch"
  | "fourThreePassRush"
  | "fiveTwoPassRush"
  | "fourThreeInsideStunt"
  | "fiveTwoInsideStunt"
  | "fourThreeOutsideStunt"
  | "fiveTwoOutsideStunt"
  | "goalLine";

export type PassCoverageId =
  | "standardZone"
  | "standardMan"
  | "shortZone"
  | "manUnder"
  | "nickel"
  | "prevent"
  | "blitzOneIlb"
  | "blitzOneOlb"
  | "blitzTwoIlb"
  | "blitzTwoOlb"
  | "blitzEngage";

export type DefenseCall = {
  front: DefenseFrontId;
  coverage: PassCoverageId;
};

export type DefenseModifiers = {
  rushDefenseBonus: number;
  passDefenseBonus: number;
  sackChanceMult: number;
  completionAdj: number;
  interceptionChanceMult: number;
};

type DefenseMenuOption<T> = {
  hotkey: string;
  id: T;
  label: string;
};

const FRONT_OPTIONS: DefenseMenuOption<DefenseFrontId>[] = [
  { hotkey: "0", id: "fourThreeRead", label: "4-3 READ" },
  { hotkey: "1", id: "fiveTwoRead", label: "5-2 READ" },
  { hotkey: "2", id: "fourThreePinch", label: "4-3 PINCH" },
  { hotkey: "3", id: "fiveTwoPinch", label: "5-2 PINCH" },
  { hotkey: "4", id: "fourThreePassRush", label: "4-3 PASS RUSH" },
  { hotkey: "5", id: "fiveTwoPassRush", label: "5-2 PASS RUSH" },
  { hotkey: "6", id: "fourThreeInsideStunt", label: "4-3 INSIDE STUNT" },
  { hotkey: "7", id: "fiveTwoInsideStunt", label: "5-2 INSIDE STUNT" },
  { hotkey: "8", id: "fourThreeOutsideStunt", label: "4-3 OUTSIDE STUNT" },
  { hotkey: "9", id: "fiveTwoOutsideStunt", label: "5-2 OUTSIDE STUNT" },
  { hotkey: "G", id: "goalLine", label: "GOAL LINE (5 YL AND IN)" }
];

const COVERAGE_OPTIONS: DefenseMenuOption<PassCoverageId>[] = [
  { hotkey: "0", id: "standardZone", label: "STANDARD ZONE" },
  { hotkey: "1", id: "standardMan", label: "STANDARD M-M" },
  { hotkey: "2", id: "shortZone", label: "SHORT ZONE" },
  { hotkey: "3", id: "manUnder", label: "MAN UNDER" },
  { hotkey: "4", id: "nickel", label: "NICKEL" },
  { hotkey: "5", id: "prevent", label: "PREVENT" },
  { hotkey: "6", id: "blitzOneIlb", label: "BLITZ (1-ILB)" },
  { hotkey: "7", id: "blitzOneOlb", label: "BLITZ (1-OLB)" },
  { hotkey: "8", id: "blitzTwoIlb", label: "BLITZ (2-ILB)" },
  { hotkey: "9", id: "blitzTwoOlb", label: "BLITZ (2-OLB)" },
  { hotkey: "B", id: "blitzEngage", label: "BLITZ ENGAGE" }
];

const FRONT_MODS: Record<DefenseFrontId, DefenseModifiers> = {
  fourThreeRead: { rushDefenseBonus: 2, passDefenseBonus: 1, sackChanceMult: 1, completionAdj: 0, interceptionChanceMult: 1 },
  fiveTwoRead: { rushDefenseBonus: 4, passDefenseBonus: -1, sackChanceMult: 0.97, completionAdj: 0.005, interceptionChanceMult: 1 },
  fourThreePinch: { rushDefenseBonus: 5, passDefenseBonus: -1, sackChanceMult: 1.01, completionAdj: 0.01, interceptionChanceMult: 1 },
  fiveTwoPinch: { rushDefenseBonus: 6, passDefenseBonus: -2, sackChanceMult: 0.96, completionAdj: 0.015, interceptionChanceMult: 1 },
  fourThreePassRush: { rushDefenseBonus: -2, passDefenseBonus: 4, sackChanceMult: 1.18, completionAdj: 0.015, interceptionChanceMult: 1.03 },
  fiveTwoPassRush: { rushDefenseBonus: 0, passDefenseBonus: 3, sackChanceMult: 1.14, completionAdj: 0.02, interceptionChanceMult: 1.02 },
  fourThreeInsideStunt: { rushDefenseBonus: 3, passDefenseBonus: 2, sackChanceMult: 1.1, completionAdj: 0.01, interceptionChanceMult: 1.02 },
  fiveTwoInsideStunt: { rushDefenseBonus: 4, passDefenseBonus: 1, sackChanceMult: 1.08, completionAdj: 0.015, interceptionChanceMult: 1.01 },
  fourThreeOutsideStunt: { rushDefenseBonus: 1, passDefenseBonus: 3, sackChanceMult: 1.11, completionAdj: 0.012, interceptionChanceMult: 1.02 },
  fiveTwoOutsideStunt: { rushDefenseBonus: 2, passDefenseBonus: 2, sackChanceMult: 1.09, completionAdj: 0.015, interceptionChanceMult: 1.01 },
  goalLine: { rushDefenseBonus: 9, passDefenseBonus: -6, sackChanceMult: 0.88, completionAdj: 0.07, interceptionChanceMult: 0.92 }
};

const COVERAGE_MODS: Record<PassCoverageId, DefenseModifiers> = {
  standardZone: { rushDefenseBonus: 0, passDefenseBonus: 0, sackChanceMult: 1, completionAdj: 0, interceptionChanceMult: 1 },
  standardMan: { rushDefenseBonus: 0, passDefenseBonus: 1, sackChanceMult: 1.01, completionAdj: -0.012, interceptionChanceMult: 1.04 },
  shortZone: { rushDefenseBonus: 1, passDefenseBonus: 1, sackChanceMult: 1, completionAdj: -0.02, interceptionChanceMult: 1.02 },
  manUnder: { rushDefenseBonus: 1, passDefenseBonus: 2, sackChanceMult: 1.02, completionAdj: -0.03, interceptionChanceMult: 1.06 },
  nickel: { rushDefenseBonus: -2, passDefenseBonus: 2, sackChanceMult: 0.98, completionAdj: -0.024, interceptionChanceMult: 1.04 },
  prevent: { rushDefenseBonus: -5, passDefenseBonus: -1, sackChanceMult: 0.75, completionAdj: 0.08, interceptionChanceMult: 0.88 },
  blitzOneIlb: { rushDefenseBonus: 1, passDefenseBonus: 1, sackChanceMult: 1.08, completionAdj: 0.015, interceptionChanceMult: 1.05 },
  blitzOneOlb: { rushDefenseBonus: 0, passDefenseBonus: 1, sackChanceMult: 1.1, completionAdj: 0.018, interceptionChanceMult: 1.04 },
  blitzTwoIlb: { rushDefenseBonus: -1, passDefenseBonus: 0, sackChanceMult: 1.16, completionAdj: 0.03, interceptionChanceMult: 1.05 },
  blitzTwoOlb: { rushDefenseBonus: -2, passDefenseBonus: 0, sackChanceMult: 1.18, completionAdj: 0.032, interceptionChanceMult: 1.04 },
  blitzEngage: { rushDefenseBonus: -3, passDefenseBonus: -1, sackChanceMult: 1.28, completionAdj: 0.048, interceptionChanceMult: 0.98 }
};

export const DEFENSIVE_FRONT_MENU = FRONT_OPTIONS;
export const PASS_COVERAGE_MENU = COVERAGE_OPTIONS;
export const BASIC_DEFENSE_PLAYBOOK = "BASIC defense menu (Milestone 2)";

export function defenseFrontLabel(id: DefenseFrontId): string {
  return FRONT_OPTIONS.find((option) => option.id === id)?.label ?? id;
}

export function passCoverageLabel(id: PassCoverageId): string {
  return COVERAGE_OPTIONS.find((option) => option.id === id)?.label ?? id;
}

export function defenseCallLabel(call: DefenseCall): string {
  return `${defenseFrontLabel(call.front)} / ${passCoverageLabel(call.coverage)}`;
}

export function defenseModifiers(call: DefenseCall): DefenseModifiers {
  const front = FRONT_MODS[call.front];
  const coverage = COVERAGE_MODS[call.coverage];
  return {
    rushDefenseBonus: front.rushDefenseBonus + coverage.rushDefenseBonus,
    passDefenseBonus: front.passDefenseBonus + coverage.passDefenseBonus,
    sackChanceMult: front.sackChanceMult * coverage.sackChanceMult,
    completionAdj: front.completionAdj + coverage.completionAdj,
    interceptionChanceMult: front.interceptionChanceMult * coverage.interceptionChanceMult
  };
}

function weightedPick<T extends string>(rng: SeededRng, weights: Array<{ id: T; weight: number }>): T {
  const total = weights.reduce((sum, entry) => sum + Math.max(1, entry.weight), 0);
  let roll = rng.nextInt(1, total);
  for (const entry of weights) {
    const weight = Math.max(1, entry.weight);
    if (roll <= weight) {
      return entry.id;
    }
    roll -= weight;
  }
  return weights[0].id;
}

function pickCpuFront(snapshot: GameSnapshot, rng: SeededRng): DefenseFrontId {
  if (snapshot.fieldPosition >= 95) {
    return "goalLine";
  }

  const longYardage = snapshot.down >= 3 && snapshot.yardsToGo >= 7;
  const shortYardage = snapshot.yardsToGo <= 3;

  const weights: Array<{ id: DefenseFrontId; weight: number }> = [
    { id: "fourThreeRead", weight: shortYardage ? 22 : 16 },
    { id: "fiveTwoRead", weight: shortYardage ? 18 : 10 },
    { id: "fourThreePinch", weight: shortYardage ? 18 : 10 },
    { id: "fiveTwoPinch", weight: shortYardage ? 16 : 8 },
    { id: "fourThreePassRush", weight: longYardage ? 18 : 10 },
    { id: "fiveTwoPassRush", weight: longYardage ? 14 : 8 },
    { id: "fourThreeInsideStunt", weight: 10 },
    { id: "fiveTwoInsideStunt", weight: 8 },
    { id: "fourThreeOutsideStunt", weight: longYardage ? 12 : 8 },
    { id: "fiveTwoOutsideStunt", weight: longYardage ? 10 : 7 }
  ];

  return weightedPick(rng, weights);
}

function pickCpuCoverage(snapshot: GameSnapshot, rng: SeededRng): PassCoverageId {
  const longYardage = snapshot.down >= 3 && snapshot.yardsToGo >= 7;
  const shortYardage = snapshot.yardsToGo <= 3;
  const redZone = snapshot.fieldPosition >= 85;

  const weights: Array<{ id: PassCoverageId; weight: number }> = [
    { id: "standardZone", weight: shortYardage ? 18 : 14 },
    { id: "standardMan", weight: shortYardage ? 14 : 12 },
    { id: "shortZone", weight: shortYardage ? 16 : 8 },
    { id: "manUnder", weight: redZone ? 14 : 8 },
    { id: "nickel", weight: longYardage ? 16 : 8 },
    { id: "prevent", weight: longYardage || redZone ? 12 : 3 },
    { id: "blitzOneIlb", weight: shortYardage ? 10 : 7 },
    { id: "blitzOneOlb", weight: 7 },
    { id: "blitzTwoIlb", weight: longYardage ? 8 : 4 },
    { id: "blitzTwoOlb", weight: longYardage ? 8 : 4 },
    { id: "blitzEngage", weight: longYardage ? 6 : 3 }
  ];

  return weightedPick(rng, weights);
}

export function isGoalLineSituation(snapshot: GameSnapshot): boolean {
  return snapshot.fieldPosition >= 95;
}

export function pickCpuDefense(snapshot: GameSnapshot, rng: SeededRng): DefenseCall {
  return {
    coverage: pickCpuCoverage(snapshot, rng),
    front: pickCpuFront(snapshot, rng)
  };
}
