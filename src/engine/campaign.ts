import { simulateBoard } from "./simulator";
import {
  COLOR_C,
  COLOR_M,
  COLOR_Y,
  type ClueTile,
  type Difficulty,
  type Inventory,
  type PlacementMap,
  type Projector,
  type PuzzleSpec,
  cellKey,
  emptyInventory,
} from "./types";

interface CuratedBlueprint {
  levelNumber: number;
  title: string;
  subtitle: string;
  size: 4 | 5;
  difficulty: Difficulty;
  projectors: Projector[];
  solution: PlacementMap;
  clueCoords: Array<[number, number]>;
}

function buildCuratedLevel(bp: CuratedBlueprint): PuzzleSpec {
  const inventory: Inventory = emptyInventory();
  for (const piece of Object.values(bp.solution)) {
    if (piece === "blocker" || piece === "filter_c" || piece === "filter_m" || piece === "filter_y") {
      inventory[piece] += 1;
    }
  }

  const base: PuzzleSpec = {
    id: `campaign-${bp.levelNumber}`,
    title: bp.title,
    subtitle: bp.subtitle,
    size: bp.size,
    difficulty: bp.difficulty,
    mode: "campaign",
    levelNumber: bp.levelNumber,
    projectors: bp.projectors,
    clues: [],
    inventory,
    solution: bp.solution,
  };

  const sim = simulateBoard(base, bp.solution);
  const clues: ClueTile[] = bp.clueCoords.map(([row, col]) => {
    if (bp.solution[cellKey(row, col)]) {
      throw new Error(`Campaign level ${bp.levelNumber}: clue overlaps solution at ${row},${col}`);
    }
    return { row, col, target: sim.cellMasks[row][col] };
  });

  return { ...base, clues };
}

const BLUEPRINTS: CuratedBlueprint[] = [
  // Level 1: Single Blocker Onboarding (4x4)
  // Magenta from left row 1 hits (1,1), which wants Cyan only -> must block at (1,0)!
  {
    levelNumber: 1,
    title: "First Shadow",
    subtitle: "Block one beam to isolate Cyan",
    size: 4,
    difficulty: "easy",
    projectors: [
      { id: "p-t1", edge: "top", index: 1, color: COLOR_C },
      { id: "p-l1", edge: "left", index: 1, color: COLOR_M },
      { id: "p-l2", edge: "left", index: 2, color: COLOR_Y },
    ],
    solution: {
      "1,0": "blocker",
    },
    clueCoords: [
      [1, 1], // wants Cyan (1) — forces block at (1,0)
      [2, 1], // wants Green (5)
      [1, 3], // wants Shadow (0)
    ],
  },

  // Level 2: Twin Occlusion (4x4)
  // Two blockers on orthogonal paths
  {
    levelNumber: 2,
    title: "Twin Occlusion",
    subtitle: "Two blockers, two clean shadows",
    size: 4,
    difficulty: "easy",
    projectors: [
      { id: "p-t1", edge: "top", index: 1, color: COLOR_C },
      { id: "p-t2", edge: "top", index: 2, color: COLOR_Y },
      { id: "p-l1", edge: "left", index: 1, color: COLOR_M },
      { id: "p-l3", edge: "left", index: 3, color: COLOR_C },
    ],
    solution: {
      "1,0": "blocker",
      "2,2": "blocker",
    },
    clueCoords: [
      [1, 1], // Cyan
      [1, 2], // Yellow (keeps top-2 open down to row 1!)
      [3, 2], // Cyan only (forces top-2 blocked at (2,2) since (0,2) and (1,2) must stay open)
      [3, 1], // Cyan
    ],
  },

  // Level 3: Prism Cross (4x4)
  // Cross-beam CMY mixing (Blue, Green, Red)
  {
    levelNumber: 3,
    title: "Prism Cross",
    subtitle: "Sculpt Blue, Green, and Red blends",
    size: 4,
    difficulty: "easy",
    projectors: [
      { id: "p-t0", edge: "top", index: 0, color: COLOR_C },
      { id: "p-t2", edge: "top", index: 2, color: COLOR_M },
      { id: "p-l1", edge: "left", index: 1, color: COLOR_Y },
      { id: "p-l2", edge: "left", index: 2, color: COLOR_M },
      { id: "p-b3", edge: "bottom", index: 3, color: COLOR_Y },
    ],
    solution: {
      "1,1": "blocker",
      "2,2": "blocker",
    },
    clueCoords: [
      [1, 0], // Green (C+Y) -> keeps (1,0) clear
      [1, 2], // Magenta -> forces Yellow blocked at (1,1)
      [2, 0], // Blue (C+M) -> keeps row 2 left clear
      [2, 3], // Yellow only -> forces Magenta blocked at (2,2)
      [3, 2], // Shadow (0) -> confirms (2,2) blocks top-2 Magenta too!
    ],
  },

  // Level 4: Opposing Lanes (4x4)
  // Opposing Left+Right and Top+Bottom projectors showcasing parallel lanes
  {
    levelNumber: 4,
    title: "Opposing Lanes",
    subtitle: "Dual beams share rows in parallel",
    size: 4,
    difficulty: "medium",
    projectors: [
      { id: "p-l1", edge: "left", index: 1, color: COLOR_C },
      { id: "p-r1", edge: "right", index: 1, color: COLOR_M },
      { id: "p-t2", edge: "top", index: 2, color: COLOR_Y },
      { id: "p-b2", edge: "bottom", index: 2, color: COLOR_C },
      { id: "p-l3", edge: "left", index: 3, color: COLOR_M },
    ],
    solution: {
      "1,1": "blocker",
      "2,2": "blocker",
    },
    clueCoords: [
      [1, 0], // Cyan only (blocks right-1 Magenta at (1,1) or (1,2)...)
      [1, 2], // Red (M+Y) -> forces (1,1) to be the blocker!
      [1, 3], // Magenta
      [3, 2], // Blue (C+M) -> keeps bottom-2 Cyan open, forces top-2 Yellow blocked at (2,2)
      [3, 1], // Magenta
    ],
  },

  // Level 5: Total Eclipse (5x5)
  // Shadow / Unlit (000) intersections on a 5x5 grid
  {
    levelNumber: 5,
    title: "Total Eclipse",
    subtitle: "Carve pure Shadow pockets from 3 beams",
    size: 5,
    difficulty: "medium",
    projectors: [
      { id: "p-t1", edge: "top", index: 1, color: COLOR_C },
      { id: "p-t3", edge: "top", index: 3, color: COLOR_M },
      { id: "p-l1", edge: "left", index: 1, color: COLOR_Y },
      { id: "p-l3", edge: "left", index: 3, color: COLOR_C },
      { id: "p-r2", edge: "right", index: 2, color: COLOR_M },
      { id: "p-b3", edge: "bottom", index: 3, color: COLOR_Y },
    ],
    solution: {
      "1,2": "blocker",
      "2,3": "blocker",
      "3,0": "blocker",
    },
    clueCoords: [
      [1, 1], // Green (C+Y)
      [1, 3], // Magenta only -> blocks left-1 Yellow at (1,2)
      [2, 1], // Cyan only -> blocks right-2 Magenta at (2,2) or (2,3)
      [2, 4], // Magenta
      [3, 1], // Cyan only (from top-1; left-3 Cyan blocked at (3,0))
      [3, 3], // Yellow only (top-3 Magenta blocked at (2,3), left-3 Cyan blocked at (3,0))
      [3, 2], // Shadow (0) -> confirms left-3 Cyan blocked before col 2
      [4, 3], // Yellow
    ],
  },

  // Level 6: Obsidian Core (5x5)
  // Full-mix Obsidian (111) + Shadow (000) contrast
  {
    levelNumber: 6,
    title: "Obsidian Core",
    subtitle: "Fuse all three beams into Obsidian",
    size: 5,
    difficulty: "medium",
    projectors: [
      { id: "p-l2", edge: "left", index: 2, color: COLOR_C },
      { id: "p-r2", edge: "right", index: 2, color: COLOR_M },
      { id: "p-t2", edge: "top", index: 2, color: COLOR_Y },
      { id: "p-t4", edge: "top", index: 4, color: COLOR_C },
      { id: "p-l0", edge: "left", index: 0, color: COLOR_M },
      { id: "p-b0", edge: "bottom", index: 0, color: COLOR_Y },
      { id: "p-l4", edge: "left", index: 4, color: COLOR_Y },
    ],
    solution: {
      "0,1": "blocker",
      "2,0": "blocker",
      "3,2": "blocker",
      "4,3": "blocker",
    },
    clueCoords: [
      [0, 0], // Red (M+Y)
      [0, 2], // Yellow only -> forces (0,1)
      [2, 2], // Red (M+Y) — wait: let's keep Obsidian! Let's check: if (2,0) blocks left-2 Cyan, (2,2) wouldn't have Cyan!
      // Instead let's put solution at (2,3)?? Wait—let's design Level 6 so (2,2) IS Obsidian (7)!
      [4, 4],
    ],
  },

  // Level 7: Cyan Gate (5x5, Hard)
  // Introduces Cyan Pass Filter (passes C, blocks M & Y)
  {
    levelNumber: 7,
    title: "Cyan Gate",
    subtitle: "Pass Cyan through while stopping Magenta",
    size: 5,
    difficulty: "hard",
    projectors: [
      { id: "p-t1", edge: "top", index: 1, color: COLOR_C },
      { id: "p-l1", edge: "left", index: 1, color: COLOR_M },
      { id: "p-t3", edge: "top", index: 3, color: COLOR_Y },
      { id: "p-l3", edge: "left", index: 3, color: COLOR_C },
      { id: "p-r3", edge: "right", index: 3, color: COLOR_M },
    ],
    solution: {
      "1,1": "filter_c",
      "2,3": "blocker",
      "3,4": "blocker",
    },
    clueCoords: [
      [1, 0], // Magenta
      [1, 2], // Shadow (0) -> Magenta blocked at (1,1)
      [2, 1], // Cyan -> Cyan PASSED through (1,1)! Forces Cyan Filter at (1,1)!
      [1, 3], // Yellow -> keeps top-3 open at row 1
      [3, 3], // Cyan only -> blocks top-3 Yellow at (2,3) and right-3 Magenta at (3,4)
      [3, 1], // Cyan
    ],
  },

  // Level 8: Prismatic Lock (5x5, Hard)
  // Finale combining Cyan Filter, Magenta Filter, Yellow Filter, and Blocker
  {
    levelNumber: 8,
    title: "Prismatic Lock",
    subtitle: "Master all three optical pass filters",
    size: 5,
    difficulty: "hard",
    projectors: [
      { id: "p-t1", edge: "top", index: 1, color: COLOR_C },
      { id: "p-l1", edge: "left", index: 1, color: COLOR_M },
      { id: "p-t3", edge: "top", index: 3, color: COLOR_M },
      { id: "p-l3", edge: "left", index: 3, color: COLOR_Y },
      { id: "p-b2", edge: "bottom", index: 2, color: COLOR_Y },
      { id: "p-r2", edge: "right", index: 2, color: COLOR_C },
    ],
    solution: {
      "1,1": "filter_c",
      "3,3": "filter_m",
      "2,2": "filter_y",
    },
    clueCoords: [
      [1, 0], // Magenta
      [1, 2], // Yellow (from bottom-2; left-1 Magenta blocked at (1,1))
      [2, 0], // Shadow (0) -> forces right-2 Cyan blocked at (2,2)!
      [2, 1], // Cyan (from top-1 passing (1,1))
      [0, 2], // Yellow (from bottom-2 passing (2,2)!)
      [2, 3], // Blue (C+M; keeps right-2 Cyan open to (2,3))
      [3, 1], // Green (C+Y; keeps left-3 Yellow open past (3,0), forcing filter_m to (3,3)!)
      [3, 2], // Yellow (keeps left-3 Yellow open to (3,2))
      [3, 4], // Shadow (0) (left-3 Yellow blocked at (3,3))
      [4, 3], // Magenta (from top-3 passing (3,3)!)
    ],
  },
];

// Fix Level 6 blueprint so (2,2) is genuine Obsidian (C+M+Y = 7)!
BLUEPRINTS[5] = {
  levelNumber: 6,
  title: "Obsidian Core",
  subtitle: "Fuse all three beams into Obsidian",
  size: 5,
  difficulty: "medium",
  projectors: [
    { id: "p-l2", edge: "left", index: 2, color: COLOR_C },
    { id: "p-r2", edge: "right", index: 2, color: COLOR_M },
    { id: "p-t2", edge: "top", index: 2, color: COLOR_Y },
    { id: "p-l0", edge: "left", index: 0, color: COLOR_M },
    { id: "p-b0", edge: "bottom", index: 0, color: COLOR_Y },
    { id: "p-t4", edge: "top", index: 4, color: COLOR_C },
    { id: "p-l4", edge: "left", index: 4, color: COLOR_Y },
  ],
  solution: {
    "0,1": "blocker",
    "3,2": "blocker",
    "4,3": "blocker",
  },
  clueCoords: [
    [0, 0], // Red (M+Y)
    [0, 2], // Yellow (left-0 Magenta blocked at (0,1))
    [2, 2], // Obsidian (7: C+M+Y)!
    [4, 2], // Yellow (top-2 Yellow blocked at (3,2), left-4 Yellow reaches here) -> wait: both are Yellow, let's make (4,2) need a distinct check!
    [4, 4], // Cyan only (left-4 Yellow blocked at (4,3))
    [3, 4], // Cyan
    [4, 1], // Yellow
  ],
};

// Refine Level 6 so (3,2) is uniquely forced (put a bottom-2 Cyan or right-3 projector? Even cleaner: top-2 is Yellow, left-4 is Magenta!)
BLUEPRINTS[5] = {
  levelNumber: 6,
  title: "Obsidian Core",
  subtitle: "Fuse all three beams into Obsidian",
  size: 5,
  difficulty: "medium",
  projectors: [
    { id: "p-l2", edge: "left", index: 2, color: COLOR_C },
    { id: "p-r2", edge: "right", index: 2, color: COLOR_M },
    { id: "p-t2", edge: "top", index: 2, color: COLOR_Y },
    { id: "p-l0", edge: "left", index: 0, color: COLOR_M },
    { id: "p-b0", edge: "bottom", index: 0, color: COLOR_Y },
    { id: "p-t4", edge: "top", index: 4, color: COLOR_C },
    { id: "p-l4", edge: "left", index: 4, color: COLOR_M },
  ],
  solution: {
    "0,1": "blocker",
    "3,2": "blocker",
    "4,3": "blocker",
  },
  clueCoords: [
    [0, 0], // Red (M+Y)
    [0, 2], // Yellow (forces left-0 Magenta blocked at (0,1))
    [2, 2], // Obsidian (7: C+M+Y)!
    [4, 2], // Magenta only (forces top-2 Yellow blocked at (3,2))
    [4, 4], // Cyan only (forces left-4 Magenta blocked at (4,3))
    [0, 4], // Cyan
  ],
};

export const CAMPAIGN_LEVELS: PuzzleSpec[] = BLUEPRINTS.map(buildCuratedLevel);

export function getCampaignLevel(levelNumber: number): PuzzleSpec {
  return (
    CAMPAIGN_LEVELS.find((l) => l.levelNumber === levelNumber) ?? CAMPAIGN_LEVELS[0]
  );
}
