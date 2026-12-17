import { simulateBoard } from "./simulator";
import { countSolutionsDetailed } from "./solver";
import {
  COLOR_C,
  COLOR_M,
  COLOR_Y,
  type ClueTile,
  type Difficulty,
  type Edge,
  type GameMode,
  type Inventory,
  type PlaceablePiece,
  type PlacementMap,
  type PrimaryColor,
  type Projector,
  type PuzzleSpec,
  cellKey,
  emptyInventory,
} from "./types";

export function hashString(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(arr: T[], rand: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const EDGES: Edge[] = ["top", "bottom", "left", "right"];
const PRIMARY_COLORS: PrimaryColor[] = [COLOR_C, COLOR_M, COLOR_Y];

function filterForColor(c: PrimaryColor): PlaceablePiece {
  if (c === COLOR_C) return "filter_c";
  if (c === COLOR_M) return "filter_m";
  return "filter_y";
}

export interface GenerateOptions {
  difficulty: Difficulty;
  seed?: string;
  mode?: GameMode;
  title?: string;
}

export function getLocalIsoDate(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function generateDailyPuzzle(dateStr = getLocalIsoDate()): PuzzleSpec {
  const seed = `chroma-daily-${dateStr}`;
  const rand = mulberry32(hashString(seed));
  // Alternate between Medium and Hard daily challenges deterministically
  const difficulty: Difficulty = rand() < 0.55 ? "medium" : "hard";
  return generatePuzzle({
    difficulty,
    seed,
    mode: "daily",
    title: `Daily Lock · ${dateStr}`,
  });
}

export function generatePuzzle(options: GenerateOptions): PuzzleSpec {
  const { difficulty, mode = "endless" } = options;
  const seedStr =
    options.seed ?? `chroma-${difficulty}-${Date.now()}-${Math.floor(Math.random() * 1e9)}`;
  const rand = mulberry32(hashString(seedStr));

  const size: 4 | 5 = difficulty === "easy" ? 4 : 5;
  const maxAttempts = 120;
  const solverNodeCap = 12000;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    // 1. Place projectors around the border
    const allSlots: Array<{ edge: Edge; index: number }> = [];
    for (const edge of EDGES) {
      for (let i = 0; i < size; i++) {
        allSlots.push({ edge, index: i });
      }
    }
    const shuffledSlots = shuffle(allSlots, rand);
    const projectorCount =
      difficulty === "easy"
        ? 5 + Math.floor(rand() * 2) // 5-6
        : difficulty === "medium"
          ? 7 + Math.floor(rand() * 3) // 7-9
          : 8 + Math.floor(rand() * 3); // 8-10

    const chosenSlots = shuffledSlots.slice(0, projectorCount);
    // Ensure all 3 primary colors appear
    const projectors: Projector[] = chosenSlots.map((slot, idx) => {
      const color =
        idx < 3
          ? PRIMARY_COLORS[idx]
          : PRIMARY_COLORS[Math.floor(rand() * PRIMARY_COLORS.length)];
      return {
        id: `p-${slot.edge[0]}${slot.index}`,
        edge: slot.edge,
        index: slot.index,
        color,
      };
    });

    // 2. Simulate empty board to see which cells have multiple beams crossing
    const emptySpec: PuzzleSpec = {
      id: seedStr,
      title: options.title ?? `${difficulty[0].toUpperCase()}${difficulty.slice(1)} Lock`,
      size,
      difficulty,
      mode,
      seed: seedStr,
      projectors,
      clues: [],
      inventory: emptyInventory(),
    };
    const emptySim = simulateBoard(emptySpec, {});

    // Prefer cells hit by at least 1 beam (and for filters, cells hit by >=2 distinct colors)
    const allCells: Array<{ row: number; col: number; mask: number }> = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        allCells.push({ row: r, col: c, mask: emptySim.cellMasks[r][c] });
      }
    }

    const litCells = shuffle(
      allCells.filter((cell) => cell.mask !== 0),
      rand,
    );
    const multiColorCells = shuffle(
      allCells.filter((cell) => cell.mask === 3 || cell.mask === 5 || cell.mask === 6 || cell.mask === 7),
      rand,
    );

    const placements: PlacementMap = {};
    const inventory: Inventory = emptyInventory();
    const usedKeys = new Set<string>();

    if (difficulty === "hard") {
      // Place 1-2 filters on multi-color intersections so each filter actively passes 1 color and blocks another
      const filterCount = rand() < 0.55 ? 1 : 2;
      if (multiColorCells.length < filterCount) continue;
      for (let f = 0; f < filterCount; f++) {
        const cell = multiColorCells[f];
        const presentColors = PRIMARY_COLORS.filter((c) => (cell.mask & c) !== 0);
        const passColor = presentColors[Math.floor(rand() * presentColors.length)];
        const piece = filterForColor(passColor);
        const key = cellKey(cell.row, cell.col);
        placements[key] = piece;
        inventory[piece]++;
        usedKeys.add(key);
      }
      const blockerCount = 2 + Math.floor(rand() * 2); // 2-3 blockers
      for (const cell of litCells) {
        if (inventory.blocker >= blockerCount) break;
        const key = cellKey(cell.row, cell.col);
        if (usedKeys.has(key)) continue;
        placements[key] = "blocker";
        inventory.blocker++;
        usedKeys.add(key);
      }
      if (inventory.blocker < 2) continue;
    } else if (difficulty === "medium") {
      const blockerCount = 3 + Math.floor(rand() * 2); // 3-4 blockers
      if (litCells.length < blockerCount + 5) continue;
      for (let b = 0; b < blockerCount; b++) {
        const cell = litCells[b];
        const key = cellKey(cell.row, cell.col);
        placements[key] = "blocker";
        inventory.blocker++;
        usedKeys.add(key);
      }
    } else {
      const blockerCount = 2 + Math.floor(rand() * 2); // 2-3 blockers
      if (litCells.length < blockerCount + 4) continue;
      for (let b = 0; b < blockerCount; b++) {
        const cell = litCells[b];
        const key = cellKey(cell.row, cell.col);
        placements[key] = "blocker";
        inventory.blocker++;
        usedKeys.add(key);
      }
    }

    // 3. Simulate with hidden pieces to obtain target clue bitmasks
    const simWithPieces = simulateBoard(emptySpec, placements);

    // Candidate clue tiles: all non-piece cells
    const candidateClues: ClueTile[] = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const key = cellKey(r, c);
        if (usedKeys.has(key)) continue;
        candidateClues.push({ row: r, col: c, target: simWithPieces.cellMasks[r][c] });
      }
    }

    // Ensure puzzle actually changes at least 2 cells compared to empty board
    let changedCount = 0;
    for (const clue of candidateClues) {
      if (clue.target !== emptySim.cellMasks[clue.row][clue.col]) changedCount++;
    }
    if (changedCount < 2) continue;

    // For medium/hard, prefer boards with richer mixes (Shadow 0 or Obsidian 7 or secondary mixes)
    if (difficulty === "medium" && attempt < 40) {
      const hasShadowOrObsidian = candidateClues.some(
        (cl) =>
          (cl.target === 0 && emptySim.cellMasks[cl.row][cl.col] !== 0) ||
          cl.target === 7,
      );
      if (!hasShadowOrObsidian) continue;
    }

    // 4. Verify full-clue board has strictly 1 solution
    const baseSpec: PuzzleSpec = {
      ...emptySpec,
      clues: candidateClues,
      inventory,
    };

    const fullCheck = countSolutionsDetailed(baseSpec, 2, solverNodeCap);
    if (fullCheck.hitLimit || fullCheck.count !== 1) continue;

    // 5. Greedily prune redundant clues while preserving countSolutions === 1
    // Keep clues whose mask changed from empty board prioritized slightly later in pruning
    const targetMinClues = difficulty === "easy" ? 5 : 6;
    const activeClues = [...candidateClues];
    const pruneOrder = shuffle(
      activeClues.map((_, idx) => idx),
      rand,
    ).sort((a, b) => {
      const aChanged =
        activeClues[a].target !== emptySim.cellMasks[activeClues[a].row][activeClues[a].col]
          ? 1
          : 0;
      const bChanged =
        activeClues[b].target !== emptySim.cellMasks[activeClues[b].row][activeClues[b].col]
          ? 1
          : 0;
      return aChanged - bChanged;
    });

    const removed = new Set<number>();
    for (const idx of pruneOrder) {
      const isChanged =
        activeClues[idx].target !==
        emptySim.cellMasks[activeClues[idx].row][activeClues[idx].col];
      // Always try to prune pre-solved (unchanged) clues; only enforce targetMinClues on unsolved clues
      if (isChanged && activeClues.length - removed.size <= targetMinClues) break;
      if (activeClues.length - removed.size <= 3) break;
      removed.add(idx);
      const nextClues = activeClues.filter((_, i) => !removed.has(i));
      const check = countSolutionsDetailed(
        { ...baseSpec, clues: nextClues },
        2,
        solverNodeCap,
      );
      if (check.hitLimit || check.count !== 1) {
        removed.delete(idx);
      }
    }

    const finalClues = activeClues.filter((_, i) => !removed.has(i));

    // Require that most clue intersections start UNSOLVED (strictly fewer than half pre-solved)
    const preSolvedCount = finalClues.filter(
      (cl) => cl.target === emptySim.cellMasks[cl.row][cl.col],
    ).length;
    if (preSolvedCount * 2 >= finalClues.length) continue;

    // Final safety check
    const finalSpec: PuzzleSpec = {
      ...baseSpec,
      clues: finalClues,
      solution: placements,
    };
    const finalCheck = countSolutionsDetailed(finalSpec, 2, solverNodeCap);
    if (!finalCheck.hitLimit && finalCheck.count === 1) {
      return finalSpec;
    }
  }

  // Deterministic guaranteed fallback (never fails)
  return generateFallbackPuzzle(difficulty, seedStr, mode, options.title);
}

function generateFallbackPuzzle(
  difficulty: Difficulty,
  seedStr: string,
  mode: GameMode,
  title?: string,
): PuzzleSpec {
  if (difficulty === "easy") {
    const projectors: Projector[] = [
      { id: "p-t1", edge: "top", index: 1, color: COLOR_C },
      { id: "p-l1", edge: "left", index: 1, color: COLOR_M },
      { id: "p-l2", edge: "left", index: 2, color: COLOR_Y },
      { id: "p-r2", edge: "right", index: 2, color: COLOR_C },
      { id: "p-b3", edge: "bottom", index: 3, color: COLOR_M },
    ];
    const solution: PlacementMap = { "1,0": "blocker", "2,2": "blocker" };
    const inventory: Inventory = { blocker: 2, filter_c: 0, filter_m: 0, filter_y: 0 };
    const spec: PuzzleSpec = {
      id: seedStr,
      title: title ?? "Easy Lock",
      size: 4,
      difficulty: "easy",
      mode,
      seed: seedStr,
      projectors,
      clues: [],
      inventory,
      solution,
    };
    const sim = simulateBoard(spec, solution);
    spec.clues = [
      { row: 1, col: 1, target: sim.cellMasks[1][1] },
      { row: 2, col: 1, target: sim.cellMasks[2][1] },
      { row: 2, col: 3, target: sim.cellMasks[2][3] },
      { row: 0, col: 1, target: sim.cellMasks[0][1] },
      { row: 1, col: 3, target: sim.cellMasks[1][3] },
    ];
    return spec;
  }

  const projectors: Projector[] = [
    { id: "p-t1", edge: "top", index: 1, color: COLOR_C },
    { id: "p-t3", edge: "top", index: 3, color: COLOR_Y },
    { id: "p-l1", edge: "left", index: 1, color: COLOR_M },
    { id: "p-l3", edge: "left", index: 3, color: COLOR_C },
    { id: "p-r1", edge: "right", index: 1, color: COLOR_Y },
    { id: "p-b2", edge: "bottom", index: 2, color: COLOR_M },
  ];
  const solution: PlacementMap =
    difficulty === "hard"
      ? { "1,1": "filter_c", "3,2": "blocker", "1,3": "blocker" }
      : { "1,0": "blocker", "3,2": "blocker", "1,4": "blocker" };
  const inventory: Inventory =
    difficulty === "hard"
      ? { blocker: 2, filter_c: 1, filter_m: 0, filter_y: 0 }
      : { blocker: 3, filter_c: 0, filter_m: 0, filter_y: 0 };
  const spec: PuzzleSpec = {
    id: seedStr,
    title: title ?? `${difficulty[0].toUpperCase()}${difficulty.slice(1)} Lock`,
    size: 5,
    difficulty,
    mode,
    seed: seedStr,
    projectors,
    clues: [],
    inventory,
    solution,
  };
  const sim = simulateBoard(spec, solution);
  const clues: ClueTile[] = [];
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      if (!solution[cellKey(r, c)]) {
        clues.push({ row: r, col: c, target: sim.cellMasks[r][c] });
      }
    }
  }
  spec.clues = clues;
  return spec;
}
