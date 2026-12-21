"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Calendar,
  ChevronDown,
  Cloud,
  Eraser,
  Lightbulb,
  LogIn,
  RotateCcw,
  Sparkles,
  Undo2,
  User,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { getCampaignLevel } from "@/engine/campaign";
import {
  generateDailyPuzzle,
  generatePuzzle,
  getLocalIsoDate,
} from "@/engine/generator";
import { MASTER_LEVELS, generateMasterPuzzle } from "@/engine/master";
import { simulateBoard } from "@/engine/simulator";
import { getClueDeltaText, getSmartHint } from "@/engine/solver";
import { TUTORIAL_STEPS, getTutorialStep } from "@/engine/tutorial";
import {
  COLOR_INFO,
  PIECE_LABELS,
  PLACEABLE_PIECES,
  type CellEntry,
  type Difficulty,
  type PieceType,
  type PlaceablePiece,
  type PlacementMap,
  type PuzzleSpec,
  type SmartHint,
  type ToolType,
  cellKey,
  getCellPlaceables,
  getInventoryCount,
  isStackablePiece,
  normalizeCellEntry,
} from "@/engine/types";
import {
  playClueLockHum,
  playEraseTick,
  playErrorBuzz,
  playPlaceClick,
  playWinChord,
} from "@/lib/audio";
import {
  type PlayerProgress,
  type PuzzleCompletionRecord,
  computeTotalSolved,
  createEmptyProgress,
  hasUnsyncedProgress,
  mergeCompletions,
  mergeProgress,
} from "@/lib/progress";
import {
  type SavedBoardState,
  loadLocalProgress,
  loadSavedEndlessBoard,
  loadSavedBoard,
  loadSavedTutorialBoard,
  loadTutorialCompleted,
  loadUserSettings,
  saveActiveBoard,
  saveLocalProgress,
  saveTutorialCompleted,
  saveUserSettings,
} from "@/lib/storage";
import { SignOutButton } from "@/components/sign-out-button";
import { HubTransferCard } from "@/components/hub-transfer-card";
import { apiFetch, hasHubApiBackend, type HubBridge } from "@/lib/hub-bridge";
import {
  buildDailyProgressReports,
  buildHubCompletions,
  buildHubStats,
} from "@/lib/hub-progress";
import {
  findNextUnsolvedArchiveDate,
  formatShortArchiveDate,
} from "@/lib/daily-archive";
import {
  CmyGuideModal,
  ModeSelectorModal,
  WinOverlayModal,
} from "./Modals";
import { type BurstParticle, OpticalBoard } from "./OpticalBoard";

interface InitialUser {
  id: string;
  name: string;
  email: string;
}

interface ChromaLockAppProps {
  initialUser: InitialUser | null;
  initialDailyPuzzle?: PuzzleSpec;
  skipTutorial?: boolean;
  hubBridge?: HubBridge;
  accountOpen?: boolean;
}

function defaultToolForSpec(spec: PuzzleSpec): ToolType {
  for (const p of PLACEABLE_PIECES) {
    if (getInventoryCount(spec.inventory, p) > 0) return p;
  }
  return "blocker";
}

function isEndlessSpec(spec: PuzzleSpec): boolean {
  return spec.mode === "endless" || (spec.mode === "master" && spec.levelNumber === undefined);
}

export function ChromaLockApp({ initialUser, initialDailyPuzzle, skipTutorial, hubBridge, accountOpen = false }: ChromaLockAppProps) {
  const [spec, setSpec] = useState<PuzzleSpec>(() =>
    (skipTutorial ? initialDailyPuzzle : undefined) ?? TUTORIAL_STEPS[0].spec,
  );
  const [placements, setPlacements] = useState<PlacementMap>({});
  const [history, setHistory] = useState<PlacementMap[]>([]);
  const [activeTool, setActiveTool] = useState<ToolType>("blocker");
  const [selectedClue, setSelectedClue] = useState<{ row: number; col: number } | null>(
    null,
  );
  const [focusedProjectorId, setFocusedProjectorId] = useState<string | null>(null);
  const [activeHint, setActiveHint] = useState<SmartHint | null>(null);
  const [hintStage, setHintStage] = useState<0 | 1 | 2>(0);
  const [aiTip, setAiTip] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  const [moves, setMoves] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [hasWonCurrent, setHasWonCurrent] = useState(false);
  const [showWinModal, setShowWinModal] = useState(false);

  const [symbolsMode, setSymbolsMode] = useState(false);
  const [muted, setMuted] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [showModes, setShowModes] = useState(false);
  const [showAccountMenu, setShowAccountMenu] = useState(false);
  const [cloudSynced, setCloudSynced] = useState(false);
  const [progress, setProgress] = useState<PlayerProgress>(createEmptyProgress);
  const progressRef = useRef<PlayerProgress>(createEmptyProgress());
  const syncProgressRef = useRef<(() => void) | null>(null);
  const [hubPaused, setHubPaused] = useState(false);

  const [shakeKey, setShakeKey] = useState(0);
  const [recentBurst, setRecentBurst] = useState<BurstParticle | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const [dailyDate, setDailyDate] = useState(getLocalIsoDate);
  const activeDailyDate = spec.mode === "daily" ? spec.seed?.slice("chroma-daily-".length) ?? dailyDate : null;
  const userId = initialUser?.id;
  const storageScope = hubBridge?.isEmbedded
    ? userId ? `hub:user:${encodeURIComponent(userId)}` : "hub:guest"
    : undefined;
  const simulation = useMemo(() => simulateBoard(spec, placements), [spec, placements]);
  const prevSatisfiedRef = useRef(0);
  const burstCounterRef = useRef(0);

  useEffect(() => {
    const unsubscribe = hubBridge?.onLifecycle((event) => {
      setHubPaused(event === "pause");
      if (event === "resume") {
        setDailyDate(getLocalIsoDate());
        syncProgressRef.current?.();
      }
    });
    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        setDailyDate(getLocalIsoDate());
        syncProgressRef.current?.();
      }
    }
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      unsubscribe?.();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [hubBridge]);

  // Hydrate settings, local progress, and resume in-progress board on mount
  useEffect(() => {
    let cancelled = false;
    let pending = Promise.resolve();
    const localProg = loadLocalProgress(storageScope);

    function syncProgress() {
      if (!userId || !hasHubApiBackend()) return;
      pending = pending.then(async () => {
        if (cancelled) return;
        const response = await apiFetch("/api/progress", { cache: "no-store" });
        if (!response.ok || cancelled) return;
        const data = (await response.json()) as {
          progress?: PlayerProgress;
          synced?: boolean;
          needsBackfill?: boolean;
        };
        if (!data.synced || !data.progress || cancelled) return;
        let cloud = data.progress;
        const local = progressRef.current;
        if (data.needsBackfill || hasUnsyncedProgress(local, cloud)) {
          const saved = await apiFetch("/api/progress", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ progress: local }),
          });
          if (!saved.ok || cancelled) return;
          const result = (await saved.json()) as { progress?: PlayerProgress; synced?: boolean };
          if (!result.synced || !result.progress || cancelled) return;
          cloud = result.progress;
        }
        const merged = mergeProgress(cloud, progressRef.current);
        progressRef.current = merged;
        setProgress(merged);
        saveLocalProgress(merged, storageScope);
        if (merged.tutorialCompleted) {
          saveTutorialCompleted(true, storageScope);
        }
        setCloudSynced(true);
      }).catch(() => {});
    }
    syncProgressRef.current = syncProgress;
    window.addEventListener("online", syncProgress);

    queueMicrotask(() => {
      if (cancelled) return;
      const settings = loadUserSettings();
      setSymbolsMode(settings.symbolsMode);
      setMuted(settings.muted);
      progressRef.current = localProg;
      setProgress(localProg);

      const tutorialDone = loadTutorialCompleted(storageScope) || Boolean(localProg.tutorialCompleted);
      const targetBoard = loadSavedBoard(storageScope, initialDailyPuzzle?.id);
      const tutorialBoard = initialDailyPuzzle && !skipTutorial && !tutorialDone
        ? loadSavedTutorialBoard(storageScope)
        : null;
      const startTutorial = initialDailyPuzzle && !skipTutorial && !tutorialDone && (tutorialBoard || !targetBoard);
      const saved = startTutorial ? tutorialBoard : targetBoard;
      if (tutorialDone && !localProg.tutorialCompleted) {
        const withTutorial: PlayerProgress = { ...localProg, tutorialCompleted: true };
        progressRef.current = withTutorial;
        setProgress(withTutorial);
        saveLocalProgress(withTutorial, storageScope);
      }
      if (saved) {
        let restoredSpec: PuzzleSpec | null = null;
        if (initialDailyPuzzle && !startTutorial) {
          restoredSpec = initialDailyPuzzle;
        } else if (saved.mode === "tutorial" && saved.levelNumber) {
          restoredSpec = getTutorialStep(saved.levelNumber).spec;
        } else if (saved.mode === "campaign" && saved.levelNumber) {
          restoredSpec = getCampaignLevel(saved.levelNumber);
        } else if (saved.mode === "master") {
          if (saved.levelNumber) {
            restoredSpec =
              MASTER_LEVELS.find((l) => l.levelNumber === saved.levelNumber) ??
              MASTER_LEVELS[0];
          } else if (saved.seed) {
            restoredSpec = generateMasterPuzzle(saved.seed);
          }
        } else if (saved.mode === "daily" && saved.seed) {
          const datePart = saved.seed.replace("chroma-daily-", "");
          restoredSpec = generateDailyPuzzle(datePart);
        } else if (saved.mode === "endless" && saved.seed) {
          restoredSpec =
            saved.difficulty === "master"
              ? generateMasterPuzzle(saved.seed)
              : generatePuzzle({
                  difficulty: saved.difficulty,
                  seed: saved.seed,
                  mode: "endless",
                });
        }
        if (restoredSpec && restoredSpec.id === saved.puzzleId) {
          setSpec(restoredSpec);
          setPlacements(saved.placements ?? {});
          setActiveTool(defaultToolForSpec(restoredSpec));
          setMoves(saved.moves ?? 0);
          setElapsedSeconds(saved.elapsedSeconds ?? 0);
          setHintsUsed(saved.hintsUsed ?? 0);
          const sim = simulateBoard(restoredSpec, saved.placements ?? {});
          prevSatisfiedRef.current = sim.clueStatus.filter((c) => c.satisfied).length;
          setHasWonCurrent(Boolean(saved.recordedWin || sim.isSolved));
        }
      } else if (!startTutorial && (initialDailyPuzzle || tutorialDone)) {
        const dailySpec = initialDailyPuzzle ?? generateDailyPuzzle(getLocalIsoDate());
        setSpec(dailySpec);
        setActiveTool(defaultToolForSpec(dailySpec));
      }
      setHydrated(true);
      syncProgress();
    });

    return () => {
      cancelled = true;
      syncProgressRef.current = null;
      window.removeEventListener("online", syncProgress);
    };
  }, [initialDailyPuzzle, skipTutorial, storageScope, userId]);

  useEffect(() => {
    if (!hydrated || !hubBridge?.isEmbedded) return;
    const reports = buildDailyProgressReports(progress);
    const stats = buildHubStats(progress);
    const completions = buildHubCompletions(progress);
    void hubBridge.reportProgress(reports, { stats, progress, completions });
  }, [hydrated, hubBridge, progress]);

  const dailyInProgress = Boolean(activeDailyDate && moves > 0 && !hasWonCurrent && !progress.dailyCompletions[activeDailyDate]);
  useEffect(() => {
    if (hydrated && hubBridge?.isEmbedded && activeDailyDate && dailyInProgress) {
      void hubBridge.reportProgress({
        date: activeDailyDate,
        status: "in-progress",
        updatedAt: new Date().toISOString(),
      });
    }
  }, [hydrated, hubBridge, activeDailyDate, dailyInProgress]);

  // Persist user settings
  useEffect(() => {
    if (!hydrated) return;
    saveUserSettings({ symbolsMode, muted });
  }, [symbolsMode, muted, hydrated]);

  // Persist active board state
  useEffect(() => {
    if (!hydrated) return;
    saveActiveBoard({
      puzzleId: spec.id,
      mode: spec.mode,
      levelNumber: spec.levelNumber,
      difficulty: spec.difficulty,
      seed: spec.seed,
      placements,
      moves,
      elapsedSeconds,
      hintsUsed,
      recordedWin: hasWonCurrent && (spec.mode === "daily" || isEndlessSpec(spec)) ? true : undefined,
    }, storageScope);
  }, [spec, placements, moves, elapsedSeconds, hintsUsed, hasWonCurrent, hydrated, storageScope]);

  // Elapsed timer while actively playing
  const timerWon = spec.mode === "daily" || isEndlessSpec(spec) ? simulation.isSolved : hasWonCurrent;
  useEffect(() => {
    if (!hydrated || timerWon || showGuide || showModes || hubPaused || accountOpen) return;
    const id = setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [hydrated, timerWon, showGuide, showModes, hubPaused, accountOpen]);

  // Handle clue-lock audio feedback and win transition directly on board mutation
  const evaluateBoardOutcome = useCallback(
    (nextPlacements: PlacementMap, nextMoves: number, nextHints: number) => {
      const nextSim = simulateBoard(spec, nextPlacements);
      const satisfiedNow = nextSim.clueStatus.filter((c) => c.satisfied).length;
      if (satisfiedNow > prevSatisfiedRef.current && !nextSim.isSolved) {
        playClueLockHum(muted, satisfiedNow);
      }
      prevSatisfiedRef.current = satisfiedNow;

      if (nextSim.isSolved && !hasWonCurrent) {
        setHasWonCurrent(true);
        setActiveHint(null);
        setHintStage(0);
        setAiTip(null);

        const completedAt = new Date().toISOString();
        const completionRecord: PuzzleCompletionRecord = {
          id: `${spec.mode}:${spec.id}:${completedAt}`,
          puzzleId: spec.id,
          mode: spec.mode,
          ...(spec.levelNumber !== undefined ? { levelNumber: spec.levelNumber } : {}),
          difficulty: spec.difficulty,
          date: activeDailyDate ?? completedAt.slice(0, 10),
          ...(spec.seed ? { seed: spec.seed } : {}),
          moves: nextMoves,
          seconds: elapsedSeconds,
          hintsUsed: nextHints,
          completedAt,
        };

        if (spec.mode === "tutorial") {
          if (spec.levelNumber === TUTORIAL_STEPS.length) {
            saveTutorialCompleted(true, storageScope);
            playWinChord(muted);
            const prev = progressRef.current;
            const next: PlayerProgress = {
              ...prev,
              tutorialCompleted: true,
              completions: mergeCompletions([completionRecord], prev.completions ?? []),
              updatedAt: completedAt,
            };
            progressRef.current = next;
            setProgress(next);
            saveLocalProgress(next, storageScope);
            syncProgressRef.current?.();
          } else {
            playClueLockHum(muted, 6);
          }
          return;
        }

        playWinChord(muted);

        const prev = progressRef.current;
        const next: PlayerProgress = {
          campaignCompleted: [...prev.campaignCompleted],
          masterCompleted: [...(prev.masterCompleted ?? [])],
          dailyCompletions: { ...prev.dailyCompletions },
          endlessSolved: {
            easy: prev.endlessSolved.easy,
            medium: prev.endlessSolved.medium,
            hard: prev.endlessSolved.hard,
            master: prev.endlessSolved.master ?? 0,
          },
          tutorialCompleted: Boolean(prev.tutorialCompleted),
          completions: mergeCompletions([completionRecord], prev.completions ?? []),
          totalSolved: prev.totalSolved,
          updatedAt: completedAt,
        };

        if (spec.mode === "campaign" && spec.levelNumber) {
          if (!next.campaignCompleted.includes(spec.levelNumber)) {
            next.campaignCompleted.push(spec.levelNumber);
            next.campaignCompleted.sort((a, b) => a - b);
          }
        } else if (spec.mode === "master" && spec.levelNumber) {
          if (!next.masterCompleted!.includes(spec.levelNumber)) {
            next.masterCompleted!.push(spec.levelNumber);
            next.masterCompleted!.sort((a, b) => a - b);
          }
        } else if (spec.mode === "master") {
          next.endlessSolved.master = (next.endlessSolved.master ?? 0) + 1;
        } else if (activeDailyDate) {
          const existing = next.dailyCompletions[activeDailyDate];
          if (
            !existing ||
            nextMoves < existing.moves ||
            (nextMoves === existing.moves && elapsedSeconds < existing.seconds)
          ) {
            next.dailyCompletions[activeDailyDate] = {
              date: activeDailyDate,
              moves: nextMoves,
              seconds: elapsedSeconds,
              hintsUsed: nextHints,
              completedAt,
            };
          }
        } else if (spec.mode === "endless") {
          if (spec.difficulty === "master") {
            next.endlessSolved.master = (next.endlessSolved.master ?? 0) + 1;
          } else {
            next.endlessSolved[spec.difficulty] += 1;
          }
        }

        next.totalSolved = computeTotalSolved(next);
        progressRef.current = next;
        setProgress(next);
        saveLocalProgress(next, storageScope);
        syncProgressRef.current?.();
        void hubBridge?.notifyBreakPoint("round_complete").catch(() => {});

        setTimeout(() => setShowWinModal(true), 240);
      }
    },
    [spec, muted, hasWonCurrent, activeDailyDate, elapsedSeconds, storageScope, hubBridge],
  );

  const loadPuzzle = useCallback((nextSpec: PuzzleSpec, saved?: SavedBoardState | null) => {
    const nextPlacements = saved?.placements ?? {};
    setSpec(nextSpec);
    setPlacements(nextPlacements);
    setHistory([]);
    setActiveTool(defaultToolForSpec(nextSpec));
    setSelectedClue(null);
    setFocusedProjectorId(null);
    setActiveHint(null);
    setHintStage(0);
    setAiTip(null);
    setMoves(saved?.moves ?? 0);
    setElapsedSeconds(saved?.elapsedSeconds ?? 0);
    setHintsUsed(saved?.hintsUsed ?? 0);
    setShowWinModal(false);
    const sim = simulateBoard(nextSpec, nextPlacements);
    setHasWonCurrent(Boolean(saved?.recordedWin || sim.isSolved));
    prevSatisfiedRef.current = sim.clueStatus.filter((c) => c.satisfied).length;
  }, []);

  const handleSelectDaily = useCallback(
    (dateStr?: string, replayDate?: string) => {
      const today = getLocalIsoDate();
      setDailyDate(today);
      const targetDate =
        dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr) && dateStr <= today
          ? dateStr
          : today;
      const nextSpec = generateDailyPuzzle(targetDate);
      loadPuzzle(nextSpec, replayDate === targetDate ? null : loadSavedBoard(storageScope, nextSpec.id));
    },
    [loadPuzzle, storageScope],
  );

  const canResumeDaily = (date: string) => {
    const dailySpec = generateDailyPuzzle(date);
    if (dailySpec.id === spec.id) return !hasWonCurrent && !simulation.isSolved;
    const saved = loadSavedBoard(storageScope, dailySpec.id);
    return Boolean(saved && !saved.recordedWin && !simulateBoard(dailySpec, saved.placements).isSolved);
  };

  const handleSelectTutorial = useCallback(
    (stepNumber = 1) => {
      loadPuzzle(getTutorialStep(stepNumber).spec);
    },
    [loadPuzzle],
  );

  const handleAdvanceTutorial = useCallback(() => {
    const currentStep = spec.levelNumber ?? 1;
    if (currentStep < TUTORIAL_STEPS.length) {
      loadPuzzle(getTutorialStep(currentStep + 1).spec);
    } else {
      saveTutorialCompleted(true, storageScope);
      handleSelectDaily();
    }
  }, [spec.levelNumber, loadPuzzle, storageScope, handleSelectDaily]);

  const handleSkipTutorial = useCallback(() => {
    saveTutorialCompleted(true, storageScope);
    handleSelectDaily();
  }, [handleSelectDaily, storageScope]);

  const handleSelectCampaign = useCallback(
    (levelNumber: number) => {
      loadPuzzle(getCampaignLevel(levelNumber));
    },
    [loadPuzzle],
  );

  const handleSelectMaster = useCallback(
    (levelNumber: number) => {
      const lvl =
        MASTER_LEVELS.find((l) => l.levelNumber === levelNumber) ?? MASTER_LEVELS[0];
      loadPuzzle(lvl);
    },
    [loadPuzzle],
  );

  const handleSelectEndless = useCallback(
    (difficulty: Difficulty) => {
      const saved = loadSavedEndlessBoard(difficulty, storageScope);
      if (saved?.seed && !saved.recordedWin) {
        const nextSpec = difficulty === "master"
          ? generateMasterPuzzle(saved.seed)
          : generatePuzzle({ difficulty, seed: saved.seed, mode: "endless" });
        if (nextSpec.id === saved.puzzleId && !simulateBoard(nextSpec, saved.placements).isSolved) {
          loadPuzzle(nextSpec, saved);
          return;
        }
      }
      if (difficulty === "master") {
        const seed = `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
        loadPuzzle(generateMasterPuzzle(seed));
        return;
      }
      loadPuzzle(generatePuzzle({ difficulty, mode: "endless" }));
    },
    [loadPuzzle, storageScope],
  );

  const handleSelectMasterEndless = useCallback(
    () => handleSelectEndless("master"),
    [handleSelectEndless],
  );

  const handleTileTap = useCallback(
    (row: number, col: number) => {
      const key = cellKey(row, col);
      const currentEntry = placements[key];
      const currentPlaceables = getCellPlaceables(currentEntry);
      let nextEntry: CellEntry | undefined = undefined;
      let placedPiece: PlaceablePiece | null = null;

      if (activeTool === "eraser") {
        if (!currentEntry || currentEntry === "empty") return;
        nextEntry = undefined;
      } else if (activeTool === "safe") {
        nextEntry = currentEntry === "safe" ? undefined : "safe";
      } else {
        // Placeable piece tool (blocker, filter, or directional slit)
        const alreadyHasTool = currentPlaceables.includes(activeTool);

        if (alreadyHasTool) {
          // Tapping with an item already on the tile pops that item off the cell/stack
          const remainingOnCell = currentPlaceables.filter((p) => p !== activeTool);
          nextEntry = normalizeCellEntry(remainingOnCell);
        } else {
          // Check inventory budget before placing
          const remaining =
            getInventoryCount(spec.inventory, activeTool) -
            simulation.inventoryUsed[activeTool];
          if (remaining <= 0) {
            playErrorBuzz(muted);
            setShakeKey((k) => k + 1);
            return;
          }

          // Stack up to 2 compatible items on one cell when allowStacking is enabled!
          if (
            spec.allowStacking &&
            isStackablePiece(activeTool) &&
            currentPlaceables.length === 1 &&
            isStackablePiece(currentPlaceables[0])
          ) {
            nextEntry = [currentPlaceables[0], activeTool];
            placedPiece = activeTool;
          } else if (spec.allowStacking && currentPlaceables.length >= 2) {
            // Stack full (max 2) — buzz gently so player pops or clears first
            playErrorBuzz(muted);
            setShakeKey((k) => k + 1);
            return;
          } else {
            nextEntry = activeTool;
            placedPiece = activeTool;
          }
        }
      }

      const nextPlacements: PlacementMap = { ...placements };
      if (!nextEntry || nextEntry === "empty") {
        delete nextPlacements[key];
      } else {
        nextPlacements[key] = nextEntry;
      }
      const nextMoves = moves + 1;

      setHistory((prev) => [...prev.slice(-39), placements]);
      setPlacements(nextPlacements);
      setMoves(nextMoves);
      setActiveHint(null);
      setHintStage(0);
      setAiTip(null);

      if (!placedPiece) {
        playEraseTick(muted);
      } else {
        playPlaceClick(muted, placedPiece !== "blocker");
        setShakeKey((k) => k + 1);
        burstCounterRef.current += 1;
        setRecentBurst({
          id: burstCounterRef.current,
          row,
          col,
          color: PIECE_LABELS[placedPiece].colorHex,
        });
      }

      evaluateBoardOutcome(nextPlacements, nextMoves, hintsUsed);
    },
    [
      activeTool,
      placements,
      moves,
      hintsUsed,
      spec.inventory,
      spec.allowStacking,
      simulation.inventoryUsed,
      muted,
      evaluateBoardOutcome,
    ],
  );

  const handleTileSafeToggle = useCallback(
    (row: number, col: number) => {
      const key = cellKey(row, col);
      const current = placements[key] ?? "empty";
      const nextPiece: PieceType = current === "safe" ? "empty" : "safe";

      setHistory((prev) => [...prev.slice(-39), placements]);
      setPlacements((prev) => {
        const next = { ...prev };
        if (nextPiece === "empty") delete next[key];
        else next[key] = "safe";
        return next;
      });
      playEraseTick(muted);
    },
    [placements, muted],
  );

  const handleClueTap = useCallback((row: number, col: number) => {
    setSelectedClue((prev) =>
      prev && prev.row === row && prev.col === col ? null : { row, col },
    );
  }, []);

  const handleProjectorTap = useCallback((projectorId: string) => {
    setFocusedProjectorId((prev) => (prev === projectorId ? null : projectorId));
  }, []);

  const handleUndo = useCallback(() => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setPlacements(prev);
    setActiveHint(null);
    setHintStage(0);
    setAiTip(null);
    playEraseTick(muted);
  }, [history, muted]);

  const handleReset = useCallback(() => {
    const endless = isEndlessSpec(spec);
    if (endless) {
      if (hasWonCurrent) {
        handleSelectEndless(spec.difficulty);
        playEraseTick(muted);
        return;
      }
      setMoves(0);
      setElapsedSeconds(0);
      setHintsUsed(0);
    }
    if (spec.mode === "daily" && hasWonCurrent) {
      loadPuzzle(spec);
      playEraseTick(muted);
      return;
    }
    if (Object.keys(placements).length > 0) {
      setHistory((h) => [...h.slice(-39), placements]);
    } else if (!endless) return;
    setPlacements({});
    setActiveHint(null);
    setHintStage(0);
    setAiTip(null);
    setSelectedClue(null);
    setFocusedProjectorId(null);
    playEraseTick(muted);
  }, [placements, hasWonCurrent, handleSelectEndless, loadPuzzle, spec, muted]);

  const handleSmartHint = useCallback(() => {
    if (simulation.isSolved) return;
    const nextStage: 1 | 2 = hintStage === 1 ? 2 : 1;
    const hint = getSmartHint(spec, placements, nextStage);
    if (!hint) return;

    setActiveHint(hint);
    setHintStage(nextStage);
    setHintsUsed((h) => h + 1);
    setAiTip(null);

    if (hint.highlightClue) {
      setSelectedClue(hint.highlightClue);
    }
    if (hint.highlightProjectorId) {
      setFocusedProjectorId(hint.highlightProjectorId);
    }

    // If Stage 2 reveal, apply the revealed cell directly for zero-friction learning
    if (nextStage === 2 && hint.revealCell) {
      const { row, col, piece } = hint.revealCell;
      const key = cellKey(row, col);
      const nextPlacements: PlacementMap = { ...placements };
      if (piece === "empty") delete nextPlacements[key];
      else nextPlacements[key] = piece;
      const nextMoves = moves + 1;
      const nextHints = hintsUsed + 1;

      setHistory((prev) => [...prev.slice(-39), placements]);
      setPlacements(nextPlacements);
      setMoves(nextMoves);
      playPlaceClick(muted, piece !== "blocker");
      evaluateBoardOutcome(nextPlacements, nextMoves, nextHints);
    }
  }, [
    hintStage,
    placements,
    moves,
    hintsUsed,
    simulation.isSolved,
    spec,
    muted,
    evaluateBoardOutcome,
  ]);

  const handleAiCoach = useCallback(async () => {
    const nudge = activeHint ?? getSmartHint(spec, placements, 1);
    if (!nudge) return;
    setAiLoading(true);
    setAiTip(null);

    const remParts = PLACEABLE_PIECES.filter(
      (p) => getInventoryCount(spec.inventory, p) > 0,
    ).map(
      (p) =>
        `${getInventoryCount(spec.inventory, p) - simulation.inventoryUsed[p]} ${PIECE_LABELS[p].name}`,
    );

    try {
      const res = await apiFetch("/api/ai-coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          puzzleTitle: spec.title,
          nudgeMessage: nudge.message,
          cluesSatisfied: simulation.clueStatus.filter((c) => c.satisfied).length,
          totalClues: simulation.clueStatus.length,
          remainingPieces: remParts.join(", "),
        }),
      });
      const data = (await res.json()) as { ok?: boolean; tip?: string; message?: string };
      if (data.ok && data.tip) {
        setAiTip(data.tip);
      } else {
        setAiTip(data.message ?? "AI Coach is unavailable right now.");
      }
    } catch {
      setAiTip("Could not reach AI Coach right now.");
    } finally {
      setAiLoading(false);
    }
  }, [activeHint, placements, simulation, spec]);

  const nextUnsolvedArchiveDate = useMemo(
    () =>
      findNextUnsolvedArchiveDate(
        dailyDate,
        progress.dailyCompletions,
        activeDailyDate ?? undefined,
      ),
    [dailyDate, progress.dailyCompletions, activeDailyDate],
  );

  // Win primary action (1-tap <300ms instant next level / archive / play again)
  const winPrimaryAction = useCallback(() => {
    if (spec.mode === "daily") {
      if (activeDailyDate && activeDailyDate !== dailyDate && !progress.dailyCompletions[dailyDate]) {
        handleSelectDaily();
      } else if (nextUnsolvedArchiveDate) {
        handleSelectDaily(nextUnsolvedArchiveDate);
      } else {
        handleSelectEndless("medium");
      }
    } else if (spec.mode === "campaign" && spec.levelNumber && spec.levelNumber < 8) {
      handleSelectCampaign(spec.levelNumber + 1);
    } else if (
      spec.mode === "master" &&
      spec.levelNumber &&
      spec.levelNumber < MASTER_LEVELS.length
    ) {
      handleSelectMaster(spec.levelNumber + 1);
    } else if (spec.mode === "master") {
      handleSelectMasterEndless();
    } else if (spec.mode === "endless") {
      handleSelectEndless(spec.difficulty);
    } else {
      handleSelectDaily();
    }
  }, [
    spec,
    activeDailyDate,
    dailyDate,
    progress.dailyCompletions,
    nextUnsolvedArchiveDate,
    handleSelectDaily,
    handleSelectCampaign,
    handleSelectMaster,
    handleSelectMasterEndless,
    handleSelectEndless,
  ]);

  const winPrimaryLabel =
    spec.mode === "daily"
      ? activeDailyDate && activeDailyDate !== dailyDate && !progress.dailyCompletions[dailyDate]
        ? "Play Today's Lock"
        : nextUnsolvedArchiveDate
          ? `Archive · ${formatShortArchiveDate(nextUnsolvedArchiveDate).monthDay}`
          : "Play Endless 5×5"
      : spec.mode === "campaign" && spec.levelNumber && spec.levelNumber < 8
        ? `Next: Level ${spec.levelNumber + 1}`
        : spec.mode === "master" &&
            spec.levelNumber &&
            spec.levelNumber < MASTER_LEVELS.length
          ? `Next: Master ${spec.levelNumber + 1}`
          : spec.mode === "master"
            ? "Next Master 6×6"
            : spec.mode === "endless"
              ? "Play Again"
              : "Play Daily Lock";

  const selectedClueStatus = useMemo(() => {
    if (!selectedClue) return null;
    return (
      simulation.clueStatus.find(
        (c) => c.row === selectedClue.row && c.col === selectedClue.col,
      ) ?? null
    );
  }, [selectedClue, simulation.clueStatus]);

  const satisfiedCount = simulation.clueStatus.filter((c) => c.satisfied).length;
  const totalClues = simulation.clueStatus.length;

  const availablePlaceables: PlaceablePiece[] = useMemo(
    () => PLACEABLE_PIECES.filter((p) => getInventoryCount(spec.inventory, p) > 0),
    [spec.inventory],
  );

  const activeTutorialStep = useMemo(() => {
    if (spec.mode !== "tutorial") return null;
    return getTutorialStep(spec.levelNumber ?? 1);
  }, [spec.mode, spec.levelNumber]);

  const tutorialNeedsToolSelect = Boolean(
    activeTutorialStep &&
      !hasWonCurrent &&
      activeTutorialStep.requiredTool &&
      activeTool !== activeTutorialStep.requiredTool,
  );

  const beaconCell = useMemo(() => {
    if (activeTutorialStep) {
      if (hasWonCurrent || tutorialNeedsToolSelect) return null;
      return activeTutorialStep.targetCell;
    }
    if (
      spec.mode === "campaign" &&
      spec.levelNumber === 1 &&
      moves === 0 &&
      Object.keys(placements).length === 0
    ) {
      return { row: 1, col: 0 };
    }
    return null;
  }, [activeTutorialStep, hasWonCurrent, tutorialNeedsToolSelect, spec.mode, spec.levelNumber, moves, placements]);

  const beaconLabel = activeTutorialStep ? "Tap" : undefined;

  return (
    <div inert={hubPaused} className="flex h-[100dvh] w-full flex-col overflow-hidden bg-[#070B14] text-slate-100">
      {/* Top HUD (~48px) */}
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800/80 bg-[#0B0F1A]/90 px-3 py-2 backdrop-blur-md">
        <button
          type="button"
          data-testid="mode-pill"
          onClick={() => setShowModes(true)}
          className="flex min-h-[38px] max-w-[54%] items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/90 px-2.5 py-1 text-left transition hover:border-cyan-400/60 active:scale-[0.98]"
        >
          <span
            className={`h-2.5 w-2.5 shrink-0 rounded-full ${
              spec.mode === "master"
                ? "bg-violet-400 shadow-[0_0_8px_#A855F7]"
                : "bg-cyan-400 shadow-[0_0_8px_#00E5FF]"
            }`}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <div className="truncate text-xs font-extrabold tracking-tight text-white">
              {spec.mode === "tutorial"
                ? `Tutorial ${spec.levelNumber ?? 1}/${TUTORIAL_STEPS.length}`
                : spec.mode === "campaign"
                  ? `L${spec.levelNumber} · ${spec.title}`
                  : spec.mode === "master"
                    ? spec.levelNumber
                      ? `M${spec.levelNumber} · ${spec.title}`
                      : "Prism Master 6×6"
                    : spec.mode === "daily"
                      ? activeDailyDate && activeDailyDate !== dailyDate
                        ? `Archive · ${formatShortArchiveDate(activeDailyDate).monthDay}`
                        : "Daily Lock · Today"
                      : `${spec.difficulty[0].toUpperCase()}${spec.difficulty.slice(1)} Lock`}
            </div>
          </div>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
        </button>

        <div className="flex items-center gap-1.5">
          {/* Colorblind Symbols Mode Toggle */}
          <button
            type="button"
            data-testid="symbols-toggle"
            aria-label="Toggle colorblind symbols"
            aria-pressed={symbolsMode}
            onClick={() => setSymbolsMode((v) => !v)}
            className={`flex h-9 min-w-[44px] items-center justify-center rounded-lg border px-2 text-[11px] font-bold tracking-tight transition active:scale-95 ${
              symbolsMode
                ? "border-cyan-400 bg-cyan-400/20 text-cyan-200 shadow-[0_0_10px_rgba(0,229,255,0.25)]"
                : "border-slate-700/80 bg-slate-900/80 text-slate-300 hover:border-slate-500"
            }`}
          >
            ▲●■
          </button>

          {/* Audio Mute */}
          <button
            type="button"
            aria-label={muted ? "Unmute audio" : "Mute audio"}
            aria-pressed={muted}
            onClick={() => setMuted((m) => !m)}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900/80 text-slate-300 transition hover:border-slate-500 hover:text-white active:scale-95"
          >
            {muted ? <VolumeX className="h-4 w-4 text-slate-500" /> : <Volume2 className="h-4 w-4" />}
          </button>

          {/* Account / Sign In */}
          {initialUser ? (
            <div className="relative">
              <button
                type="button"
                aria-label="Account menu"
                onClick={() => setShowAccountMenu((v) => !v)}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-cyan-500/40 bg-cyan-500/15 text-cyan-200 transition hover:bg-cyan-500/25 active:scale-95"
              >
                <User className="h-4 w-4" />
              </button>
              {showAccountMenu && (
                <div className="animate-modal-enter absolute right-0 top-11 z-40 w-52 rounded-xl border border-slate-700 bg-[#0E1525] p-3 shadow-2xl">
                  <div className="truncate text-xs font-bold text-white">
                    {initialUser.name || initialUser.email}
                  </div>
                  <div className="mb-2 flex items-center gap-1 text-[11px] text-slate-400">
                    <Cloud className="h-3 w-3 text-emerald-400" />
                    {cloudSynced ? "Progress synced" : "Local + cloud ready"}
                  </div>
                  {hubBridge?.isEmbedded ? (
                    <Link href="/auth" className="block rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-center text-xs font-semibold text-slate-200 hover:bg-slate-700">
                      Manage in The Margin
                    </Link>
                  ) : (
                    <SignOutButton className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-700" />
                  )}
                </div>
              )}
            </div>
          ) : (
            <Link
              href="/auth"
              aria-label="Sign in to sync progress"
              className="flex h-9 items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-900/80 px-2.5 text-xs font-semibold text-slate-200 transition hover:border-cyan-400/60 hover:text-cyan-200"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign in</span>
            </Link>
          )}
        </div>
      </header>

      {/* Clue Inspector / Interactive Tutorial / Smart Hint Bar */}
      <section
        aria-live="polite"
        data-testid="clue-inspector"
        className="mx-auto flex w-full max-w-md shrink-0 items-center justify-between gap-2 px-3 pt-2 pb-1"
      >
        {activeTutorialStep ? (
          <div
            data-testid="tutorial-banner"
            className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs transition-colors ${
              hasWonCurrent
                ? "border-emerald-400/60 bg-emerald-950/50 text-emerald-100"
                : "border-cyan-400/50 bg-cyan-950/40 text-cyan-50"
            }`}
          >
            <div className="min-w-0 flex-1">
              <div className="mb-0.5 flex items-center gap-1.5">
                <span className="font-extrabold text-cyan-300">
                  {activeTutorialStep.headline}
                </span>
                <span className="flex items-center gap-1" aria-hidden="true">
                  {TUTORIAL_STEPS.map((st) => (
                    <span
                      key={st.stepNumber}
                      className={`h-1.5 w-1.5 rounded-full ${
                        st.stepNumber < activeTutorialStep.stepNumber ||
                        (st.stepNumber === activeTutorialStep.stepNumber && hasWonCurrent)
                          ? "bg-emerald-400"
                          : st.stepNumber === activeTutorialStep.stepNumber
                            ? "bg-cyan-300"
                            : "bg-slate-600"
                      }`}
                    />
                  ))}
                </span>
              </div>
              <p className="leading-snug text-slate-200">
                {hasWonCurrent
                  ? activeTutorialStep.successMessage
                  : tutorialNeedsToolSelect && activeTutorialStep.selectToolPrompt
                    ? activeTutorialStep.selectToolPrompt
                    : activeTutorialStep.prompt}
              </p>
            </div>
            {hasWonCurrent ? (
              <button
                type="button"
                data-testid="tutorial-next"
                onClick={handleAdvanceTutorial}
                className="shrink-0 min-h-[38px] rounded-lg bg-emerald-400 px-3 py-1.5 text-xs font-extrabold text-slate-950 transition hover:bg-emerald-300 active:scale-95"
              >
                {activeTutorialStep.stepNumber < TUTORIAL_STEPS.length
                  ? "Next →"
                  : "Play Daily →"}
              </button>
            ) : (
              <button
                type="button"
                data-testid="tutorial-skip"
                onClick={handleSkipTutorial}
                className="shrink-0 min-h-[34px] rounded-lg border border-slate-700 bg-slate-900/80 px-2.5 py-1 text-[11px] font-semibold text-slate-300 transition hover:border-slate-500 hover:text-white active:scale-95"
              >
                Skip
              </button>
            )}
          </div>
        ) : aiTip ? (
          <div className="flex w-full items-start justify-between gap-2 rounded-xl border border-cyan-400/40 bg-cyan-950/40 px-3 py-2 text-xs text-cyan-100">
            <div className="flex items-start gap-2">
              <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-300" />
              <span className="leading-snug">{aiTip}</span>
            </div>
            <button
              type="button"
              onClick={() => setAiTip(null)}
              aria-label="Dismiss AI tip"
              className="shrink-0 text-slate-400 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : activeHint ? (
          <div className="flex w-full items-center justify-between gap-2 rounded-xl border border-amber-400/40 bg-amber-950/35 px-3 py-1.5 text-xs text-amber-100">
            <div className="min-w-0 flex-1 leading-snug">
              <span className="mr-1.5 font-bold text-amber-300">
                {activeHint.stage === 1 ? "Nudge:" : "Reveal:"}
              </span>
              {activeHint.message}
            </div>
            <button
              type="button"
              onClick={() => void handleAiCoach()}
              disabled={aiLoading}
              title="Ask AI Logic Coach"
              className="flex shrink-0 items-center gap-1 rounded-lg border border-cyan-400/40 bg-cyan-400/15 px-2 py-1 text-[11px] font-bold text-cyan-200 transition hover:bg-cyan-400/25 disabled:opacity-50"
            >
              <Sparkles className="h-3 w-3" />
              {aiLoading ? "…" : "Coach"}
            </button>
          </div>
        ) : selectedClueStatus ? (
          <div className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-700/80 bg-slate-900/90 px-3 py-1.5 text-xs">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>
                <span className="text-slate-400">Target:</span>{" "}
                <strong className="text-white">
                  {COLOR_INFO[selectedClueStatus.target].name}{" "}
                  <span className="text-slate-300">
                    ({COLOR_INFO[selectedClueStatus.target].symbol})
                  </span>
                </strong>
              </span>
              <span className="text-slate-600">|</span>
              <span>
                <span className="text-slate-400">Now:</span>{" "}
                <strong
                  className={
                    selectedClueStatus.satisfied ? "text-emerald-300" : "text-slate-200"
                  }
                >
                  {COLOR_INFO[selectedClueStatus.current].name}
                </strong>
              </span>
              <span className="rounded-md bg-slate-800 px-1.5 py-0.5 font-semibold text-cyan-300">
                {getClueDeltaText(
                  selectedClueStatus.target,
                  selectedClueStatus.current,
                )}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedClue(null)}
              aria-label="Clear clue selection"
              className="shrink-0 text-slate-400 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <div className="flex w-full items-center justify-between rounded-xl border border-slate-800/80 bg-slate-900/60 px-3 py-1.5 text-xs text-slate-300">
            <span className="font-medium">
              <strong className="text-emerald-300">
                {satisfiedCount}/{totalClues}
              </strong>{" "}
              Clues Locked
            </span>
            <span className="text-[11px] text-slate-400">
              {focusedProjectorId
                ? "Beam spotlighted · Tap projector to clear"
                : beaconCell
                  ? "Tap the glowing tile to block Magenta"
                  : spec.allowStacking
                    ? "Stacking ON · Tap a tile with 2nd item (max 2)"
                    : "Tap any clue to inspect mix"}
            </span>
          </div>
        )}
      </section>

      {/* Center Playfield (fills remaining vertical space cleanly, zero scroll) */}
      <main className="flex min-h-0 flex-1 items-center justify-center px-2 py-1">
        <OpticalBoard
          spec={spec}
          placements={placements}
          simulation={simulation}
          symbolsMode={symbolsMode}
          selectedClue={selectedClue}
          focusedProjectorId={focusedProjectorId}
          activeHint={activeHint}
          shakeKey={shakeKey}
          recentBurst={recentBurst}
          beaconCell={beaconCell}
          beaconLabel={beaconLabel}
          onTileTap={handleTileTap}
          onTileSafeToggle={handleTileSafeToggle}
          onClueTap={handleClueTap}
          onProjectorTap={handleProjectorTap}
        />
      </main>

      {/* Bottom One-Thumb Control Dock (lower 40% thumb zone, >=44px touch targets) */}
      <footer className="shrink-0 border-t border-slate-800/80 bg-[#0B0F1A]/95 px-3 pt-2 pb-[max(0.65rem,env(safe-area-inset-bottom))] backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-md flex-col gap-1.5">
          {/* Prominent Key Button above Items */}
          <button
            type="button"
            data-testid="key-button"
            aria-label="Open Optical Key"
            onClick={() => setShowGuide(true)}
            className="flex min-h-[38px] w-full items-center justify-between rounded-xl border border-cyan-400/40 bg-gradient-to-r from-cyan-500/15 via-slate-900/90 to-violet-500/15 px-3 py-1.5 text-left transition hover:border-cyan-300/70 hover:from-cyan-500/25 hover:to-violet-500/25 active:scale-[0.985]"
          >
            <span className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-cyan-300" />
              <span className="text-xs font-extrabold tracking-wide text-white">Key</span>
              <span className="text-[11px] font-medium text-slate-300">
                Colors · Filters · Gray Slits · Stacking
              </span>
            </span>
            <span className="rounded-md border border-cyan-400/35 bg-cyan-400/15 px-1.5 py-0.5 text-[10px] font-bold text-cyan-200">
              Open
            </span>
          </button>

          {/* Tool Palette */}
          <div className="flex items-center justify-center gap-1.5 overflow-x-auto">
            {availablePlaceables.map((piece) => {
              const info = PIECE_LABELS[piece];
              const remaining =
                getInventoryCount(spec.inventory, piece) -
                simulation.inventoryUsed[piece];
              const isSelected = activeTool === piece;
              const isTutorialTargetTool =
                tutorialNeedsToolSelect && activeTutorialStep?.requiredTool === piece;
              return (
                <button
                  key={piece}
                  type="button"
                  data-testid={`tool-${piece}`}
                  aria-pressed={isSelected}
                  onClick={() => setActiveTool(piece)}
                  className={`relative flex min-h-[48px] min-w-[56px] flex-1 flex-col items-center justify-center rounded-xl border px-2 py-1 transition active:scale-95 ${
                    isTutorialTargetTool
                      ? "animate-diegetic-beacon border-cyan-300 bg-cyan-400/20"
                      : isSelected
                        ? "border-cyan-400 bg-slate-800/95 shadow-[0_0_14px_rgba(0,229,255,0.22)]"
                        : "border-slate-800 bg-slate-900/80 hover:border-slate-600"
                  }`}
                >
                  <div className="flex items-center gap-1">
                    <span
                      className="inline-block h-2.5 w-2.5 rounded-sm"
                      style={{
                        backgroundColor: info.colorHex,
                        boxShadow: `0 0 6px ${info.colorHex}`,
                      }}
                    />
                    <span className="text-xs font-bold text-white">{info.short}</span>
                  </div>
                  <span
                    className={`font-mono text-[11px] font-bold ${
                      remaining === 0 ? "text-emerald-400" : "text-slate-300"
                    }`}
                  >
                    ×{remaining}
                  </span>
                </button>
              );
            })}

            {/* Safe Pencil Mark Tool */}
            <button
              type="button"
              data-testid="tool-safe"
              aria-pressed={activeTool === "safe"}
              onClick={() => setActiveTool("safe")}
              className={`flex min-h-[48px] min-w-[52px] flex-col items-center justify-center rounded-xl border px-2.5 py-1 transition active:scale-95 ${
                activeTool === "safe"
                  ? "border-cyan-400 bg-slate-800/95 text-white"
                  : "border-slate-800 bg-slate-900/80 text-slate-300 hover:border-slate-600"
              }`}
            >
              <span className="text-sm font-black leading-none">·</span>
              <span className="mt-0.5 text-[10px] font-semibold">Safe</span>
            </button>

            {/* Eraser Tool */}
            <button
              type="button"
              data-testid="tool-eraser"
              aria-pressed={activeTool === "eraser"}
              onClick={() => setActiveTool("eraser")}
              className={`flex min-h-[48px] min-w-[52px] flex-col items-center justify-center rounded-xl border px-2.5 py-1 transition active:scale-95 ${
                activeTool === "eraser"
                  ? "border-cyan-400 bg-slate-800/95 text-white"
                  : "border-slate-800 bg-slate-900/80 text-slate-300 hover:border-slate-600"
              }`}
            >
              <Eraser className="h-3.5 w-3.5" />
              <span className="mt-0.5 text-[10px] font-semibold">Clear</span>
            </button>
          </div>

          {/* Action Row */}
          <div className="grid grid-cols-4 gap-1.5">
            <button
              type="button"
              data-testid="undo-button"
              onClick={handleUndo}
              disabled={history.length === 0}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/75 text-xs font-semibold text-slate-200 transition hover:border-slate-600 active:scale-95 disabled:opacity-40"
            >
              <Undo2 className="h-3.5 w-3.5" />
              Undo
            </button>
            <button
              type="button"
              data-testid="hint-button"
              onClick={handleSmartHint}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/20 active:scale-95"
            >
              <Lightbulb className="h-3.5 w-3.5" />
              {hintStage === 1 ? "Reveal" : "Hint"}
            </button>
            <button
              type="button"
              data-testid="reset-button"
              onClick={handleReset}
              disabled={Object.keys(placements).length === 0 &&
                !(hasWonCurrent && spec.mode === "daily") &&
                !(isEndlessSpec(spec) && (hasWonCurrent || moves || elapsedSeconds || hintsUsed))}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/75 text-xs font-semibold text-slate-200 transition hover:border-slate-600 active:scale-95 disabled:opacity-40"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
            <button
              type="button"
              data-testid="modes-button"
              onClick={() => setShowModes(true)}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/20 active:scale-95"
            >
              <Calendar className="h-3.5 w-3.5" />
              Archive
            </button>
          </div>
        </div>
      </footer>

      {/* Modals */}
      {showGuide && <CmyGuideModal onClose={() => setShowGuide(false)} />}

      {showModes && (
        <ModeSelectorModal
          currentMode={spec.mode}
          currentLevel={spec.levelNumber}
          activeDailyDate={activeDailyDate}
          progress={progress}
          dailyDate={dailyDate}
          canResumeToday={Boolean(progress.dailyCompletions[dailyDate]) && canResumeDaily(dailyDate)}
          dailyFooter={
            !hubBridge?.isEmbedded && (
              <HubTransferCard
                reports={buildDailyProgressReports(progress)}
                progress={progress}
              />
            )
          }
          onSelectTutorial={() => handleSelectTutorial(1)}
          onSelectCampaign={handleSelectCampaign}
          onSelectMaster={handleSelectMaster}
          onSelectMasterEndless={handleSelectMasterEndless}
          onSelectDaily={handleSelectDaily}
          onSelectEndless={handleSelectEndless}
          onClose={() => setShowModes(false)}
        />
      )}

      {showWinModal && (
        <WinOverlayModal
          spec={spec}
          simulation={simulation}
          moves={moves}
          elapsedSeconds={elapsedSeconds}
          hintsUsed={hintsUsed}
          progress={progress}
          onPrimaryAction={winPrimaryAction}
          primaryLabel={winPrimaryLabel}
          onClose={() => setShowWinModal(false)}
        />
      )}
    </div>
  );
}
