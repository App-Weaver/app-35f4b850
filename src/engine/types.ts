export type PrimaryColor = 1 | 2 | 4 | 8;
export type ColorMask =
  | 0
  | 1
  | 2
  | 3
  | 4
  | 5
  | 6
  | 7
  | 8
  | 9
  | 10
  | 11
  | 12
  | 13
  | 14
  | 15;

export const COLOR_NONE: ColorMask = 0;
export const COLOR_C: PrimaryColor = 1;
export const COLOR_M: PrimaryColor = 2;
export const COLOR_Y: PrimaryColor = 4;
export const COLOR_V: PrimaryColor = 8;
export const COLOR_B: ColorMask = 3;
export const COLOR_G: ColorMask = 5;
export const COLOR_R: ColorMask = 6;
export const COLOR_OBS: ColorMask = 7;
export const COLOR_INDIGO: ColorMask = 9;    // C + V
export const COLOR_ORCHID: ColorMask = 10;   // M + V
export const COLOR_COBALT: ColorMask = 11;   // C + M + V
export const COLOR_GOLD: ColorMask = 12;     // Y + V
export const COLOR_MINT: ColorMask = 13;     // C + Y + V
export const COLOR_CRIMSON: ColorMask = 14;  // M + Y + V
export const COLOR_PRISM: ColorMask = 15;    // C + M + Y + V

export type Edge = "top" | "bottom" | "left" | "right" | "tl" | "tr" | "bl" | "br";

export type PlaceablePiece =
  | "blocker"
  | "filter_c"
  | "filter_m"
  | "filter_y"
  | "filter_v"
  | "slit_h"
  | "slit_v"
  | "slit_diag";

export type PieceType = "empty" | "safe" | PlaceablePiece;
export type CellEntry = PieceType | PlaceablePiece[];
export type ToolType = PlaceablePiece | "safe" | "eraser";

export type Difficulty = "easy" | "medium" | "hard" | "master";
export type GameMode = "tutorial" | "campaign" | "daily" | "endless" | "master";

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
    shortName: "CMY Mix",
    hex: "#111827",
    glow: "rgba(248, 250, 252, 0.75)",
    symbol: "▲●■",
    recipe: "Cyan + Magenta + Yellow",
    components: [1, 2, 4],
  },
  8: {
    mask: 8,
    name: "Ultraviolet",
    shortName: "UV",
    hex: "#A855F7",
    glow: "rgba(168, 85, 247, 0.62)",
    symbol: "◆",
    recipe: "Ultraviolet only",
    components: [8],
  },
  9: {
    mask: 9,
    name: "Indigo",
    shortName: "Indigo",
    hex: "#6366F1",
    glow: "rgba(99, 102, 241, 0.62)",
    symbol: "▲◆",
    recipe: "Cyan + Ultraviolet",
    components: [1, 8],
  },
  10: {
    mask: 10,
    name: "Orchid",
    shortName: "Orchid",
    hex: "#E879F9",
    glow: "rgba(232, 121, 249, 0.62)",
    symbol: "●◆",
    recipe: "Magenta + Ultraviolet",
    components: [2, 8],
  },
  11: {
    mask: 11,
    name: "Cobalt",
    shortName: "Cobalt",
    hex: "#4F46E5",
    glow: "rgba(79, 70, 229, 0.65)",
    symbol: "▲●◆",
    recipe: "Cyan + Magenta + UV",
    components: [1, 2, 8],
  },
  12: {
    mask: 12,
    name: "Amber",
    shortName: "Amber",
    hex: "#F59E0B",
    glow: "rgba(245, 158, 11, 0.62)",
    symbol: "■◆",
    recipe: "Yellow + Ultraviolet",
    components: [4, 8],
  },
  13: {
    mask: 13,
    name: "Mint",
    shortName: "Mint",
    hex: "#14B8A6",
    glow: "rgba(20, 184, 166, 0.62)",
    symbol: "▲■◆",
    recipe: "Cyan + Yellow + UV",
    components: [1, 4, 8],
  },
  14: {
    mask: 14,
    name: "Crimson",
    shortName: "Crimson",
    hex: "#F43F5E",
    glow: "rgba(244, 63, 94, 0.62)",
    symbol: "●■◆",
    recipe: "Magenta + Yellow + UV",
    components: [2, 4, 8],
  },
  15: {
    mask: 15,
    name: "Supernova",
    shortName: "Full 4-Mix",
    hex: "#0F172A",
    glow: "rgba(168, 85, 247, 0.85)",
    symbol: "▲●■◆",
    recipe: "Cyan + Magenta + Yellow + UV",
    components: [1, 2, 4, 8],
  },
};

export interface Projector {
  id: string;
  edge: Edge;
  index: number; // row for left/right, col for top/bottom, 0 for corners
  color: PrimaryColor;
  dx?: -1 | 0 | 1;
  dy?: -1 | 0 | 1;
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
  filter_v?: number;
  slit_h?: number;
  slit_v?: number;
  slit_diag?: number;
}

export type PlacementMap = Record<string, CellEntry>;

export interface PuzzleSpec {
  id: string;
  title: string;
  subtitle?: string;
  size: 4 | 5 | 6;
  difficulty: Difficulty;
  mode: GameMode;
  levelNumber?: number;
  seed?: string;
  allowStacking?: boolean;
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
  dx: -1 | 0 | 1;
  dy: -1 | 0 | 1;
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
  inventoryUsed: Required<Inventory>;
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
  revealCell?: { row: number; col: number; piece: CellEntry };
}

export function cellKey(row: number, col: number): string {
  return `${row},${col}`;
}

export function parseCellKey(key: string): { row: number; col: number } {
  const [r, c] = key.split(",").map(Number);
  return { row: r, col: c };
}

export const PLACEABLE_PIECES: PlaceablePiece[] = [
  "blocker",
  "filter_c",
  "filter_m",
  "filter_y",
  "filter_v",
  "slit_h",
  "slit_v",
  "slit_diag",
];

export const STACKABLE_PIECES: PlaceablePiece[] = [
  "filter_c",
  "filter_m",
  "filter_y",
  "filter_v",
  "slit_h",
  "slit_v",
  "slit_diag",
];

export function isPlaceablePiece(piece: unknown): piece is PlaceablePiece {
  return (
    piece === "blocker" ||
    piece === "filter_c" ||
    piece === "filter_m" ||
    piece === "filter_y" ||
    piece === "filter_v" ||
    piece === "slit_h" ||
    piece === "slit_v" ||
    piece === "slit_diag"
  );
}

export function isStackablePiece(piece: PlaceablePiece): boolean {
  return piece !== "blocker";
}

export function getCellPieces(entry: CellEntry | undefined): PieceType[] {
  if (!entry || entry === "empty") return [];
  if (Array.isArray(entry)) return entry;
  return [entry];
}

export function getCellPlaceables(entry: CellEntry | undefined): PlaceablePiece[] {
  return getCellPieces(entry).filter(isPlaceablePiece);
}

export function normalizeCellEntry(pieces: PlaceablePiece[]): CellEntry | undefined {
  if (pieces.length === 0) return undefined;
  if (pieces.length === 1) return pieces[0];
  return pieces;
}

export function itemAllowsBeam(
  piece: PlaceablePiece,
  color: PrimaryColor,
  dx: number,
  dy: number,
): boolean {
  switch (piece) {
    case "blocker":
      return false;
    case "filter_c":
      return color === COLOR_C;
    case "filter_m":
      return color === COLOR_M;
    case "filter_y":
      return color === COLOR_Y;
    case "filter_v":
      return color === COLOR_V;
    case "slit_h":
      return dy === 0;
    case "slit_v":
      return dx === 0;
    case "slit_diag":
      return dx !== 0 && dy !== 0;
  }
}

export function cellBlocksBeam(
  entry: CellEntry | undefined,
  color: PrimaryColor,
  dx: number,
  dy: number,
): boolean {
  const pieces = getCellPlaceables(entry);
  if (pieces.length === 0) return false;
  if (pieces.includes("blocker")) return true;
  // Passable items (filters / slits) stack as a Dual-Pass union: beam passes if ANY stacked item allows it
  return !pieces.some((p) => itemAllowsBeam(p, color, dx, dy));
}

export function pieceBlocksColor(piece: CellEntry | undefined, color: PrimaryColor): boolean {
  return cellBlocksBeam(piece, color, 1, 0);
}

export function getProjectorVector(p: Projector): { dx: -1 | 0 | 1; dy: -1 | 0 | 1 } {
  if (p.dx !== undefined && p.dy !== undefined) {
    return { dx: p.dx, dy: p.dy };
  }
  switch (p.edge) {
    case "left":
      return { dx: 1, dy: 0 };
    case "right":
      return { dx: -1, dy: 0 };
    case "top":
      return { dx: 0, dy: 1 };
    case "bottom":
      return { dx: 0, dy: -1 };
    case "tl":
      return { dx: 1, dy: 1 };
    case "tr":
      return { dx: -1, dy: 1 };
    case "bl":
      return { dx: 1, dy: -1 };
    case "br":
      return { dx: -1, dy: -1 };
  }
}

export function emptyInventory(): Required<Inventory> {
  return {
    blocker: 0,
    filter_c: 0,
    filter_m: 0,
    filter_y: 0,
    filter_v: 0,
    slit_h: 0,
    slit_v: 0,
    slit_diag: 0,
  };
}

export function getInventoryCount(inv: Inventory, piece: PlaceablePiece): number {
  return inv[piece] ?? 0;
}

export function totalInventory(inv: Inventory): number {
  return PLACEABLE_PIECES.reduce((sum, p) => sum + (inv[p] ?? 0), 0);
}

export const PIECE_LABELS: Record<
  PlaceablePiece,
  { name: string; short: string; symbol: string; colorHex: string; desc: string }
> = {
  blocker: {
    name: "Blocker",
    short: "Block",
    symbol: "■",
    colorHex: "#94A3B8",
    desc: "Stops all beams",
  },
  filter_c: {
    name: "Cyan Filter",
    short: "C-Pass",
    symbol: "▲",
    colorHex: "#00E5FF",
    desc: "Passes Cyan only",
  },
  filter_m: {
    name: "Magenta Filter",
    short: "M-Pass",
    symbol: "●",
    colorHex: "#FF2A85",
    desc: "Passes Magenta only",
  },
  filter_y: {
    name: "Yellow Filter",
    short: "Y-Pass",
    symbol: "■",
    colorHex: "#FFE600",
    desc: "Passes Yellow only",
  },
  filter_v: {
    name: "UV Filter",
    short: "V-Pass",
    symbol: "◆",
    colorHex: "#A855F7",
    desc: "Passes Ultraviolet only",
  },
  slit_h: {
    name: "Horizontal Slit",
    short: "H-Slit",
    symbol: "═",
    colorHex: "#CBD5E1",
    desc: "Passes horizontal beams only (colorless)",
  },
  slit_v: {
    name: "Vertical Slit",
    short: "V-Slit",
    symbol: "║",
    colorHex: "#CBD5E1",
    desc: "Passes vertical beams only (colorless)",
  },
  slit_diag: {
    name: "Diagonal Slit",
    short: "X-Slit",
    symbol: "╳",
    colorHex: "#CBD5E1",
    desc: "Passes diagonal beams only (colorless)",
  },
};
