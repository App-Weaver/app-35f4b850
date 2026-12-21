import { resolve } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { createServer, type ViteDevServer } from "vite";
import { generateDailyPuzzle, generatePuzzle } from "../src/engine/generator";
import { simulateBoard } from "../src/engine/simulator";
import { getCellPlaceables } from "../src/engine/types";
import type { SavedBoardState } from "../src/lib/storage";

const legacyKey = "chroma_lock_active_board_v1";
const archiveDate = "2026-06-13";
const archiveId = `chroma-daily-${archiveDate}`;
const previousBoard: SavedBoardState = {
  puzzleId: "chroma-daily-2026-06-14",
  seed: "chroma-daily-2026-06-14",
  mode: "daily",
  difficulty: generateDailyPuzzle("2026-06-14").difficulty,
  placements: { "0,0": "safe" },
  moves: 1,
  elapsedSeconds: 10,
  hintsUsed: 0,
};
let server: ViteDevServer;
let archiveUrl: URL;

test.beforeAll(async () => {
  server = await createServer({
    configFile: resolve("vite.hub.config.ts"),
    server: { host: "127.0.0.1", port: 0 },
  });
  await server.listen();
  archiveUrl = new URL(`?hub=1&archive=${archiveDate}`, server.resolvedUrls!.local[0]);
});

test.afterAll(async () => {
  await server?.close();
});

async function openArchive(page: Page, savedBoard: SavedBoardState = previousBoard) {
  await page.clock.install({ time: new Date("2026-06-14T12:00:00") });
  await page.addInitScript(({ key, board }) => {
    if (!localStorage.getItem(key) && !localStorage.getItem("chroma_lock_last_board_v1")) {
      localStorage.setItem(key, JSON.stringify(board));
    }
  }, { key: legacyKey, board: savedBoard });
  await page.goto(archiveUrl.href);
  await expect(page.getByTestId("mode-pill")).toContainText("Archive · Jun 13");
}

function readSavedBoard(page: Page, puzzleId = archiveId): Promise<SavedBoardState | null> {
  const key = `chroma_lock_board_v1:${encodeURIComponent(puzzleId)}`;
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), key);
}

test("keeps Today's progress when opening and playing an archive board", async ({ page }) => {
  await openArchive(page);
  await page.clock.runFor(1500);
  expect(await readSavedBoard(page, previousBoard.puzzleId)).toEqual(previousBoard);
  await page.locator('[data-testid^="cell-"]').first().click();
  await expect.poll(() => readSavedBoard(page)).toMatchObject({ puzzleId: archiveId, moves: 1 });

  await page.goto(new URL("?hub=1", archiveUrl).href);
  await expect(page.getByTestId("mode-pill")).toContainText("Daily Lock · Today");
  await expect.poll(() => readSavedBoard(page, previousBoard.puzzleId))
    .toMatchObject({ moves: 1, placements: previousBoard.placements });
  await expect(page.getByTestId("cell-0-0")).toHaveAttribute("data-piece", "safe");
  expect((await readSavedBoard(page))?.moves).toBe(1);
});

test("saves a safe mark before the first counted move", async ({ page }) => {
  await openArchive(page);
  await page.locator('[data-testid^="cell-"]').first().dispatchEvent("contextmenu");
  await expect.poll(() => readSavedBoard(page)).toMatchObject({ puzzleId: archiveId, moves: 0 });
  expect(Object.values((await readSavedBoard(page))!.placements)).toContain("safe");
});

test("saves the first Smart Hint before the first counted move", async ({ page }) => {
  await openArchive(page);
  await page.getByTestId("hint-button").click();
  await expect.poll(() => readSavedBoard(page))
    .toMatchObject({ puzzleId: archiveId, moves: 0, hintsUsed: 1 });
});

test("restores a reselected archive date and keeps an explicit board reset", async ({ page }) => {
  await openArchive(page, { ...previousBoard, puzzleId: archiveId, seed: archiveId });
  await page.getByTestId("modes-button").click();
  await page.getByTestId(`archive-date-${archiveDate}`).click();
  await expect.poll(() => readSavedBoard(page))
    .toMatchObject({ puzzleId: archiveId, placements: previousBoard.placements, moves: 1 });
  await page.getByTestId("reset-button").click();
  await expect.poll(async () => (await readSavedBoard(page))?.placements).toEqual({});
  await page.reload();
  await expect(page.getByTestId("mode-pill")).toContainText("Archive · Jun 13");
  expect((await readSavedBoard(page))?.placements).toEqual({});
});

test("Play Daily Lock from the archive restores Today's saved board", async ({ page }) => {
  await openArchive(page);
  await page.getByTestId("modes-button").click();
  await page.getByTestId("play-today-daily").click();
  await expect(page.getByTestId("mode-pill")).toContainText("Daily Lock · Today");
  await expect(page.getByTestId("cell-0-0")).toHaveAttribute("data-piece", "safe");
  expect((await readSavedBoard(page, previousBoard.puzzleId))?.moves).toBe(1);
});

test("a fresh archive launch skips onboarding but a fresh Today launch does not", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-06-14T12:00:00"));
  await page.goto(archiveUrl.href);
  await expect(page.getByTestId("mode-pill")).toContainText("Archive · Jun 13");
  await expect(page.getByTestId("tutorial-banner")).toHaveCount(0);

  await page.goto(new URL("?hub=1", archiveUrl).href);
  await expect(page.getByTestId("tutorial-banner")).toBeVisible();
  await page.getByTestId("tutorial-skip").click();
  await expect(page.getByTestId("mode-pill")).toContainText("Daily Lock · Today");
});

test("resumes the same tutorial step and board after visiting Back Issues", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-06-14T12:00:00"));
  const todayUrl = new URL("?hub=1", archiveUrl);
  await page.goto(todayUrl.href);
  await page.getByTestId("cell-1-0").click();
  await page.getByTestId("tutorial-next").click();
  await expect(page.getByTestId("mode-pill")).toContainText("Tutorial 2/3");
  await page.getByTestId("cell-2-2").click();
  await expect(page.getByTestId("tutorial-next")).toBeVisible();

  await page.goto(archiveUrl.href);
  await expect(page.getByTestId("mode-pill")).toContainText("Archive · Jun 13");
  await page.locator('[data-testid^="cell-"]').first().click();
  await expect.poll(() => readSavedBoard(page)).toMatchObject({ moves: 1 });

  await page.goto(todayUrl.href);
  await expect(page.getByTestId("mode-pill")).toContainText("Tutorial 2/3");
  await expect(page.getByTestId("cell-2-2")).toHaveAttribute("data-piece", "blocker");
  await expect(page.getByTestId("tutorial-next")).toBeVisible();
});

test("resumes an unfinished Endless board after reopening Today", async ({ page }) => {
  await openArchive(page);
  const selectEndless = async () => {
    await page.getByTestId("modes-button").click();
    await page.getByTestId("mode-tab-endless").click();
    await page.getByRole("button", { name: /Easy · 4×4/ }).click();
  };
  await selectEndless();
  const tile = page.locator('[data-testid^="cell-"]').first();
  await tile.click();
  await page.getByTestId("hint-button").click();
  await tile.dispatchEvent("contextmenu");
  await expect(tile).toHaveAttribute("data-piece", "safe");
  const tileId = (await tile.getAttribute("data-testid"))!;
  const endlessId = await page.evaluate(() => localStorage.getItem("chroma_lock_endless_board_v1:easy"));
  expect(endlessId).toBeTruthy();
  await page.clock.runFor(2000);
  expect(await readSavedBoard(page, endlessId!)).toMatchObject({ moves: 1, hintsUsed: 1 });
  expect((await readSavedBoard(page, endlessId!))?.elapsedSeconds).toBeGreaterThan(0);
  await page.getByTestId("reset-button").click();
  await expect.poll(() => readSavedBoard(page, endlessId!)).toMatchObject({
    placements: {}, moves: 0, elapsedSeconds: 0, hintsUsed: 0,
  });
  await page.getByTestId("undo-button").click();
  await expect(tile).toHaveAttribute("data-piece", "safe");

  await page.goto(new URL("?hub=1", archiveUrl).href);
  await expect(page.getByTestId("mode-pill")).toContainText("Daily Lock · Today");
  await selectEndless();
  await expect(page.getByTestId(tileId)).toHaveAttribute("data-piece", "safe");
  expect(await page.evaluate(() => localStorage.getItem("chroma_lock_endless_board_v1:easy"))).toBe(endlessId);
  expect(await readSavedBoard(page, endlessId!)).toMatchObject({ moves: 0, hintsUsed: 0 });
});

test("saves Today's Lock when chosen from the archive win screen before any move", async ({ page }) => {
  const spec = generateDailyPuzzle(archiveDate);
  const placements = { ...spec.solution };
  const lastCell = Object.keys(placements).find((cell) => {
    const incomplete = { ...placements };
    delete incomplete[cell];
    return !simulateBoard(spec, incomplete).isSolved;
  })!;
  const finalPieces = getCellPlaceables(placements[lastCell]);
  delete placements[lastCell];
  await openArchive(page, {
    ...previousBoard, puzzleId: archiveId, seed: archiveId, difficulty: spec.difficulty, placements,
  });
  const [row, col] = lastCell.split(",");
  for (const piece of finalPieces) {
    await page.getByTestId(`tool-${piece}`).click();
    await page.getByTestId(`cell-${row}-${col}`).click();
  }
  await page.getByRole("button", { name: "Play Today's Lock" }).click();
  await expect(page.getByTestId("mode-pill")).toContainText("Daily Lock · Today");
  await expect.poll(() => readSavedBoard(page, previousBoard.puzzleId))
    .toMatchObject({ puzzleId: previousBoard.puzzleId, moves: 0 });

  await page.goto(new URL("?hub=1", archiveUrl).href);
  await expect(page.getByTestId("mode-pill")).toContainText("Daily Lock · Today");
});

test("Replay Today's Lock starts a timed attempt and records another win", async ({ page }) => {
  await openArchive(page);
  const today = generateDailyPuzzle("2026-06-14");
  const solution = Object.entries(today.solution!);
  await page.getByTestId("modes-button").click();
  await page.getByTestId("play-today-daily").click();

  const placeSolution = async (entries = solution) => {
    for (const [cell, entry] of entries) {
      const [row, col] = cell.split(",");
      for (const piece of getCellPlaceables(entry)) {
        await page.getByTestId(`tool-${piece}`).click();
        await page.getByTestId(`cell-${row}-${col}`).click();
      }
    }
  };
  const finish = async (entries = solution) => {
    await placeSolution(entries);
    const win = page.getByRole("dialog", { name: "Puzzle Solved" });
    await expect(win).toBeVisible();
    await win.click({ position: { x: 5, y: 5 } });
  };
  const completionCount = () => page.evaluate((id) => {
    const progress = JSON.parse(localStorage.getItem("chroma_lock_progress_v1") ?? "{}");
    return progress.completions?.filter((record: { puzzleId: string }) => record.puzzleId === id).length;
  }, today.id);

  // Clear the fixture's safe mark before solving.
  await page.getByTestId("reset-button").click();
  await finish();
  expect(await completionCount()).toBe(1);
  await page.getByTestId("undo-button").click();
  await expect.poll(() => readSavedBoard(page, today.id)).toMatchObject({ recordedWin: true });
  await page.getByTestId("modes-button").click();
  await page.getByTestId(`archive-date-${archiveDate}`).click();
  await expect(page.getByTestId("mode-pill")).toContainText("Archive · Jun 13");
  await page.goto(new URL("?hub=1", archiveUrl).href);
  await expect(page.getByTestId("mode-pill")).toContainText("Daily Lock · Today");
  const [lastCell, lastEntry] = solution.at(-1)!;
  const lastPiece = getCellPlaceables(lastEntry).at(-1)!;
  const [lastRow, lastCol] = lastCell.split(",");
  await expect(page.getByTestId(`cell-${lastRow}-${lastCol}`)).not.toHaveAttribute("data-piece", lastPiece);
  await page.getByTestId(`tool-${lastPiece}`).click();
  await page.getByTestId(`cell-${lastRow}-${lastCol}`).click();
  await page.clock.runFor(500);
  await expect(page.getByRole("dialog", { name: "Puzzle Solved" })).toHaveCount(0);
  expect(await completionCount()).toBe(1);
  await page.getByTestId("undo-button").click();
  await page.getByTestId("modes-button").click();
  await page.getByRole("button", { name: "Replay Today's Lock" }).click();
  await expect.poll(() => readSavedBoard(page, today.id))
    .toMatchObject({ placements: {}, moves: 0, hintsUsed: 0 });
  await page.clock.runFor(2000);
  expect((await readSavedBoard(page, today.id))?.elapsedSeconds).toBeGreaterThan(0);
  await placeSolution(solution.slice(0, 1));
  const savedReplay = await readSavedBoard(page, today.id);
  await page.getByTestId("modes-button").click();
  await page.getByTestId(`archive-date-${archiveDate}`).click();
  await expect(page.getByTestId("mode-pill")).toContainText("Archive · Jun 13");
  await page.getByTestId("modes-button").click();
  const archive = await readSavedBoard(page);
  await page.getByRole("button", { name: "Resume Today's Lock" }).click();
  await expect(page.getByTestId("mode-pill")).toContainText("Daily Lock · Today");
  expect(await readSavedBoard(page, today.id)).toMatchObject({
    placements: savedReplay?.placements,
    moves: savedReplay?.moves,
  });
  await finish(solution.slice(1));
  expect(await completionCount()).toBe(2);
  expect(await readSavedBoard(page)).toEqual(archive);

  await page.getByTestId("reset-button").click();
  await expect.poll(() => readSavedBoard(page, today.id))
    .toMatchObject({ placements: {}, moves: 0, hintsUsed: 0 });
  await page.clock.runFor(2000);
  expect((await readSavedBoard(page, today.id))?.elapsedSeconds).toBeGreaterThan(0);
});

test("a cleared archive board with a recorded win keeps time and allows a fresh attempt", async ({ page }) => {
  await openArchive(page, {
    ...previousBoard, puzzleId: archiveId, seed: archiveId, placements: {}, recordedWin: true,
  });
  await page.getByTestId("modes-button").click();
  await page.getByTestId(`archive-date-${archiveDate}`).click();
  await page.clock.runFor(2000);
  expect((await readSavedBoard(page))?.elapsedSeconds).toBeGreaterThan(previousBoard.elapsedSeconds);
  await page.getByTestId("reset-button").click();
  await expect.poll(() => readSavedBoard(page)).toMatchObject({
    placements: {}, moves: 0, elapsedSeconds: 0, hintsUsed: 0,
  });
  expect((await readSavedBoard(page))?.recordedWin).toBeUndefined();
});

test("Endless skips recorded wins and Reset starts a fresh board without carrying stats", async ({ page }) => {
  await openArchive(page);
  const selectEndless = async () => {
    await page.getByTestId("modes-button").click();
    await page.getByTestId("mode-tab-endless").click();
    await page.getByRole("button", { name: /Easy · 4×4/ }).click();
  };
  const readSeed = () => page.evaluate(() => localStorage.getItem("chroma_lock_endless_board_v1:easy"));
  const solve = async (seed: string) => {
    const solution = generatePuzzle({ difficulty: "easy", mode: "endless", seed }).solution!;
    for (const [cell, entry] of Object.entries(solution)) {
      const [row, col] = cell.split(",");
      for (const piece of getCellPlaceables(entry)) {
        await page.getByTestId(`tool-${piece}`).click();
        await page.getByTestId(`cell-${row}-${col}`).click();
      }
    }
  };
  const wins = () => page.evaluate(() => {
    const progress = JSON.parse(localStorage.getItem("chroma_lock_progress_v1") ?? "{}");
    return progress.endlessSolved?.easy;
  });

  await selectEndless();
  const firstSeed = (await readSeed())!;
  await solve(firstSeed);
  const win = page.getByRole("dialog", { name: "Puzzle Solved" });
  await expect(win).toBeVisible();
  await win.click({ position: { x: 5, y: 5 } });
  expect(await wins()).toBe(1);
  await page.getByTestId("undo-button").click();
  await expect.poll(() => readSavedBoard(page, firstSeed)).toMatchObject({ recordedWin: true });
  await page.goto(archiveUrl.href);
  await selectEndless();
  const secondSeed = (await readSeed())!;
  expect(secondSeed).not.toBe(firstSeed);
  await page.getByTestId("hint-button").click();
  await page.clock.runFor(2000);
  await solve(secondSeed);
  await expect(win).toBeVisible();
  await win.click({ position: { x: 5, y: 5 } });
  expect(await wins()).toBe(2);
  await page.getByTestId("reset-button").click();
  const resetSeed = (await readSeed())!;
  expect(resetSeed).not.toBe(secondSeed);
  await expect.poll(() => readSavedBoard(page, resetSeed)).toMatchObject({
    placements: {}, moves: 0, elapsedSeconds: 0, hintsUsed: 0,
  });
  await page.goto(archiveUrl.href);
  await selectEndless();
  expect(await readSeed()).toBe(resetSeed);
  expect(await wins()).toBe(2);
});
