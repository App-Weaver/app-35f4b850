import { describe, expect, it } from "vitest";
import { buildDailyProgressReports, buildHubStats } from "./hub-progress";
import { createEmptyProgress, type PlayerProgress } from "./progress";

describe("Chroma Lock hub progress", () => {
  const progress = {
    ...createEmptyProgress(),
    campaignCompleted: [1, 2],
    masterCompleted: [1],
    endlessSolved: { easy: 0, medium: 1, hard: 0, master: 1 },
    dailyCompletions: {
      "2026-06-12": {
        date: "2026-06-12", moves: 5, seconds: 28, hintsUsed: 1,
        completedAt: "2026-06-12T12:00:00.000Z",
      },
      "2026-05-12": {
        date: "2026-05-12", moves: 3, seconds: 20, hintsUsed: 0,
        completedAt: "2026-05-12T12:00:00.000Z",
      },
    },
  };

  it("reports recent daily solves with metrics and keeps campaign progress in the aggregate", () => {
    expect(buildDailyProgressReports(progress, {
      days: 14, referenceDate: new Date("2026-06-12T12:00:00.000Z"),
    })).toEqual([{
      date: "2026-06-12",
      status: "solved",
      summaryNote: "5 moves",
      metrics: { solveSeconds: 28, hintsUsed: 1, moves: 5 },
      updatedAt: "2026-06-12T12:00:00.000Z",
    }]);
    expect(buildHubStats(progress)).toEqual({
      totalSolved: 7,
      campaignCompleted: 2,
      masterCompleted: 1,
      dailyCompleted: 2,
      endlessSolved: { easy: 0, medium: 1, hard: 0, master: 1 },
      tutorialCompleted: false,
      bestSolveSeconds: 20,
    });
  });

  it("includes older daily solves in a transfer but omits invalid calendar dates", () => {
    const dailyCompletions = {
      ...progress.dailyCompletions,
      "2026-02-30": progress.dailyCompletions["2026-06-12"],
    };
    expect(buildDailyProgressReports({ ...progress, dailyCompletions }).map((r) => r.date))
      .toEqual(["2026-06-12", "2026-05-12"]);
  });

  it("includes older archive puzzles solved recently inside a narrow days window", () => {
    const withArchiveSolve: PlayerProgress = {
      ...progress,
      dailyCompletions: {
        ...progress.dailyCompletions,
        "2026-04-01": {
          date: "2026-04-01",
          moves: 4,
          seconds: 25,
          hintsUsed: 0,
          completedAt: "2026-06-12T15:00:00.000Z",
        },
      },
    };
    const reports = buildDailyProgressReports(withArchiveSolve, {
      days: 14,
      referenceDate: new Date("2026-06-13T00:00:00.000Z"),
    });
    expect(reports.map((r) => r.date)).toEqual(["2026-06-12", "2026-04-01"]);
  });

  it("reports no daily activity before the player has solved anything", () => {
    const empty = createEmptyProgress();
    expect(buildDailyProgressReports(empty)).toEqual([]);
    expect(buildHubStats(empty)).toEqual({
      totalSolved: 0,
      campaignCompleted: 0,
      masterCompleted: 0,
      dailyCompleted: 0,
      endlessSolved: { easy: 0, medium: 0, hard: 0, master: 0 },
      tutorialCompleted: false,
      bestSolveSeconds: null,
    });
  });
});
