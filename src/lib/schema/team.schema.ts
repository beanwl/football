import { z } from "zod";

import {
  LEGACY_RULE_OPTIONS,
  LEGACY_SLOT_COUNTS
} from "$lib/constants/legacy";

const positionGroupSchema = z.enum([
  "qb",
  "rb",
  "wr",
  "kr",
  "pr",
  "p",
  "k",
  "passRush",
  "interception"
]);

const provenanceSchema = z.object({
  source: z.enum(["legacy-foot", "legacy-tms", "nflverse", "manual"]),
  sourcePath: z.string().optional(),
  sourceSeason: z.number().int().min(1900).max(2100).optional(),
  importedAt: z.string().datetime().optional(),
  notes: z.array(z.string()).default([])
});

const basePlayerSchema = z.object({
  slot: z.number().int().min(0),
  name: z.string().trim().default(""),
  group: positionGroupSchema,
  usage: z.number().int().min(0).default(0),
  average: z.number().int().default(0)
});

const quarterbackSchema = basePlayerSchema.extend({
  group: z.literal("qb"),
  completionPct: z.number().int().min(0).max(100),
  interceptionPct: z.number().int().min(0).max(100),
  armRating: z.number().int().min(0)
});

const runningBackSchema = basePlayerSchema.extend({
  group: z.literal("rb"),
  receptions: z.number().int().min(0),
  receivingAverage: z.number().int().default(0)
});

const receiverSchema = basePlayerSchema.extend({
  group: z.literal("wr")
});

const returnerSchema = basePlayerSchema.extend({
  group: z.union([z.literal("kr"), z.literal("pr")])
});

const kickerSchema = z.object({
  slot: z.number().int().min(0),
  name: z.string().trim().default(""),
  fieldGoalAttempts: z.number().int().min(0),
  fieldGoalRating: z.number().int().default(0),
  extraPointAttempts: z.number().int().min(0),
  extraPointRating: z.number().int().default(0)
});

const punterSchema = z.object({
  slot: z.number().int().min(0),
  name: z.string().trim().default(""),
  puntAverage: z.number().int().default(0)
});

const defenderSchema = z.object({
  slot: z.number().int().min(0),
  name: z.string().trim().default(""),
  total: z.number().int().default(0)
});

const rulesSchema = z.object({
  family: z.enum(LEGACY_RULE_OPTIONS.gameType),
  eraKey: z.string().default("custom"),
  overtime: z.enum(LEGACY_RULE_OPTIONS.overtime).default("none"),
  weatherDefault: z.enum(LEGACY_RULE_OPTIONS.weather).default("auto")
});

const ratingsSchema = z.object({
  leagueRatings: z.array(z.number().int()).length(8),
  teamRatings: z.array(z.number().int()).length(5),
  yardsPerCompletionAdjustment: z.number().int().default(0)
});

const identitySchema = z.object({
  id: z.string().min(1),
  season: z.number().int().min(1900).max(2100),
  yearCode: z.string().min(2).max(4),
  city: z.string().min(1),
  mascot: z.string().default(""),
  displayName: z.string().min(1),
  stadium: z.string().default(""),
  attendance: z.number().int().min(0).default(0)
});

export const canonicalTeamSchema = z.object({
  identity: identitySchema,
  rules: rulesSchema,
  ratings: ratingsSchema,
  roster: z.object({
    quarterbacks: z.array(quarterbackSchema).length(LEGACY_SLOT_COUNTS.quarterbacks),
    runningBacks: z.array(runningBackSchema).length(LEGACY_SLOT_COUNTS.runningBacks),
    receivers: z.array(receiverSchema).length(LEGACY_SLOT_COUNTS.receivers),
    kickReturners: z.array(returnerSchema).length(LEGACY_SLOT_COUNTS.kickReturners),
    puntReturners: z.array(returnerSchema).length(LEGACY_SLOT_COUNTS.puntReturners),
    punter: punterSchema,
    kickers: z.array(kickerSchema).length(LEGACY_SLOT_COUNTS.kickers),
    sackLeaders: z.array(defenderSchema).length(LEGACY_SLOT_COUNTS.sackLeaders),
    interceptionLeaders: z.array(defenderSchema).length(LEGACY_SLOT_COUNTS.interceptionLeaders)
  }),
  metadata: z.object({
    provenance: provenanceSchema,
    generatedFrom: z.enum(["legacy-import", "nflverse-build", "manual-edit"]),
    tags: z.array(z.string()).default([])
  })
});

export type CanonicalTeam = z.infer<typeof canonicalTeamSchema>;
export type CanonicalQuarterback = z.infer<typeof quarterbackSchema>;
export type CanonicalRunningBack = z.infer<typeof runningBackSchema>;
export type CanonicalReceiver = z.infer<typeof receiverSchema>;
export type CanonicalReturner = z.infer<typeof returnerSchema>;
export type CanonicalKicker = z.infer<typeof kickerSchema>;
export type CanonicalPunter = z.infer<typeof punterSchema>;
export type CanonicalDefender = z.infer<typeof defenderSchema>;

export function validateCanonicalTeam(input: unknown): CanonicalTeam {
  return canonicalTeamSchema.parse(input);
}

export function createEmptyCanonicalTeam(season: number, yearCode: string): CanonicalTeam {
  const zeroArray = (length: number): number[] => Array.from({ length }, () => 0);
  const makeDefender = (slot: number): CanonicalDefender => ({ name: "", slot, total: 0 });

  return canonicalTeamSchema.parse({
    identity: {
      id: `legacy-${yearCode}-team`,
      season,
      yearCode,
      city: "Unknown",
      mascot: "",
      displayName: "Unknown",
      stadium: "",
      attendance: 0
    },
    rules: {
      family: "nfl",
      eraKey: "custom",
      overtime: "none",
      weatherDefault: "auto"
    },
    ratings: {
      leagueRatings: zeroArray(8),
      teamRatings: zeroArray(5),
      yardsPerCompletionAdjustment: 0
    },
    roster: {
      quarterbacks: Array.from({ length: LEGACY_SLOT_COUNTS.quarterbacks }, (_, slot) => ({
        average: 0,
        armRating: 0,
        completionPct: 0,
        group: "qb",
        interceptionPct: 0,
        name: "",
        slot,
        usage: 0
      })),
      runningBacks: Array.from({ length: LEGACY_SLOT_COUNTS.runningBacks }, (_, slot) => ({
        average: 0,
        group: "rb",
        name: "",
        receivingAverage: 0,
        receptions: 0,
        slot,
        usage: 0
      })),
      receivers: Array.from({ length: LEGACY_SLOT_COUNTS.receivers }, (_, slot) => ({
        average: 0,
        group: "wr",
        name: "",
        slot,
        usage: 0
      })),
      kickReturners: Array.from({ length: LEGACY_SLOT_COUNTS.kickReturners }, (_, slot) => ({
        average: 0,
        group: "kr",
        name: "",
        slot,
        usage: 0
      })),
      puntReturners: Array.from({ length: LEGACY_SLOT_COUNTS.puntReturners }, (_, slot) => ({
        average: 0,
        group: "pr",
        name: "",
        slot,
        usage: 0
      })),
      punter: {
        name: "",
        puntAverage: 0,
        slot: 0
      },
      kickers: Array.from({ length: LEGACY_SLOT_COUNTS.kickers }, (_, slot) => ({
        extraPointAttempts: 0,
        extraPointRating: 0,
        fieldGoalAttempts: 0,
        fieldGoalRating: 0,
        name: "",
        slot
      })),
      sackLeaders: Array.from({ length: LEGACY_SLOT_COUNTS.sackLeaders }, (_, slot) => makeDefender(slot)),
      interceptionLeaders: Array.from(
        { length: LEGACY_SLOT_COUNTS.interceptionLeaders },
        (_, slot) => makeDefender(slot)
      )
    },
    metadata: {
      provenance: {
        notes: [],
        source: "manual"
      },
      generatedFrom: "manual-edit",
      tags: []
    }
  });
}
