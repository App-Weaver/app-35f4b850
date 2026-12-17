import {
  PLACEABLE_PIECES,
  type BeamSegment,
  type ColorMask,
  type PlacementMap,
  type Projector,
  type PuzzleSpec,
  type SimulationResult,
  cellBlocksBeam,
  cellKey,
  emptyInventory,
  getCellPlaceables,
  getInventoryCount,
  getProjectorVector,
} from "./types";

const OPPOSED_STRAIGHT_OFFSET = 0.16;
const OPPOSED_DIAG_OFFSET = 0.13;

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

function getDiagonalLineKey(startR: number, startC: number, dx: number, dy: number): string {
  // Two rays share the same diagonal line iff they have the same slope sign and intercept
  if (dx * dy > 0) {
    return `main:${startR - startC}`;
  }
  return `anti:${startR + startC}`;
}

export function simulateBoard(
  spec: PuzzleSpec,
  placements: PlacementMap,
): SimulationResult {
  const { size, projectors, clues, inventory } = spec;

  const cellMasks: ColorMask[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => 0 as ColorMask),
  );

  // Detect opposing straight and opposing diagonal beams for parallel lane offsetting
  const hasLeft = new Set<number>();
  const hasRight = new Set<number>();
  const hasTop = new Set<number>();
  const hasBottom = new Set<number>();
  const diagDirsByLine = new Map<string, Set<string>>();

  for (const p of projectors) {
    const { dx, dy } = getProjectorVector(p);
    if (dx === 1 && dy === 0) hasLeft.add(p.index);
    else if (dx === -1 && dy === 0) hasRight.add(p.index);
    else if (dx === 0 && dy === 1) hasTop.add(p.index);
    else if (dx === 0 && dy === -1) hasBottom.add(p.index);
    else if (dx !== 0 && dy !== 0) {
      const start = getRayStartCell(p, size);
      const lineKey = getDiagonalLineKey(start.r, start.c, dx, dy);
      const dirKey = `${dx},${dy}`;
      let set = diagDirsByLine.get(lineKey);
      if (!set) {
        set = new Set();
        diagDirsByLine.set(lineKey, set);
      }
      set.add(dirKey);
    }
  }

  const clueSet = new Set(clues.map((c) => cellKey(c.row, c.col)));

  // Count inventory used across all cells (supporting stacked items!)
  const inventoryUsed = emptyInventory();
  for (const [key, entry] of Object.entries(placements)) {
    if (clueSet.has(key)) continue;
    for (const piece of getCellPlaceables(entry)) {
      inventoryUsed[piece] += 1;
    }
  }

  const beams: BeamSegment[] = [];

  for (const p of projectors) {
    const { dx, dy } = getProjectorVector(p);
    const start = getRayStartCell(p, size);
    const isDiagonal = dx !== 0 && dy !== 0;

    let laneOffset = 0;
    let ox = 0;
    let oy = 0;

    if (!isDiagonal) {
      if (dx === 1 && hasRight.has(p.index)) {
        laneOffset = -OPPOSED_STRAIGHT_OFFSET;
        oy = laneOffset;
      } else if (dx === -1 && hasLeft.has(p.index)) {
        laneOffset = OPPOSED_STRAIGHT_OFFSET;
        oy = laneOffset;
      } else if (dy === 1 && hasBottom.has(p.index)) {
        laneOffset = -OPPOSED_STRAIGHT_OFFSET;
        ox = laneOffset;
      } else if (dy === -1 && hasTop.has(p.index)) {
        laneOffset = OPPOSED_STRAIGHT_OFFSET;
        ox = laneOffset;
      }
    } else {
      const lineKey = getDiagonalLineKey(start.r, start.c, dx, dy);
      const dirs = diagDirsByLine.get(lineKey);
      if (dirs && dirs.has(`${-dx},${-dy}`)) {
        // (-dy, dx) already points to opposite sides for opposing vectors (dx, dy) vs (-dx, -dy)
        laneOffset = dx > 0 ? -OPPOSED_DIAG_OFFSET : OPPOSED_DIAG_OFFSET;
        ox = -dy * OPPOSED_DIAG_OFFSET;
        oy = dx * OPPOSED_DIAG_OFFSET;
      }
    }

    // Exact entry point on the outer border of the first cell
    const x1 = start.c + 0.5 - dx * 0.5 + ox;
    const y1 = start.r + 0.5 - dy * 0.5 + oy;

    let x2 = x1;
    let y2 = y1;
    let terminated = false;
    let impactPoint: { x: number; y: number } | undefined;
    let impactCell: { row: number; col: number } | undefined;
    const cellsHit: Array<{ row: number; col: number }> = [];

    let r = start.r;
    let c = start.c;
    let lastR = start.r;
    let lastC = start.c;

    while (r >= 0 && r < size && c >= 0 && c < size) {
      const key = cellKey(r, c);
      const entry = clueSet.has(key) ? undefined : placements[key];
      if (cellBlocksBeam(entry, p.color, dx, dy)) {
        x2 = c + 0.5 - dx * 0.5 + ox;
        y2 = r + 0.5 - dy * 0.5 + oy;
        terminated = true;
        impactPoint = { x: x2, y: y2 };
        impactCell = { row: r, col: c };
        break;
      }
      cellMasks[r][c] = (cellMasks[r][c] | p.color) as ColorMask;
      cellsHit.push({ row: r, col: c });
      lastR = r;
      lastC = c;
      r += dy;
      c += dx;
    }

    if (!terminated) {
      x2 = lastC + 0.5 + dx * 0.5 + ox;
      y2 = lastR + 0.5 + dy * 0.5 + oy;
    }

    beams.push({
      projectorId: p.id,
      edge: p.edge,
      index: p.index,
      color: p.color,
      dx,
      dy,
      x1,
      y1,
      x2,
      y2,
      laneOffset,
      terminated,
      impactPoint,
      impactCell,
      cellsHit,
    });
  }

  const clueStatus = clues.map((clue) => {
    const current = cellMasks[clue.row][clue.col];
    return {
      row: clue.row,
      col: clue.col,
      target: clue.target,
      current,
      satisfied: current === clue.target,
    };
  });

  const allCluesSatisfied = clueStatus.every((c) => c.satisfied);

  const inventoryWithinBudget = PLACEABLE_PIECES.every(
    (piece) => inventoryUsed[piece] <= getInventoryCount(inventory, piece),
  );

  const inventoryExact = PLACEABLE_PIECES.every(
    (piece) => inventoryUsed[piece] === getInventoryCount(inventory, piece),
  );

  return {
    cellMasks,
    beams,
    clueStatus,
    allCluesSatisfied,
    inventoryUsed,
    inventoryWithinBudget,
    inventoryExact,
    isSolved: allCluesSatisfied && inventoryWithinBudget,
  };
}
