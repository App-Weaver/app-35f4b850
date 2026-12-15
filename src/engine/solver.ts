import { simulateBoard } from "./simulator";
import {
  COLOR_INFO,
  PLACEABLE_PIECES,
  type ColorMask,
  type Inventory,
  type PieceType,
  type PlaceablePiece,
  type PlacementMap,
  type PrimaryColor,
  type Projector,
  type PuzzleSpec,
  type SmartHint,
  cellKey,
  isPlaceablePiece,
  pieceBlocksColor,
  totalInventory,
} from "./types";

interface RayToClue {
  projector: Projector;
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
};

const CODE_TO_PIECE: Record<number, PlaceablePiece> = {
  1: "blocker",
  2: "filter_c",
  3: "filter_m",
  4: "filter_y",
};

function codeBlocksColor(code: number, color: PrimaryColor): boolean {
  if (code === 0) return false;
  if (code === 1) return true;
  if (code === 2) return color !== 1;
  if (code === 3) return color !== 2;
  if (code === 4) return color !== 4;
  return false;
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

  const clueRays: ClueRays[] = clues.map((clue, clueIdx) => {
    const rays: RayToClue[] = [];
    for (const p of projectors) {
      if (p.edge === "left" && p.index === clue.row) {
        const cellsBefore: number[] = [];
        for (let c = 0; c < clue.col; c++) {
          const idx = clue.row * size + c;
          if (!isClue[idx]) cellsBefore.push(idx);
        }
        rays.push({ projector: p, cellsBefore });
      } else if (p.edge === "right" && p.index === clue.row) {
        const cellsBefore: number[] = [];
        for (let c = size - 1; c > clue.col; c--) {
          const idx = clue.row * size + c;
          if (!isClue[idx]) cellsBefore.push(idx);
        }
        rays.push({ projector: p, cellsBefore });
      } else if (p.edge === "top" && p.index === clue.col) {
        const cellsBefore: number[] = [];
        for (let r = 0; r < clue.row; r++) {
          const idx = r * size + clue.col;
          if (!isClue[idx]) cellsBefore.push(idx);
        }
        rays.push({ projector: p, cellsBefore });
      } else if (p.edge === "bottom" && p.index === clue.col) {
        const cellsBefore: number[] = [];
        for (let r = size - 1; r > clue.row; r--) {
          const idx = r * size + clue.col;
          if (!isClue[idx]) cellsBefore.push(idx);
        }
        rays.push({ projector: p, cellsBefore });
      }
    }
    return {
      clueIdx,
      row: clue.row,
      col: clue.col,
      target: clue.target,
      rays,
    };
  });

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

  const rem: [number, number, number, number] = [
    inventory.blocker,
    inventory.filter_c,
    inventory.filter_m,
    inventory.filter_y,
  ];
  const totalPieces = rem[0] + rem[1] + rem[2] + rem[3];
  if (totalPieces > playableCells.length) {
    return { count: 0, nodes: 0, hitLimit: false, firstSolution: null };
  }

  const board = new Uint8Array(totalCells);
  const visited = new Set<string>();
  const solutions = new Set<string>();
  let firstSolution: PlacementMap | null = null;
  let nodes = 0;
  let hitLimit = false;

  // Helper: check if any remaining inventory piece can block `color`
  function hasRemainingBlockerFor(color: PrimaryColor): boolean {
    if (rem[0] > 0) return true; // opaque blocker blocks all
    if (color === 1) return rem[2] > 0 || rem[3] > 0; // filter_m or filter_y blocks Cyan
    if (color === 2) return rem[1] > 0 || rem[3] > 0; // filter_c or filter_y blocks Magenta
    return rem[1] > 0 || rem[2] > 0; // filter_c or filter_m blocks Yellow
  }

  function blockingCodesFor(color: PrimaryColor): number[] {
    const codes: number[] = [];
    if (rem[0] > 0) codes.push(1);
    if (color !== 1 && rem[1] > 0) codes.push(2);
    if (color !== 2 && rem[2] > 0) codes.push(3);
    if (color !== 4 && rem[3] > 0) codes.push(4);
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

    // Evaluate all clues and find the most constrained unwanted ray (MRV)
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
          if (code !== 0 && codeBlocksColor(code, ray.projector.color)) {
            blocked = true;
            break;
          }
        }
        if (!blocked) {
          currentMask |= ray.projector.color;
        }
      }

      // Prune 1: A required color is already blocked (adding more pieces can never restore it!)
      if ((currentMask & cr.target) !== cr.target) {
        return;
      }

      // Check unwanted colors still reaching this clue
      const unwantedMask = currentMask & ~cr.target;
      if (unwantedMask !== 0) {
        if (piecesLeft === 0) return;

        for (let j = 0; j < cr.rays.length; j++) {
          const ray = cr.rays[j];
          if ((unwantedMask & ray.projector.color) === 0) continue;

          // Is this specific ray unblocked?
          let blocked = false;
          const emptyOnRay: number[] = [];
          for (let k = 0; k < ray.cellsBefore.length; k++) {
            const cellIdx = ray.cellsBefore[k];
            const code = board[cellIdx];
            if (code !== 0) {
              if (codeBlocksColor(code, ray.projector.color)) {
                blocked = true;
                break;
              }
            } else {
              emptyOnRay.push(cellIdx);
            }
          }
          if (blocked) continue;

          // Unwanted ray is currently unblocked: must block it!
          if (emptyOnRay.length === 0 || !hasRemainingBlockerFor(ray.projector.color)) {
            return; // Impossible to block -> prune!
          }

          const codes = blockingCodesFor(ray.projector.color);
          const branchCount = emptyOnRay.length * codes.length;
          if (branchCount < bestBranchCount) {
            bestBranchCount = branchCount;
            bestRay = ray;
            bestCandidateCells = emptyOnRay;
          }
        }
      }
    }

    // If an unwanted ray exists, branch on blocking the most constrained one
    if (bestRay !== null) {
      const codes = blockingCodesFor(bestRay.projector.color);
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

    // All clues are currently satisfied!
    if (piecesLeft === 0) {
      if (!solutions.has(stateKey)) {
        solutions.add(stateKey);
        if (!firstSolution) {
          firstSolution = boardToPlacementMap(board, size);
        }
      }
      return;
    }

    // Clues are satisfied, but pieces remain in exact inventory: place them on harmless cells
    // Pick the first available piece type
    let nextCode = 0;
    for (let k = 0; k < 4; k++) {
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
  if (edge === "left") return "the left";
  if (edge === "right") return "the right";
  if (edge === "top") return "the top";
  return "the bottom";
}

function pieceName(piece: PieceType): string {
  switch (piece) {
    case "blocker":
      return "an Opaque Blocker";
    case "filter_c":
      return "a Cyan Pass Filter (▲)";
    case "filter_m":
      return "a Magenta Pass Filter (●)";
    case "filter_y":
      return "a Yellow Pass Filter (■)";
    default:
      return "Empty";
  }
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

  // 1. Check if player placed a wrong piece somewhere
  const wrongCells: Array<{ row: number; col: number; expected: PieceType; actual: PieceType }> = [];
  const missingCells: Array<{ row: number; col: number; expected: PlaceablePiece }> = [];

  for (let r = 0; r < spec.size; r++) {
    for (let c = 0; c < spec.size; c++) {
      const key = cellKey(r, c);
      if (clueSet.has(key)) continue;
      const actual = currentPlacements[key] ?? "empty";
      const expected = solution[key] ?? "empty";
      const actualPlaced = isPlaceablePiece(actual) ? actual : "empty";
      if (actualPlaced !== expected) {
        if (actualPlaced !== "empty") {
          wrongCells.push({ row: r, col: c, expected, actual: actualPlaced });
        } else if (isPlaceablePiece(expected)) {
          missingCells.push({ row: r, col: c, expected });
        }
      }
    }
  }

  // Stage 2: direct reveal of one deducible cell
  if (stage === 2) {
    if (wrongCells.length > 0) {
      const w = wrongCells[0];
      const msg =
        w.expected === "empty"
          ? `Remove the piece at Row ${w.row + 1}, Col ${w.col + 1} — that tile should stay clear.`
          : `Swap Row ${w.row + 1}, Col ${w.col + 1} to ${pieceName(w.expected)}.`;
      return {
        stage: 2,
        message: msg,
        highlightCells: [{ row: w.row, col: w.col }],
        revealCell: { row: w.row, col: w.col, piece: w.expected },
      };
    }
    if (missingCells.length > 0) {
      const m = missingCells[0];
      return {
        stage: 2,
        message: `Place ${pieceName(m.expected)} at Row ${m.row + 1}, Col ${m.col + 1}.`,
        highlightCells: [{ row: m.row, col: m.col }],
        revealCell: { row: m.row, col: m.col, piece: m.expected },
      };
    }
    return null;
  }

  // Stage 1 (Nudge): find a logical deduction reason tied to an unsatisfied clue
  const { clueRays } = buildClueRays(spec);

  // First check if a required color is currently over-blocked on any clue
  for (const status of sim.clueStatus) {
    const missingMask = status.target & ~status.current;
    if (missingMask !== 0) {
      const targetInfo = COLOR_INFO[status.target];
      const missingColors = ([1, 2, 4] as PrimaryColor[])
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

  // Next check unwanted colors hitting an unsatisfied clue
  let bestNudge: SmartHint | null = null;
  let bestRayLen = Infinity;

  for (const cr of clueRays) {
    const status = sim.clueStatus[cr.clueIdx];
    const unwantedMask = status.current & ~status.target;
    if (unwantedMask === 0) continue;

    for (const ray of cr.rays) {
      if ((unwantedMask & ray.projector.color) === 0) continue;
      // Check if this ray is currently unblocked
      const unblocked = ray.cellsBefore.every((idx) => {
        const r = Math.floor(idx / spec.size);
        const c = idx % spec.size;
        return !pieceBlocksColor(currentPlacements[cellKey(r, c)], ray.projector.color);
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
          message: `Row ${status.row + 1} Clue needs ${targetInfo.name} (${targetInfo.recipe}), so ${unwantedColor.name} from ${edgeDirectionLabel(ray.projector.edge)} must be blocked before (${status.row + 1}, ${status.col + 1}).`,
          highlightClue: { row: status.row, col: status.col },
          highlightProjectorId: ray.projector.id,
          highlightCells,
        };
      }
    }
  }

  if (bestNudge) return bestNudge;

  // All clues satisfied, but inventory isn't exact
  if (wrongCells.length > 0) {
    const w = wrongCells[0];
    return {
      stage: 1,
      message: `Check Row ${w.row + 1}, Col ${w.col + 1} — a placed piece conflicts with the unique optical lock.`,
      highlightCells: [{ row: w.row, col: w.col }],
    };
  }

  if (missingCells.length > 0) {
    const invLeft = totalInventory(spec.inventory) - totalInventory(sim.inventoryUsed);
    return {
      stage: 1,
      message: `All clues match, but ${invLeft} piece${invLeft > 1 ? "s" : ""} remain in your inventory. Place ${invLeft > 1 ? "them" : "it"} without blocking required beams.`,
      highlightCells: missingCells.map((m) => ({ row: m.row, col: m.col })),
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
    const names = ([1, 2, 4] as PrimaryColor[])
      .filter((c) => (unwanted & c) !== 0)
      .map((c) => `${COLOR_INFO[c].name} ${COLOR_INFO[c].symbol}`);
    parts.push(`Block ${names.join(" + ")}`);
  }
  if (missing !== 0) {
    const names = ([1, 2, 4] as PrimaryColor[])
      .filter((c) => (missing & c) !== 0)
      .map((c) => `${COLOR_INFO[c].name} ${COLOR_INFO[c].symbol}`);
    parts.push(`Unblock ${names.join(" + ")}`);
  }
  return parts.join(" · ");
}

// Re-export helper so callers can check inventory totals cleanly
export function countInventoryFromPlacements(placements: PlacementMap): Inventory {
  const inv: Inventory = { blocker: 0, filter_c: 0, filter_m: 0, filter_y: 0 };
  for (const p of Object.values(placements)) {
    if (PLACEABLE_PIECES.includes(p as PlaceablePiece)) {
      inv[p as PlaceablePiece]++;
    }
  }
  return inv;
}

export { PIECE_TO_CODE };
