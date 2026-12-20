import { beforeEach, expect, it, vi } from "vitest";
import { GET } from "./route";

const { getServerSession, getSql, readProgress } = vi.hoisted(() => ({
  getServerSession: vi.fn(),
  getSql: vi.fn(),
  readProgress: vi.fn(),
}));

vi.mock("@/lib/auth/server", () => ({ getServerSession }));
vi.mock("@/lib/db", () => ({ getSql }));
vi.mock("@/lib/progress-db", () => ({ readProgress }));

beforeEach(() => {
  getServerSession.mockReset();
  getSql.mockReset();
  readProgress.mockReset();
});

it("returns 401 when unauthenticated", async () => {
  getServerSession.mockResolvedValueOnce(null);
  const res = await GET(new Request("http://localhost/api/hub-summary"));
  expect(res.status).toBe(401);
  expect(await res.json()).toMatchObject({ synced: false, reason: "unauthorized", completions: [] });
});

it("returns synced reports, enriched stats, full progress, and recent puzzle completions", async () => {
  const nowIso = new Date().toISOString();
  const today = nowIso.slice(0, 10);
  const completion = {
    id: `campaign:campaign-1:${nowIso}`,
    puzzleId: "campaign-1",
    mode: "campaign" as const,
    levelNumber: 1,
    difficulty: "easy" as const,
    date: today,
    moves: 3,
    seconds: 18,
    hintsUsed: 0,
    completedAt: nowIso,
  };
  const progress = {
    campaignCompleted: [1, 2],
    masterCompleted: [1],
    dailyCompletions: {
      [today]: {
        date: today,
        moves: 4,
        seconds: 22,
        hintsUsed: 0,
        completedAt: nowIso,
      },
    },
    endlessSolved: { easy: 1, medium: 0, hard: 0, master: 0 },
    tutorialCompleted: true,
    completions: [completion],
    totalSolved: 5,
    updatedAt: nowIso,
  };

  getServerSession.mockResolvedValueOnce({
    user: { id: "player-1", email: "p@example.com", name: "Player" },
    linkedUserIds: ["firebase:player-1"],
  });
  getSql.mockReturnValueOnce(vi.fn());
  readProgress.mockResolvedValueOnce(progress);

  const res = await GET(new Request("http://localhost/api/hub-summary?days=14"));
  expect(res.status).toBe(200);
  expect(readProgress).toHaveBeenCalledWith("player-1", ["firebase:player-1"]);
  const body = await res.json();
  expect(body).toMatchObject({
    synced: true,
    gameId: "chroma-lock",
    reports: [
      {
        date: today,
        status: "solved",
        summaryNote: "4 moves",
        metrics: { solveSeconds: 22, hintsUsed: 0, moves: 4 },
      },
    ],
    stats: {
      totalSolved: 5,
      campaignCompleted: 2,
      masterCompleted: 1,
      dailyCompleted: 1,
      endlessSolved: { easy: 1, medium: 0, hard: 0, master: 0 },
      tutorialCompleted: true,
      bestSolveSeconds: 22,
    },
    progress,
    completions: [completion],
  });
});
