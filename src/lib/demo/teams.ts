import { validateCanonicalTeam, type CanonicalTeam } from "$lib/schema/team.schema";

const homeTeam = validateCanonicalTeam({
  identity: {
    attendance: 71800,
    city: "Detroit",
    displayName: "Detroit",
    id: "demo-det",
    mascot: "Lions",
    season: 2024,
    stadium: "Ford Field",
    yearCode: "24"
  },
  metadata: {
    generatedFrom: "manual-edit",
    provenance: {
      notes: ["Demo team for the web simulator UI."],
      source: "manual"
    },
    tags: ["demo"]
  },
  ratings: {
    leagueRatings: [82, 69, 81, 75, 63, 54, 61, 78],
    teamRatings: [83, 76, 67, 62, 61],
    yardsPerCompletionAdjustment: 18
  },
  roster: {
    interceptionLeaders: Array.from({ length: 10 }, (_, slot) => ({ name: slot === 0 ? "Branch" : "", slot, total: slot === 0 ? 4 : 0 })),
    kickReturners: Array.from({ length: 3 }, (_, slot) => ({ average: 23, group: "kr", name: slot === 0 ? "Raymond" : "", slot, usage: slot === 0 ? 18 : 0 })),
    kickers: Array.from({ length: 2 }, (_, slot) => ({
      extraPointAttempts: slot === 0 ? 46 : 0,
      extraPointRating: slot === 0 ? 98 : 0,
      fieldGoalAttempts: slot === 0 ? 36 : 0,
      fieldGoalRating: slot === 0 ? 89 : 0,
      name: slot === 0 ? "Bates" : "",
      slot
    })),
    punter: {
      name: "Fox",
      puntAverage: 47,
      slot: 0
    },
    puntReturners: Array.from({ length: 3 }, (_, slot) => ({ average: 11, group: "pr", name: slot === 0 ? "Raymond" : "", slot, usage: slot === 0 ? 22 : 0 })),
    quarterbacks: Array.from({ length: 4 }, (_, slot) => ({
      armRating: slot === 0 ? 82 : 0,
      average: 0,
      completionPct: slot === 0 ? 67 : 0,
      group: "qb",
      interceptionPct: slot === 0 ? 2 : 0,
      name: slot === 0 ? "Goff" : "",
      slot,
      usage: slot === 0 ? 605 : 0
    })),
    receivers: Array.from({ length: 6 }, (_, slot) => ({
      average: slot === 0 ? 14 : slot === 1 ? 11 : 0,
      group: "wr",
      name: slot === 0 ? "St. Brown" : slot === 1 ? "LaPorta" : "",
      slot,
      usage: slot === 0 ? 115 : slot === 1 ? 88 : 0
    })),
    runningBacks: Array.from({ length: 10 }, (_, slot) => ({
      average: slot === 0 ? 48 : slot === 1 ? 46 : 0,
      group: "rb",
      name: slot === 0 ? "Gibbs" : slot === 1 ? "Montgomery" : "",
      receivingAverage: slot === 0 ? 78 : slot === 1 ? 62 : 0,
      receptions: slot === 0 ? 52 : slot === 1 ? 24 : 0,
      slot,
      usage: slot === 0 ? 230 : slot === 1 ? 200 : 0
    })),
    sackLeaders: Array.from({ length: 15 }, (_, slot) => ({ name: slot === 0 ? "Hutchinson" : "", slot, total: slot === 0 ? 11 : 0 }))
  },
  rules: {
    eraKey: "2024",
    family: "nfl",
    overtime: "nfl2017plus",
    weatherDefault: "auto"
  }
});

const awayTeam = validateCanonicalTeam({
  identity: {
    attendance: 73425,
    city: "Kansas City",
    displayName: "Kansas City",
    id: "demo-kc",
    mascot: "Chiefs",
    season: 2024,
    stadium: "Arrowhead Stadium",
    yearCode: "24"
  },
  metadata: {
    generatedFrom: "manual-edit",
    provenance: {
      notes: ["Demo team for the web simulator UI."],
      source: "manual"
    },
    tags: ["demo"]
  },
  ratings: {
    leagueRatings: [79, 81, 84, 64, 69, 66, 73, 82],
    teamRatings: [85, 63, 83, 72, 71],
    yardsPerCompletionAdjustment: 19
  },
  roster: {
    interceptionLeaders: Array.from({ length: 10 }, (_, slot) => ({ name: slot === 0 ? "McDuffie" : "", slot, total: slot === 0 ? 5 : 0 })),
    kickReturners: Array.from({ length: 3 }, (_, slot) => ({ average: 25, group: "kr", name: slot === 0 ? "Hardman" : "", slot, usage: slot === 0 ? 16 : 0 })),
    kickers: Array.from({ length: 2 }, (_, slot) => ({
      extraPointAttempts: slot === 0 ? 43 : 0,
      extraPointRating: slot === 0 ? 97 : 0,
      fieldGoalAttempts: slot === 0 ? 34 : 0,
      fieldGoalRating: slot === 0 ? 91 : 0,
      name: slot === 0 ? "Butker" : "",
      slot
    })),
    punter: {
      name: "Araiza",
      puntAverage: 49,
      slot: 0
    },
    puntReturners: Array.from({ length: 3 }, (_, slot) => ({ average: 10, group: "pr", name: slot === 0 ? "Hardman" : "", slot, usage: slot === 0 ? 18 : 0 })),
    quarterbacks: Array.from({ length: 4 }, (_, slot) => ({
      armRating: slot === 0 ? 91 : 0,
      average: 0,
      completionPct: slot === 0 ? 68 : 0,
      group: "qb",
      interceptionPct: slot === 0 ? 2 : 0,
      name: slot === 0 ? "Mahomes" : "",
      slot,
      usage: slot === 0 ? 612 : 0
    })),
    receivers: Array.from({ length: 6 }, (_, slot) => ({
      average: slot === 0 ? 13 : slot === 1 ? 12 : 0,
      group: "wr",
      name: slot === 0 ? "Rice" : slot === 1 ? "Kelce" : "",
      slot,
      usage: slot === 0 ? 91 : slot === 1 ? 95 : 0
    })),
    runningBacks: Array.from({ length: 10 }, (_, slot) => ({
      average: slot === 0 ? 44 : 0,
      group: "rb",
      name: slot === 0 ? "Pacheco" : "",
      receivingAverage: slot === 0 ? 64 : 0,
      receptions: slot === 0 ? 31 : 0,
      slot,
      usage: slot === 0 ? 212 : 0
    })),
    sackLeaders: Array.from({ length: 15 }, (_, slot) => ({ name: slot === 0 ? "Jones" : "", slot, total: slot === 0 ? 10 : 0 }))
  },
  rules: {
    eraKey: "2024",
    family: "nfl",
    overtime: "nfl2017plus",
    weatherDefault: "auto"
  }
});

export const demoTeams: CanonicalTeam[] = [homeTeam, awayTeam];
