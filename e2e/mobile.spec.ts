import { expect, test } from "@playwright/test";

test("mobile 390x844: level load, inspect clue, toggle symbols, place blocker, complete Level 1", async ({
  page,
}) => {
  await page.goto("/");

  // Verify Level 1 loads directly into playable gameplay
  await expect(page.getByTestId("mode-pill")).toContainText("L1 · First Shadow");

  // Verify zero vertical scrolling on 390x844 portrait viewport
  const fitsViewport = await page.evaluate(
    () => document.documentElement.scrollHeight <= window.innerHeight + 2,
  );
  expect(fitsViewport).toBe(true);

  // Verify SVG beam layer is rendered with glowing strokes
  const beamLineCount = await page.locator("svg line").count();
  expect(beamLineCount).toBeGreaterThanOrEqual(9); // 3 beams x 3 layers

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
