"use client";

import React, { useRef, useState } from "react";
import { CrystalGem } from "./CrystalGem";
import {
  COLOR_INFO,
  PIECE_LABELS,
  type BeamSegment,
  type CellEntry,
  type ColorMask,
  type PlaceablePiece,
  type PlacementMap,
  type Projector,
  type PuzzleSpec,
  type SimulationResult,
  type SmartHint,
  cellKey,
  getCellPlaceables,
  getProjectorVector,
} from "@/engine/types";

export interface BurstParticle {
  id: number;
  row: number;
  col: number;
  color: string;
}

interface OpticalBoardProps {
  spec: PuzzleSpec;
  placements: PlacementMap;
  simulation: SimulationResult;
  symbolsMode: boolean;
  selectedClue: { row: number; col: number } | null;
  focusedProjectorId: string | null;
  activeHint: SmartHint | null;
  shakeKey: number;
  recentBurst: BurstParticle | null;
  beaconCell: { row: number; col: number } | null;
  beaconLabel?: string;
  onTileTap: (row: number, col: number) => void;
  onTileSafeToggle: (row: number, col: number) => void;
  onClueTap: (row: number, col: number) => void;
  onProjectorTap: (projectorId: string) => void;
}

function ColorJewel({
  mask,
  satisfied,
  symbolsMode,
  size,
}: {
  mask: ColorMask;
  satisfied: boolean;
  symbolsMode: boolean;
  size: 4 | 5 | 6;
}) {
  const sizePx = size === 6 ? 28 : size === 5 ? 34 : 40;
  return (
    <CrystalGem
      mask={mask}
      lit={satisfied}
      sizePx={sizePx}
      symbolsMode={symbolsMode}
      showCheck
    />
  );
}

function SinglePieceGlyph({
  piece,
  symbolsMode,
  compact,
}: {
  piece: PlaceablePiece;
  symbolsMode: boolean;
  compact?: boolean;
}) {
  if (piece === "blocker") {
    return (
      <div className="animate-piece-pop relative flex h-[76%] w-[76%] items-center justify-center rounded-lg border border-slate-400/50 bg-gradient-to-br from-slate-600 via-slate-800 to-slate-950 shadow-[0_4px_12px_rgba(0,0,0,0.7),inset_0_1px_1px_rgba(255,255,255,0.28)]">
        <div className="h-[46%] w-[46%] rounded-[4px] border border-slate-500/40 bg-slate-900/90 shadow-inner" />
        <span className="pointer-events-none absolute inset-x-1.5 top-1 h-[1.5px] rounded-full bg-white/25" />
      </div>
    );
  }

  if (piece === "slit_h" || piece === "slit_v" || piece === "slit_diag") {
    const info = PIECE_LABELS[piece];
    return (
      <div
        className="animate-piece-pop relative flex h-[78%] w-[78%] items-center justify-center rounded-lg border-2 bg-slate-950/80 shadow-lg"
        style={{
          borderColor: info.colorHex,
          boxShadow: `0 0 10px ${info.colorHex}66, inset 0 0 8px ${info.colorHex}33`,
        }}
      >
        <span
          className={`font-black leading-none select-none ${compact ? "text-xs" : "text-sm"}`}
          style={{ color: info.colorHex }}
        >
          {info.symbol}
        </span>
      </div>
    );
  }

  const colorMask =
    piece === "filter_c" ? 1 : piece === "filter_m" ? 2 : piece === "filter_y" ? 4 : 8;
  const info = COLOR_INFO[colorMask];
  return (
    <div
      className="animate-piece-pop relative flex h-[78%] w-[78%] items-center justify-center rounded-lg border-2 bg-slate-950/75 shadow-lg backdrop-blur-[1px]"
      style={{
        borderColor: info.hex,
        boxShadow: `0 0 12px ${info.glow}, inset 0 0 10px ${info.glow}`,
      }}
    >
      {/* Cross optical pass slit */}
      <div
        className="pointer-events-none absolute inset-x-1.5 h-[2.5px] rounded-full opacity-75"
        style={{ backgroundColor: info.hex }}
      />
      <div
        className="pointer-events-none absolute inset-y-1.5 w-[2.5px] rounded-full opacity-75"
        style={{ backgroundColor: info.hex }}
      />
      <span
        className={`relative z-10 flex items-center justify-center rounded-full bg-slate-950/90 font-black ${
          compact ? "h-4 w-4 text-[9px]" : "h-5 w-5 text-[11px]"
        }`}
        style={{ color: info.hex }}
      >
        {symbolsMode ? info.symbol : colorMask === 8 ? "V" : info.name[0]}
      </span>
    </div>
  );
}

function PieceVisual({
  entry,
  symbolsMode,
  compact,
}: {
  entry: CellEntry | undefined;
  symbolsMode: boolean;
  compact?: boolean;
}) {
  if (!entry || entry === "empty") return null;

  if (entry === "safe") {
    return (
      <span
        aria-label="Safe empty mark"
        className="flex h-3 w-3 items-center justify-center rounded-full border border-slate-400/60 bg-slate-300/20 text-xs font-bold text-slate-300"
      >
        ·
      </span>
    );
  }

  const placeables = getCellPlaceables(entry);
  if (placeables.length === 0) return null;

  if (placeables.length === 1) {
    return (
      <SinglePieceGlyph
        piece={placeables[0]}
        symbolsMode={symbolsMode}
        compact={compact}
      />
    );
  }

  // Stacked 2-item Dual-Pass Gate visual
  const first = PIECE_LABELS[placeables[0]];
  const second = PIECE_LABELS[placeables[1]];

  return (
    <div
      className="animate-piece-pop relative flex h-[84%] w-[84%] items-center justify-center rounded-lg p-[2px] shadow-lg"
      style={{
        background: `linear-gradient(135deg, ${first.colorHex} 0%, ${second.colorHex} 100%)`,
        boxShadow: `0 0 14px ${first.colorHex}66, 0 0 14px ${second.colorHex}66`,
      }}
    >
      <div className="flex h-full w-full items-center justify-center gap-0.5 rounded-[6px] bg-slate-950/90 px-0.5">
        <span
          className="text-[10px] font-black leading-none"
          style={{ color: first.colorHex }}
        >
          {first.symbol}
        </span>
        <span className="text-[8px] font-bold text-slate-500">+</span>
        <span
          className="text-[10px] font-black leading-none"
          style={{ color: second.colorHex }}
        >
          {second.symbol}
        </span>
      </div>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-1.5 -right-1.5 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-violet-400 px-0.5 text-[8px] font-black text-slate-950 shadow"
      >
        ×{placeables.length}
      </span>
    </div>
  );
}

function ProjectorButton({
  projector,
  focused,
  dimmed,
  symbolsMode,
  compact,
  onTap,
}: {
  projector: Projector;
  focused: boolean;
  dimmed: boolean;
  symbolsMode: boolean;
  compact?: boolean;
  onTap: () => void;
}) {
  const info = COLOR_INFO[projector.color];
  const { dx, dy } = getProjectorVector(projector);
  const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  const svgSize = compact ? 30 : 36;

  return (
    <button
      type="button"
      data-testid={`projector-${projector.id}`}
      onClick={onTap}
      aria-label={`${info.name} projector on ${projector.edge} ${projector.index + 1}`}
      aria-pressed={focused}
      className={`group relative flex h-full w-full items-center justify-center rounded-lg transition-all duration-150 active:scale-90 ${
        compact ? "min-h-[28px] min-w-[28px]" : "min-h-[34px] min-w-[34px]"
      } ${focused ? "scale-110" : "hover:scale-105"}`}
      style={{
        opacity: dimmed ? 0.3 : 1,
      }}
    >
      {/* Realistic metallic optical projector housing rotated toward the board */}
      <svg
        viewBox="0 0 40 40"
        width={svgSize}
        height={svgSize}
        className="overflow-visible"
        aria-hidden="true"
        style={{
          filter: focused
            ? `drop-shadow(0 0 8px ${info.hex})`
            : `drop-shadow(0 2px 4px rgba(0,0,0,0.85))`,
        }}
      >
        <defs>
          <linearGradient id={`proj-body-${projector.id}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#64748B" />
            <stop offset="35%" stopColor="#334155" />
            <stop offset="75%" stopColor="#1E293B" />
            <stop offset="100%" stopColor="#0F172A" />
          </linearGradient>
          <linearGradient id={`proj-cone-${projector.id}`} x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stopColor={info.hex} stopOpacity="0.65" />
            <stop offset="100%" stopColor={info.hex} stopOpacity="0" />
          </linearGradient>
        </defs>

        <g transform={`rotate(${angleDeg} 20 20)`}>
          {/* Subtle light cone spilling from front lens */}
          <polygon
            points="31,12 42,5 42,35 31,28"
            fill={`url(#proj-cone-${projector.id})`}
          />

          {/* Rear power cap */}
          <rect
            x="4"
            y="14"
            width="4"
            height="12"
            rx="1.5"
            fill="#1E293B"
            stroke="#475569"
            strokeWidth="0.9"
          />

          {/* Main cylindrical projector chassis */}
          <rect
            x="7"
            y="10"
            width="17"
            height="20"
            rx="3"
            fill={`url(#proj-body-${projector.id})`}
            stroke={focused ? "#FFFFFF" : "#64748B"}
            strokeWidth={focused ? 1.5 : 1}
          />

          {/* Cooling fins */}
          <line x1="11" y1="12" x2="11" y2="28" stroke="#0F172A" strokeWidth="1.4" />
          <line x1="14.5" y1="12" x2="14.5" y2="28" stroke="#0F172A" strokeWidth="1.4" />
          <line x1="18" y1="12" x2="18" y2="28" stroke="#0F172A" strokeWidth="1.4" />

          {/* Status color band */}
          <rect
            x="20.5"
            y="12"
            width="2.5"
            height="16"
            rx="0.8"
            fill={info.hex}
            opacity="0.92"
          />

          {/* Flared optical lens hood */}
          <polygon
            points="24,11 32,7.5 32,32.5 24,29"
            fill={`url(#proj-body-${projector.id})`}
            stroke={focused ? "#FFFFFF" : "#94A3B8"}
            strokeWidth="1"
            strokeLinejoin="round"
          />

          {/* Glowing convex glass condenser lens */}
          <ellipse
            cx="32"
            cy="20"
            rx="3.2"
            ry="10.5"
            fill={info.hex}
            stroke="#FFFFFF"
            strokeOpacity="0.8"
            strokeWidth="0.9"
          />

          {/* Bright white filament specular highlight inside lens */}
          <ellipse
            cx="32.2"
            cy="17"
            rx="1.3"
            ry="4.2"
            fill="#FFFFFF"
            opacity="0.85"
          />
        </g>
      </svg>

      {symbolsMode && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute z-10 rounded-full bg-slate-950/85 px-1 text-[9px] font-black leading-tight shadow"
          style={{ color: info.hex }}
        >
          {info.symbol}
        </span>
      )}
    </button>
  );
}

function BeamSvgOverlay({
  size,
  beams,
  focusedProjectorId,
}: {
  size: number;
  beams: BeamSegment[];
  focusedProjectorId: string | null;
}) {
  const vb = size * 100;

  return (
    <svg
      viewBox={`0 0 ${vb} ${vb}`}
      className="pointer-events-none absolute inset-0 z-10 h-full w-full overflow-visible mix-blend-screen"
      aria-hidden="true"
    >
      <defs>
        <filter id="beam-volumetric-blur" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
        <filter id="beam-soft-blur" x="-25%" y="-25%" width="150%" height="150%">
          <feGaussianBlur stdDeviation="2.5" />
        </filter>
        {beams.map((beam) => {
          const info = COLOR_INFO[beam.color];
          const x1 = beam.x1 * 100;
          const y1 = beam.y1 * 100;
          const rawX2 = beam.x2 * 100;
          const rawY2 = beam.y2 * 100;
          const { dx, dy } = getProjectorVector({
            id: beam.projectorId,
            edge: beam.edge,
            index: beam.index,
            color: beam.color,
          });
          const mag = Math.hypot(dx, dy) || 1;
          const ux = dx / mag;
          const uy = dy / mag;
          const isDiag = dx !== 0 && dy !== 0;
          const lead = isDiag ? 34 : 22;
          const startX = x1 - ux * lead;
          const startY = y1 - uy * lead;
          const endX = beam.terminated ? rawX2 + ux * 12 : rawX2;
          const endY = beam.terminated ? rawY2 + uy * 12 : rawY2;
          return (
            <linearGradient
              key={`grad-${beam.projectorId}`}
              id={`vol-beam-${beam.projectorId}`}
              gradientUnits="userSpaceOnUse"
              x1={startX}
              y1={startY}
              x2={endX}
              y2={endY}
            >
              <stop offset="0%" stopColor={info.hex} stopOpacity="0.92" />
              <stop offset="18%" stopColor={info.hex} stopOpacity="0.72" />
              <stop offset="85%" stopColor={info.hex} stopOpacity="0.58" />
              <stop
                offset="100%"
                stopColor={info.hex}
                stopOpacity={beam.terminated ? "0.85" : "0.45"}
              />
            </linearGradient>
          );
        })}
      </defs>

      {/* Realistic Volumetric Spotlight Shafts */}
      {beams.map((beam) => {
        const info = COLOR_INFO[beam.color];
        const x1 = beam.x1 * 100;
        const y1 = beam.y1 * 100;
        const rawX2 = beam.x2 * 100;
        const rawY2 = beam.y2 * 100;
        const { dx, dy } = getProjectorVector({
          id: beam.projectorId,
          edge: beam.edge,
          index: beam.index,
          color: beam.color,
        });
        const mag = Math.hypot(dx, dy) || 1;
        const ux = dx / mag;
        const uy = dy / mag;
        const isDiagonal = dx !== 0 && dy !== 0;
        // Start beam outside the grid directly at the projector's front condenser lens
        const projectorLead = isDiagonal ? 34 : 22;
        const startX = x1 - ux * projectorLead;
        const startY = y1 - uy * projectorLead;
        // Extend beam tip to the physical near face of a blocking piece (12 units inside cell)
        const endX = beam.terminated ? rawX2 + ux * 12 : rawX2;
        const endY = beam.terminated ? rawY2 + uy * 12 : rawY2;
        const len = Math.hypot(endX - startX, endY - startY);
        const angle = (Math.atan2(uy, ux) * 180) / Math.PI;
        const isDimmed =
          focusedProjectorId !== null && focusedProjectorId !== beam.projectorId;
        const groupOpacity = isDimmed ? 0.1 : 1;

        // Uniform-width collimated beam shaft (slightly sleeker for diagonal beams so opposite-corner lanes stay clearly separated)
        const halfW = isDiagonal ? 11.5 : 15;
        const coreHalfW = isDiagonal ? 4.8 : 6.5;

        return (
          <g
            key={beam.projectorId}
            data-beam-terminated={beam.terminated ? "true" : "false"}
            style={{ opacity: groupOpacity, transition: "opacity 180ms ease-out" }}
          >
            {len > 1 && (
              <g transform={`translate(${startX}, ${startY}) rotate(${angle})`}>
                {/* Layer 1: Vivid colored atmospheric scatter glow */}
                <rect
                  x={0}
                  y={-(halfW + 6)}
                  width={len}
                  height={(halfW + 6) * 2}
                  fill={info.hex}
                  fillOpacity={0.28}
                  filter="url(#beam-volumetric-blur)"
                />

                {/* Layer 2: Bright uniform collimated colored light shaft */}
                <rect
                  x={0}
                  y={-halfW}
                  width={len}
                  height={halfW * 2}
                  fill={info.hex}
                  fillOpacity={0.44}
                  filter="url(#beam-soft-blur)"
                />

                {/* Layer 3: Crisp luminous inner core */}
                <rect
                  x={0}
                  y={-coreHalfW}
                  width={len}
                  height={coreHalfW * 2}
                  fill="#FFFFFF"
                  fillOpacity={0.22}
                  filter="url(#beam-soft-blur)"
                />

                {/* Layer 4: Vivid colored centerline & drifting photon stream */}
                <line
                  x1={0}
                  y1={0}
                  x2={len}
                  y2={0}
                  stroke={`url(#vol-beam-${beam.projectorId})`}
                  strokeWidth={isDiagonal ? 6.5 : 8.5}
                  strokeOpacity={0.72}
                  strokeLinecap="butt"
                />
                <line
                  x1={0}
                  y1={0}
                  x2={len}
                  y2={0}
                  stroke="#FFFFFF"
                  strokeWidth={2}
                  strokeOpacity={0.42}
                  strokeDasharray="14 28"
                  strokeLinecap="round"
                  className="beam-pulse-line"
                />
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}

function BeamImpactOverlay({
  size,
  beams,
  focusedProjectorId,
}: {
  size: number;
  beams: BeamSegment[];
  focusedProjectorId: string | null;
}) {
  const vb = size * 100;

  return (
    <svg
      viewBox={`0 0 ${vb} ${vb}`}
      className="pointer-events-none absolute inset-0 z-30 h-full w-full overflow-hidden"
      aria-hidden="true"
    >
      <defs>
        <filter id="impact-glow-blur" x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
        <filter id="shadow-cast-blur" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
      </defs>

      {beams.map((beam) => {
        if (!beam.terminated || !beam.impactPoint) return null;
        const info = COLOR_INFO[beam.color];
        const { dx, dy } = getProjectorVector({
          id: beam.projectorId,
          edge: beam.edge,
          index: beam.index,
          color: beam.color,
        });
        const mag = Math.hypot(dx, dy) || 1;
        const ux = dx / mag;
        const uy = dy / mag;
        const angle = (Math.atan2(uy, ux) * 180) / Math.PI;
        const isDimmed =
          focusedProjectorId !== null && focusedProjectorId !== beam.projectorId;
        const groupOpacity = isDimmed ? 0.12 : 1;

        // Exact front face of the blocking item (12 units inside the hit cell)
        const faceX = beam.impactPoint.x * 100 + ux * 12;
        const faceY = beam.impactPoint.y * 100 + uy * 12;

        return (
          <g
            key={`impact-${beam.projectorId}`}
            data-testid={`beam-impact-${beam.projectorId}`}
            transform={`translate(${faceX}, ${faceY}) rotate(${angle})`}
            style={{ opacity: groupOpacity, transition: "opacity 180ms ease-out" }}
          >
            {/* Subtle dark occlusion shadow behind the block on the far side */}
            <polygon
              points="76,-30 165,-38 165,38 76,30"
              fill="#020617"
              fillOpacity={0.34}
              filter="url(#shadow-cast-blur)"
            />

            {/* Backscatter light bloom bouncing off the lit front face of the block */}
            <ellipse
              cx={-8}
              cy={0}
              rx={14}
              ry={30}
              fill={info.hex}
              fillOpacity={0.55}
              filter="url(#impact-glow-blur)"
              className="animate-flare"
            />

            {/* Vivid colored rim illumination hugging the block's struck face */}
            <line
              x1={0}
              y1={-33}
              x2={0}
              y2={33}
              stroke={info.hex}
              strokeWidth={7}
              strokeOpacity={0.92}
              strokeLinecap="round"
              filter="url(#impact-glow-blur)"
            />

            {/* Crisp specular white highlight line right where the beam stops on the block */}
            <line
              x1={0}
              y1={-30}
              x2={0}
              y2={30}
              stroke="#FFFFFF"
              strokeWidth={3.2}
              strokeOpacity={0.96}
              strokeLinecap="round"
            />
          </g>
        );
      })}
    </svg>
  );
}

const PARTICLE_VECTORS = [
  { tx: "-22px", ty: "-18px" },
  { tx: "22px", ty: "-16px" },
  { tx: "-20px", ty: "20px" },
  { tx: "20px", ty: "18px" },
  { tx: "0px", ty: "-26px" },
  { tx: "26px", ty: "0px" },
];

function countBits(mask: number): number {
  let n = mask;
  let c = 0;
  while (n > 0) {
    c += n & 1;
    n >>= 1;
  }
  return c;
}

function getCellLightStyle(
  mask: ColorMask,
  dimmed: boolean,
): React.CSSProperties | undefined {
  if (mask === 0) return undefined;
  const info = COLOR_INFO[mask];
  const multi = countBits(mask) >= 2;
  const alphaScale = dimmed ? 0.25 : 1;

  if (mask === 15) {
    return {
      background: `radial-gradient(circle at 50% 50%, rgba(255,255,255,${0.38 * alphaScale}) 0%, rgba(168,85,247,${0.34 * alphaScale}) 48%, rgba(0,229,255,${0.22 * alphaScale}) 100%)`,
      boxShadow: dimmed
        ? undefined
        : "inset 0 0 22px rgba(255,255,255,0.45), inset 0 0 10px rgba(168,85,247,0.55)",
    };
  }

  if (mask === 7) {
    return {
      background: `radial-gradient(circle at 50% 50%, rgba(248,250,252,${0.32 * alphaScale}) 0%, rgba(51,65,85,${0.48 * alphaScale}) 52%, rgba(15,23,42,${0.65 * alphaScale}) 100%)`,
      boxShadow: dimmed
        ? undefined
        : "inset 0 0 18px rgba(248,250,252,0.38), inset 0 0 6px rgba(248,250,252,0.28)",
    };
  }

  const centerHexAlpha = multi
    ? dimmed
      ? "14"
      : "38"
    : dimmed
      ? "0E"
      : "24";
  const midHexAlpha = multi
    ? dimmed
      ? "0A"
      : "20"
    : dimmed
      ? "08"
      : "14";
  const edgeHexAlpha = multi
    ? dimmed
      ? "04"
      : "0E"
    : dimmed
      ? "03"
      : "08";

  return {
    background: `radial-gradient(circle at 50% 50%, ${info.hex}${centerHexAlpha} 0%, ${info.hex}${midHexAlpha} 54%, ${info.hex}${edgeHexAlpha} 100%)`,
    boxShadow: dimmed
      ? undefined
      : multi
        ? `inset 0 0 14px ${info.glow}`
        : undefined,
  };
}

export function OpticalBoard({
  spec,
  placements,
  simulation,
  symbolsMode,
  selectedClue,
  focusedProjectorId,
  activeHint,
  shakeKey,
  recentBurst,
  beaconCell,
  beaconLabel,
  onTileTap,
  onTileSafeToggle,
  onClueTap,
  onProjectorTap,
}: OpticalBoardProps) {
  const { size, projectors } = spec;
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressTriggered = useRef(false);
  const [pressedKey, setPressedKey] = useState<string | null>(null);

  const clueMap = new Map(
    simulation.clueStatus.map((cs) => [cellKey(cs.row, cs.col), cs]),
  );

  const projectorBySlot = new Map<string, Projector>();
  for (const p of projectors) {
    projectorBySlot.set(`${p.edge}-${p.index}`, p);
  }

  const hintCellSet = new Set(
    (activeHint?.highlightCells ?? []).map((c) => cellKey(c.row, c.col)),
  );

  const startLongPress = (row: number, col: number) => {
    longPressTriggered.current = false;
    setPressedKey(cellKey(row, col));
    longPressTimer.current = setTimeout(() => {
      longPressTriggered.current = true;
      onTileSafeToggle(row, col);
      setPressedKey(null);
    }, 430);
  };

  const cancelLongPress = () => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
    setPressedKey(null);
  };

  // Track size: compact outer emitter track + square interior board
  const edgeTrackNum = size === 6 ? 30 : 36;
  const edgeTrackPx = `${edgeTrackNum}px`;
  const trackCols = `${edgeTrackPx} repeat(${size}, minmax(0, 1fr)) ${edgeTrackPx}`;
  const trackRows = `${edgeTrackPx} repeat(${size}, minmax(0, 1fr)) ${edgeTrackPx}`;
  const isCompact = size === 6;
  const tlProj = projectorBySlot.get("tl-0");
  const trProj = projectorBySlot.get("tr-0");
  const blProj = projectorBySlot.get("bl-0");
  const brProj = projectorBySlot.get("br-0");

  const beamByProjectorId = new Map<string, BeamSegment>();
  for (const b of simulation.beams) {
    beamByProjectorId.set(b.projectorId, b);
  }

  // Exact 1-cell width in CSS based on board container width minus 2 edge tracks and 2 outer gaps (4px each)
  const cellUnitExpr = `(100cqw - ${edgeTrackNum * 2 + 8}px) / ${size}`;
  const getProjectorOffsetStyle = (
    p: Projector | undefined,
    baseX: number,
    baseY: number,
  ): React.CSSProperties | undefined => {
    if (!p) return undefined;
    const beam = beamByProjectorId.get(p.id);
    if (!beam) return undefined;
    const ox = beam.x1 - baseX;
    const oy = beam.y1 - baseY;
    if (Math.abs(ox) < 1e-4 && Math.abs(oy) < 1e-4) return undefined;
    return {
      transform: `translate(calc(${ox} * ${cellUnitExpr}), calc(${oy} * ${cellUnitExpr}))`,
    };
  };

  return (
    <div
      key={shakeKey > 0 ? `shake-${shakeKey}` : "board-steady"}
      className={`relative mx-auto aspect-square w-full max-w-[min(92vw,420px)] max-h-full select-none ${
        shakeKey > 0 ? "animate-micro-shake" : ""
      }`}
    >
      {/* Outer layout grid: Top track, Middle (Left track + Interior Board + Right track), Bottom track */}
      <div
        className="grid h-full w-full gap-1"
        style={{
          containerType: "inline-size",
          gridTemplateColumns: trackCols,
          gridTemplateRows: trackRows,
        }}
      >
        {/* Top-left corner (supports diagonal TL projector aligned to its offset beam) */}
        <div
          className="relative z-20 flex items-center justify-center"
          style={getProjectorOffsetStyle(tlProj, 0, 0)}
        >
          {tlProj ? (
            <ProjectorButton
              projector={tlProj}
              focused={focusedProjectorId === tlProj.id}
              dimmed={focusedProjectorId !== null && focusedProjectorId !== tlProj.id}
              symbolsMode={symbolsMode}
              compact={isCompact}
              onTap={() => onProjectorTap(tlProj.id)}
            />
          ) : (
            <div aria-hidden="true" />
          )}
        </div>

        {/* Top emitter track */}
        {Array.from({ length: size }, (_, c) => {
          const p = projectorBySlot.get(`top-${c}`);
          return (
            <div
              key={`top-${c}`}
              className="relative z-20 flex items-center justify-center"
              style={getProjectorOffsetStyle(p, c + 0.5, 0)}
            >
              {p ? (
                <ProjectorButton
                  projector={p}
                  focused={focusedProjectorId === p.id}
                  dimmed={focusedProjectorId !== null && focusedProjectorId !== p.id}
                  symbolsMode={symbolsMode}
                  compact={isCompact}
                  onTap={() => onProjectorTap(p.id)}
                />
              ) : (
                <div className="h-1.5 w-4 rounded-full bg-slate-800/70" />
              )}
            </div>
          );
        })}

        {/* Top-right corner (supports diagonal TR projector aligned to its offset beam) */}
        <div
          className="relative z-20 flex items-center justify-center"
          style={getProjectorOffsetStyle(trProj, size, 0)}
        >
          {trProj ? (
            <ProjectorButton
              projector={trProj}
              focused={focusedProjectorId === trProj.id}
              dimmed={focusedProjectorId !== null && focusedProjectorId !== trProj.id}
              symbolsMode={symbolsMode}
              compact={isCompact}
              onTap={() => onProjectorTap(trProj.id)}
            />
          ) : (
            <div aria-hidden="true" />
          )}
        </div>

        {/* Left emitter track */}
        {Array.from({ length: size }, (_, r) => {
          const p = projectorBySlot.get(`left-${r}`);
          return (
            <div
              key={`left-${r}`}
              className="relative z-20 flex items-center justify-center"
              style={{
                gridColumn: 1,
                gridRow: r + 2,
                ...getProjectorOffsetStyle(p, 0, r + 0.5),
              }}
            >
              {p ? (
                <ProjectorButton
                  projector={p}
                  focused={focusedProjectorId === p.id}
                  dimmed={focusedProjectorId !== null && focusedProjectorId !== p.id}
                  symbolsMode={symbolsMode}
                  compact={isCompact}
                  onTap={() => onProjectorTap(p.id)}
                />
              ) : (
                <div className="h-4 w-1.5 rounded-full bg-slate-800/70" />
              )}
            </div>
          );
        })}

        {/* Interior Optical Board (overflow-visible so beams emerge directly from projector lenses) */}
        <div
          className="relative rounded-xl border border-slate-700/80 bg-[#070B14] shadow-[0_0_40px_rgba(0,0,0,0.8),inset_0_0_24px_rgba(0,0,0,0.75)]"
          style={{
            gridColumn: `2 / span ${size}`,
            gridRow: `2 / span ${size}`,
          }}
        >
          {/* Soft volumetric projector spotlight shafts emerging from projector lenses */}
          <BeamSvgOverlay
            size={size}
            beams={simulation.beams}
            focusedProjectorId={focusedProjectorId}
          />

          {/* Crisp front-face impact reflections & occlusion shadows rendered above hit blocks */}
          <BeamImpactOverlay
            size={size}
            beams={simulation.beams}
            focusedProjectorId={focusedProjectorId}
          />

          {/* Interactive Cell Grid */}
          <div
            className="relative z-20 grid h-full w-full overflow-hidden rounded-xl"
            style={{
              gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
            }}
          >
            {Array.from({ length: size }, (_, r) =>
              Array.from({ length: size }, (_, c) => {
                const key = cellKey(r, c);
                const clue = clueMap.get(key);
                const entry = placements[key];
                const cellMask = simulation.cellMasks[r]?.[c] ?? 0;
                const cellLightStyle = getCellLightStyle(
                  cellMask,
                  focusedProjectorId !== null,
                );
                const placeables = getCellPlaceables(entry);
                const pieceAttr =
                  entry === "safe"
                    ? "safe"
                    : placeables.length > 0
                      ? placeables.join("+")
                      : "empty";
                const isSelectedClue =
                  selectedClue?.row === r && selectedClue?.col === c;
                const isInspectorCrosshair =
                  selectedClue !== null &&
                  (selectedClue.row === r || selectedClue.col === c);
                const isHintCell = hintCellSet.has(key);
                const isHintClue =
                  activeHint?.highlightClue?.row === r &&
                  activeHint?.highlightClue?.col === c;
                const isBeacon =
                  beaconCell !== null &&
                  beaconCell.row === r &&
                  beaconCell.col === c &&
                  pieceAttr === "empty";
                const hasBurst =
                  recentBurst !== null &&
                  recentBurst.row === r &&
                  recentBurst.col === c;

                if (clue) {
                  return (
                    <button
                      key={key}
                      type="button"
                      data-testid={`clue-${r}-${c}`}
                      data-satisfied={clue.satisfied ? "true" : "false"}
                      data-lit-mask={cellMask}
                      onClick={() => onClueTap(r, c)}
                      aria-label={`Clue at row ${r + 1} col ${c + 1}, target ${COLOR_INFO[clue.target].name}, current ${COLOR_INFO[clue.current].name}`}
                      style={cellLightStyle}
                      className={`relative flex items-center justify-center border border-slate-800/75 transition-all duration-200 ${
                        isSelectedClue
                          ? "ring-2 ring-inset ring-cyan-300/90"
                          : isHintClue
                            ? "ring-2 ring-inset ring-amber-400/90"
                            : "hover:brightness-110"
                      }`}
                    >
                      <ColorJewel
                        mask={clue.target}
                        satisfied={clue.satisfied}
                        symbolsMode={symbolsMode}
                        size={size}
                      />
                    </button>
                  );
                }

                return (
                  <button
                    key={key}
                    type="button"
                    data-testid={`cell-${r}-${c}`}
                    data-piece={pieceAttr}
                    data-stack-count={placeables.length}
                    data-lit-mask={cellMask}
                    onClick={() => {
                      if (longPressTriggered.current) {
                        longPressTriggered.current = false;
                        return;
                      }
                      onTileTap(r, c);
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      onTileSafeToggle(r, c);
                    }}
                    onPointerDown={() => startLongPress(r, c)}
                    onPointerUp={cancelLongPress}
                    onPointerLeave={cancelLongPress}
                    onPointerCancel={cancelLongPress}
                    aria-label={`Tile row ${r + 1} col ${c + 1}, ${pieceAttr}`}
                    className={`relative flex items-center justify-center border border-slate-800/70 transition-all duration-200 ${
                      pressedKey === key ? "scale-95 brightness-125" : ""
                    } ${
                      isHintCell
                        ? "ring-2 ring-inset ring-amber-400/90"
                        : isInspectorCrosshair
                          ? "ring-1 ring-inset ring-cyan-300/30"
                          : "hover:brightness-110"
                    } ${isBeacon ? "animate-diegetic-beacon" : ""}`}
                  >
                    <PieceVisual
                      entry={entry}
                      symbolsMode={symbolsMode}
                      compact={isCompact}
                    />

                    {/* Diegetic tutorial/onboarding micro-badge */}
                    {isBeacon && beaconLabel && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none rounded-full bg-cyan-400/90 px-2 py-0.5 text-[10px] font-black tracking-wide text-slate-950 shadow-[0_0_12px_rgba(0,229,255,0.7)]"
                      >
                        {beaconLabel}
                      </span>
                    )}

                    {/* Directional particle burst on placement */}
                    {hasBurst && (
                      <span
                        key={recentBurst.id}
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible"
                      >
                        {PARTICLE_VECTORS.map((vec, i) => (
                          <span
                            key={i}
                            className="animate-particle absolute h-1.5 w-1.5 rounded-full"
                            style={
                              {
                                backgroundColor: recentBurst.color,
                                "--tx": vec.tx,
                                "--ty": vec.ty,
                              } as React.CSSProperties
                            }
                          />
                        ))}
                      </span>
                    )}
                  </button>
                );
              }),
            )}
          </div>
        </div>

        {/* Right emitter track */}
        {Array.from({ length: size }, (_, r) => {
          const p = projectorBySlot.get(`right-${r}`);
          return (
            <div
              key={`right-${r}`}
              className="relative z-20 flex items-center justify-center"
              style={{
                gridColumn: size + 2,
                gridRow: r + 2,
                ...getProjectorOffsetStyle(p, size, r + 0.5),
              }}
            >
              {p ? (
                <ProjectorButton
                  projector={p}
                  focused={focusedProjectorId === p.id}
                  dimmed={focusedProjectorId !== null && focusedProjectorId !== p.id}
                  symbolsMode={symbolsMode}
                  compact={isCompact}
                  onTap={() => onProjectorTap(p.id)}
                />
              ) : (
                <div className="h-4 w-1.5 rounded-full bg-slate-800/70" />
              )}
            </div>
          );
        })}

        {/* Bottom-left corner (supports diagonal BL projector aligned to its offset beam) */}
        <div
          className="relative z-20 flex items-center justify-center"
          style={{
            gridColumn: 1,
            gridRow: size + 2,
            ...getProjectorOffsetStyle(blProj, 0, size),
          }}
        >
          {blProj ? (
            <ProjectorButton
              projector={blProj}
              focused={focusedProjectorId === blProj.id}
              dimmed={focusedProjectorId !== null && focusedProjectorId !== blProj.id}
              symbolsMode={symbolsMode}
              compact={isCompact}
              onTap={() => onProjectorTap(blProj.id)}
            />
          ) : (
            <div aria-hidden="true" />
          )}
        </div>

        {/* Bottom emitter track */}
        {Array.from({ length: size }, (_, c) => {
          const p = projectorBySlot.get(`bottom-${c}`);
          return (
            <div
              key={`bottom-${c}`}
              className="relative z-20 flex items-center justify-center"
              style={{
                gridColumn: c + 2,
                gridRow: size + 2,
                ...getProjectorOffsetStyle(p, c + 0.5, size),
              }}
            >
              {p ? (
                <ProjectorButton
                  projector={p}
                  focused={focusedProjectorId === p.id}
                  dimmed={focusedProjectorId !== null && focusedProjectorId !== p.id}
                  symbolsMode={symbolsMode}
                  compact={isCompact}
                  onTap={() => onProjectorTap(p.id)}
                />
              ) : (
                <div className="h-1.5 w-4 rounded-full bg-slate-800/70" />
              )}
            </div>
          );
        })}

        {/* Bottom-right corner (supports diagonal BR projector aligned to its offset beam) */}
        <div
          className="relative z-20 flex items-center justify-center"
          style={{
            gridColumn: size + 2,
            gridRow: size + 2,
            ...getProjectorOffsetStyle(brProj, size, size),
          }}
        >
          {brProj ? (
            <ProjectorButton
              projector={brProj}
              focused={focusedProjectorId === brProj.id}
              dimmed={focusedProjectorId !== null && focusedProjectorId !== brProj.id}
              symbolsMode={symbolsMode}
              compact={isCompact}
              onTap={() => onProjectorTap(brProj.id)}
            />
          ) : (
            <div aria-hidden="true" />
          )}
        </div>
      </div>
    </div>
  );
}
