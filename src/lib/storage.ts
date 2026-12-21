import type { Difficulty, GameMode, PlacementMap } from "@/engine/types";
import { type PlayerProgress, createEmptyProgress } from "@/lib/progress";

const PROGRESS_KEY = "chroma_lock_progress_v1";
const SETTINGS_KEY = "chroma_lock_settings_v1";
const SESSION_KEY = "chroma_lock_active_board_v1";
const BOARD_KEY = "chroma_lock_board_v1";
const LAST_BOARD_KEY = "chroma_lock_last_board_v1";
const ENDLESS_BOARD_KEY = "chroma_lock_endless_board_v1";
const TUTORIAL_BOARD_KEY = "chroma_lock_tutorial_board_v1";
const TUTORIAL_KEY = "chroma_lock_tutorial_done_v1";

function scopedKey(key: string, scope?: string): string {
  return scope ? `${key}:${scope}` : key;
}

export interface UserSettings {
  symbolsMode: boolean;
  muted: boolean;
}

export interface SavedBoardState {
  puzzleId: string;
  mode: GameMode;
  levelNumber?: number;
  difficulty: Difficulty;
  seed?: string;
  placements: PlacementMap;
  moves: number;
  elapsedSeconds: number;
  hintsUsed: number;
  recordedWin?: boolean;
}

export function loadLocalProgress(scope?: string): PlayerProgress {
  if (typeof window === "undefined") return createEmptyProgress();
  try {
    const raw = window.localStorage.getItem(scopedKey(PROGRESS_KEY, scope));
    if (!raw) return createEmptyProgress();
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    return {
      campaignCompleted: Array.isArray(parsed.campaignCompleted)
        ? parsed.campaignCompleted
        : [],
      masterCompleted: Array.isArray(parsed.masterCompleted) ? parsed.masterCompleted : [],
      dailyCompletions:
        parsed.dailyCompletions && typeof parsed.dailyCompletions === "object"
          ? parsed.dailyCompletions
          : {},
      endlessSolved: {
        easy: parsed.endlessSolved?.easy ?? 0,
        medium: parsed.endlessSolved?.medium ?? 0,
        hard: parsed.endlessSolved?.hard ?? 0,
        master: parsed.endlessSolved?.master ?? 0,
      },
      tutorialCompleted: Boolean(parsed.tutorialCompleted),
      completions: Array.isArray(parsed.completions) ? parsed.completions : [],
      totalSolved: parsed.totalSolved ?? 0,
      updatedAt: parsed.updatedAt ?? new Date().toISOString(),
    };
  } catch {
    return createEmptyProgress();
  }
}

export function saveLocalProgress(progress: PlayerProgress, scope?: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(scopedKey(PROGRESS_KEY, scope), JSON.stringify(progress));
  } catch {
    // Ignore storage quota issues
  }
}

export function loadUserSettings(): UserSettings {
  if (typeof window === "undefined") return { symbolsMode: false, muted: false };
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { symbolsMode: false, muted: false };
    const parsed = JSON.parse(raw) as Partial<UserSettings>;
    return {
      symbolsMode: Boolean(parsed.symbolsMode),
      muted: Boolean(parsed.muted),
    };
  } catch {
    return { symbolsMode: false, muted: false };
  }
}

export function saveUserSettings(settings: UserSettings): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota issues
  }
}

function boardKey(puzzleId: string, scope?: string): string {
  return `${scopedKey(BOARD_KEY, scope)}:${encodeURIComponent(puzzleId)}`;
}

function endlessBoardKey(difficulty: Difficulty, scope?: string): string {
  return scopedKey(`${ENDLESS_BOARD_KEY}:${difficulty}`, scope);
}

function isEndlessBoard(board: SavedBoardState): boolean {
  return board.mode === "endless" || (board.mode === "master" && board.levelNumber === undefined);
}

function parseSavedBoard(raw: string | null): SavedBoardState | null {
  try {
    const parsed = raw ? JSON.parse(raw) as SavedBoardState : null;
    return parsed?.puzzleId && parsed.mode ? parsed : null;
  } catch {
    return null;
  }
}

export function loadSavedBoard(scope?: string, puzzleId?: string): SavedBoardState | null {
  if (typeof window === "undefined") return null;
  try {
    const storage = window.localStorage;
    const legacyKey = scopedKey(SESSION_KEY, scope);
    const lastKey = scopedKey(LAST_BOARD_KEY, scope);
    const tutorialKey = scopedKey(TUTORIAL_BOARD_KEY, scope);
    const legacy = parseSavedBoard(storage.getItem(legacyKey));
    const last = storage.getItem(lastKey);
    const target = puzzleId ?? last ?? legacy?.puzzleId;
    const saved = target ? parseSavedBoard(storage.getItem(boardKey(target, scope))) : null;

    if (last && storage.getItem(tutorialKey) === null) {
      const lastBoard = target === last ? saved : parseSavedBoard(storage.getItem(boardKey(last, scope)));
      if (lastBoard?.mode === "tutorial") storage.setItem(tutorialKey, last);
    }

    if (legacy) {
      try {
        const key = boardKey(legacy.puzzleId, scope);
        if (storage.getItem(key) === null) storage.setItem(key, JSON.stringify(legacy));
        if (last === null) storage.setItem(lastKey, legacy.puzzleId);
        if (legacy.mode === "tutorial" && storage.getItem(tutorialKey) === null) {
          storage.setItem(tutorialKey, legacy.puzzleId);
        }
        if (isEndlessBoard(legacy)) {
          const endlessKey = endlessBoardKey(legacy.difficulty, scope);
          if (storage.getItem(endlessKey) === null) storage.setItem(endlessKey, legacy.puzzleId);
        }
        storage.removeItem(legacyKey);
      } catch {
        // Leave the legacy board available if migration cannot write it.
      }
    }

    return saved ?? (legacy?.puzzleId === target ? legacy : null);
  } catch {
    return null;
  }
}

export function loadSavedEndlessBoard(difficulty: Difficulty, scope?: string): SavedBoardState | null {
  if (typeof window === "undefined") return null;
  try {
    const id = window.localStorage.getItem(endlessBoardKey(difficulty, scope));
    return id ? loadSavedBoard(scope, id) : null;
  } catch {
    return null;
  }
}

export function loadSavedTutorialBoard(scope?: string): SavedBoardState | null {
  if (typeof window === "undefined") return null;
  try {
    const last = loadSavedBoard(scope);
    const id = window.localStorage.getItem(scopedKey(TUTORIAL_BOARD_KEY, scope));
    return id ? loadSavedBoard(scope, id) : last?.mode === "tutorial" ? last : null;
  } catch {
    return null;
  }
}

export function saveActiveBoard(state: SavedBoardState, scope?: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(boardKey(state.puzzleId, scope), JSON.stringify(state));
    window.localStorage.setItem(scopedKey(LAST_BOARD_KEY, scope), state.puzzleId);
    if (state.mode === "tutorial") {
      window.localStorage.setItem(scopedKey(TUTORIAL_BOARD_KEY, scope), state.puzzleId);
    }
    if (isEndlessBoard(state)) {
      window.localStorage.setItem(endlessBoardKey(state.difficulty, scope), state.puzzleId);
    }
  } catch {
    // Ignore
  }
}

export function loadTutorialCompleted(scope?: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(scopedKey(TUTORIAL_KEY, scope)) === "1";
  } catch {
    return false;
  }
}

export function saveTutorialCompleted(completed: boolean, scope?: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(scopedKey(TUTORIAL_KEY, scope), completed ? "1" : "0");
  } catch {
    // Ignore
  }
}
