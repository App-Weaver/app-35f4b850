import { simulateBoard } from "./simulator";
import {
  COLOR_INFO,
  PIECE_LABELS,
  PLACEABLE_PIECES,
  type CellEntry,
  type ColorMask,
  type Inventory,
  type PlaceablePiece,
  type PlacementMap,
  type PrimaryColor,
  type Projector,
  type PuzzleSpec,
  type SmartHint,
  cellBlocksBeam,
  cellKey,
  emptyInventory,
  getCellPlaceables,
  getInventoryCount,
  getProjectorVector,
  itemAllowsBeam,
} from "./types";

interface RayToClue {
  projector: Projector;
  dx: -1 | 0 | 1;
  dy: -1 | 0 | 1;
  cellsBefore: number[]; // flat cell indices strictly between projector and clue
}

interface ClueRays {
  clueIdx: number;
  row: number;
  col: number;
  target: ColorMask;
  rays: RayToClue[];
}

export interface SolverCountResult {
  count: number;
  nodes: number;
  hitLimit: boolean;
  firstSolution: PlacementMap | null;
}

const PIECE_TO_CODE: Record<PlaceablePiece, number> = {
  blocker: 1,
  filter_c: 2,
  filter_m: 3,
  filter_y: 4,
  filter_v: 5,
  slit_h: 6,
  slit_v: 7,
  slit_diag: 8,
};

const CODE_TO_PIECE: Record<number, PlaceablePiece> = {
  1: "blocker",
  2: "filter_c",
  3: "filter_m",
  4: "filter_y",
  5: "filter_v",
  6: "slit_h",
  7: "slit_v",
  8: "slit_diag",
};

function codeBlocksRay(code: number, color: PrimaryColor, dx: number, dy: number): boolean {
  if (code === 0) return false;
  const piece = CODE_TO_PIECE[code];
  if (!piece) return false;
  return !itemAllowsBeam(piece, color, dx, dy);
}

function getRayStartCell(p: Projector, size: number): { r: number; c: number } {
  switch (p.edge) {
    case "left":
      return { r: p.index, c: 0 };
    case "right":
      return { r: p.index, c: size - 1 };
    case "top":
      return { r: 0, c: p.index };
    case "bottom":
      return { r: size - 1, c: p.index };
    case "tl":
      return { r: 0, c: 0 };
    case "tr":
      return { r: 0, c: size - 1 };
    case "bl":
      return { r: size - 1, c: 0 };
    case "br":
      return { r: size - 1, c: size - 1 };
  }
}

function buildClueRays(spec: PuzzleSpec): {
  clueRays: ClueRays[];
  isClue: Uint8Array;
  playableCells: number[];
} {
  const { size, clues, projectors } = spec;
  const totalCells = size * size;
  const isClue = new Uint8Array(totalCells);
  for (const clue of clues) {
    isClue[clue.row * size + clue.col] = 1;
  }

  const playableCells: number[] = [];
  for (let i = 0; i < totalCells; i++) {
    if (!isClue[i]) playableCells.push(i);
  }

  const raysByClue: RayToClue[][] = clues.map(() => []);
  const clueIdxMap = new Map<string, number>();
  clues.forEach((cl, idx) => clueIdxMap.set(cellKey(cl.row, cl.col), idx));

  // Trace each projector ray once across the grid and attach to every clue it hits
  for (const p of projectors) {
    const { dx, dy } = getProjectorVector(p);
    const start = getRayStartCell(p, size);
    const before: number[] = [];
    let r = start.r;
    let c = start.c;

    while (r >= 0 && r < size && c >= 0 && c < size) {
      const idx = r * size + c;
      const clueIdx = clueIdxMap.get(cellKey(r, c));
      if (clueIdx !== undefined) {
        raysByClue[clueIdx].push({
          projector: p,
          dx,
          dy,
          cellsBefore: [...before],
        });
      } else {
        before.push(idx);
      }
      r += dy;
      c += dx;
    }
  }

  const clueRays: ClueRays[] = clues.map((clue, clueIdx) => ({
    clueIdx,
    row: clue.row,
    col: clue.col,
    target: clue.target,
    rays: raysByClue[clueIdx],
  }));

  return { clueRays, isClue, playableCells };
}

function boardToPlacementMap(board: Uint8Array, size: number): PlacementMap {
  const map: PlacementMap = {};
  for (let i = 0; i < board.length; i++) {
    if (board[i] !== 0) {
      const r = Math.floor(i / size);
      const c = i % size;
      map[cellKey(r, c)] = CODE_TO_PIECE[board[i]];
    }
  }
  return map;
}

function canonicalKey(board: Uint8Array): string {
  let out = "";
  for (let i = 0; i < board.length; i++) {
    if (board[i] !== 0) {
      out += `${i}:${board[i]},`;
    }
  }
  return out;
}

export function countSolutionsDetailed(
  spec: PuzzleSpec,
  maxSolutions = 2,
  maxNodes = 40000,
): SolverCountResult {
  const { size, inventory } = spec;
  const totalCells = size * size;
  const { clueRays, playableCells } = buildClueRays(spec);

  const rem = PLACEABLE_PIECES.map((p) => getInventoryCount(inventory, p));
  const totalPieces = rem.reduce((a, b) => a + b, 0);
  if (totalPieces > playableCells.length && !spec.allowStacking) {
    return { count: 0, nodes: 0, hitLimit: false, firstSolution: null };
  }

  const board = new Uint8Array(totalCells);
  const visited = new Set<string>();
  const solutions = new Set<string>();
  let firstSolution: PlacementMap | null = null;
  let nodes = 0;
  let hitLimit = false;

  function blockingCodesFor(color: PrimaryColor, dx: number, dy: number): number[] {
    const codes: number[] = [];
    for (let i = 0; i < PLACEABLE_PIECES.length; i++) {
      if (rem[i] <= 0) continue;
      const code = i + 1;
      if (codeBlocksRay(code, color, dx, dy)) {
        codes.push(code);
      }
    }
    return codes;
  }

  function dfs(piecesLeft: number): void {
    if (solutions.size >= maxSolutions || hitLimit) return;

    const stateKey = canonicalKey(board);
    if (visited.has(stateKey)) return;
    visited.add(stateKey);

    nodes++;
    if (nodes > maxNodes) {
      hitLimit = true;
      return;
    }

    let bestRay: RayToClue | null = null;
    let bestCandidateCells: number[] = [];
    let bestBranchCount = Infinity;

    for (let i = 0; i < clueRays.length; i++) {
      const cr = clueRays[i];
      let currentMask = 0;

      for (let j = 0; j < cr.rays.length; j++) {
        const ray = cr.rays[j];
        let blocked = false;
        for (let k = 0; k < ray.cellsBefore.length; k++) {
          const code = board[ray.cellsBefore[k]];
          if (code !== 0 && codeBlocksRay(code, ray.projector.color, ray.dx, ray.dy)) {
            blocked = true;
            break;
          }
        }
        if (!blocked) {
          currentMask |= ray.projector.color;
        }
      }

      if ((currentMask & cr.target) !== cr.target) {
        return;
      }

      const unwantedMask = currentMask & ~cr.target;
      if (unwantedMask !== 0) {
        if (piecesLeft === 0) return;

        for (let j = 0; j < cr.rays.length; j++) {
          const ray = cr.rays[j];
          if ((unwantedMask & ray.projector.color) === 0) continue;

          let blocked = false;
          const emptyOnRay: number[] = [];
          for (let k = 0; k < ray.cellsBefore.length; k++) {
            const cellIdx = ray.cellsBefore[k];
            const code = board[cellIdx];
            if (code !== 0) {
              if (codeBlocksRay(code, ray.projector.color, ray.dx, ray.dy)) {
                blocked = true;
                break;
              }
            } else {
              emptyOnRay.push(cellIdx);
            }
          }
          if (blocked) continue;

          const codes = blockingCodesFor(ray.projector.color, ray.dx, ray.dy);
          if (emptyOnRay.length === 0 || codes.length === 0) {
            return;
          }

          const branchCount = emptyOnRay.length * codes.length;
          if (branchCount < bestBranchCount) {
            bestBranchCount = branchCount;
            bestRay = ray;
            bestCandidateCells = emptyOnRay;
          }
        }
      }
    }

    if (bestRay !== null) {
      const codes = blockingCodesFor(bestRay.projector.color, bestRay.dx, bestRay.dy);
      for (let c = 0; c < bestCandidateCells.length; c++) {
        const cellIdx = bestCandidateCells[c];
        for (let p = 0; p < codes.length; p++) {
          const code = codes[p];
          board[cellIdx] = code;
          rem[code - 1]--;
          dfs(piecesLeft - 1);
          rem[code - 1]++;
          board[cellIdx] = 0;
          if (solutions.size >= maxSolutions || hitLimit) return;
        }
      }
      return;
    }

    if (piecesLeft === 0) {
      if (!solutions.has(stateKey)) {
        solutions.add(stateKey);
        if (!firstSolution) {
          firstSolution = boardToPlacementMap(board, size);
        }
      }
      return;
    }

    let nextCode = 0;
    for (let k = 0; k < rem.length; k++) {
      if (rem[k] > 0) {
        nextCode = k + 1;
        break;
      }
    }
    if (nextCode === 0) return;

    for (let i = 0; i < playableCells.length; i++) {
      const cellIdx = playableCells[i];
      if (board[cellIdx] !== 0) continue;
      board[cellIdx] = nextCode;
      rem[nextCode - 1]--;
      dfs(piecesLeft - 1);
      rem[nextCode - 1]++;
      board[cellIdx] = 0;
      if (solutions.size >= maxSolutions || hitLimit) return;
    }
  }

  dfs(totalPieces);

  return {
    count: solutions.size,
    nodes,
    hitLimit,
    firstSolution,
  };
}

export function countSolutions(
  spec: PuzzleSpec,
  maxSolutions = 2,
  maxNodes = 40000,
): number {
  return countSolutionsDetailed(spec, maxSolutions, maxNodes).count;
}

export function solvePuzzle(spec: PuzzleSpec, maxNodes = 40000): PlacementMap | null {
  const res = countSolutionsDetailed(spec, 1, maxNodes);
  return res.firstSolution;
}

function edgeDirectionLabel(edge: Projector["edge"]): string {
  switch (edge) {
    case "left":
      return "the left";
    case "right":
      return "the right";
    case "top":
      return "the top";
    case "bottom":
      return "the bottom";
    case "tl":
      return "the top-left corner";
    case "tr":
      return "the top-right corner";
    case "bl":
      return "the bottom-left corner";
    case "br":
      return "the bottom-right corner";
  }
}

function formatEntryName(entry: CellEntry | undefined): string {
  const pieces = getCellPlaceables(entry);
  if (pieces.length === 0) return "Empty";
  if (pieces.length === 1) {
    const info = PIECE_LABELS[pieces[0]];
    return `${info.name} (${info.symbol})`;
  }
  return `a Stack of ${pieces.map((p) => `${PIECE_LABELS[p].name} (${PIECE_LABELS[p].symbol})`).join(" + ")}`;
}

function entriesEqual(a: CellEntry | undefined, b: CellEntry | undefined): boolean {
  const pa = [...getCellPlaceables(a)].sort();
  const pb = [...getCellPlaceables(b)].sort();
  if (pa.length !== pb.length) return false;
  return pa.every((v, i) => v === pb[i]);
}

export function getSmartHint(
  spec: PuzzleSpec,
  currentPlacements: PlacementMap,
  stage: 1 | 2,
): SmartHint | null {
  const solution = spec.solution ?? solvePuzzle(spec);
  if (!solution) return null;

  const sim = simulateBoard(spec, currentPlacements);
  if (sim.isSolved) return null;

  const clueSet = new Set(spec.clues.map((c) => cellKey(c.row, c.col)));

  const wrongCells: Array<{ row: number; col: number; expected: CellEntry | undefined; actual: PlaceablePiece[] }> = [];
  const missingCells: Array<{ row: number; col: number; expected: CellEntry }> = [];

  for (let r = 0; r < spec.size; r++) {
    for (let c = 0; c < spec.size; c++) {
      const key = cellKey(r, c);
      if (clueSet.has(key)) continue;
      const actual = getCellPlaceables(currentPlacements[key]);
      const expected = solution[key];
      const expectedPieces = getCellPlaceables(expected);

      if (!entriesEqual(currentPlacements[key], expected)) {
        if (actual.length > 0) {
          wrongCells.push({ row: r, col: c, expected, actual });
        } else if (expectedPieces.length > 0 && expected) {
          missingCells.push({ row: r, col: c, expected });
        }
      }
    }
  }

  if (stage === 2) {
    if (wrongCells.length > 0) {
      const w = wrongCells[0];
      const expPieces = getCellPlaceables(w.expected);
      const msg =
        expPieces.length === 0
          ? `Remove the piece at Row ${w.row + 1}, Col ${w.col + 1} — that tile should stay clear.`
          : `Set Row ${w.row + 1}, Col ${w.col + 1} to ${formatEntryName(w.expected)}.`;
      return {
        stage: 2,
        message: msg,
        highlightCells: [{ row: w.row, col: w.col }],
        revealCell: { row: w.row, col: w.col, piece: w.expected ?? "empty" },
      };
    }
    if (missingCells.length > 0) {
      const m = missingCells[0];
      return {
        stage: 2,
        message: `Place ${formatEntryName(m.expected)} at Row ${m.row + 1}, Col ${m.col + 1}.`,
        highlightCells: [{ row: m.row, col: m.col }],
        revealCell: { row: m.row, col: m.col, piece: m.expected },
      };
    }
    return null;
  }

  const { clueRays } = buildClueRays(spec);

  for (const status of sim.clueStatus) {
    const missingMask = status.target & ~status.current;
    if (missingMask !== 0) {
      const targetInfo = COLOR_INFO[status.target];
      const missingColors = ([1, 2, 4, 8] as PrimaryColor[])
        .filter((c) => (missingMask & c) !== 0)
        .map((c) => COLOR_INFO[c].name)
        .join(" & ");
      return {
        stage: 1,
        message: `Clue at (${status.row + 1}, ${status.col + 1}) needs ${targetInfo.name} (${targetInfo.recipe}), but ${missingColors} is currently blocked.`,
        highlightClue: { row: status.row, col: status.col },
        highlightCells: wrongCells.length > 0 ? [{ row: wrongCells[0].row, col: wrongCells[0].col }] : undefined,
      };
    }
  }

  let bestNudge: SmartHint | null = null;
  let bestRayLen = Infinity;

  for (const cr of clueRays) {
    const status = sim.clueStatus[cr.clueIdx];
    const unwantedMask = status.current & ~status.target;
    if (unwantedMask === 0) continue;

    for (const ray of cr.rays) {
      if ((unwantedMask & ray.projector.color) === 0) continue;
      const unblocked = ray.cellsBefore.every((idx) => {
        const r = Math.floor(idx / spec.size);
        const c = idx % spec.size;
        return !cellBlocksBeam(currentPlacements[cellKey(r, c)], ray.projector.color, ray.dx, ray.dy);
      });
      if (!unblocked) continue;

      if (ray.cellsBefore.length < bestRayLen) {
        bestRayLen = ray.cellsBefore.length;
        const targetInfo = COLOR_INFO[status.target];
        const unwantedColor = COLOR_INFO[ray.projector.color];
        const highlightCells = ray.cellsBefore.map((idx) => ({
          row: Math.floor(idx / spec.size),
          col: idx % spec.size,
        }));
        bestNudge = {
          stage: 1,
          message: `Clue (${status.row + 1}, ${status.col + 1}) needs ${targetInfo.name} (${targetInfo.recipe}), so ${unwantedColor.name} from ${edgeDirectionLabel(ray.projector.edge)} must be blocked before it.`,
          highlightClue: { row: status.row, col: status.col },
          highlightProjectorId: ray.projector.id,
          highlightCells,
        };
      }
    }
  }

  if (bestNudge) return bestNudge;

  if (wrongCells.length > 0) {
    const w = wrongCells[0];
    return {
      stage: 1,
      message: `Check Row ${w.row + 1}, Col ${w.col + 1} — try stacking a second filter or swapping the piece there.`,
      highlightCells: [{ row: w.row, col: w.col }],
    };
  }

  return null;
}

export function getClueDeltaText(target: ColorMask, current: ColorMask): string {
  if (target === current) return "Locked ✓";
  const unwanted = current & ~target;
  const missing = target & ~current;
  const parts: string[] = [];

  if (unwanted !== 0) {
    const names = ([1, 2, 4, 8] as PrimaryColor[])
      .filter((c) => (unwanted & c) !== 0)
      .map((c) => `${COLOR_INFO[c].name} ${COLOR_INFO[c].symbol}`);
    parts.push(`Block ${names.join(" + ")}`);
  }
  if (missing !== 0) {
    const names = ([1, 2, 4, 8] as PrimaryColor[])
      .filter((c) => (missing & c) !== 0)
      .map((c) => `${COLOR_INFO[c].name} ${COLOR_INFO[c].symbol}`);
    parts.push(`Unblock ${names.join(" + ")}`);
  }
  return parts.join(" · ");
}

export function countInventoryFromPlacements(placements: PlacementMap): Required<Inventory> {
  const inv = emptyInventory();
  for (const entry of Object.values(placements)) {
    for (const piece of getCellPlaceables(entry)) {
      inv[piece] += 1;
    }
  }
  return inv;
}

export { PIECE_TO_CODE };
