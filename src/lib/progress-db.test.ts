import { beforeEach, expect, it, vi } from "vitest";
import { createEmptyProgress } from "./progress";
import { saveCloudProgress } from "./progress-db";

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
