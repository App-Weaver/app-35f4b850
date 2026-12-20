import { beforeEach, expect, it, vi } from "vitest";
import { createEmptyProgress } from "./progress";
import { readCloudProgress, saveCloudProgress } from "./progress-db";

const { sql } = vi.hoisted(() => ({ sql: vi.fn() }));
vi.mock("@/lib/db", () => ({ getSql: () => sql }));
vi.mock("@/lib/schema", () => ({ ensureProgressSchema: async () => true }));

beforeEach(() => {
  sql.mockReset();
});

const row = {
  user_id: "player", campaign_completed: [1], master_completed: [],
  daily_completions: {}, endless_solved: { easy: 1, medium: 0, hard: 0 },
  total_solved: 2, updated_at: "2026-06-12T10:00:00Z", revision: "7",
};

it("flags linked-only solves for backfill and makes them visible to the standalone account after saving", async () => {
  const linked = {
    ...row, user_id: "firebase:player", campaign_completed: [2],
  };
  sql.mockResolvedValueOnce([row, linked]) // Margin read
    .mockResolvedValueOnce([row, linked]) // Margin write snapshot
    .mockResolvedValueOnce([{ user_id: "player" }])
    .mockResolvedValueOnce([{ ...row, campaign_completed: [1, 2], total_solved: 3 }]); // Web read

  const cloud = await readCloudProgress("player", [linked.user_id]);
  expect(cloud).toMatchObject({ needsBackfill: true, progress: { campaignCompleted: [1, 2] } });
  await saveCloudProgress("player", [linked.user_id], createEmptyProgress());
  expect(sql.mock.calls[2].slice(1, 3)).toEqual(["player", "[1,2]"]);
  await expect(readCloudProgress("player")).resolves.toMatchObject({
    needsBackfill: false, progress: { campaignCompleted: [1, 2] },
  });
});

it("does not flag backfill for missing or already merged linked progress", async () => {
  sql.mockResolvedValueOnce([])
    .mockResolvedValueOnce([row, { ...row, user_id: "firebase:player" }]);
  await expect(readCloudProgress("player", ["firebase:player"])).resolves.toMatchObject({
    needsBackfill: false, progress: { totalSolved: 0 },
  });
  await expect(readCloudProgress("player", ["firebase:player"])).resolves.toMatchObject({
    needsBackfill: false, progress: { totalSolved: 2 },
  });
});

it("propagates a failed linked progress query without treating it as an empty save", async () => {
  sql.mockRejectedValueOnce(new Error("unavailable"));
  await expect(readCloudProgress("player", ["firebase:player"])).rejects.toThrow("unavailable");
  expect(sql).toHaveBeenCalledTimes(1);
});

it("retries a conflicting write and preserves progress from both devices", async () => {
  sql.mockResolvedValueOnce([row])
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([{ ...row, campaign_completed: [1, 3], revision: "8" }])
    .mockResolvedValueOnce([{ user_id: "player" }]);
  const result = await saveCloudProgress("player", [], {
    ...createEmptyProgress(), campaignCompleted: [2],
  });
  expect(result).toMatchObject({ campaignCompleted: [1, 2, 3], totalSolved: 4 });
  expect(sql.mock.calls[1][0].join("?")).toContain("WHERE chroma_player_progress.xmin::text = ?");
  expect(sql.mock.calls[1].at(-1)).toBe("7");
  expect(sql.mock.calls[3].at(-1)).toBe("8");
});

it("inserts progress when no cloud row exists", async () => {
  sql.mockResolvedValueOnce([]).mockResolvedValueOnce([{ user_id: "player" }]);
  await expect(saveCloudProgress("player", [], createEmptyProgress())).resolves.toMatchObject({ totalSolved: 0 });
  expect(sql.mock.calls[1].at(-1)).toBeNull();
});

it("does not overwrite a row that keeps changing before the write", async () => {
  sql.mockImplementation(async (query: TemplateStringsArray) =>
    query[0].includes("SELECT") ? [row] : [],
  );
  await expect(saveCloudProgress("player", [], createEmptyProgress())).resolves.toBeNull();
  expect(sql).toHaveBeenCalledTimes(10);
});

it("persists individual puzzle completion records to chroma_puzzle_completions when saving", async () => {
  const completion = {
    id: "campaign:campaign-2:2026-06-12T11:00:00.000Z",
    puzzleId: "campaign-2",
    mode: "campaign" as const,
    levelNumber: 2,
    difficulty: "easy" as const,
    date: "2026-06-12",
    moves: 3,
    seconds: 19,
    hintsUsed: 0,
    completedAt: "2026-06-12T11:00:00.000Z",
  };
  sql.mockResolvedValueOnce([row])
    .mockResolvedValueOnce([{ user_id: "player" }])
    .mockResolvedValueOnce([]);

  const saved = await saveCloudProgress("player", [], {
    ...createEmptyProgress(),
    campaignCompleted: [2],
    tutorialCompleted: true,
    completions: [completion],
  });

  expect(saved).toMatchObject({
    campaignCompleted: [1, 2],
    tutorialCompleted: true,
    completions: [completion],
  });
  expect(sql).toHaveBeenCalledTimes(3);
  expect(sql.mock.calls[2][0].join("?")).toContain("INSERT INTO chroma_puzzle_completions");
  expect(sql.mock.calls[2].slice(1, 5)).toEqual([
    completion.id,
    "player",
    "campaign-2",
    "campaign",
  ]);
});
