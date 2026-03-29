import { describe, expect, it } from "vitest";

import { demoTeams } from "$lib/demo/teams";

import {
  callTeamTimeout,
  createGame,
  formatDownDistance,
  getLegalOffensePlays,
  isHumanDefense,
  simulateRemainingGame,
  simulateGame,
  simulatePlay,
  WEB_SCRIMMAGE_PLAYBOOK
} from "../index";
import { mapBasicPlayIdToCategory, passPlaybook, resolveBasicPlaySelection, runPlaybook } from "../playbook";
import { primaryQuarterbackName } from "../rosterPick";
import { SeededRng } from "../rng";
import { buildNflHelmetSvg } from "$lib/teams/eraHelmet";

describe("primaryQuarterbackName", () => {
  it("prefers the lowest filled QB slot when no override is set", () => {
    const snap = createGame(demoTeams[0], demoTeams[1]);
    const roster = snap.home.roster;
    expect(primaryQuarterbackName(roster, null)).toBe("Goff");
  });

  it("honors an explicit starter slot when that QB is named", () => {
    const snap = createGame(demoTeams[0], demoTeams[1]);
    const roster = { ...snap.home.roster, quarterbacks: [...snap.home.roster.quarterbacks] };
    roster.quarterbacks[1] = {
      ...roster.quarterbacks[1],
      armRating: 80,
      average: 0,
      completionPct: 60,
      group: "qb",
      interceptionPct: 2,
      name: "Backup",
      slot: 1,
      usage: 999
    };
    expect(primaryQuarterbackName(roster, null)).toBe("Goff");
    expect(primaryQuarterbackName(roster, 1)).toBe("Backup");
  });
});

describe("era helmets", () => {
  it("uses gold-era styling for 1989 49ers abbreviation", () => {
    const svg = buildNflHelmetSvg("sf", 1989);
    expect(svg).toContain("sfGold");
    expect(svg).toContain("SF");
  });
});

describe("simulateGame", () => {
  it("produces deterministic scores for a seed", () => {
    const first = simulateGame(demoTeams[0], demoTeams[1], 12345);
    const second = simulateGame(demoTeams[0], demoTeams[1], 12345);

    expect(first.homeScore).toBe(second.homeScore);
    expect(first.awayScore).toBe(second.awayScore);
    expect(first.logs.length).toBe(second.logs.length);
  });

  it("generates a final score and play log", () => {
    const result = simulateGame(demoTeams[0], demoTeams[1], 42);

    expect(result.logs.length).toBeGreaterThan(0);
    expect(result.homeScore).toBeGreaterThanOrEqual(0);
    expect(result.awayScore).toBeGreaterThanOrEqual(0);
  });

  it("includes stateAfter on every log entry", () => {
    const result = simulateGame(demoTeams[0], demoTeams[1], 7);
    for (const entry of result.logs) {
      expect(entry.stateAfter).toBeDefined();
      expect(entry.stateAfter.quarter).toBeGreaterThanOrEqual(1);
      expect(entry.stateAfter.quarter).toBeLessThanOrEqual(4);
      expect(entry.stateAfter.clockSeconds).toBeGreaterThanOrEqual(0);
      expect(entry.stateAfter.fieldPosition).toBeGreaterThanOrEqual(1);
      expect(entry.stateAfter.fieldPosition).toBeLessThanOrEqual(99);
    }
    const last = result.logs[result.logs.length - 1];
    expect(last.stateAfter.homeScore).toBe(result.homeScore);
    expect(last.stateAfter.awayScore).toBe(result.awayScore);
    expect(last.stateAfter.clockSeconds).toBe(0);
  });
});

describe("callTeamTimeout", () => {
  it("burns clock, decrements the offense-side timeouts, and logs when human has the ball", () => {
    const snap = createGame(demoTeams[0], demoTeams[1], { awayControl: "cpu", homeControl: "human" });
    const rng = new SeededRng(100);
    const clockBefore = snap.clockSeconds;
    const logCount = snap.logs.length;
    callTeamTimeout(snap, rng);
    expect(snap.timeoutsHome).toBe(2);
    expect(snap.logs.length).toBe(logCount + 1);
    expect(snap.logs.at(-1)?.play).toBe("timeout");
    expect(snap.clockSeconds).toBeLessThan(clockBefore);
    expect(snap.logs.at(-1)?.stateAfter.timeoutsHome).toBe(2);
  });

  it("decrements the defending team's timeouts when human is on defense", () => {
    const snap = createGame(demoTeams[0], demoTeams[1], { awayControl: "cpu", homeControl: "human" });
    snap.possession = "away";
    const rng = new SeededRng(2);
    callTeamTimeout(snap, rng);
    expect(snap.timeoutsHome).toBe(2);
    expect(snap.timeoutsAway).toBe(3);
  });
});

describe("simulatePlay replay state", () => {
  it("advances stateAfter across sequential plays", () => {
    const snap = createGame(demoTeams[0], demoTeams[1]);
    const rng = new SeededRng(99);
    const before = snap.logs.length;
    simulatePlay(snap, rng);
    expect(snap.logs.length).toBeGreaterThan(before);
    const last = snap.logs[snap.logs.length - 1];
    expect(last.stateAfter.down).toBeGreaterThanOrEqual(1);
    expect(last.stateAfter.down).toBeLessThanOrEqual(4);
  });

  it("updates live rushing totals after a called run", () => {
    const snap = createGame(demoTeams[0], demoTeams[1], {
      awayControl: "cpu",
      homeControl: "human"
    });
    const rng = new SeededRng(3);
    simulatePlay(snap, rng, { offensePlay: "run" });
    expect(snap.stats.home.rushingYards).not.toBe(0);
  });
});

describe("getLegalOffensePlays", () => {
  it("allows only punt on fourth down outside FG range", () => {
    const snap = createGame(demoTeams[0], demoTeams[1]);
    snap.down = 4;
    snap.fieldPosition = 45;
    snap.yardsToGo = 8;
    expect(getLegalOffensePlays(snap)).toEqual(["punt"]);
  });

  it("allows only field goal on fourth down inside FG range with short to go", () => {
    const snap = createGame(demoTeams[0], demoTeams[1]);
    snap.down = 4;
    snap.fieldPosition = 72;
    snap.yardsToGo = 2;
    expect(getLegalOffensePlays(snap)).toEqual(["fieldGoal"]);
  });

  it("allows only punt on fourth down inside FG column but long to go", () => {
    const snap = createGame(demoTeams[0], demoTeams[1]);
    snap.down = 4;
    snap.fieldPosition = 70;
    snap.yardsToGo = 6;
    expect(getLegalOffensePlays(snap)).toEqual(["punt"]);
  });

  it("allows run and pass on early downs", () => {
    const snap = createGame(demoTeams[0], demoTeams[1]);
    expect(getLegalOffensePlays(snap)).toEqual(["run", "pass"]);
  });
});

describe("human offense and offensePlay override", () => {
  it("does not advance when human offense and no offensePlay is passed", () => {
    const snap = createGame(demoTeams[0], demoTeams[1], {
      awayControl: "cpu",
      homeControl: "human"
    });
    const rng = new SeededRng(1);
    const n = snap.logs.length;
    simulatePlay(snap, rng);
    expect(snap.logs.length).toBe(n);
  });

  it("uses offensePlay when human calls a legal run", () => {
    const snap = createGame(demoTeams[0], demoTeams[1], {
      awayControl: "cpu",
      homeControl: "human"
    });
    const rng = new SeededRng(1);
    const before = snap.logs.length;
    simulatePlay(snap, rng, { offensePlay: "run" });
    expect(snap.logs.length).toBeGreaterThan(before);
    const last = snap.logs[snap.logs.length - 1];
    expect(last.play).toBe("run");
  });

  it("falls back to CPU logic when human passes an illegal play for the down", () => {
    const snap = createGame(demoTeams[0], demoTeams[1], {
      awayControl: "cpu",
      homeControl: "human"
    });
    snap.down = 4;
    snap.fieldPosition = 45;
    snap.yardsToGo = 8;
    const rng = new SeededRng(1);
    const before = snap.logs.length;
    simulatePlay(snap, rng, { offensePlay: "run" });
    expect(snap.logs.length).toBeGreaterThan(before);
    const puntLine = snap.logs.find((e) => e.message.includes("punts"));
    expect(puntLine).toBeDefined();
  });

  it("ignores offensePlay when CPU has possession", () => {
    const snap = createGame(demoTeams[0], demoTeams[1], {
      awayControl: "cpu",
      homeControl: "human"
    });
    snap.possession = "away";
    const rng = new SeededRng(42);
    const before = snap.logs.length;
    expect(isHumanDefense(snap)).toBe(true);
    simulatePlay(snap, rng, {
      offensePlay: "pass",
      defenseFront: "fourThreeRead",
      passCoverage: "standardZone"
    });
    expect(snap.logs.length).toBeGreaterThan(before);
    const playEntry = snap.logs[snap.logs.length - 1];
    expect(["run", "pass", "punt", "fieldGoal"]).toContain(playEntry.play);
  });
});

describe("BASIC play mapping", () => {
  it("maps all run sub-plays to run", () => {
    for (const play of runPlaybook) {
      expect(mapBasicPlayIdToCategory(play.id)).toBe("run");
    }
  });

  it("maps all pass sub-plays to pass", () => {
    for (const play of passPlaybook) {
      expect(mapBasicPlayIdToCategory(play.id)).toBe("pass");
    }
  });

  it("maps direct special calls to punt and field goal", () => {
    expect(mapBasicPlayIdToCategory("punt")).toBe("punt");
    expect(mapBasicPlayIdToCategory("fieldGoalAttempt")).toBe("fieldGoal");
  });
});

describe("play-name logging metadata", () => {
  it("stores selected BASIC play name and playbook on human called plays", () => {
    const snap = createGame(demoTeams[0], demoTeams[1], {
      awayControl: "cpu",
      homeControl: "human"
    });
    const rng = new SeededRng(11);
    const selection = resolveBasicPlaySelection("blast");
    simulatePlay(snap, rng, selection);
    const last = snap.logs[snap.logs.length - 1];
    expect(last.playName).toBe("BLAST");
    expect(last.playbook).toBe(selection.offensePlaybook);
    expect(last.message).toContain("BLAST");
  });

  it("falls back to web playbook labels when an illegal custom call is ignored", () => {
    const snap = createGame(demoTeams[0], demoTeams[1], {
      awayControl: "cpu",
      homeControl: "human"
    });
    snap.down = 4;
    snap.fieldPosition = 45;
    snap.yardsToGo = 8;
    const rng = new SeededRng(2);
    simulatePlay(snap, rng, {
      offensePlay: "run",
      offensePlayName: "BLAST",
      offensePlaybook: "Custom Human Playbook"
    });
    const last = snap.logs[snap.logs.length - 1];
    expect(last.play).toBe("punt");
    expect(last.playName).toBe("Punt");
    expect(last.playbook).toBe(WEB_SCRIMMAGE_PLAYBOOK);
  });
});

describe("down and distance in log", () => {
  it("formats pre-snap situation", () => {
    expect(formatDownDistance({ down: 1, fieldPosition: 25, yardsToGo: 10 })).toBe("1st & 10");
    expect(formatDownDistance({ down: 4, fieldPosition: 95, yardsToGo: 5 })).toBe("4th & goal");
  });

  it("includes situation in scrimmage messages for CPU vs CPU", () => {
    const snap = createGame(demoTeams[0], demoTeams[1]);
    const rng = new SeededRng(5);
    simulatePlay(snap, rng);
    const last = snap.logs[snap.logs.length - 1];
    expect(last.message).toMatch(/\d(?:st|nd|rd|th) &/);
  });
});

describe("human defense gating", () => {
  it("does not advance when human defense and defense selection is missing", () => {
    const snap = createGame(demoTeams[0], demoTeams[1], {
      awayControl: "cpu",
      homeControl: "human"
    });
    snap.possession = "away";
    const rng = new SeededRng(1);
    const n = snap.logs.length;
    simulatePlay(snap, rng);
    expect(snap.logs.length).toBe(n);
  });

  it("advances when human defense supplies line call and coverage", () => {
    const snap = createGame(demoTeams[0], demoTeams[1], {
      awayControl: "cpu",
      homeControl: "human"
    });
    snap.possession = "away";
    const rng = new SeededRng(1);
    const n = snap.logs.length;
    simulatePlay(snap, rng, {
      defenseFront: "fourThreePassRush",
      passCoverage: "nickel"
    });
    expect(snap.logs.length).toBeGreaterThan(n);
  });
});

describe("simulateRemainingGame", () => {
  it("finishes the current game from the active snapshot", () => {
    const snap = createGame(demoTeams[0], demoTeams[1]);
    const rng = new SeededRng(17);
    simulatePlay(snap, rng);
    simulateRemainingGame(snap, rng);

    expect(snap.quarter).toBe(4);
    expect(snap.clockSeconds).toBe(0);
    expect(snap.logs.at(-1)?.message.startsWith("Final score")).toBe(true);
  });
});
