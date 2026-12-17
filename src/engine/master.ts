import { simulateBoard } from "./simulator";
import {
  COLOR_C,
  COLOR_M,
  COLOR_V,
  COLOR_Y,
  type ColorMask,
  type Inventory,
  type PlaceablePiece,
  type PlacementMap,
  type PrimaryColor,
  type Projector,
  type PuzzleSpec,
  cellKey,
  emptyInventory,
  getCellPlaceables,
} from "./types";

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function buildMasterLevel(params: {
  id: string;
  title: string;
  subtitle: string;
  levelNumber: number;
  projectors: Projector[];
  clueCoords: Array<{ row: number; col: number }>;
  solution: PlacementMap;
  extraInventory?: Partial<Inventory>;
}): PuzzleSpec {
  const inv = emptyInventory();
  for (const entry of Object.values(params.solution)) {
    for (const p of getCellPlaceables(entry)) {
      inv[p] += 1;
    }
  }
  if (params.extraInventory) {
    for (const [k, v] of Object.entries(params.extraInventory)) {
      if (v) inv[k as PlaceablePiece] += v;
    }
  }

  const baseSpec: PuzzleSpec = {
    id: params.id,
    title: params.title,
    subtitle: params.subtitle,
    size: 6,
    difficulty: "master",
    mode: "master",
    levelNumber: params.levelNumber,
    allowStacking: true,
    projectors: params.projectors,
    clues: params.clueCoords.map((c) => ({ row: c.row, col: c.col, target: 0 as ColorMask })),
    inventory: inv,
    solution: params.solution,
  };

  const sim = simulateBoard(baseSpec, params.solution);
  const clues = params.clueCoords.map((c) => ({
    row: c.row,
    col: c.col,
    target: sim.cellMasks[c.row][c.col],
  }));

  return {
    ...baseSpec,
    clues,
  };
}

export const MASTER_LEVELS: PuzzleSpec[] = [
  // Master 1: Dual-Pass Core — teaches stacking 2 filters on (2,2) to pass C & UV while blocking diagonal M
  buildMasterLevel({
    id: "master-1",
    title: "Dual-Pass Core",
    subtitle: "Stack Cyan + UV filters on one tile to block the diagonal Magenta ray",
    levelNumber: 1,
    projectors: [
      { id: "m1-tl", edge: "tl", index: 0, color: COLOR_M },
      { id: "m1-tr", edge: "tr", index: 0, color: COLOR_Y },
      { id: "m1-l2", edge: "left", index: 2, color: COLOR_C },
      { id: "m1-t2", edge: "top", index: 2, color: COLOR_V },
      { id: "m1-l3", edge: "left", index: 3, color: COLOR_C },
    ],
    clueCoords: [
      { row: 0, col: 0 }, // Magenta (keeps (0,0) unblocked)
      { row: 1, col: 1 }, // Magenta (keeps (1,1) unblocked, forcing stack at (2,2))
      { row: 2, col: 5 }, // Cyan (requires C to pass (2,2))
      { row: 3, col: 2 }, // Amber (Y + V, requires V to pass (2,2))
      { row: 3, col: 3 }, // Cyan only (requires diagonal M blocked at (2,2))
      { row: 5, col: 2 }, // UV (requires V to pass (2,2))
      { row: 5, col: 0 }, // Shadow (forces Blocker at (4,1))
    ],
    solution: {
      "2,2": ["filter_c", "filter_v"],
      "4,1": "blocker",
    },
  }),

  // Master 2: Slit Intersection — stack Horizontal Slit + UV Filter on (2,2) to pass H-Yellow, H-Cyan & Diag-UV while blocking V-Magenta
  buildMasterLevel({
    id: "master-2",
    title: "Slit Intersection",
    subtitle: "Combine a Horizontal Slit and UV Filter on a single junction",
    levelNumber: 2,
    projectors: [
      { id: "m2-tl", edge: "tl", index: 0, color: COLOR_V },
      { id: "m2-l2", edge: "left", index: 2, color: COLOR_Y },
      { id: "m2-r2", edge: "right", index: 2, color: COLOR_C },
      { id: "m2-t2", edge: "top", index: 2, color: COLOR_M },
      { id: "m2-l4", edge: "left", index: 4, color: COLOR_C },
      { id: "m2-b4", edge: "bottom", index: 4, color: COLOR_Y },
    ],
    clueCoords: [
      { row: 0, col: 2 }, // Magenta (forces block below row 0)
      { row: 1, col: 2 }, // Magenta (forces block at (2,2))
      { row: 2, col: 0 }, // Green (C+Y, requires both H beams to pass (2,2))
      { row: 2, col: 5 }, // Green (C+Y)
      { row: 3, col: 2 }, // Shadow (forces vertical M blocked strictly at (2,2)!)
      { row: 4, col: 4 }, // Mint (C+Y+V, requires diag V to pass (2,2))
      { row: 5, col: 2 }, // Shadow
      { row: 0, col: 4 }, // Shadow (forces slit_h on col 4 above row 4)
    ],
    solution: {
      "2,2": ["slit_h", "filter_v"],
      "1,4": "slit_h",
    },
  }),

  // Master 3: Prismatic Crossfire — dual diagonal slits + dual-color filter stack
  buildMasterLevel({
    id: "master-3",
    title: "Prismatic Crossfire",
    subtitle: "Two opposing diagonals and four spectra demand two stacked gates",
    levelNumber: 3,
    projectors: [
      { id: "m3-tl", edge: "tl", index: 0, color: COLOR_C },
      { id: "m3-tr", edge: "tr", index: 0, color: COLOR_V },
      { id: "m3-l1", edge: "left", index: 1, color: COLOR_M },
      { id: "m3-l4", edge: "left", index: 4, color: COLOR_Y },
      { id: "m3-t1", edge: "top", index: 1, color: COLOR_Y },
      { id: "m3-t4", edge: "top", index: 4, color: COLOR_Y },
      { id: "m3-r3", edge: "right", index: 3, color: COLOR_V },
    ],
    clueCoords: [
      { row: 0, col: 1 }, // Yellow
      { row: 1, col: 0 }, // Magenta
      { row: 1, col: 5 }, // Magenta (passes (1,4))
      { row: 4, col: 1 }, // Amber (Y+V, requires diag V from tr AND vert Y from t1)
      { row: 3, col: 3 }, // Indigo (C+V)
      { row: 5, col: 4 }, // Shadow (requires vert Y from t4 blocked at (1,4)!)
      { row: 3, col: 0 }, // Shadow (requires horiz V from r3 blocked at (3,1)!)
      { row: 5, col: 0 }, // UV (requires diag V from tr to pass (1,4)!)
    ],
    solution: {
      "1,4": ["slit_diag", "filter_m"],
      "3,1": "slit_v",
    },
  }),

  // Master 4: Four-Spectrum Vault — all 4 corners + Supernova (15) clue + 2 stacked tiles
  buildMasterLevel({
    id: "master-4",
    title: "Four-Spectrum Vault",
    subtitle: "Master all 4 corners, Supernova light, and dual stacked intersections",
    levelNumber: 4,
    projectors: [
      { id: "m4-tl", edge: "tl", index: 0, color: COLOR_C },
      { id: "m4-tr", edge: "tr", index: 0, color: COLOR_M },
      { id: "m4-bl", edge: "bl", index: 0, color: COLOR_Y },
      { id: "m4-br", edge: "br", index: 0, color: COLOR_V },
      { id: "m4-l2", edge: "left", index: 2, color: COLOR_Y },
      { id: "m4-t3", edge: "top", index: 3, color: COLOR_V },
      { id: "m4-r3", edge: "right", index: 3, color: COLOR_M },
      { id: "m4-b2", edge: "bottom", index: 2, color: COLOR_C },
    ],
    clueCoords: [
      { row: 2, col: 2 }, // Supernova / multi-mix before stacks? Keep (2,2) clue!
      { row: 3, col: 3 }, // Supernova (C+M+Y+V = 15) —Wait, let's check exact colors!
      { row: 1, col: 4 }, // M+Y (Red)
      { row: 4, col: 1 }, // Y+M
      { row: 2, col: 5 }, // Shadow (block row 2 Y at (2,3))
      { row: 5, col: 3 }, // UV (t3 UV must pass (2,3)!)
      { row: 0, col: 2 }, // Shadow (block col 2 C at (1,2))
      { row: 3, col: 0 }, // Magenta (r3 M must pass (3,2)!)
      { row: 0, col: 5 }, // Magenta
    ],
    solution: {
      "2,3": ["filter_v", "slit_diag"],
      "1,2": "blocker",
      "4,4": ["filter_v", "filter_c"],
    },
  }),
];

export function generateMasterPuzzle(seedStr: string): PuzzleSpec {
  const rng = mulberry32(hashSeed(`master-v1:${seedStr}`));
  const size = 6 as const;
  const primaries: PrimaryColor[] = [COLOR_C, COLOR_M, COLOR_Y, COLOR_V];
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rng() * arr.length)];

  // Pick 2 or 3 corner diagonal projectors + 4 or 5 straight side projectors
  const corners: Array<"tl" | "tr" | "bl" | "br"> = ["tl", "tr", "bl", "br"];
  const shuffledCorners = [...corners].sort(() => rng() - 0.5).slice(0, 3);

  const projectors: Projector[] = [];
  shuffledCorners.forEach((edge, i) => {
    projectors.push({
      id: `gm-c${i}`,
      edge,
      index: 0,
      color: primaries[i % 4],
    });
  });

  const usedRows = new Set<number>();
  const usedCols = new Set<number>();
  for (let i = 0; i < 3; i++) {
    let r = Math.floor(rng() * size);
    while (usedRows.has(r)) r = (r + 1) % size;
    usedRows.add(r);
    projectors.push({
      id: `gm-h${i}`,
      edge: rng() < 0.5 ? "left" : "right",
      index: r,
      color: pick(primaries),
    });
  }
  for (let i = 0; i < 3; i++) {
    let c = Math.floor(rng() * size);
    while (usedCols.has(c)) c = (c + 1) % size;
    usedCols.add(c);
    projectors.push({
      id: `gm-v${i}`,
      edge: rng() < 0.5 ? "top" : "bottom",
      index: c,
      color: pick(primaries),
    });
  }

  // Pick 1 stacked intersection cell + 2 single-item cells in interior
  const stackablePool: PlaceablePiece[] = [
    "filter_c",
    "filter_m",
    "filter_y",
    "filter_v",
    "slit_h",
    "slit_v",
    "slit_diag",
  ];
  const solution: PlacementMap = {};
  const usedKeys = new Set<string>();

  // Place stacked cell on an interior diagonal spot so diagonal + straight beams cross it
  const diagRow = 1 + Math.floor(rng() * 4);
  const diagCol = rng() < 0.5 ? diagRow : size - 1 - diagRow;
  const stackKey = cellKey(diagRow, diagCol);
  usedKeys.add(stackKey);
  const firstStack = pick(stackablePool);
  let secondStack = pick(stackablePool);
  while (secondStack === firstStack) {
    secondStack = pick(stackablePool);
  }
  solution[stackKey] = [firstStack, secondStack];

  // Add 2 more single pieces
  for (let i = 0; i < 2; i++) {
    let r = Math.floor(rng() * size);
    let c = Math.floor(rng() * size);
    let k = cellKey(r, c);
    while (usedKeys.has(k)) {
      r = Math.floor(rng() * size);
      c = Math.floor(rng() * size);
      k = cellKey(r, c);
    }
    usedKeys.add(k);
    solution[k] = rng() < 0.45 ? "blocker" : pick(stackablePool);
  }

  const inv = emptyInventory();
  for (const entry of Object.values(solution)) {
    for (const p of getCellPlaceables(entry)) {
      inv[p] += 1;
    }
  }

  // Choose 8-9 high-signal clue tiles (preferring tiles whose color changes when solution is applied)
  const emptySpec: PuzzleSpec = {
    id: `master-gen-${seedStr}`,
    title: "Prism Master 6×6",
    subtitle: "Stackable optics · 4 spectra · Diagonal rays",
    size,
    difficulty: "master",
    mode: "master",
    seed: seedStr,
    allowStacking: true,
    projectors,
    clues: [],
    inventory: inv,
    solution,
  };

  const simEmpty = simulateBoard(emptySpec, {});
  const simSolved = simulateBoard(emptySpec, solution);

  const changed: Array<{ row: number; col: number }> = [];
  const unchangedLit: Array<{ row: number; col: number }> = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const k = cellKey(r, c);
      if (usedKeys.has(k)) continue;
      if (simEmpty.cellMasks[r][c] !== simSolved.cellMasks[r][c]) {
        changed.push({ row: r, col: c });
      } else if (simSolved.cellMasks[r][c] !== 0) {
        unchangedLit.push({ row: r, col: c });
      }
    }
  }

  changed.sort(() => rng() - 0.5);
  unchangedLit.sort(() => rng() - 0.5);

  const chosenCoords = [...changed.slice(0, 6), ...unchangedLit.slice(0, 3)];
  // Ensure at least 6 clues and puzzle is not already solved empty
  if (chosenCoords.length < 6) {
    for (let r = 0; r < size && chosenCoords.length < 6; r++) {
      for (let c = 0; c < size && chosenCoords.length < 6; c++) {
        const k = cellKey(r, c);
        if (!usedKeys.has(k) && !chosenCoords.some((x) => x.row === r && x.col === c)) {
          chosenCoords.push({ row: r, col: c });
        }
      }
    }
  }

  const clues = chosenCoords.map((pos) => ({
    row: pos.row,
    col: pos.col,
    target: simSolved.cellMasks[pos.row][pos.col],
  }));

  return {
    ...emptySpec,
    clues,
  };
}
