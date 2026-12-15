"use client";

import React, { useRef, useState } from "react";
import {
  COLOR_INFO,
  type BeamSegment,
  type ColorMask,
  type PieceType,
  type PlacementMap,
  type Projector,
  type PuzzleSpec,
  type SimulationResult,
  type SmartHint,
  cellKey,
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
  compact,
}: {
  mask: ColorMask;
  satisfied: boolean;
  symbolsMode: boolean;
  compact?: boolean;
}) {
  const info = COLOR_INFO[mask];
  const isObsidian = mask === 7;
  const isShadow = mask === 0;
  const sizeClass = compact ? "h-7 w-7 text-[10px]" : "h-8 w-8 sm:h-9 sm:w-9 text-[11px]";

  return (
    <div className="relative flex items-center justify-center">
      {/* Satisfaction ring */}
      <div
        className={`relative flex items-center justify-center rounded-full font-bold transition-all duration-200 ${sizeClass} ${
          satisfied
            ? "ring-2 ring-emerald-400 ring-offset-2 ring-offset-[#0B0F1A] scale-105"
            : "ring-1 ring-white/20"
        }`}
        style={
          isObsidian
            ? {
                background:
                  "radial-gradient(circle at 32% 30%, #334155 0%, #0f172a 55%, #020617 100%)",
                boxShadow:
                  "0 0 0 2px #F8FAFC, 0 0 12px rgba(248, 250, 252, 0.6), inset 0 1px 4px rgba(255,255,255,0.45)",
              }
            : isShadow
              ? {
                  background:
                    "radial-gradient(circle at 50% 50%, #0f172a 0%, #020617 100%)",
                  boxShadow:
                    "inset 0 2px 6px rgba(0,0,0,0.9), 0 0 0 1.5px rgba(148,163,184,0.45)",
                }
              : {
                  background: `radial-gradient(circle at 32% 28%, #ffffffcc 0%, ${info.hex} 38%, ${info.hex}cc 100%)`,
                  boxShadow: `0 0 14px ${info.glow}, inset 0 1px 3px rgba(255,255,255,0.5)`,
                }
        }
      >
        {(symbolsMode || isShadow || isObsidian) && (
          <span
            className="leading-none tracking-tighter select-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]"
            style={{
              color:
                mask === 4 || mask === 1
                  ? "#020617"
                  : isShadow
                    ? "#94A3B8"
                    : "#FFFFFF",
              fontSize: info.symbol.length >= 3 ? "9px" : info.symbol.length === 2 ? "10px" : "12px",
            }}
          >
            {info.symbol}
          </span>
        )}
      </div>

      {/* Tiny checkmark badge when locked */}
      {satisfied && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-1 -right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-emerald-400 text-[9px] font-black text-slate-950 shadow"
        >
          ✓
        </span>
      )}
    </div>
  );
}

function PieceVisual({
  piece,
  symbolsMode,
}: {
  piece: PieceType;
  symbolsMode: boolean;
}) {
  if (piece === "safe") {
    return (
      <span
        aria-label="Safe empty mark"
        className="flex h-3 w-3 items-center justify-center rounded-full border border-slate-400/60 bg-slate-300/20 text-xs font-bold text-slate-300"
      >
        ·
      </span>
    );
  }

  if (piece === "blocker") {
    return (
      <div className="animate-piece-pop relative flex h-[76%] w-[76%] items-center justify-center rounded-lg border border-slate-400/50 bg-gradient-to-br from-slate-600 via-slate-800 to-slate-950 shadow-[0_4px_12px_rgba(0,0,0,0.7),inset_0_1px_1px_rgba(255,255,255,0.28)]">
        <div className="h-[46%] w-[46%] rounded-[4px] border border-slate-500/40 bg-slate-900/90 shadow-inner" />
        <span className="pointer-events-none absolute inset-x-1.5 top-1 h-[1.5px] rounded-full bg-white/25" />
      </div>
    );
  }

  if (piece === "filter_c" || piece === "filter_m" || piece === "filter_y") {
    const colorMask = piece === "filter_c" ? 1 : piece === "filter_m" ? 2 : 4;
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
          className="pointer-events-none absolute inset-x-1.5 h-[3px] rounded-full opacity-75"
          style={{ backgroundColor: info.hex }}
        />
        <div
          className="pointer-events-none absolute inset-y-1.5 w-[3px] rounded-full opacity-75"
          style={{ backgroundColor: info.hex }}
        />
        <span
          className="relative z-10 flex h-5 w-5 items-center justify-center rounded-full bg-slate-950/90 text-[11px] font-black"
          style={{ color: info.hex }}
        >
          {symbolsMode ? info.symbol : info.name[0]}
        </span>
      </div>
    );
  }

  return null;
}

function ProjectorButton({
  projector,
  focused,
  dimmed,
  symbolsMode,
  onTap,
}: {
  projector: Projector;
  focused: boolean;
  dimmed: boolean;
  symbolsMode: boolean;
  onTap: () => void;
}) {
  const info = COLOR_INFO[projector.color];
  const arrow =
    projector.edge === "top"
      ? "↓"
      : projector.edge === "bottom"
        ? "↑"
        : projector.edge === "left"
          ? "→"
          : "←";

  return (
    <button
      type="button"
      onClick={onTap}
      aria-label={`${info.name} projector on ${projector.edge} ${projector.index + 1}`}
      aria-pressed={focused}
      className={`group relative flex h-full w-full min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border transition-all duration-150 active:scale-90 ${
        focused
          ? "scale-105 border-white bg-slate-800/95"
          : "border-slate-700/80 bg-slate-900/90 hover:border-slate-500"
      }`}
      style={{
        opacity: dimmed ? 0.32 : 1,
        boxShadow: focused
          ? `0 0 16px ${info.glow}, inset 0 0 8px ${info.glow}`
          : `0 0 8px ${info.glow}`,
      }}
    >
      <span
        className="flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-black shadow-inner"
        style={{
          backgroundColor: info.hex,
          color: projector.color === 2 ? "#FFFFFF" : "#020617",
        }}
      >
        {symbolsMode ? info.symbol : arrow}
      </span>
    </button>
  );
}

function BeamSvgOverlay({
  size,
  beams,
  cellMasks,
  focusedProjectorId,
}: {
  size: number;
  beams: BeamSegment[];
  cellMasks: ColorMask[][];
  focusedProjectorId: string | null;
}) {
  const vb = size * 100;

  return (
    <svg
      viewBox={`0 0 ${vb} ${vb}`}
      className="pointer-events-none absolute inset-0 z-10 h-full w-full overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <filter id="beam-ambient-blur" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="5.5" />
        </filter>
        <filter id="flare-blur" x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="3.5" />
        </filter>
      </defs>

      {/* Layer 0: Intersection radial glows where multiple colors mix on a cell */}
      {cellMasks.map((row, r) =>
        row.map((mask, c) => {
          if (mask === 0 || mask === 1 || mask === 2 || mask === 4) return null;
          const info = COLOR_INFO[mask];
          const cx = c * 100 + 50;
          const cy = r * 100 + 50;
          return (
            <circle
              key={`mix-${r}-${c}`}
              cx={cx}
              cy={cy}
              r={34}
              fill={mask === 7 ? "#E2E8F0" : info.hex}
              opacity={focusedProjectorId ? 0.08 : mask === 7 ? 0.16 : 0.22}
              filter="url(#beam-ambient-blur)"
            />
          );
        }),
      )}

      {/* 3-Layer Beams */}
      {beams.map((beam) => {
        const info = COLOR_INFO[beam.color];
        const x1 = beam.x1 * 100;
        const y1 = beam.y1 * 100;
        const x2 = beam.x2 * 100;
        const y2 = beam.y2 * 100;
        const len = Math.hypot(x2 - x1, y2 - y1);
        const isDimmed =
          focusedProjectorId !== null && focusedProjectorId !== beam.projectorId;
        const groupOpacity = isDimmed ? 0.14 : 1;

        // Midpoint directional chevron (ensures direction stays readable under prefers-reduced-motion)
        const mx = (x1 + x2) / 2;
        const my = (y1 + y2) / 2;
        const angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;

        return (
          <g
            key={beam.projectorId}
            style={{ opacity: groupOpacity, transition: "opacity 180ms ease-out" }}
          >
            {len > 1 && (
              <>
                {/* Layer 1: Wide ambient glow ribbon */}
                <line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={info.hex}
                  strokeWidth={20}
                  strokeOpacity={0.28}
                  strokeLinecap="round"
                  filter="url(#beam-ambient-blur)"
                />
                {/* Layer 2: Crisp bright inner core */}
                <line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={info.hex}
                  strokeWidth={5.5}
                  strokeOpacity={0.92}
                  strokeLinecap="butt"
                />
                {/* Layer 3: Animated directional light pulses */}
                <line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke="#FFFFFF"
                  strokeWidth={2.8}
                  strokeOpacity={0.82}
                  strokeDasharray="10 26"
                  strokeLinecap="round"
                  className="beam-pulse-line"
                />
                {/* Static directional arrowhead for reduced-motion clarity */}
                {len >= 55 && (
                  <polygon
                    points="-4,-3.5 5,0 -4,3.5"
                    fill="#FFFFFF"
                    fillOpacity={0.7}
                    transform={`translate(${mx}, ${my}) rotate(${angle})`}
                  />
                )}
              </>
            )}

            {/* Crisp specular impact flare on near face of hit blocker/filter */}
            {beam.terminated && beam.impactPoint && (
              <g className="animate-flare">
                <circle
                  cx={beam.impactPoint.x * 100}
                  cy={beam.impactPoint.y * 100}
                  r={11}
                  fill={info.hex}
                  opacity={0.75}
                  filter="url(#flare-blur)"
                />
                {beam.edge === "left" || beam.edge === "right" ? (
                  <line
                    x1={beam.impactPoint.x * 100}
                    y1={beam.impactPoint.y * 100 - 15}
                    x2={beam.impactPoint.x * 100}
                    y2={beam.impactPoint.y * 100 + 15}
                    stroke="#FFFFFF"
                    strokeWidth={3.5}
                    strokeLinecap="round"
                  />
                ) : (
                  <line
                    x1={beam.impactPoint.x * 100 - 15}
                    y1={beam.impactPoint.y * 100}
                    x2={beam.impactPoint.x * 100 + 15}
                    y2={beam.impactPoint.y * 100}
                    stroke="#FFFFFF"
                    strokeWidth={3.5}
                    strokeLinecap="round"
                  />
                )}
                <circle
                  cx={beam.impactPoint.x * 100}
                  cy={beam.impactPoint.y * 100}
                  r={4.2}
                  fill="#FFFFFF"
                />
              </g>
            )}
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
  const trackCols = `36px repeat(${size}, minmax(0, 1fr)) 36px`;
  const trackRows = `36px repeat(${size}, minmax(0, 1fr)) 36px`;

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
          gridTemplateColumns: trackCols,
          gridTemplateRows: trackRows,
        }}
      >
        {/* Top-left corner */}
        <div aria-hidden="true" />

        {/* Top emitter track */}
        {Array.from({ length: size }, (_, c) => {
          const p = projectorBySlot.get(`top-${c}`);
          return (
            <div key={`top-${c}`} className="flex items-center justify-center">
              {p ? (
                <ProjectorButton
                  projector={p}
                  focused={focusedProjectorId === p.id}
                  dimmed={focusedProjectorId !== null && focusedProjectorId !== p.id}
                  symbolsMode={symbolsMode}
                  onTap={() => onProjectorTap(p.id)}
                />
              ) : (
                <div className="h-1.5 w-4 rounded-full bg-slate-800/70" />
              )}
            </div>
          );
        })}

        {/* Top-right corner */}
        <div aria-hidden="true" />

        {/* Left emitter track */}
        {Array.from({ length: size }, (_, r) => {
          const p = projectorBySlot.get(`left-${r}`);
          return (
            <div
              key={`left-${r}`}
              className="flex items-center justify-center"
              style={{ gridColumn: 1, gridRow: r + 2 }}
            >
              {p ? (
                <ProjectorButton
                  projector={p}
                  focused={focusedProjectorId === p.id}
                  dimmed={focusedProjectorId !== null && focusedProjectorId !== p.id}
                  symbolsMode={symbolsMode}
                  onTap={() => onProjectorTap(p.id)}
                />
              ) : (
                <div className="h-4 w-1.5 rounded-full bg-slate-800/70" />
              )}
            </div>
          );
        })}

        {/* Interior Optical Board */}
        <div
          className="relative overflow-hidden rounded-xl border border-slate-700/80 bg-[#0B0F1A] shadow-[0_0_40px_rgba(0,0,0,0.75),inset_0_0_24px_rgba(0,229,255,0.04)]"
          style={{
            gridColumn: `2 / span ${size}`,
            gridRow: `2 / span ${size}`,
          }}
        >
          {/* 3-Layer SVG Beam Renderer positioned beneath interactive pieces/jewels */}
          <BeamSvgOverlay
            size={size}
            beams={simulation.beams}
            cellMasks={simulation.cellMasks}
            focusedProjectorId={focusedProjectorId}
          />

          {/* Interactive Cell Grid */}
          <div
            className="relative z-20 grid h-full w-full"
            style={{
              gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
            }}
          >
            {Array.from({ length: size }, (_, r) =>
              Array.from({ length: size }, (_, c) => {
                const key = cellKey(r, c);
                const clue = clueMap.get(key);
                const piece = placements[key] ?? "empty";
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
                  piece === "empty";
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
                      onClick={() => onClueTap(r, c)}
                      aria-label={`Clue at row ${r + 1} col ${c + 1}, target ${COLOR_INFO[clue.target].name}, current ${COLOR_INFO[clue.current].name}`}
                      className={`relative flex items-center justify-center border border-slate-800/70 transition-colors duration-150 ${
                        isSelectedClue
                          ? "bg-white/10 ring-2 ring-inset ring-cyan-300/80"
                          : isHintClue
                            ? "bg-amber-400/15 ring-2 ring-inset ring-amber-400/90"
                            : "bg-[#0B0F1A]/40 hover:bg-white/5"
                      }`}
                    >
                      <ColorJewel
                        mask={clue.target}
                        satisfied={clue.satisfied}
                        symbolsMode={symbolsMode}
                        compact={size === 5}
                      />
                    </button>
                  );
                }

                return (
                  <button
                    key={key}
                    type="button"
                    data-testid={`cell-${r}-${c}`}
                    data-piece={piece}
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
                    aria-label={`Tile row ${r + 1} col ${c + 1}, ${piece}`}
                    className={`relative flex items-center justify-center border border-slate-800/65 transition-all duration-100 ${
                      pressedKey === key ? "scale-95 bg-white/10" : ""
                    } ${
                      isHintCell
                        ? "bg-amber-400/15 ring-2 ring-inset ring-amber-400/90"
                        : isInspectorCrosshair
                          ? "bg-cyan-400/[0.06]"
                          : "hover:bg-white/[0.04]"
                    } ${isBeacon ? "animate-diegetic-beacon" : ""}`}
                  >
                    <PieceVisual piece={piece} symbolsMode={symbolsMode} />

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
              className="flex items-center justify-center"
              style={{ gridColumn: size + 2, gridRow: r + 2 }}
            >
              {p ? (
                <ProjectorButton
                  projector={p}
                  focused={focusedProjectorId === p.id}
                  dimmed={focusedProjectorId !== null && focusedProjectorId !== p.id}
                  symbolsMode={symbolsMode}
                  onTap={() => onProjectorTap(p.id)}
                />
              ) : (
                <div className="h-4 w-1.5 rounded-full bg-slate-800/70" />
              )}
            </div>
          );
        })}

        {/* Bottom-left corner */}
        <div aria-hidden="true" style={{ gridColumn: 1, gridRow: size + 2 }} />

        {/* Bottom emitter track */}
        {Array.from({ length: size }, (_, c) => {
          const p = projectorBySlot.get(`bottom-${c}`);
          return (
            <div
              key={`bottom-${c}`}
              className="flex items-center justify-center"
              style={{ gridColumn: c + 2, gridRow: size + 2 }}
            >
              {p ? (
                <ProjectorButton
                  projector={p}
                  focused={focusedProjectorId === p.id}
                  dimmed={focusedProjectorId !== null && focusedProjectorId !== p.id}
                  symbolsMode={symbolsMode}
                  onTap={() => onProjectorTap(p.id)}
                />
              ) : (
                <div className="h-1.5 w-4 rounded-full bg-slate-800/70" />
              )}
            </div>
          );
        })}

        {/* Bottom-right corner */}
        <div
          aria-hidden="true"
          style={{ gridColumn: size + 2, gridRow: size + 2 }}
        />
      </div>
    </div>
  );
}
