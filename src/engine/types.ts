export type PrimaryColor = 1 | 2 | 4;
export type ColorMask = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

export const COLOR_NONE: ColorMask = 0;
export const COLOR_C: PrimaryColor = 1;
export const COLOR_M: PrimaryColor = 2;
export const COLOR_Y: PrimaryColor = 4;
export const COLOR_B: ColorMask = 3;
export const COLOR_G: ColorMask = 5;
export const COLOR_R: ColorMask = 6;
export const COLOR_OBS: ColorMask = 7;

export type Edge = "top" | "bottom" | "left" | "right";

export type PlaceablePiece = "blocker" | "filter_c" | "filter_m" | "filter_y";
export type PieceType = "empty" | "safe" | PlaceablePiece;
export type ToolType = PlaceablePiece | "safe" | "eraser";

export type Difficulty = "easy" | "medium" | "hard";
export type GameMode = "tutorial" | "campaign" | "daily" | "endless";

export interface ColorInfo {
  mask: ColorMask;
  name: string;
  shortName: string;
  hex: string;
  glow: string;
  symbol: string;
  recipe: string;
  components: PrimaryColor[];
}

export const COLOR_INFO: Record<ColorMask, ColorInfo> = {
  0: {
    mask: 0,
    name: "Shadow",
    shortName: "Unlit",
    hex: "#1E293B",
    glow: "rgba(148, 163, 184, 0.25)",
    symbol: "∅",
    recipe: "No beams",
    components: [],
  },
  1: {
    mask: 1,
    name: "Cyan",
    shortName: "Cyan",
    hex: "#00E5FF",
    glow: "rgba(0, 229, 255, 0.55)",
    symbol: "▲",
    recipe: "Cyan only",
    components: [1],
  },
  2: {
    mask: 2,
    name: "Magenta",
    shortName: "Magenta",
    hex: "#FF2A85",
    glow: "rgba(255, 42, 133, 0.55)",
    symbol: "●",
    recipe: "Magenta only",
    components: [2],
  },
  3: {
    mask: 3,
    name: "Blue",
    shortName: "Blue",
    hex: "#3B82F6",
    glow: "rgba(59, 130, 246, 0.6)",
    symbol: "▲●",
    recipe: "Cyan + Magenta",
    components: [1, 2],
  },
  4: {
    mask: 4,
    name: "Yellow",
    shortName: "Yellow",
    hex: "#FFE600",
    glow: "rgba(255, 230, 0, 0.55)",
    symbol: "■",
    recipe: "Yellow only",
    components: [4],
  },
  5: {
    mask: 5,
    name: "Green",
    shortName: "Green",
    hex: "#10B981",
    glow: "rgba(16, 185, 129, 0.6)",
    symbol: "▲■",
    recipe: "Cyan + Yellow",
    components: [1, 4],
  },
  6: {
    mask: 6,
    name: "Red",
    shortName: "Red",
    hex: "#EF4444",
    glow: "rgba(239, 68, 68, 0.6)",
    symbol: "●■",
    recipe: "Magenta + Yellow",
    components: [2, 4],
  },
  7: {
    mask: 7,
    name: "Obsidian",
    shortName: "Full Mix",
    hex: "#111827",
    glow: "rgba(248, 250, 252, 0.75)",
    symbol: "▲●■",
    recipe: "Cyan + Magenta + Yellow",
    components: [1, 2, 4],
  },
};

export interface Projector {
  id: string;
  edge: Edge;
  index: number; // row for left/right, col for top/bottom (0..size-1)
  color: PrimaryColor;
}

export interface ClueTile {
  row: number;
  col: number;
  target: ColorMask;
}

export interface Inventory {
  blocker: number;
  filter_c: number;
  filter_m: number;
  filter_y: number;
}

export type PlacementMap = Record<string, PieceType>;

export interface PuzzleSpec {
  id: string;
  title: string;
  subtitle?: string;
  size: 4 | 5;
  difficulty: Difficulty;
  mode: GameMode;
  levelNumber?: number;
  seed?: string;
  projectors: Projector[];
  clues: ClueTile[];
  inventory: Inventory;
  solution?: PlacementMap;
}

export interface BeamSegment {
  projectorId: string;
  edge: Edge;
  index: number;
  color: PrimaryColor;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  laneOffset: number;
  terminated: boolean;
  impactPoint?: { x: number; y: number };
  impactCell?: { row: number; col: number };
  cellsHit: Array<{ row: number; col: number }>;
}

export interface ClueStatus {
  row: number;
  col: number;
  target: ColorMask;
  current: ColorMask;
  satisfied: boolean;
}

export interface SimulationResult {
  cellMasks: ColorMask[][];
  beams: BeamSegment[];
  clueStatus: ClueStatus[];
  allCluesSatisfied: boolean;
  inventoryUsed: Inventory;
  inventoryWithinBudget: boolean;
  inventoryExact: boolean;
  isSolved: boolean;
}

export interface SmartHint {
  stage: 1 | 2;
  message: string;
  highlightClue?: { row: number; col: number };
  highlightProjectorId?: string;
  highlightCells?: Array<{ row: number; col: number }>;
  revealCell?: { row: number; col: number; piece: PieceType };
}

export function cellKey(row: number, col: number): string {
  return `${row},${col}`;
}

export function parseCellKey(key: string): { row: number; col: number } {
  const [r, c] = key.split(",").map(Number);
  return { row: r, col: c };
}

export function isPlaceablePiece(piece: PieceType | undefined): piece is PlaceablePiece {
  return (
    piece === "blocker" ||
    piece === "filter_c" ||
    piece === "filter_m" ||
    piece === "filter_y"
  );
}

export function pieceBlocksColor(piece: PieceType | undefined, color: PrimaryColor): boolean {
  if (!piece || piece === "empty" || piece === "safe") return false;
  if (piece === "blocker") return true;
  if (piece === "filter_c") return color !== COLOR_C;
  if (piece === "filter_m") return color !== COLOR_M;
  if (piece === "filter_y") return color !== COLOR_Y;
  return false;
}

export function emptyInventory(): Inventory {
  return { blocker: 0, filter_c: 0, filter_m: 0, filter_y: 0 };
}

export function totalInventory(inv: Inventory): number {
  return inv.blocker + inv.filter_c + inv.filter_m + inv.filter_y;
}

export const PLACEABLE_PIECES: PlaceablePiece[] = [
  "blocker",
  "filter_c",
  "filter_m",
  "filter_y",
];

export const PIECE_LABELS: Record<PlaceablePiece, { name: string; short: string; symbol: string; colorHex: string }> = {
  blocker: { name: "Blocker", short: "Block", symbol: "■", colorHex: "#94A3B8" },
  filter_c: { name: "Cyan Filter", short: "C-Pass", symbol: "▲", colorHex: "#00E5FF" },
  filter_m: { name: "Magenta Filter", short: "M-Pass", symbol: "●", colorHex: "#FF2A85" },
  filter_y: { name: "Yellow Filter", short: "Y-Pass", symbol: "■", colorHex: "#FFE600" },
};
