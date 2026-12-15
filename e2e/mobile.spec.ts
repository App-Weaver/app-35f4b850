import { expect, test } from "@playwright/test";

test("mobile 390x844: interactive tutorial (3 steps), spare-block win, and Campaign Level 1", async ({
  page,
}) => {
  await page.goto("/");

  // First-time player starts directly on Interactive Tutorial Step 1/3
  await expect(page.getByTestId("mode-pill")).toContainText("Tutorial 1/3");
  await expect(page.getByTestId("tutorial-banner")).toContainText("Block a Beam");

  // Verify zero vertical scrolling on 390x844 portrait viewport
  const fitsViewport = await page.evaluate(
    () => document.documentElement.scrollHeight <= window.innerHeight + 2,
  );
  expect(fitsViewport).toBe(true);

  // Verify SVG beam layer is rendered with glowing strokes
  const beamLineCount = await page.locator("svg line").count();
  expect(beamLineCount).toBeGreaterThanOrEqual(6);

  // Step 1: Place only 1 of 2 available blockers at (1,0) -> solves immediately without placing all blocks!
  await page.getByTestId("cell-1-0").click();
  await expect(page.getByTestId("tutorial-next")).toBeVisible();
  await page.getByTestId("tutorial-next").click();

  // Step 2: Mix & Split -> place 1 blocker at (2,2) to lock both clues at once
  await expect(page.getByTestId("mode-pill")).toContainText("Tutorial 2/3");
  await page.getByTestId("cell-2-2").click();
  await expect(page.getByTestId("tutorial-next")).toBeVisible();
  await page.getByTestId("tutorial-next").click();

  // Step 3: Color Pass Filter -> select C-Pass filter and place at (1,1)
  await expect(page.getByTestId("mode-pill")).toContainText("Tutorial 3/3");
  await page.getByTestId("tool-filter_c").click();
  await page.getByTestId("cell-1-1").click();
  await expect(page.getByTestId("tutorial-next")).toContainText("Play L1");
  await page.getByTestId("tutorial-next").click();

  // Now in Campaign Level 1
  await expect(page.getByTestId("mode-pill")).toContainText("L1 · First Shadow");

  // Inspect clue at (1,1)
  await page.getByTestId("clue-1-1").click();
  await expect(page.getByTestId("clue-inspector")).toContainText("Target:");
  await expect(page.getByTestId("clue-inspector")).toContainText("Cyan");

  // Toggle Colorblind Symbols Mode
  const symbolsBtn = page.getByTestId("symbols-toggle");
  await expect(symbolsBtn).toHaveAttribute("aria-pressed", "false");
  await symbolsBtn.click();
  await expect(symbolsBtn).toHaveAttribute("aria-pressed", "true");

  // Place blocker at (1,0) to solve Level 1
  await page.getByTestId("cell-1-0").click();
  await expect(page.getByTestId("cell-1-0")).toHaveAttribute("data-piece", "blocker");

  // Win modal appears with 1-tap Next Level button
  await expect(page.getByRole("dialog", { name: "Puzzle Solved" })).toBeVisible();
  await expect(page.getByTestId("win-primary-action")).toContainText("Next: Level 2");

  // 1-tap transition to Level 2
  await page.getByTestId("win-primary-action").click();
  await expect(page.getByTestId("mode-pill")).toContainText("L2 · Twin Occlusion");
});
