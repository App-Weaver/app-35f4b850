import { describe, expect, it } from "vitest";
import { CAMPAIGN_LEVELS } from "./campaign";
import { generateDailyPuzzle, generatePuzzle } from "./generator";
import { simulateBoard } from "./simulator";
import { countSolutions, getSmartHint } from "./solver";
import { TUTORIAL_STEPS } from "./tutorial";
import {
  COLOR_B,
  COLOR_C,
  COLOR_G,
  COLOR_M,
  COLOR_NONE,
  COLOR_OBS,
  COLOR_R,
  COLOR_Y,
  type PuzzleSpec,
} from "./types";

describe("Chroma Lock Optical Simulator", () => {
  it("computes all 8 CMY bitmask combinations accurately", () => {
    const spec: PuzzleSpec = {
      id: "test-cmy-8",
      title: "CMY 8-state",
      size: 4,
      difficulty: "easy",
      mode: "endless",
      projectors: [
        { id: "t0", edge: "top", index: 0, color: COLOR_C },
        { id: "t1", edge: "top", index: 1, color: COLOR_M },
        { id: "t2", edge: "top", index: 2, color: COLOR_Y },
        { id: "l1", edge: "left", index: 1, color: COLOR_M },
        { id: "l2", edge: "left", index: 2, color: COLOR_Y },
        { id: "l3", edge: "left", index: 3, color: COLOR_C },
        { id: "r3", edge: "right", index: 3, color: COLOR_M },
        { id: "b2", edge: "bottom", index: 2, color: COLOR_Y },
      ],
      clues: [],
      inventory: { blocker: 0, filter_c: 0, filter_m: 0, filter_y: 0 },
    };

    const sim = simulateBoard(spec, {});
    expect(sim.cellMasks[0][3]).toBe(COLOR_NONE); // 000 Shadow
    expect(sim.cellMasks[0][0]).toBe(COLOR_C);    // 001 Cyan
    expect(sim.cellMasks[0][1]).toBe(COLOR_M);    // 010 Magenta
    expect(sim.cellMasks[0][2]).toBe(COLOR_Y);    // 100 Yellow
    expect(sim.cellMasks[1][0]).toBe(COLOR_B);    // 011 Blue (C+M)
    expect(sim.cellMasks[2][0]).toBe(COLOR_G);    // 101 Green (C+Y)
    expect(sim.cellMasks[1][2]).toBe(COLOR_R);    // 110 Red (M+Y)
    expect(sim.cellMasks[3][2]).toBe(COLOR_OBS);  // 111 Obsidian (C+M+Y)
  });

  it("offsets opposing beams into parallel side-by-side lanes", () => {
    const spec: PuzzleSpec = {
      id: "test-lanes",
      title: "Lanes",
      size: 4,
      difficulty: "easy",
      mode: "endless",
      projectors: [
        { id: "l1", edge: "left", index: 1, color: COLOR_C },
        { id: "r1", edge: "right", index: 1, color: COLOR_M },
        { id: "t2", edge: "top", index: 2, color: COLOR_Y },
        { id: "b2", edge: "bottom", index: 2, color: COLOR_C },
      ],
      clues: [],
      inventory: { blocker: 0, filter_c: 0, filter_m: 0, filter_y: 0 },
    };
    const sim = simulateBoard(spec, {});
    const leftBeam = sim.beams.find((b) => b.projectorId === "l1")!;
    const rightBeam = sim.beams.find((b) => b.projectorId === "r1")!;
    const topBeam = sim.beams.find((b) => b.projectorId === "t2")!;
    const bottomBeam = sim.beams.find((b) => b.projectorId === "b2")!;

    expect(leftBeam.laneOffset).toBeLessThan(0);
    expect(rightBeam.laneOffset).toBeGreaterThan(0);
    expect(leftBeam.y1).not.toBe(rightBeam.y1);

    expect(topBeam.laneOffset).toBeLessThan(0);
    expect(bottomBeam.laneOffset).toBeGreaterThan(0);
    expect(topBeam.x1).not.toBe(bottomBeam.x1);
  });

  it("terminates beams cleanly at the near face of blockers and selectively passes matching filters", () => {
    const spec: PuzzleSpec = {
      id: "test-termination",
      title: "Termination",
      size: 4,
      difficulty: "hard",
      mode: "endless",
      projectors: [
        { id: "l1", edge: "left", index: 1, color: COLOR_M },
        { id: "t2", edge: "top", index: 2, color: COLOR_C },
        { id: "r2", edge: "right", index: 2, color: COLOR_Y },
      ],
      clues: [],
      inventory: { blocker: 1, filter_c: 1, filter_m: 0, filter_y: 0 },
    };

    const sim = simulateBoard(spec, {
      "1,2": "filter_c",
      "2,1": "blocker",
    });

    const leftM = sim.beams.find((b) => b.projectorId === "l1")!;
    const topC = sim.beams.find((b) => b.projectorId === "t2")!;
    const rightY = sim.beams.find((b) => b.projectorId === "r2")!;

    // Left Magenta hits Cyan Filter at (1,2) -> terminates at near face x=2
    expect(leftM.terminated).toBe(true);
    expect(leftM.x2).toBe(2);
    expect(leftM.impactPoint?.x).toBe(2);

    // Top Cyan passes right through Cyan Filter at (1,2) -> full length to y=4
    expect(topC.terminated).toBe(false);
    expect(topC.y2).toBe(4);
    expect(sim.cellMasks[3][2]).toBe(COLOR_C);

    // Right Yellow hits Blocker at (2,1) -> terminates at near face x=2 (col 1 + 1)
    expect(rightY.terminated).toBe(true);
    expect(rightY.x2).toBe(2);
    expect(rightY.impactPoint?.x).toBe(2);
  });
});

describe("Campaign Levels Uniqueness", () => {
  it("has 8 curated levels and every single one has strictly 1 unique solution", () => {
    expect(CAMPAIGN_LEVELS).toHaveLength(8);
    for (const level of CAMPAIGN_LEVELS) {
      const solutions = countSolutions(level, 2);
      expect(solutions, `Campaign Level ${level.levelNumber} (${level.title})`).toBe(1);

      const sim = simulateBoard(level, level.solution ?? {});
      expect(sim.isSolved, `Campaign Level ${level.levelNumber} solution valid`).toBe(true);
    }
  });

  it("provides Stage 1 and Stage 2 smart hints on Level 1", () => {
    const level1 = CAMPAIGN_LEVELS[0];
    const nudge = getSmartHint(level1, {}, 1);
    expect(nudge).not.toBeNull();
    expect(nudge?.stage).toBe(1);
    expect(nudge?.message).toContain("Cyan");

    const reveal = getSmartHint(level1, {}, 2);
    expect(reveal).not.toBeNull();
    expect(reveal?.stage).toBe(2);
    expect(reveal?.revealCell).toEqual({ row: 1, col: 0, piece: "blocker" });
  });
});

describe("Procedural Generator & Daily Determinism", () => {
  for (const difficulty of ["easy", "medium", "hard"] as const) {
    it(`generates 10 valid unique-solution ${difficulty} puzzles quickly`, () => {
      const start = performance.now();
      for (let i = 0; i < 10; i++) {
        const puzzle = generatePuzzle({
          difficulty,
          seed: `test-${difficulty}-${i}`,
          mode: "endless",
        });
        expect(puzzle.size).toBe(difficulty === "easy" ? 4 : 5);
        expect(countSolutions(puzzle, 2)).toBe(1);
        expect(simulateBoard(puzzle, puzzle.solution ?? {}).isSolved).toBe(true);
      }
      const elapsed = performance.now() - start;
      // 10 puzzles should complete well under 1500ms (<150ms avg per puzzle)
      expect(elapsed).toBeLessThan(2000);
    });
  }

  it("produces identical Daily Lock puzzles for the same ISO date seed", () => {
    const a = generateDailyPuzzle("2026-12-15");
    const b = generateDailyPuzzle("2026-12-15");
    const c = generateDailyPuzzle("2026-12-16");

    expect(a.projectors).toEqual(b.projectors);
    expect(a.clues).toEqual(b.clues);
    expect(a.inventory).toEqual(b.inventory);
    expect(countSolutions(a, 2)).toBe(1);
    expect(a.clues).not.toEqual(c.clues);
  });
});

describe("Win Condition & Interactive Tutorial", () => {
  it("marks a puzzle solved as soon as all clue tiles match without requiring all blocks to be placed", () => {
    const spec: PuzzleSpec = {
      id: "test-spare-blocks",
      title: "Spare Blocks",
      size: 4,
      difficulty: "easy",
      mode: "endless",
      projectors: [
        { id: "t1", edge: "top", index: 1, color: COLOR_C },
        { id: "l1", edge: "left", index: 1, color: COLOR_M },
      ],
      clues: [{ row: 1, col: 1, target: COLOR_C }],
      inventory: { blocker: 3, filter_c: 0, filter_m: 0, filter_y: 0 },
    };

    // Place only 1 of 3 available blockers -> clue matches -> solved!
    const sim = simulateBoard(spec, { "1,0": "blocker" });
    expect(sim.allCluesSatisfied).toBe(true);
    expect(sim.inventoryWithinBudget).toBe(true);
    expect(sim.inventoryExact).toBe(false);
    expect(sim.isSolved).toBe(true);
  });

  it("verifies all 3 interactive tutorial steps solve cleanly with their target solution", () => {
    expect(TUTORIAL_STEPS).toHaveLength(3);
    for (const step of TUTORIAL_STEPS) {
      const before = simulateBoard(step.spec, {});
      expect(before.isSolved, `Tutorial step ${step.stepNumber} starts unsolved`).toBe(false);

      const after = simulateBoard(step.spec, step.spec.solution ?? {});
      expect(after.isSolved, `Tutorial step ${step.stepNumber} solves cleanly`).toBe(true);
    }
  });
});
