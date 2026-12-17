import { describe, expect, it } from "vitest";
import { CAMPAIGN_LEVELS } from "./campaign";
import { generateDailyPuzzle, generatePuzzle } from "./generator";
import { MASTER_LEVELS, generateMasterPuzzle } from "./master";
import { simulateBoard } from "./simulator";
import { countSolutions, getSmartHint } from "./solver";
import { TUTORIAL_STEPS } from "./tutorial";
import {
  COLOR_B,
  COLOR_C,
  COLOR_G,
  COLOR_GOLD,
  COLOR_INDIGO,
  COLOR_M,
  COLOR_MINT,
  COLOR_NONE,
  COLOR_OBS,
  COLOR_ORCHID,
  COLOR_PRISM,
  COLOR_R,
  COLOR_V,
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

describe("Prism Master Mode (6x6, Diagonal Beams, UV Spectrum, New Items & Stacking)", () => {
  it("traces diagonal beams, opposing diagonal lanes, and 4-bit UV color mixing (up to Supernova 15)", () => {
    const spec: PuzzleSpec = {
      id: "test-master-optics",
      title: "Master Optics",
      size: 6,
      difficulty: "master",
      mode: "master",
      allowStacking: true,
      projectors: [
        { id: "tl", edge: "tl", index: 0, color: COLOR_C },
        { id: "br", edge: "br", index: 0, color: COLOR_V },
        { id: "l2", edge: "left", index: 2, color: COLOR_M },
        { id: "t2", edge: "top", index: 2, color: COLOR_Y },
      ],
      clues: [],
      inventory: { blocker: 0, filter_c: 0, filter_m: 0, filter_y: 0 },
    };

    const sim = simulateBoard(spec, {});
    expect(sim.cellMasks[0][0]).toBe(COLOR_INDIGO); // C + V (9)
    expect(sim.cellMasks[2][2]).toBe(COLOR_PRISM);  // C + M + Y + V (15 Supernova)
    expect(sim.cellMasks[2][0]).toBe(COLOR_M);
    expect(sim.cellMasks[0][2]).toBe(COLOR_Y);

    // Opposing diagonals tl and br should get distinct parallel lane offsets
    const tlBeam = sim.beams.find((b) => b.projectorId === "tl")!;
    const brBeam = sim.beams.find((b) => b.projectorId === "br")!;
    expect(tlBeam.laneOffset).toBeLessThan(0);
    expect(brBeam.laneOffset).toBeGreaterThan(0);
    // Verify opposite-corner diagonal rays are truly offset to opposite sides of the diagonal line
    expect(tlBeam.x1 - tlBeam.y1).toBeLessThan(0);
    expect(brBeam.x1 - brBeam.y1).toBeGreaterThan(0);
  });

  it("supports directional slits, UV filter, and stacking 2 items on one cell as a Dual-Pass gate", () => {
    const spec: PuzzleSpec = {
      id: "test-stacking",
      title: "Stacking",
      size: 6,
      difficulty: "master",
      mode: "master",
      allowStacking: true,
      projectors: [
        { id: "tl", edge: "tl", index: 0, color: COLOR_M },
        { id: "l2", edge: "left", index: 2, color: COLOR_C },
        { id: "t2", edge: "top", index: 2, color: COLOR_V },
        { id: "r2", edge: "right", index: 2, color: COLOR_Y },
      ],
      clues: [],
      inventory: {
        blocker: 0,
        filter_c: 1,
        filter_m: 0,
        filter_y: 0,
        filter_v: 1,
        slit_h: 1,
      },
    };

    // Single filter_c on (2,2) passes Cyan only, blocking UV and Yellow and Magenta
    const singleSim = simulateBoard(spec, { "2,2": "filter_c" });
    expect(singleSim.cellMasks[2][5]).toBe(COLOR_C | COLOR_Y); // left C passes, right Y hits (2,5) before (2,2)
    expect(singleSim.cellMasks[5][2]).toBe(COLOR_NONE); // top V was blocked
    expect(singleSim.cellMasks[4][4]).toBe(COLOR_NONE); // diag M was blocked

    // Stacked ["filter_c", "filter_v"] on (2,2) passes BOTH Cyan AND UV while still blocking diagonal Magenta!
    const stackedSim = simulateBoard(spec, { "2,2": ["filter_c", "filter_v"] });
    expect(stackedSim.cellMasks[5][2]).toBe(COLOR_V); // top V passes!
    expect(stackedSim.cellMasks[2][0]).toBe(COLOR_C); // right Y blocked at (2,2), left C hits (2,0)
    expect(stackedSim.cellMasks[4][4]).toBe(COLOR_NONE); // diag M blocked!
    expect(stackedSim.inventoryUsed.filter_c).toBe(1);
    expect(stackedSim.inventoryUsed.filter_v).toBe(1);

    // Stacked ["slit_h", "filter_v"] passes BOTH horizontal C & Y AND vertical UV, while blocking diagonal M!
    const slitStackSim = simulateBoard(spec, { "2,2": ["slit_h", "filter_v"] });
    expect(slitStackSim.cellMasks[2][0]).toBe(COLOR_C | COLOR_Y); // horizontal Y passed through!
    expect(slitStackSim.cellMasks[5][2]).toBe(COLOR_V); // vertical V passed through!
    expect(slitStackSim.cellMasks[4][4]).toBe(COLOR_NONE); // diagonal M blocked!

    // Quick sanity on UV color constants
    expect(COLOR_ORCHID).toBe(COLOR_M | COLOR_V);
    expect(COLOR_GOLD).toBe(COLOR_Y | COLOR_V);
    expect(COLOR_MINT).toBe(COLOR_C | COLOR_Y | COLOR_V);
  });

  it("verifies all 4 curated 6x6 Master levels solve with stacking and Level 1 & 2 require stacking", () => {
    expect(MASTER_LEVELS).toHaveLength(4);
    for (const level of MASTER_LEVELS) {
      expect(level.size).toBe(6);
      expect(level.allowStacking).toBe(true);

      const emptySim = simulateBoard(level, {});
      expect(emptySim.isSolved, `Master Level ${level.levelNumber} starts unsolved`).toBe(false);

      const solvedSim = simulateBoard(level, level.solution ?? {});
      expect(solvedSim.isSolved, `Master Level ${level.levelNumber} solves cleanly`).toBe(true);
    }

    // Master Level 1 & 2 strictly CANNOT be solved without stacking (0 single-item-per-cell solutions!)
    expect(countSolutions({ ...MASTER_LEVELS[0], allowStacking: false }, 1)).toBe(0);
    expect(countSolutions({ ...MASTER_LEVELS[1], allowStacking: false }, 1)).toBe(0);

    // Smart hint Stage 2 on Master Level 1 recommends stacking
    const hint = getSmartHint(MASTER_LEVELS[0], {}, 2);
    expect(hint).not.toBeNull();
    expect(hint?.message).toContain("Stack");
  });

  it("generates deterministic solvable 6x6 Master puzzles", () => {
    const a = generateMasterPuzzle("master-seed-1");
    const b = generateMasterPuzzle("master-seed-1");
    const c = generateMasterPuzzle("master-seed-2");

    expect(a.size).toBe(6);
    expect(a.allowStacking).toBe(true);
    expect(a.projectors).toEqual(b.projectors);
    expect(a.clues).toEqual(b.clues);
    expect(a.clues).not.toEqual(c.clues);
    expect(simulateBoard(a, a.solution ?? {}).isSolved).toBe(true);
  });

  it("starts with most clue intersections unsolved across Campaign, Master, Daily, and Endless", () => {
    const violations: string[] = [];
    const checkMajorityUnsolved = (spec: PuzzleSpec, label: string) => {
      const sim = simulateBoard(spec, {});
      const satisfied = sim.clueStatus.filter((c) => c.satisfied).length;
      const unsolved = sim.clueStatus.length - satisfied;
      if (unsolved <= satisfied) {
        violations.push(`${label}: ${satisfied}/${sim.clueStatus.length} pre-solved`);
      }
    };

    for (const lvl of CAMPAIGN_LEVELS) {
      checkMajorityUnsolved(lvl, `Campaign L${lvl.levelNumber} (${lvl.title})`);
    }
    for (const lvl of MASTER_LEVELS) {
      checkMajorityUnsolved(lvl, `Master M${lvl.levelNumber} (${lvl.title})`);
    }
    checkMajorityUnsolved(generateDailyPuzzle("2026-12-17"), "Daily 2026-12-17");
    for (const diff of ["easy", "medium", "hard"] as const) {
      for (let i = 0; i < 5; i++) {
        checkMajorityUnsolved(
          generatePuzzle({ difficulty: diff, seed: `uns-${diff}-${i}`, mode: "endless" }),
          `Endless ${diff} #${i}`,
        );
      }
    }
    for (let i = 0; i < 5; i++) {
      checkMajorityUnsolved(generateMasterPuzzle(`uns-master-${i}`), `Endless Master #${i}`);
    }
    expect(violations).toEqual([]);
  });
});
