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

function NeonTubeGeometry({
  cut,
  stroke,
  strokeWidth,
  strokeOpacity = 1,
  strokeDasharray,
  filter,
}: {
  cut: CrystalCut;
  stroke: string;
  strokeWidth: number;
  strokeOpacity?: number;
  strokeDasharray?: string;
  filter?: string;
}) {
  const common = {
    fill: "none" as const,
    stroke,
    strokeWidth,
    strokeOpacity,
    strokeDasharray,
    strokeLinejoin: "round" as const,
    strokeLinecap: "round" as const,
    filter,
  };

  switch (cut) {
    case "square":
      return (
        <polygon
          points="9,4.5 31,4.5 35.5,9 35.5,31 31,35.5 9,35.5 4.5,31 4.5,9"
          {...common}
        />
      );
    case "oval":
      return <ellipse cx="20" cy="20" rx="13" ry="16" {...common} />;
    case "trillion":
      return <polygon points="20,4.5 35.5,32.5 4.5,32.5" {...common} />;
    case "trillion_inv":
      return (
        <polygon
          points="20,4.5 35.5,32.5 4.5,32.5"
          transform="rotate(180 20 20)"
          {...common}
        />
      );
    case "diamond":
      return <polygon points="20,3.5 33,20 20,36.5 7,20" {...common} />;
    case "octagon":
      return (
        <polygon
          points="13.5,4.5 26.5,4.5 35.5,13.5 35.5,26.5 26.5,35.5 13.5,35.5 4.5,26.5 4.5,13.5"
          {...common}
        />
      );
    case "prism_hex":
      return (
        <polygon points="20,3.5 33.5,11 33.5,29 20,36.5 6.5,29 6.5,11" {...common} />
      );
    case "emerald_hex":
      return (
        <polygon points="11.5,5 28.5,5 36,20 28.5,35 11.5,35 4,20" {...common} />
      );
    case "star":
      return (
        <polygon
          points="20,3.5 24.5,12 34,8.5 30,17.5 36.5,22 28.5,25.5 32,34 23,30.5 20,36.5 17,30.5 8,34 11.5,25.5 3.5,22 10,17.5 6,8.5 15.5,12"
          {...common}
        />
      );
    case "socket":
      return (
        <polygon points="20,5 33,12.5 33,27.5 20,35 7,27.5 7,12.5" {...common} />
      );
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

  const gradId = `neon-sn-${mask}`;
  const blurId = `neon-blur-${mask}`;

  const tubeStroke = isShadow
    ? lit
      ? "#000000"
      : "#64748B"
    : isObsidian
      ? lit
        ? "#F8FAFC"
        : "#94A3B8"
      : isSupernova
        ? `url(#${gradId})`
        : info.hex;

  const litFilterStyle: React.CSSProperties = lit
    ? {
        filter: isShadow
          ? "drop-shadow(0 0 3px rgba(0,0,0,0.95))"
          : isObsidian
            ? "drop-shadow(0 0 6px rgba(248,250,252,0.9)) drop-shadow(0 0 12px rgba(226,232,240,0.55))"
            : isSupernova
              ? "drop-shadow(0 0 7px rgba(232,121,249,0.95)) drop-shadow(0 0 14px rgba(0,229,255,0.7))"
              : `drop-shadow(0 0 5px ${info.hex}) drop-shadow(0 0 12px ${info.glow})`,
      }
    : {
        filter: "drop-shadow(0 2px 2px rgba(0,0,0,0.85))",
      };

  return (
    <div
      className={`relative inline-flex items-center justify-center transition-transform duration-200 ${
        lit ? "scale-105" : "scale-100"
      } ${className}`}
      style={{ width: sizePx, height: sizePx }}
      data-crystal-cut={cut}
      data-crystal-lit={lit ? "true" : "false"}
      data-neon-tube="true"
    >
      {/* Ambient neon wall-glow behind the tube ONLY when lit */}
      {lit && !isShadow && (
        <span
          aria-hidden="true"
          className="animate-crystal-glow pointer-events-none absolute inset-[-5px] rounded-full"
          style={{
            background: isSupernova
              ? "conic-gradient(from 0deg, #00E5FF, #FF2A85, #FFE600, #A855F7, #00E5FF)"
              : isObsidian
                ? "radial-gradient(circle, rgba(248,250,252,0.45) 0%, transparent 72%)"
                : `radial-gradient(circle, ${info.glow} 0%, transparent 72%)`,
            opacity: isSupernova ? 0.5 : 0.78,
          }}
        />
      )}

      <svg
        viewBox="0 0 40 40"
        width={sizePx}
        height={sizePx}
        className="relative z-10 overflow-visible"
        style={litFilterStyle}
        aria-hidden="true"
      >
        <defs>
          <filter id={blurId} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="2.6" />
          </filter>
          {isSupernova && (
            <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#00E5FF" />
              <stop offset="33%" stopColor="#FF2A85" />
              <stop offset="66%" stopColor="#FFE600" />
              <stop offset="100%" stopColor="#A855F7" />
            </linearGradient>
          )}
        </defs>

        {/* Layer 1: Dark mounted glass tube casing (solid black fill when Shadow target is solved) */}
        {isShadow && lit && (
          <polygon
            points="20,5 33,12.5 33,27.5 20,35 7,27.5 7,12.5"
            fill="#000000"
            stroke="#1E293B"
            strokeWidth="1.2"
          />
        )}
        <NeonTubeGeometry
          cut={cut}
          stroke={isShadow && lit ? "#000000" : "#060A14"}
          strokeWidth={6.6}
          strokeOpacity={0.95}
        />
        <NeonTubeGeometry
          cut={cut}
          stroke={isShadow && lit ? "#1E293B" : "#1E293B"}
          strokeWidth={5.2}
          strokeOpacity={isShadow && lit ? 0.9 : 0.85}
        />

        {/* Layer 2: Bright vivid outer neon plasma halo (ONLY visible when lit, never for Shadow!) */}
        {lit && !isShadow && (
          <NeonTubeGeometry
            cut={cut}
            stroke={tubeStroke}
            strokeWidth={9}
            strokeOpacity={0.85}
            filter={`url(#${blurId})`}
          />
        )}

        {/* Layer 3: Colored glass / phosphor neon tube body (solid black when Shadow is solved) */}
        <NeonTubeGeometry
          cut={cut}
          stroke={tubeStroke}
          strokeWidth={3.4}
          strokeOpacity={lit ? 1 : isShadow ? 0.55 : 0.62}
          strokeDasharray={isShadow && !lit ? "3.2 2.4" : undefined}
        />

        {/* Layer 4: Incandescent white-hot inner neon filament when lit, or dim glass highlight when unlit (none for solved black Shadow) */}
        {!(isShadow && lit) && (
          <NeonTubeGeometry
            cut={cut}
            stroke={lit ? "#FFFFFF" : "#CBD5E1"}
            strokeWidth={lit ? 1.45 : 0.65}
            strokeOpacity={lit ? 0.94 : 0.24}
            strokeDasharray={isShadow && !lit ? "3.2 2.4" : undefined}
          />
        )}
      </svg>

      {/* Optional high-contrast symbol overlay (Colorblind Symbols Mode or Shadow) */}
      {(symbolsMode || isShadow) && (
        <span
          className="pointer-events-none absolute z-20 font-black leading-none tracking-tighter select-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]"
          style={{
            color: isShadow ? (lit ? "#475569" : "#94A3B8") : "#FFFFFF",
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

      {/* Subtle emerald lock check badge when lit */}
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
