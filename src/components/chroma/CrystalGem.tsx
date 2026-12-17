"use client";

import React from "react";
import { COLOR_INFO, type ColorMask } from "@/engine/types";

export type CrystalCut =
  | "socket"
  | "prism_hex"
  | "oval"
  | "trillion"
  | "square"
  | "emerald_hex"
  | "octagon"
  | "star"
  | "diamond"
  | "trillion_inv";

export function getCrystalCut(mask: ColorMask): {
  cut: CrystalCut;
  cutName: string;
} {
  switch (mask) {
    case 0:
      return { cut: "socket", cutName: "Shadow Socket" };
    case 1:
      return { cut: "prism_hex", cutName: "Hex Prism" };
    case 2:
      return { cut: "oval", cutName: "Oval Brilliant" };
    case 3:
      return { cut: "trillion", cutName: "Trillion Triangle" };
    case 4:
      return { cut: "square", cutName: "Princess Square" };
    case 5:
      return { cut: "emerald_hex", cutName: "Emerald Hex" };
    case 6:
      return { cut: "octagon", cutName: "Cushion Octagon" };
    case 7:
      return { cut: "star", cutName: "Radiant Star" };
    case 8:
      return { cut: "diamond", cutName: "Marquise Diamond" };
    case 9:
      return { cut: "trillion_inv", cutName: "Indigo Trillion" };
    case 10:
      return { cut: "oval", cutName: "Orchid Oval" };
    case 11:
      return { cut: "trillion", cutName: "Cobalt Trillion" };
    case 12:
      return { cut: "octagon", cutName: "Amber Octagon" };
    case 13:
      return { cut: "square", cutName: "Mint Emerald" };
    case 14:
      return { cut: "octagon", cutName: "Crimson Cushion" };
    case 15:
      return { cut: "star", cutName: "Supernova Crown" };
  }
}

interface CrystalGemProps {
  mask: ColorMask;
  lit: boolean;
  sizePx?: number;
  symbolsMode?: boolean;
  showCheck?: boolean;
  className?: string;
}

export function CrystalGem({
  mask,
  lit,
  sizePx = 34,
  symbolsMode = false,
  showCheck = false,
  className = "",
}: CrystalGemProps) {
  const info = COLOR_INFO[mask];
  const { cut } = getCrystalCut(mask);
  const isShadow = mask === 0;
  const isObsidian = mask === 7;
  const isSupernova = mask === 15;

  const baseHex = isShadow
    ? "#334155"
    : isObsidian
      ? "#1E293B"
      : isSupernova
        ? "#E879F9"
        : info.hex;

  const strokeHex = isShadow
    ? lit
      ? "#CBD5E1"
      : "#64748B"
    : isObsidian
      ? "#F8FAFC"
      : isSupernova
        ? "#FFFFFF"
        : lit
          ? "#FFFFFF"
          : info.hex;

  // Unsolved crystals appear as translucent unlit cut glass; solved crystals ignite with full radiance
  const bodyOpacity = isShadow ? 0.92 : lit ? 1 : 0.42;
  const facetHighlightOpacity = lit ? 0.55 : 0.22;
  const facetShadeOpacity = lit ? 0.28 : 0.48;

  const glowStyle: React.CSSProperties = lit
    ? {
        filter: isShadow
          ? "drop-shadow(0 0 6px rgba(148,163,184,0.85))"
          : isObsidian
            ? "drop-shadow(0 0 8px rgba(248,250,252,0.85))"
            : `drop-shadow(0 0 6px ${info.hex}) drop-shadow(0 0 13px ${info.glow})`,
      }
    : {
        filter: "drop-shadow(0 2px 3px rgba(0,0,0,0.75))",
      };

  return (
    <div
      className={`relative inline-flex items-center justify-center transition-transform duration-200 ${
        lit ? "scale-105" : "scale-95"
      } ${className}`}
      style={{ width: sizePx, height: sizePx }}
      data-crystal-cut={cut}
      data-crystal-lit={lit ? "true" : "false"}
    >
      {/* Animated radiant halo behind solved crystal */}
      {lit && !isShadow && (
        <span
          aria-hidden="true"
          className="animate-crystal-glow pointer-events-none absolute inset-[-4px] rounded-full"
          style={{
            background: isSupernova
              ? "conic-gradient(from 0deg, #00E5FF, #FF2A85, #FFE600, #A855F7, #00E5FF)"
              : `radial-gradient(circle, ${info.glow} 0%, transparent 72%)`,
            opacity: isSupernova ? 0.55 : 0.85,
          }}
        />
      )}

      <svg
        viewBox="0 0 40 40"
        width={sizePx}
        height={sizePx}
        className="relative z-10 overflow-visible"
        style={glowStyle}
        aria-hidden="true"
      >
        <defs>
          {isSupernova && (
            <linearGradient id={`sn-grad-${mask}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#00E5FF" />
              <stop offset="33%" stopColor="#FF2A85" />
              <stop offset="66%" stopColor="#FFE600" />
              <stop offset="100%" stopColor="#A855F7" />
            </linearGradient>
          )}
        </defs>

        {cut === "square" && (
          <g>
            {/* Princess / Emerald Cut Square Crystal */}
            <polygon
              points="7,3 33,3 37,7 37,33 33,37 7,37 3,33 3,7"
              fill={baseHex}
              fillOpacity={bodyOpacity}
              stroke={strokeHex}
              strokeWidth={lit ? 2 : 1.5}
              strokeLinejoin="round"
            />
            {/* Top-left bright bevel */}
            <polygon
              points="7,3 33,3 28,11 12,11"
              fill="#FFFFFF"
              fillOpacity={facetHighlightOpacity}
            />
            <polygon
              points="3,7 7,3 12,11 11,29 3,33"
              fill="#FFFFFF"
              fillOpacity={facetHighlightOpacity * 0.65}
            />
            {/* Bottom-right deep facet */}
            <polygon
              points="37,7 37,33 33,37 28,29 29,11"
              fill="#020617"
              fillOpacity={facetShadeOpacity}
            />
            {/* Inner table facet */}
            <rect
              x="11"
              y="11"
              width="18"
              height="18"
              rx="1.5"
              fill="#FFFFFF"
              fillOpacity={lit ? 0.34 : 0.12}
              stroke="#FFFFFF"
              strokeOpacity={lit ? 0.75 : 0.35}
              strokeWidth="0.9"
            />
          </g>
        )}

        {cut === "oval" && (
          <g>
            {/* Oval Cabochon / Brilliant Cut */}
            <ellipse
              cx="20"
              cy="20"
              rx="14"
              ry="17"
              fill={baseHex}
              fillOpacity={bodyOpacity}
              stroke={strokeHex}
              strokeWidth={lit ? 2 : 1.5}
            />
            {/* Crown facet rays */}
            <path
              d="M20 3 L26 11 L20 20 L14 11 Z"
              fill="#FFFFFF"
              fillOpacity={facetHighlightOpacity}
            />
            <path
              d="M20 37 L27 28 L20 20 L13 28 Z"
              fill="#020617"
              fillOpacity={facetShadeOpacity}
            />
            {/* Inner oval table */}
            <ellipse
              cx="20"
              cy="19.5"
              rx="7.5"
              ry="10"
              fill="#FFFFFF"
              fillOpacity={lit ? 0.32 : 0.12}
              stroke="#FFFFFF"
              strokeOpacity={lit ? 0.75 : 0.35}
              strokeWidth="0.9"
            />
            {/* Specular glint */}
            <ellipse
              cx="16.5"
              cy="13.5"
              rx="2.3"
              ry="3.8"
              transform="rotate(-18 16.5 13.5)"
              fill="#FFFFFF"
              fillOpacity={lit ? 0.78 : 0.32}
            />
          </g>
        )}

        {(cut === "trillion" || cut === "trillion_inv") && (
          <g transform={cut === "trillion_inv" ? "rotate(180 20 20)" : undefined}>
            {/* Trillion / Triangle Cut */}
            <polygon
              points="20,3 37,33 3,33"
              fill={baseHex}
              fillOpacity={bodyOpacity}
              stroke={strokeHex}
              strokeWidth={lit ? 2 : 1.5}
              strokeLinejoin="round"
            />
            {/* Left light facet */}
            <polygon
              points="20,3 20,13 11,28 3,33"
              fill="#FFFFFF"
              fillOpacity={facetHighlightOpacity}
            />
            {/* Right dark facet */}
            <polygon
              points="20,3 37,33 29,28 20,13"
              fill="#020617"
              fillOpacity={facetShadeOpacity * 0.85}
            />
            {/* Center trillion table */}
            <polygon
              points="20,12 29,28 11,28"
              fill="#FFFFFF"
              fillOpacity={lit ? 0.34 : 0.12}
              stroke="#FFFFFF"
              strokeOpacity={lit ? 0.75 : 0.35}
              strokeWidth="0.9"
              strokeLinejoin="round"
            />
          </g>
        )}

        {cut === "diamond" && (
          <g>
            {/* Marquise / Lozenge Diamond Cut */}
            <polygon
              points="20,2 34,20 20,38 6,20"
              fill={baseHex}
              fillOpacity={bodyOpacity}
              stroke={strokeHex}
              strokeWidth={lit ? 2 : 1.5}
              strokeLinejoin="round"
            />
            {/* Top-left bright facet */}
            <polygon
              points="20,2 20,11 13,20 6,20"
              fill="#FFFFFF"
              fillOpacity={facetHighlightOpacity}
            />
            {/* Bottom-right shaded facet */}
            <polygon
              points="34,20 20,38 20,29 27,20"
              fill="#020617"
              fillOpacity={facetShadeOpacity}
            />
            {/* Inner lozenge table */}
            <polygon
              points="20,10 27,20 20,30 13,20"
              fill="#FFFFFF"
              fillOpacity={lit ? 0.36 : 0.14}
              stroke="#FFFFFF"
              strokeOpacity={lit ? 0.78 : 0.35}
              strokeWidth="0.9"
              strokeLinejoin="round"
            />
          </g>
        )}

        {cut === "octagon" && (
          <g>
            {/* Octagon / Cushion Cut */}
            <polygon
              points="13,3 27,3 37,13 37,27 27,37 13,37 3,27 3,13"
              fill={baseHex}
              fillOpacity={bodyOpacity}
              stroke={strokeHex}
              strokeWidth={lit ? 2 : 1.5}
              strokeLinejoin="round"
            />
            {/* Upper crown facets */}
            <polygon
              points="13,3 27,3 24,11 16,11"
              fill="#FFFFFF"
              fillOpacity={facetHighlightOpacity}
            />
            <polygon
              points="3,13 13,3 16,11 11,16"
              fill="#FFFFFF"
              fillOpacity={facetHighlightOpacity * 0.75}
            />
            {/* Lower deep facets */}
            <polygon
              points="37,27 27,37 24,29 29,24"
              fill="#020617"
              fillOpacity={facetShadeOpacity}
            />
            {/* Inner octagon table */}
            <polygon
              points="16,11 24,11 29,16 29,24 24,29 16,29 11,24 11,16"
              fill="#FFFFFF"
              fillOpacity={lit ? 0.34 : 0.13}
              stroke="#FFFFFF"
              strokeOpacity={lit ? 0.75 : 0.35}
              strokeWidth="0.9"
              strokeLinejoin="round"
            />
          </g>
        )}

        {(cut === "prism_hex" || cut === "emerald_hex") && (
          <g>
            {/* Hexagonal Prism / Emerald Cut */}
            <polygon
              points={
                cut === "prism_hex"
                  ? "20,2 34,10 34,30 20,38 6,30 6,10"
                  : "11,4 29,4 37,20 29,36 11,36 3,20"
              }
              fill={baseHex}
              fillOpacity={bodyOpacity}
              stroke={strokeHex}
              strokeWidth={lit ? 2 : 1.5}
              strokeLinejoin="round"
            />
            <polygon
              points={
                cut === "prism_hex"
                  ? "20,2 34,10 26,14 14,14 6,10"
                  : "11,4 29,4 24,12 16,12"
              }
              fill="#FFFFFF"
              fillOpacity={facetHighlightOpacity}
            />
            <polygon
              points={
                cut === "prism_hex"
                  ? "20,10 27,14 27,26 20,30 13,26 13,14"
                  : "15,12 25,12 29,20 25,28 15,28 11,20"
              }
              fill="#FFFFFF"
              fillOpacity={lit ? 0.34 : 0.13}
              stroke="#FFFFFF"
              strokeOpacity={lit ? 0.75 : 0.35}
              strokeWidth="0.9"
              strokeLinejoin="round"
            />
          </g>
        )}

        {cut === "star" && (
          <g>
            {/* 8-Point Radiant Star Cut (Obsidian / Supernova) */}
            <polygon
              points="20,2 25,11 35,7 31,17 38,22 29,26 33,35 23,31 20,38 17,31 7,35 11,26 2,22 9,17 5,7 15,11"
              fill={isSupernova ? `url(#sn-grad-${mask})` : "#0F172A"}
              fillOpacity={lit ? 1 : 0.65}
              stroke={strokeHex}
              strokeWidth={lit ? 1.8 : 1.4}
              strokeLinejoin="round"
            />
            <circle
              cx="20"
              cy="20"
              r="7.5"
              fill="#FFFFFF"
              fillOpacity={lit ? 0.35 : 0.14}
              stroke="#FFFFFF"
              strokeOpacity={lit ? 0.85 : 0.4}
              strokeWidth="0.9"
            />
          </g>
        )}

        {cut === "socket" && (
          <g>
            {/* Dark Shadow Socket (wants 0 beams) */}
            <polygon
              points="20,4 34,12 34,28 20,36 6,28 6,12"
              fill="#020617"
              fillOpacity={0.95}
              stroke={lit ? "#34D399" : "#64748B"}
              strokeWidth={lit ? 2 : 1.5}
              strokeDasharray={lit ? undefined : "3 2"}
              strokeLinejoin="round"
            />
            <polygon
              points="20,11 27,15 27,25 20,29 13,25 13,15"
              fill="#0F172A"
              stroke="#475569"
              strokeWidth="0.9"
            />
          </g>
        )}
      </svg>

      {/* Optional high-contrast symbol overlay (Colorblind Symbols Mode or Shadow/Obsidian/Supernova) */}
      {(symbolsMode || isShadow) && (
        <span
          className="pointer-events-none absolute z-20 font-black leading-none tracking-tighter select-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]"
          style={{
            color:
              (mask === 4 || mask === 1) && lit
                ? "#020617"
                : isShadow
                  ? "#94A3B8"
                  : "#FFFFFF",
            fontSize:
              info.symbol.length >= 4
                ? "7px"
                : info.symbol.length === 3
                  ? "8px"
                  : info.symbol.length === 2
                    ? "9px"
                    : "10px",
          }}
        >
          {info.symbol}
        </span>
      )}

      {/* Subtle emerald lock check badge when solved */}
      {showCheck && lit && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-1 -right-1 z-30 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-emerald-400 text-[9px] font-black text-slate-950 shadow"
        >
          ✓
        </span>
      )}
    </div>
  );
}
