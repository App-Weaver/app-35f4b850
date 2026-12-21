"use client";

import React, { useState } from "react";
import {
  Calendar,
  Check,
  Copy,
  Infinity as InfinityIcon,
  Layers,
  Sparkles,
  Trophy,
  X,
} from "lucide-react";
import { CAMPAIGN_LEVELS } from "@/engine/campaign";
import { MASTER_LEVELS } from "@/engine/master";
import {
  COLOR_INFO,
  type ColorMask,
  type Difficulty,
  type GameMode,
  type PuzzleSpec,
  type SimulationResult,
} from "@/engine/types";
import {
  type PlayerProgress,
  getCurrentAndNextMilestone,
} from "@/lib/progress";
import {
  DAILY_ARCHIVE_COUNT,
  formatShortArchiveDate,
  getArchiveDates,
} from "@/lib/daily-archive";
import { CrystalGem, getCrystalCut } from "./CrystalGem";

const CMY_MASKS: ColorMask[] = [0, 1, 2, 4, 3, 5, 6, 7];
const UV_MASKS: ColorMask[] = [8, 9, 10, 11, 12, 13, 14, 15];

function MaskRow({ mask }: { mask: ColorMask }) {
  const info = COLOR_INFO[mask];
  const { cutName } = getCrystalCut(mask);
  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-slate-800 bg-slate-900/75 px-2.5 py-2">
      <div className="shrink-0">
        <CrystalGem mask={mask} lit sizePx={30} />
      </div>
      <div className="min-w-0">
        <div className="truncate text-xs font-semibold text-white">{info.name}</div>
        <div className="truncate text-[10px] text-slate-400">
          {info.recipe} · {cutName}
        </div>
      </div>
    </div>
  );
}

export function CmyGuideModal({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<"colors" | "items" | "rules">("colors");

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Optical Key and Reference"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="animate-modal-enter flex max-h-[86dvh] w-full max-w-md flex-col rounded-2xl border border-slate-700/80 bg-[#0E1525] p-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex shrink-0 items-center justify-between">
          <div>
            <h2 className="text-base font-extrabold text-white">Optical Key</h2>
            <p className="text-xs text-slate-400">
              Colors, items, neutral slits, stacking &amp; board rules
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close key"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-800/80 text-slate-300 transition hover:bg-slate-700 active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 3-Tab Reference Switcher */}
        <div className="mb-3 grid shrink-0 grid-cols-3 gap-1 rounded-xl bg-slate-900/90 p-1">
          {(
            [
              { id: "colors", label: "Colors (16)" },
              { id: "items", label: "Items & Slits" },
              { id: "rules", label: "Rules & Stack" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              data-testid={`key-tab-${t.id}`}
              onClick={() => setTab(t.id)}
              className={`min-h-[38px] rounded-lg text-xs font-semibold transition ${
                tab === t.id
                  ? "bg-cyan-400/20 text-cyan-200 ring-1 ring-cyan-400/45"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Scrollable Body */}
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-0.5">
          {tab === "colors" && (
            <>
              <div>
                <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                  Standard CMY Spectrum (8 States)
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {CMY_MASKS.map((mask) => (
                    <MaskRow key={mask} mask={mask} />
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-violet-300">
                  Master Ultraviolet Spectrum (+◆ UV)
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {UV_MASKS.map((mask) => (
                    <MaskRow key={mask} mask={mask} />
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === "items" && (
            <div className="space-y-2">
              <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-3">
                <div className="mb-1 flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-md border border-slate-500 bg-slate-800 text-xs font-black text-slate-300">
                    ■
                  </span>
                  <span className="text-xs font-bold text-white">Opaque Blocker</span>
                </div>
                <p className="text-[11px] leading-relaxed text-slate-300">
                  Stops <strong className="text-white">every beam</strong> regardless of color or
                  direction. Cannot be stacked with other items.
                </p>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-3">
                <div className="mb-1.5 flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-md border-2 border-cyan-400 bg-slate-950 text-[10px] font-black text-cyan-300">
                    ▲
                  </span>
                  <span className="flex h-6 w-6 items-center justify-center rounded-md border-2 border-pink-500 bg-slate-950 text-[10px] font-black text-pink-400">
                    ●
                  </span>
                  <span className="flex h-6 w-6 items-center justify-center rounded-md border-2 border-yellow-400 bg-slate-950 text-[10px] font-black text-yellow-300">
                    ■
                  </span>
                  <span className="flex h-6 w-6 items-center justify-center rounded-md border-2 border-violet-400 bg-slate-950 text-[10px] font-black text-violet-300">
                    ◆
                  </span>
                  <span className="text-xs font-bold text-white">Color Pass Filters</span>
                </div>
                <p className="text-[11px] leading-relaxed text-slate-300">
                  Allows <strong className="text-white">only its matching beam color</strong> to
                  pass through from any direction (straight or diagonal) and blocks all other
                  colors.
                </p>
              </div>

              <div className="rounded-xl border border-slate-700/80 bg-slate-900/80 p-3">
                <div className="mb-1.5 flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-md border-2 border-slate-300 bg-slate-950 text-xs font-black text-slate-200">
                    ═
                  </span>
                  <span className="flex h-6 w-6 items-center justify-center rounded-md border-2 border-slate-300 bg-slate-950 text-xs font-black text-slate-200">
                    ║
                  </span>
                  <span className="flex h-6 w-6 items-center justify-center rounded-md border-2 border-slate-300 bg-slate-950 text-xs font-black text-slate-200">
                    ╳
                  </span>
                  <span className="text-xs font-bold text-white">
                    Directional Slits (Neutral Gray)
                  </span>
                </div>
                <ul className="space-y-1 text-[11px] leading-relaxed text-slate-300">
                  <li>
                    <strong className="text-slate-100">═ H-Slit:</strong> Passes{" "}
                    <em>horizontal</em> beams (→ ←) of any color; blocks vertical &amp; diagonal.
                  </li>
                  <li>
                    <strong className="text-slate-100">║ V-Slit:</strong> Passes{" "}
                    <em>vertical</em> beams (↓ ↑) of any color; blocks horizontal &amp; diagonal.
                  </li>
                  <li>
                    <strong className="text-slate-100">╳ X-Slit:</strong> Passes{" "}
                    <em>45° diagonal</em> beams (↘ ↙ ↗ ↖) of any color; blocks straight beams.
                  </li>
                </ul>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-3">
                <div className="mb-1 flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full border border-slate-500 bg-slate-800 text-sm font-black text-slate-200">
                    ·
                  </span>
                  <span className="text-xs font-bold text-white">Safe Mark &amp; Clear</span>
                </div>
                <p className="text-[11px] leading-relaxed text-slate-300">
                  Place a <strong className="text-white">Safe (·)</strong> pencil mark (or
                  long-press / right-click any tile) to note empty tiles. Use{" "}
                  <strong className="text-white">Clear</strong> to remove all items on a tile.
                </p>
              </div>
            </div>
          )}

          {tab === "rules" && (
            <div className="space-y-2.5 text-xs text-slate-300">
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/25 p-3">
                <div className="mb-1 font-bold text-emerald-300">How to Solve a Lock</div>
                <p className="text-[11px] leading-relaxed">
                  Every circular <strong className="text-white">Clue Jewel</strong> shows its
                  target light color. A green ring &amp; <strong className="text-emerald-300">✓</strong>{" "}
                  means that clue is locked. The puzzle solves as soon as{" "}
                  <strong className="text-white">all clues match</strong> — you do not have to
                  place every item in your tray.
                </p>
              </div>

              <div className="rounded-xl border border-violet-500/35 bg-violet-950/25 p-3">
                <div className="mb-1 font-bold text-violet-300">
                  Stacking Items (Prism Master 6×6)
                </div>
                <p className="text-[11px] leading-relaxed">
                  Tap a tile that already has a filter or gray slit while holding a{" "}
                  <strong className="text-white">second different filter or slit</strong> to stack
                  both on one spot (<span className="font-bold text-violet-300">×2</span> badge).
                  A beam passes a stack if <strong className="text-white">either</strong> stacked
                  item allows it (Dual-Pass). Tap with an existing item to pop it back out.
                </p>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-3">
                <div className="mb-1 font-bold text-cyan-300">Board Inspection Controls</div>
                <ul className="space-y-1 text-[11px] leading-relaxed">
                  <li>
                    <strong className="text-white">Tap any Clue Jewel:</strong> Shows its target
                    color, current color, and exact beams to block or unblock.
                  </li>
                  <li>
                    <strong className="text-white">Tap any Border Emitter:</strong> Spotlights
                    that single ray and dims all others.
                  </li>
                  <li>
                    <strong className="text-white">▲●■ Toggle:</strong> Turns on high-contrast
                    shape symbols on every jewel and emitter.
                  </li>
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function ModeSelectorModal({
  currentMode,
  currentLevel,
  activeDailyDate,
  progress,
  dailyDate,
  canResumeToday,
  dailyFooter,
  onSelectTutorial,
  onSelectCampaign,
  onSelectMaster,
  onSelectMasterEndless,
  onSelectDaily,
  onSelectEndless,
  onClose,
}: {
  currentMode: GameMode;
  currentLevel?: number;
  activeDailyDate?: string | null;
  progress: PlayerProgress;
  dailyDate: string;
  canResumeToday: boolean;
  dailyFooter?: React.ReactNode;
  onSelectTutorial: () => void;
  onSelectCampaign: (levelNumber: number) => void;
  onSelectMaster: (levelNumber: number) => void;
  onSelectMasterEndless: () => void;
  onSelectDaily: (date?: string, replayDate?: string) => void;
  onSelectEndless: (difficulty: Difficulty) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<"daily" | "campaign" | "master" | "endless">(
    currentMode === "tutorial" ? "daily" : currentMode,
  );
  const [archiveCount, setArchiveCount] = useState(DAILY_ARCHIVE_COUNT);
  const dailyRecord = progress.dailyCompletions[dailyDate];
  const dailyDone = Boolean(dailyRecord);
  const replayToday = dailyDone && !canResumeToday;
  const dailyCount = Object.keys(progress.dailyCompletions).length;
  const archiveDates = getArchiveDates(dailyDate, archiveCount).slice(1);
  const archiveSolvedInWindow = archiveDates.filter((d) => Boolean(progress.dailyCompletions[d])).length;
  const milestone = getCurrentAndNextMilestone(progress);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Game Modes and Levels"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-3 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      <div
        className="animate-modal-enter w-full max-w-md rounded-2xl border border-slate-700/80 bg-[#0E1525] p-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-white">Chroma Lock Modes</h2>
            <p className="text-xs text-slate-400">
              {milestone.current ? milestone.current.title : "Unranked"} ·{" "}
              {milestone.solved} solved
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modes"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-800/80 text-slate-300 hover:bg-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="mb-3 grid grid-cols-4 gap-1 rounded-xl bg-slate-900/90 p-1">
          {(
            [
              { id: "daily", label: "Daily", Icon: Calendar },
              { id: "campaign", label: "Campaign", Icon: Layers },
              { id: "master", label: "Master", Icon: Sparkles },
              { id: "endless", label: "Endless", Icon: InfinityIcon },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              data-testid={`mode-tab-${id}`}
              onClick={() => setTab(id)}
              className={`flex min-h-[40px] items-center justify-center gap-1 rounded-lg px-1 text-[11px] font-semibold transition ${
                tab === id
                  ? id === "master"
                    ? "bg-violet-500/25 text-violet-200 ring-1 ring-violet-400/50"
                    : "bg-cyan-400/20 text-cyan-300 ring-1 ring-cyan-400/40"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              {label}
            </button>
          ))}
        </div>

        {tab === "campaign" && (
          <div className="space-y-2.5">
            <button
              type="button"
              data-testid="replay-tutorial-button"
              onClick={() => {
                onSelectTutorial();
                onClose();
              }}
              className="flex w-full min-h-[44px] items-center justify-between rounded-xl border border-cyan-400/40 bg-cyan-400/10 px-3.5 py-2 text-left transition hover:bg-cyan-400/20 active:scale-[0.98]"
            >
              <div>
                <div className="text-xs font-bold text-cyan-200">
                  Interactive Tutorial (3 quick steps)
                </div>
                <div className="text-[11px] text-slate-400">
                  Hands-on guide to blocking, CMY mixing &amp; pass filters
                </div>
              </div>
              <span className="rounded-lg bg-cyan-400/20 px-2 py-0.5 text-[11px] font-bold text-cyan-200">
                Play
              </span>
            </button>
            <div className="grid grid-cols-2 gap-2">
              {CAMPAIGN_LEVELS.map((lvl) => {
                const num = lvl.levelNumber ?? 1;
                const completed = progress.campaignCompleted.includes(num);
                const active = currentMode === "campaign" && currentLevel === num;
                return (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => {
                      onSelectCampaign(num);
                      onClose();
                    }}
                    className={`flex min-h-[56px] flex-col items-start justify-center rounded-xl border px-3 py-2 text-left transition active:scale-[0.98] ${
                      active
                        ? "border-cyan-400 bg-cyan-400/15"
                        : completed
                          ? "border-emerald-500/40 bg-emerald-500/10 hover:border-emerald-400/70"
                          : "border-slate-800 bg-slate-900/70 hover:border-slate-600"
                    }`}
                  >
                    <div className="flex w-full items-center justify-between text-[11px] font-bold">
                      <span className="text-cyan-300">
                        L{num} · {lvl.size}×{lvl.size}
                      </span>
                      {completed && <Check className="h-3.5 w-3.5 text-emerald-400" />}
                    </div>
                    <span className="truncate text-xs font-semibold text-white">
                      {lvl.title}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {tab === "master" && (
          <div className="space-y-2.5">
            <div className="rounded-xl border border-violet-500/35 bg-violet-950/30 px-3 py-2 text-[11px] leading-snug text-violet-100">
              <strong className="text-violet-300">Prism Master 6×6:</strong> Diagonal
              corner beams, Ultraviolet (◆) 16-color spectrum, directional slits (═ ║ ╳),
              and <strong className="text-white">2-item stacking</strong> on one tile.
            </div>
            <div className="grid grid-cols-2 gap-2">
              {MASTER_LEVELS.map((lvl) => {
                const num = lvl.levelNumber ?? 1;
                const completed = (progress.masterCompleted ?? []).includes(num);
                const active = currentMode === "master" && currentLevel === num;
                return (
                  <button
                    key={lvl.id}
                    type="button"
                    data-testid={`master-level-${num}`}
                    onClick={() => {
                      onSelectMaster(num);
                      onClose();
                    }}
                    className={`flex min-h-[60px] flex-col items-start justify-center rounded-xl border px-3 py-2 text-left transition active:scale-[0.98] ${
                      active
                        ? "border-violet-400 bg-violet-500/20"
                        : completed
                          ? "border-emerald-500/40 bg-emerald-500/10 hover:border-emerald-400/70"
                          : "border-slate-800 bg-slate-900/75 hover:border-violet-400/60"
                    }`}
                  >
                    <div className="flex w-full items-center justify-between text-[11px] font-bold">
                      <span className="text-violet-300">M{num} · 6×6</span>
                      {completed && <Check className="h-3.5 w-3.5 text-emerald-400" />}
                    </div>
                    <span className="truncate text-xs font-semibold text-white">
                      {lvl.title}
                    </span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              data-testid="master-endless-button"
              onClick={() => {
                onSelectMasterEndless();
                onClose();
              }}
              className="flex w-full min-h-[46px] items-center justify-between rounded-xl border border-violet-400/50 bg-violet-500/20 px-3.5 py-2 text-left transition hover:bg-violet-500/30 active:scale-[0.98]"
            >
              <div>
                <div className="text-xs font-bold text-violet-100">
                  Endless Prism Master · 6×6
                </div>
                <div className="text-[11px] text-violet-300/80">
                  Infinite generated diagonal + UV + stacking boards
                </div>
              </div>
              <span className="rounded-lg bg-violet-400/25 px-2.5 py-1 text-xs font-mono text-violet-100">
                {progress.endlessSolved.master ?? 0} solved
              </span>
            </button>
          </div>
        )}

        {tab === "daily" && (
          <div className="space-y-3">
            <div className="space-y-2.5 rounded-xl border border-cyan-400/35 bg-gradient-to-b from-cyan-950/35 to-slate-900/80 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-bold text-white">
                    Daily Lock · {dailyDate}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Deterministic 5×5 puzzle — same board worldwide
                  </div>
                </div>
                {dailyDone && (
                  <span className="shrink-0 rounded-full bg-emerald-500/20 px-2.5 py-1 text-[11px] font-bold text-emerald-300">
                    Solved · {dailyRecord.moves}m
                  </span>
                )}
              </div>
              <div className="text-xs text-slate-300">
                Cumulative Daily Locks solved:{" "}
                <strong className="text-cyan-300">{dailyCount}</strong> (never resets on
                missed days)
              </div>
              <button
                type="button"
                data-testid="play-today-daily"
                onClick={() => {
                  onSelectDaily(undefined, replayToday ? dailyDate : undefined);
                  onClose();
                }}
                className="w-full min-h-[44px] rounded-xl bg-cyan-400 font-bold text-slate-950 transition hover:bg-cyan-300 active:scale-[0.98]"
              >
                {canResumeToday ? "Resume Today's Lock" : replayToday ? "Replay Today's Lock" : "Play Daily Lock"}
              </button>
            </div>

            {/* Playable Daily Archive */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
              <div className="mb-2 flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-white">Daily Archive</div>
                  <div className="text-[11px] text-slate-400">
                    {archiveSolvedInWindow} / {archiveDates.length} past locks solved
                  </div>
                </div>
                {archiveCount < 90 && (
                  <button
                    type="button"
                    data-testid="archive-load-more"
                    onClick={() => setArchiveCount((c) => Math.min(90, c + 30))}
                    className="rounded-lg border border-slate-700 bg-slate-800/80 px-2 py-1 text-[11px] font-semibold text-slate-300 transition hover:border-cyan-400/50 hover:text-white active:scale-95"
                  >
                    +30 days
                  </button>
                )}
              </div>
              <div
                data-testid="daily-archive-grid"
                className="grid max-h-[200px] grid-cols-3 gap-1.5 overflow-y-auto pr-0.5"
              >
                {archiveDates.map((date) => {
                  const rec = progress.dailyCompletions[date];
                  const solved = Boolean(rec);
                  const active = currentMode === "daily" && activeDailyDate === date;
                  const { weekday, monthDay } = formatShortArchiveDate(date);
                  return (
                    <button
                      key={date}
                      type="button"
                      data-testid={`archive-date-${date}`}
                      onClick={() => {
                        onSelectDaily(date);
                        onClose();
                      }}
                      className={`flex min-h-[48px] flex-col items-start justify-center rounded-lg border px-2 py-1.5 text-left transition active:scale-[0.97] ${
                        active
                          ? "border-cyan-400 bg-cyan-400/20"
                          : solved
                            ? "border-emerald-500/40 bg-emerald-500/10 hover:border-emerald-400/70"
                            : "border-slate-800 bg-slate-950/60 hover:border-slate-600"
                      }`}
                    >
                      <div className="flex w-full items-center justify-between text-[10px] font-semibold text-slate-400">
                        <span>{weekday}</span>
                        {solved && <Check className="h-3 w-3 text-emerald-400" />}
                      </div>
                      <div className="flex w-full items-baseline justify-between gap-1">
                        <span className="text-[11px] font-bold text-white">{monthDay}</span>
                        {rec && (
                          <span className="font-mono text-[10px] text-emerald-300">
                            {rec.moves}m
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {dailyFooter}
          </div>
        )}

        {tab === "endless" && (
          <div className="space-y-2">
            {(
              [
                {
                  diff: "easy" as const,
                  title: "Easy · 4×4",
                  desc: "Opaque blockers, crisp intro deductions",
                  count: progress.endlessSolved.easy,
                  accent: "text-emerald-300 border-emerald-500/30",
                },
                {
                  diff: "medium" as const,
                  title: "Medium · 5×5",
                  desc: "Cross-grid Shadow & Obsidian intersections",
                  count: progress.endlessSolved.medium,
                  accent: "text-cyan-300 border-cyan-500/30",
                },
                {
                  diff: "hard" as const,
                  title: "Hard / Prismatic · 5×5",
                  desc: "Blockers + selective CMY Pass Filters",
                  count: progress.endlessSolved.hard,
                  accent: "text-pink-300 border-pink-500/30",
                },
                {
                  diff: "master" as const,
                  title: "Prism Master · 6×6",
                  desc: "Diagonal beams, UV spectrum, slits & 2-item stacking",
                  count: progress.endlessSolved.master ?? 0,
                  accent: "text-violet-300 border-violet-500/40",
                },
              ] as const
            ).map((tier) => (
              <button
                key={tier.diff}
                type="button"
                onClick={() => {
                  onSelectEndless(tier.diff);
                  onClose();
                }}
                className={`flex w-full min-h-[58px] items-center justify-between rounded-xl border bg-slate-900/75 px-3.5 py-2.5 text-left transition hover:bg-slate-800/80 active:scale-[0.98] ${tier.accent}`}
              >
                <div>
                  <div className="text-sm font-bold">{tier.title}</div>
                  <div className="text-[11px] text-slate-400">{tier.desc}</div>
                </div>
                <span className="rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-mono text-slate-200">
                  {tier.count} solved
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function WinOverlayModal({
  spec,
  simulation,
  moves,
  elapsedSeconds,
  hintsUsed,
  progress,
  onPrimaryAction,
  primaryLabel,
  onClose,
}: {
  spec: PuzzleSpec;
  simulation: SimulationResult;
  moves: number;
  elapsedSeconds: number;
  hintsUsed: number;
  progress: PlayerProgress;
  onPrimaryAction: () => void;
  primaryLabel: string;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const milestone = getCurrentAndNextMilestone(progress);

  const mins = Math.floor(elapsedSeconds / 60);
  const secs = String(elapsedSeconds % 60).padStart(2, "0");

  function buildShareGrid(): string {
    const emojiByMask: Record<ColorMask, string> = {
      0: "⬛",
      1: "🩵",
      2: "🩷",
      3: "🟦",
      4: "🟨",
      5: "🟩",
      6: "🟥",
      7: "⚪",
      8: "🟪",
      9: "🔵",
      10: "🪻",
      11: "🔷",
      12: "🟧",
      13: "🟢",
      14: "❤️",
      15: "🌟",
    };
    const rows = simulation.cellMasks.map((row) =>
      row.map((m) => emojiByMask[m]).join(""),
    );
    return `Chroma Lock — ${spec.title}\n${moves} moves · ${mins}:${secs}${hintsUsed === 0 ? " · Pure Logic" : ""}\n${rows.join("\n")}`;
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(buildShareGrid());
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Puzzle Solved"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="animate-modal-enter w-full max-w-sm rounded-2xl border border-emerald-400/40 bg-[#0E1525] p-5 shadow-[0_0_50px_rgba(16,185,129,0.25)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-400/20 text-emerald-300 ring-1 ring-emerald-400/40">
            <Trophy className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-white">Optical Lock Solved</h2>
            <p className="text-xs text-slate-400">{spec.title}</p>
          </div>
        </div>

        <div className="mb-4 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl border border-slate-800 bg-slate-900/80 py-2">
            <div className="text-base font-bold text-white">{moves}</div>
            <div className="text-[10px] uppercase tracking-wider text-slate-400">
              Moves
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/80 py-2">
            <div className="text-base font-bold text-white">
              {mins}:{secs}
            </div>
            <div className="text-[10px] uppercase tracking-wider text-slate-400">
              Time
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/80 py-2">
            <div className="text-base font-bold text-emerald-300">
              {hintsUsed === 0 ? "Pure" : `${hintsUsed}h`}
            </div>
            <div className="text-[10px] uppercase tracking-wider text-slate-400">
              Deduction
            </div>
          </div>
        </div>

        {/* Unfinished Momentum: closest upcoming milestone */}
        <div className="mb-4 rounded-xl border border-slate-800 bg-slate-900/75 p-3">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-semibold text-cyan-300">
              <Sparkles className="h-3.5 w-3.5" />
              {milestone.next
                ? `Next Rank: ${milestone.next.title}`
                : "Max Rank: Obsidian Master"}
            </span>
            <span className="font-mono text-[11px] text-slate-300">
              {milestone.next
                ? `${milestone.solved}/${milestone.next.requiredSolved}`
                : `${milestone.solved} solved`}
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-blue-400 to-pink-500 transition-all duration-500"
              style={{ width: `${milestone.percentToNext}%` }}
            />
          </div>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-700 active:scale-[0.98]"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
            {copied ? "Copied" : "Share"}
          </button>
          <button
            type="button"
            data-testid="win-primary-action"
            onClick={onPrimaryAction}
            className="flex-1 min-h-[46px] rounded-xl bg-cyan-400 px-4 text-sm font-extrabold text-slate-950 transition hover:bg-cyan-300 active:scale-[0.98]"
          >
            {primaryLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
