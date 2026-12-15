import type { Difficulty, GameMode, PlacementMap } from "@/engine/types";
import { type PlayerProgress, createEmptyProgress } from "@/lib/progress";

const PROGRESS_KEY = "chroma_lock_progress_v1";
const SETTINGS_KEY = "chroma_lock_settings_v1";
const SESSION_KEY = "chroma_lock_active_board_v1";
const TUTORIAL_KEY = "chroma_lock_tutorial_done_v1";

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

export function loadLocalProgress(): PlayerProgress {
  if (typeof window === "undefined") return createEmptyProgress();
  try {
    const raw = window.localStorage.getItem(PROGRESS_KEY);
    if (!raw) return createEmptyProgress();
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    return {
      campaignCompleted: Array.isArray(parsed.campaignCompleted)
        ? parsed.campaignCompleted
        : [],
      dailyCompletions:
        parsed.dailyCompletions && typeof parsed.dailyCompletions === "object"
          ? parsed.dailyCompletions
          : {},
      endlessSolved: {
        easy: parsed.endlessSolved?.easy ?? 0,
        medium: parsed.endlessSolved?.medium ?? 0,
        hard: parsed.endlessSolved?.hard ?? 0,
      },
      totalSolved: parsed.totalSolved ?? 0,
      updatedAt: parsed.updatedAt ?? new Date().toISOString(),
    };
  } catch {
    return createEmptyProgress();
  }
}

export function saveLocalProgress(progress: PlayerProgress): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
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

export function loadSavedBoard(): SavedBoardState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedBoardState;
    if (!parsed?.puzzleId || !parsed?.mode) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveActiveBoard(state: SavedBoardState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(state));
  } catch {
    // Ignore
  }
}

export function loadTutorialCompleted(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(TUTORIAL_KEY) === "1";
  } catch {
    return false;
  }
}

export function saveTutorialCompleted(completed: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(TUTORIAL_KEY, completed ? "1" : "0");
  } catch {
    // Ignore
  }
}
