import { resolve } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { createServer, type ViteDevServer } from "vite";
import { generateDailyPuzzle } from "../src/engine/generator";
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

test("saves a fresh board when the player reselects the launch date", async ({ page }) => {
  await openArchive(page, { ...previousBoard, puzzleId: archiveId, seed: archiveId });
  await page.getByTestId("modes-button").click();
  await page.getByTestId(`archive-date-${archiveDate}`).click();
  await expect.poll(() => readSavedBoard(page))
    .toMatchObject({ puzzleId: archiveId, placements: {}, moves: 0, hintsUsed: 0 });
  expect((await readSavedBoard(page))?.placements).toEqual({});
  await page.reload();
  await expect(page.getByTestId("mode-pill")).toContainText("Archive · Jun 13");
  expect((await readSavedBoard(page))?.moves).toBe(0);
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
