import type { Difficulty, GameMode, PlacementMap } from "@/engine/types";
import { type PlayerProgress, createEmptyProgress } from "@/lib/progress";

const PROGRESS_KEY = "chroma_lock_progress_v1";
const SETTINGS_KEY = "chroma_lock_settings_v1";
const SESSION_KEY = "chroma_lock_active_board_v1";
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

export function loadSavedBoard(scope?: string): SavedBoardState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(scopedKey(SESSION_KEY, scope));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedBoardState;
    if (!parsed?.puzzleId || !parsed?.mode) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveActiveBoard(
  state: SavedBoardState,
  scope?: string,
  { waitForMove = false } = {},
): void {
  if (typeof window === "undefined" || (waitForMove && state.moves === 0)) return;
  try {
    window.localStorage.setItem(scopedKey(SESSION_KEY, scope), JSON.stringify(state));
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
