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
      removeItem: (key: string) => values.delete(key),
    },
  });
});

afterEach(() => vi.unstubAllGlobals());

it("migrates a legacy board even when launching a different puzzle", () => {
  const legacyKey = `chroma_lock_active_board_v1:${scope}`;
  window.localStorage.setItem(legacyKey, JSON.stringify(currentBoard));
  expect(loadSavedBoard(scope, archiveBoard.puzzleId)).toBeNull();
  expect(window.localStorage.getItem(legacyKey)).toBeNull();
  expect(loadSavedBoard(scope, currentBoard.puzzleId)).toEqual(currentBoard);
  expect(loadSavedBoard()).toBeNull();

  const playedArchiveBoard = { ...archiveBoard, placements: currentBoard.placements, moves: 1 };
  saveActiveBoard(playedArchiveBoard, scope);
  expect(loadSavedBoard(scope)).toEqual(playedArchiveBoard);
  expect(loadSavedBoard(scope, archiveBoard.puzzleId)).toEqual(playedArchiveBoard);
  expect(loadSavedBoard(scope, currentBoard.puzzleId)).toEqual(currentBoard);
});

it("saves zero-move boards", () => {
  saveActiveBoard(archiveBoard, scope);
  expect(loadSavedBoard(scope)).toEqual(archiveBoard);
});
