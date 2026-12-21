import { expect, test } from "@playwright/test";

test("refreshes the daily date on visibility and opens today's lock even with a stale menu", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-06-12T12:00:00"));
  await page.goto("/");
  await page.getByTestId("mode-pill").click();
  await page.getByTestId("mode-tab-daily").click();
  await expect(page.getByText("Daily Lock · 2026-06-12")).toBeVisible();

  await page.clock.setFixedTime(new Date("2026-06-13T12:00:00"));
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(page.getByText("Daily Lock · 2026-06-13")).toBeVisible();

  await page.clock.setFixedTime(new Date("2026-06-14T12:00:00"));
  await page.getByRole("button", { name: "Play Daily Lock" }).click();
  await expect(page.getByTestId("mode-pill")).toContainText("Daily Lock");
  await expect.poll(() => page.evaluate(() => {
    const raw = localStorage.getItem("chroma_lock_board_v1:chroma-daily-2026-06-14");
    return raw ? JSON.parse(raw).seed : null;
  })).toBe("chroma-daily-2026-06-14");

  // Open Archive and play a previous day's puzzle
  await page.getByTestId("modes-button").click();
  await expect(page.getByTestId("daily-archive-grid")).toBeVisible();
  await page.getByTestId("archive-date-2026-06-13").click();
  await expect(page.getByTestId("mode-pill")).toContainText("Archive · Jun 13");
  await expect.poll(() => page.evaluate(() => {
    const raw = localStorage.getItem("chroma_lock_board_v1:chroma-daily-2026-06-13");
    return raw ? JSON.parse(raw).seed : null;
  })).toBe("chroma-daily-2026-06-13");
});

test("mobile 390x844: interactive tutorial (3 steps), spare-block win, and Campaign Level 1", async ({
  page,
}) => {
  await page.goto("/");

  // Verify standalone PWA manifest and service worker are served cleanly
  const manifestRes = await page.request.get("/manifest.webmanifest");
  expect(manifestRes.status()).toBe(200);
  const manifestJson = await manifestRes.json();
  expect(manifestJson.display).toBe("standalone");
  const swRes = await page.request.get("/sw.js");
  expect(swRes.status()).toBe(200);

  // First-time player starts directly on Interactive Tutorial Step 1/3
  await expect(page.getByTestId("mode-pill")).toContainText("Tutorial 1/3");
  await expect(page.getByTestId("tutorial-banner")).toContainText("Block a Beam");

  // Verify zero vertical scrolling on 390x844 portrait viewport
  const fitsViewport = await page.evaluate(
    () => document.documentElement.scrollHeight <= window.innerHeight + 2,
  );
  expect(fitsViewport).toBe(true);

  // Verify realistic SVG projectors and volumetric light wash are rendered
  const projectorSvgs = await page.locator('[data-testid^="projector-"] svg').count();
  expect(projectorSvgs).toBeGreaterThanOrEqual(2);
  const beamLineCount = await page.locator("svg line").count();
  expect(beamLineCount).toBeGreaterThanOrEqual(4);

  // Verify crystal target starts unlit on combined-color cell (data-lit-mask="3" for Blue C+M)
  await expect(page.getByTestId("clue-1-1")).toHaveAttribute("data-lit-mask", "3");
  await expect(page.getByTestId("clue-1-1").locator("[data-crystal-cut]")).toHaveAttribute(
    "data-crystal-lit",
    "false",
  );

  // Prominent Key button sits directly above the item palette (and old header ? icon is gone)
  await expect(page.getByTestId("guide-button")).toHaveCount(0);
  const keyBtn = page.getByTestId("key-button");
  await expect(keyBtn).toBeVisible();
  const keyBox = await keyBtn.boundingBox();
  const toolBox = await page.getByTestId("tool-blocker").boundingBox();
  expect(keyBox && toolBox && keyBox.y < toolBox.y).toBe(true);

  // Open Optical Key and inspect expanded Colors, Items & Slits, and Rules & Stack tabs
  await keyBtn.click();
  const keyDialog = page.getByRole("dialog", { name: "Optical Key and Reference" });
  await expect(keyDialog).toBeVisible();
  await expect(keyDialog).toContainText("Standard CMY Spectrum");
  await page.getByTestId("key-tab-items").click();
  await expect(keyDialog).toContainText("Directional Slits (Neutral Gray)");
  await page.getByTestId("key-tab-rules").click();
  await expect(keyDialog).toContainText("Stacking Items (Prism Master 6×6)");
  await page.getByRole("button", { name: "Close key" }).click();
  await expect(keyDialog).toHaveCount(0);

  // Step 1: Place only 1 of 2 available blockers at (1,0) -> beam visibly impacts block, crystal ignites, and puzzle solves!
  await page.getByTestId("cell-1-0").click();
  await expect(page.locator('[data-testid^="beam-impact-"]')).toHaveCount(1);
  // Impact overlay must not paint a dark shadow polygon over the adjacent solved target
  await expect(page.locator('[data-testid^="beam-impact-"] polygon')).toHaveCount(0);
  await expect(page.getByTestId("clue-1-1").locator("[data-crystal-cut]")).toHaveAttribute(
    "data-crystal-lit",
    "true",
  );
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
  await expect(page.getByTestId("tutorial-next")).toContainText("Play Daily");
  await page.getByTestId("tutorial-next").click();

  // Lands directly in Today's Daily Lock after completing the tutorial
  await expect(page.getByTestId("mode-pill")).toContainText("Daily Lock · Today");

  // Switch to Campaign Level 1 via Archive/Modes modal to verify campaign solve flow
  await page.getByTestId("modes-button").click();
  await page.getByTestId("mode-tab-campaign").click();
  await page.getByRole("button", { name: /L1 ·/ }).click();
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

test("mobile 390x844: Prism Master 6x6 mode with diagonal beams, UV filter, and 2-item stacking", async ({
  page,
}) => {
  await page.goto("/");

  // Open Modes -> Master tab -> Master Level 1 (Dual-Pass Core, 6x6)
  await page.getByTestId("modes-button").click();
  await page.getByTestId("mode-tab-master").click();
  await page.getByTestId("master-level-1").click();

  await expect(page.getByTestId("mode-pill")).toContainText("M1 · Dual-Pass Core");

  // 6x6 board + corner projectors still fit within 390x844 viewport with zero vertical scroll
  const fitsViewport = await page.evaluate(
    () => document.documentElement.scrollHeight <= window.innerHeight + 2,
  );
  expect(fitsViewport).toBe(true);

  // Stack filter_c + filter_v on the same cell (2,2)
  await page.getByTestId("tool-filter_c").click();
  await page.getByTestId("cell-2-2").click();
  await expect(page.getByTestId("cell-2-2")).toHaveAttribute("data-stack-count", "1");

  await page.getByTestId("tool-filter_v").click();
  await page.getByTestId("cell-2-2").click();
  await expect(page.getByTestId("cell-2-2")).toHaveAttribute("data-stack-count", "2");
  await expect(page.getByTestId("cell-2-2")).toHaveAttribute(
    "data-piece",
    "filter_c+filter_v",
  );

  // Place blocker at (4,1) to block the second diagonal beam and solve Master 1
  await page.getByTestId("tool-blocker").click();
  await page.getByTestId("cell-4-1").click();

  await expect(page.getByRole("dialog", { name: "Puzzle Solved" })).toBeVisible();
  await expect(page.getByTestId("win-primary-action")).toContainText("Next: Master 2");

  // 1-tap advance to Master Level 2 (Slit Intersection)
  await page.getByTestId("win-primary-action").click();
  await expect(page.getByTestId("mode-pill")).toContainText("M2 · Slit Intersection");

  // Verify directional slits (H-Slit, X-Slit) render with neutral gray swatches (#CBD5E1 -> rgb(203, 213, 225))
  const slitColor = await page
    .getByTestId("tool-slit_h")
    .locator("span")
    .first()
    .evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(slitColor).toBe("rgb(203, 213, 225)");

  // Switch to Master Level 4 (all 4 opposing corner diagonal projectors) and verify projector-to-beam alignment
  await page.getByTestId("modes-button").click();
  await page.getByTestId("mode-tab-master").click();
  await page.getByTestId("master-level-4").click();
  await expect(page.getByTestId("projector-m4-tl")).toBeVisible();
  await expect(page.getByTestId("projector-m4-br")).toBeVisible();

  const tlAlignment = await page.evaluate(() => {
    const tlBtn = document.querySelector('[data-testid="projector-m4-tl"]');
    const brBtn = document.querySelector('[data-testid="projector-m4-br"]');
    const cell00 = document.querySelector('[data-testid="cell-0-0"], [data-testid="clue-0-0"]');
    if (!tlBtn || !brBtn || !cell00) return null;
    const tlRect = tlBtn.getBoundingClientRect();
    const brRect = brBtn.getBoundingClientRect();
    const boardEl = cell00.parentElement;
    if (!boardEl) return null;
    const boardRect = boardEl.getBoundingClientRect();
    const cellSize = boardRect.width / 6;
    // TL projector center relative to board top-left (0, 0)
    const tlCx = tlRect.left + tlRect.width / 2 - boardRect.left;
    const tlCy = tlRect.top + tlRect.height / 2 - boardRect.top;
    // For opposing TL beam (ox = -0.13, oy = +0.13), y - x along the beam line equals +0.26 * cellSize
    const expectedTlDiff = 0.26 * cellSize;
    const tlErrorPx = Math.abs((tlCy - tlCx) - expectedTlDiff);
    // BR projector center relative to board bottom-right (W, H)
    const brCx = brRect.left + brRect.width / 2 - boardRect.right;
    const brCy = brRect.top + brRect.height / 2 - boardRect.bottom;
    // For opposing BR beam (ox = +0.13, oy = -0.13), y - x along the beam line equals -0.26 * cellSize
    const expectedBrDiff = -0.26 * cellSize;
    const brErrorPx = Math.abs((brCy - brCx) - expectedBrDiff);
    return { tlErrorPx, brErrorPx };
  });
  expect(tlAlignment).not.toBeNull();
  expect(tlAlignment!.tlErrorPx).toBeLessThan(1.5);
  expect(tlAlignment!.brErrorPx).toBeLessThan(1.5);

  // Switch to Campaign Level 4 (opposing Left/Right on row 1 and Top/Bottom on col 2) and verify straight projector alignment
  await page.getByTestId("modes-button").click();
  await page.getByRole("button", { name: "Campaign", exact: true }).click();
  await page.getByRole("button", { name: /L4 ·/ }).click();
  await expect(page.getByTestId("projector-p-l1")).toBeVisible();
  await expect(page.getByTestId("projector-p-r1")).toBeVisible();

  const straightAlignment = await page.evaluate(() => {
    const l1 = document.querySelector('[data-testid="projector-p-l1"]');
    const r1 = document.querySelector('[data-testid="projector-p-r1"]');
    const t2 = document.querySelector('[data-testid="projector-p-t2"]');
    const b2 = document.querySelector('[data-testid="projector-p-b2"]');
    const cell00 = document.querySelector('[data-testid="cell-0-0"], [data-testid="clue-0-0"]');
    if (!l1 || !r1 || !t2 || !b2 || !cell00?.parentElement) return null;
    const boardRect = cell00.parentElement.getBoundingClientRect();
    const cellSize = boardRect.width / 4;
    const l1Cy = l1.getBoundingClientRect().top + l1.getBoundingClientRect().height / 2 - boardRect.top;
    const r1Cy = r1.getBoundingClientRect().top + r1.getBoundingClientRect().height / 2 - boardRect.top;
    const t2Cx = t2.getBoundingClientRect().left + t2.getBoundingClientRect().width / 2 - boardRect.left;
    const b2Cx = b2.getBoundingClientRect().left + b2.getBoundingClientRect().width / 2 - boardRect.left;
    // Left (y1 = 1.5 - 0.16) vs Right (y1 = 1.5 + 0.16) -> vertical separation = 0.32 * cellSize
    const lrSepError = Math.abs((r1Cy - l1Cy) - 0.32 * cellSize);
    // Top (x1 = 2.5 - 0.16) vs Bottom (x1 = 2.5 + 0.16) -> horizontal separation = 0.32 * cellSize
    const tbSepError = Math.abs((b2Cx - t2Cx) - 0.32 * cellSize);
    return { lrSepError, tbSepError };
  });
  expect(straightAlignment).not.toBeNull();
  expect(straightAlignment!.lrSepError).toBeLessThan(1.5);
  expect(straightAlignment!.tbSepError).toBeLessThan(1.5);
});
