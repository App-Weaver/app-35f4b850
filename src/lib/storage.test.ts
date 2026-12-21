import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { loadSavedBoard, saveActiveBoard, type SavedBoardState } from "./storage";

const scope = "hub:guest";
const currentBoard: SavedBoardState = {
  puzzleId: "chroma-daily-2026-12-21",
  mode: "daily",
  difficulty: "medium",
  placements: { "1,1": "blocker" },
  moves: 1,
  elapsedSeconds: 10,
  hintsUsed: 0,
};
const archiveBoard: SavedBoardState = {
  ...currentBoard,
  puzzleId: "chroma-daily-2026-12-20",
  placements: {},
  moves: 0,
  elapsedSeconds: 0,
};

beforeEach(() => {
  const values = new Map<string, string>();
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    },
  });
});

afterEach(() => vi.unstubAllGlobals());

it("keeps the existing board until the player makes an archive move", () => {
  saveActiveBoard(currentBoard, scope);
  saveActiveBoard(archiveBoard, scope, { waitForMove: true });
  saveActiveBoard({ ...archiveBoard, elapsedSeconds: 1 }, scope, { waitForMove: true });
  expect(loadSavedBoard(scope)).toEqual(currentBoard);

  const playedArchiveBoard = { ...archiveBoard, placements: currentBoard.placements, moves: 1 };
  saveActiveBoard(playedArchiveBoard, scope, { waitForMove: true });
  expect(loadSavedBoard(scope)).toEqual(playedArchiveBoard);
});

it("still saves zero-move boards on normal launches", () => {
  saveActiveBoard(archiveBoard, scope);
  expect(loadSavedBoard(scope)).toEqual(archiveBoard);
});
