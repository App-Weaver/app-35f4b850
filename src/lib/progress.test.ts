import { expect, it } from "vitest";
import { createEmptyProgress, hasUnsyncedProgress } from "./progress";

it("does not upload empty, equal, or obsolete snapshots", () => {
  const local = { ...createEmptyProgress(), campaignCompleted: [2], updatedAt: "2026-06-12T10:00:00Z" };
  expect(hasUnsyncedProgress(createEmptyProgress(), local)).toBe(false);
  expect(hasUnsyncedProgress(local, { ...local, updatedAt: "2026-06-01T10:00:00Z" })).toBe(false);
  expect(hasUnsyncedProgress(local, { ...local, campaignCompleted: [1, 2] })).toBe(false);
});

it("uploads local-only levels, best daily results, and endless progress even at the same total", () => {
  const empty = createEmptyProgress();
  const date = "2026-06-12";
  const solved = { date, moves: 6, seconds: 20, hintsUsed: 0, completedAt: `${date}T10:00:00Z` };
  const cloud = {
    ...empty, campaignCompleted: [1], masterCompleted: [1],
    dailyCompletions: { [date]: solved }, endlessSolved: { easy: 0, medium: 1, hard: 0 },
    totalSolved: 4,
  };
  expect(hasUnsyncedProgress({ ...cloud, campaignCompleted: [2] }, cloud)).toBe(true);
  expect(hasUnsyncedProgress({ ...cloud, masterCompleted: [2] }, cloud)).toBe(true);
  expect(hasUnsyncedProgress({ ...cloud, dailyCompletions: { [date]: { ...solved, moves: 5 } } }, cloud)).toBe(true);
  expect(hasUnsyncedProgress({ ...cloud, endlessSolved: { ...cloud.endlessSolved, master: 1 } }, cloud)).toBe(true);
  expect(hasUnsyncedProgress({ ...cloud, tutorialCompleted: true }, cloud)).toBe(true);
  expect(
    hasUnsyncedProgress(
      {
        ...cloud,
        completions: [
          {
            id: "campaign:campaign-1:2026-06-12T10:00:00.000Z",
            puzzleId: "campaign-1",
            mode: "campaign",
            levelNumber: 1,
            difficulty: "easy",
            moves: 2,
            seconds: 12,
            hintsUsed: 0,
            completedAt: "2026-06-12T10:00:00.000Z",
          },
        ],
      },
      cloud,
    ),
  ).toBe(true);
});
