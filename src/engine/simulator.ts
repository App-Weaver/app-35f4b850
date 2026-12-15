import {
  type BeamSegment,
  type ColorMask,
  type Inventory,
  type PlacementMap,
  type PuzzleSpec,
  type SimulationResult,
  cellKey,
  emptyInventory,
  isPlaceablePiece,
  pieceBlocksColor,
} from "./types";

const OPPOSED_LANE_OFFSET = 0.13;

export function simulateBoard(
  spec: PuzzleSpec,
  placements: PlacementMap,
): SimulationResult {
  const { size, projectors, clues, inventory } = spec;

  const cellMasks: ColorMask[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => 0 as ColorMask),
  );

  // Detect opposing projectors on the same row or column for parallel lane offsetting
  const hasLeft = new Set<number>();
  const hasRight = new Set<number>();
  const hasTop = new Set<number>();
  const hasBottom = new Set<number>();

  for (const p of projectors) {
    if (p.edge === "left") hasLeft.add(p.index);
    else if (p.edge === "right") hasRight.add(p.index);
    else if (p.edge === "top") hasTop.add(p.index);
    else if (p.edge === "bottom") hasBottom.add(p.index);
  }

  const clueSet = new Set(clues.map((c) => cellKey(c.row, c.col)));

  // Count inventory used (ignore any accidental placement on clue tiles)
  const inventoryUsed: Inventory = emptyInventory();
  for (const [key, piece] of Object.entries(placements)) {
    if (clueSet.has(key)) continue;
    if (isPlaceablePiece(piece)) {
      inventoryUsed[piece] += 1;
    }
  }

  const beams: BeamSegment[] = [];

  for (const p of projectors) {
    let laneOffset = 0;
    if (p.edge === "left" && hasRight.has(p.index)) laneOffset = -OPPOSED_LANE_OFFSET;
    else if (p.edge === "right" && hasLeft.has(p.index)) laneOffset = OPPOSED_LANE_OFFSET;
    else if (p.edge === "top" && hasBottom.has(p.index)) laneOffset = -OPPOSED_LANE_OFFSET;
    else if (p.edge === "bottom" && hasTop.has(p.index)) laneOffset = OPPOSED_LANE_OFFSET;

    let x1 = 0;
    let y1 = 0;
    let x2 = 0;
    let y2 = 0;
    let terminated = false;
    let impactPoint: { x: number; y: number } | undefined;
    let impactCell: { row: number; col: number } | undefined;
    const cellsHit: Array<{ row: number; col: number }> = [];

    if (p.edge === "left") {
      const r = p.index;
      x1 = 0;
      y1 = r + 0.5 + laneOffset;
      x2 = size;
      y2 = y1;
      for (let c = 0; c < size; c++) {
        const key = cellKey(r, c);
        const piece = clueSet.has(key) ? "empty" : placements[key];
        if (pieceBlocksColor(piece, p.color)) {
          x2 = c;
          terminated = true;
          impactPoint = { x: c, y: y1 };
          impactCell = { row: r, col: c };
          break;
        }
        cellMasks[r][c] = (cellMasks[r][c] | p.color) as ColorMask;
        cellsHit.push({ row: r, col: c });
      }
    } else if (p.edge === "right") {
      const r = p.index;
      x1 = size;
      y1 = r + 0.5 + laneOffset;
      x2 = 0;
      y2 = y1;
      for (let c = size - 1; c >= 0; c--) {
        const key = cellKey(r, c);
        const piece = clueSet.has(key) ? "empty" : placements[key];
        if (pieceBlocksColor(piece, p.color)) {
          x2 = c + 1;
          terminated = true;
          impactPoint = { x: c + 1, y: y1 };
          impactCell = { row: r, col: c };
          break;
        }
        cellMasks[r][c] = (cellMasks[r][c] | p.color) as ColorMask;
        cellsHit.push({ row: r, col: c });
      }
    } else if (p.edge === "top") {
      const c = p.index;
      x1 = c + 0.5 + laneOffset;
      y1 = 0;
      x2 = x1;
      y2 = size;
      for (let r = 0; r < size; r++) {
        const key = cellKey(r, c);
        const piece = clueSet.has(key) ? "empty" : placements[key];
        if (pieceBlocksColor(piece, p.color)) {
          y2 = r;
          terminated = true;
          impactPoint = { x: x1, y: r };
          impactCell = { row: r, col: c };
          break;
        }
        cellMasks[r][c] = (cellMasks[r][c] | p.color) as ColorMask;
        cellsHit.push({ row: r, col: c });
      }
    } else {
      // bottom
      const c = p.index;
      x1 = c + 0.5 + laneOffset;
      y1 = size;
      x2 = x1;
      y2 = 0;
      for (let r = size - 1; r >= 0; r--) {
        const key = cellKey(r, c);
        const piece = clueSet.has(key) ? "empty" : placements[key];
        if (pieceBlocksColor(piece, p.color)) {
          y2 = r + 1;
          terminated = true;
          impactPoint = { x: x1, y: r + 1 };
          impactCell = { row: r, col: c };
          break;
        }
        cellMasks[r][c] = (cellMasks[r][c] | p.color) as ColorMask;
        cellsHit.push({ row: r, col: c });
      }
    }

    beams.push({
      projectorId: p.id,
      edge: p.edge,
      index: p.index,
      color: p.color,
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

  const inventoryWithinBudget =
    inventoryUsed.blocker <= inventory.blocker &&
    inventoryUsed.filter_c <= inventory.filter_c &&
    inventoryUsed.filter_m <= inventory.filter_m &&
    inventoryUsed.filter_y <= inventory.filter_y;

  const inventoryExact =
    inventoryUsed.blocker === inventory.blocker &&
    inventoryUsed.filter_c === inventory.filter_c &&
    inventoryUsed.filter_m === inventory.filter_m &&
    inventoryUsed.filter_y === inventory.filter_y;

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
