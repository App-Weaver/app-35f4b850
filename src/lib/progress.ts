export interface DailyCompletionRecord {
  date: string;
  moves: number;
  seconds: number;
  hintsUsed: number;
  completedAt: string;
}

export type CompletionMode = "tutorial" | "campaign" | "daily" | "endless" | "master";
export type CompletionDifficulty = "easy" | "medium" | "hard" | "master";

export interface PuzzleCompletionRecord {
  id: string;
  puzzleId: string;
  mode: CompletionMode;
  levelNumber?: number;
  difficulty: CompletionDifficulty;
  date?: string;
  seed?: string;
  moves: number;
  seconds: number;
  hintsUsed: number;
  completedAt: string;
}

export const MAX_STORED_COMPLETIONS = 200;

export interface PlayerProgress {
  campaignCompleted: number[]; // level numbers 1..8
  masterCompleted?: number[]; // master level numbers 1..4
  dailyCompletions: Record<string, DailyCompletionRecord>;
  endlessSolved: {
    easy: number;
    medium: number;
    hard: number;
    master?: number;
  };
  tutorialCompleted?: boolean;
  completions?: PuzzleCompletionRecord[];
  totalSolved: number;
  updatedAt: string;
}

export interface RankMilestone {
  id: string;
  title: string;
  subtitle: string;
  requiredSolved: number;
  accentHex: string;
}

export const RANK_MILESTONES: RankMilestone[] = [
  {
    id: "apprentice",
    title: "Apprentice Lens",
    subtitle: "Complete your first optical lock",
    requiredSolved: 1,
    accentHex: "#00E5FF",
  },
  {
    id: "tuner",
    title: "Prism Tuner",
    subtitle: "Solve 3 optical locks",
    requiredSolved: 3,
    accentHex: "#10B981",
  },
  {
    id: "weaver",
    title: "Spectrum Weaver",
    subtitle: "Solve 6 optical locks",
    requiredSolved: 6,
    accentHex: "#3B82F6",
  },
  {
    id: "architect",
    title: "Chroma Architect",
    subtitle: "Solve 10 optical locks",
    requiredSolved: 10,
    accentHex: "#FF2A85",
  },
  {
    id: "obsidian",
    title: "Obsidian Master",
    subtitle: "Solve 16 optical locks",
    requiredSolved: 16,
    accentHex: "#FFE600",
  },
];

const VALID_MODES = new Set<CompletionMode>(["tutorial", "campaign", "daily", "endless", "master"]);
const VALID_DIFFICULTIES = new Set<CompletionDifficulty>(["easy", "medium", "hard", "master"]);

export function sanitizeCompletionRecord(raw: unknown): PuzzleCompletionRecord | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const puzzleId = typeof obj.puzzleId === "string" ? obj.puzzleId.trim().slice(0, 128) : "";
  const mode = obj.mode as CompletionMode;
  const difficulty = obj.difficulty as CompletionDifficulty;
  if (!puzzleId || !VALID_MODES.has(mode) || !VALID_DIFFICULTIES.has(difficulty)) {
    return null;
  }
  const completedAt =
    typeof obj.completedAt === "string" && !Number.isNaN(Date.parse(obj.completedAt))
      ? new Date(obj.completedAt).toISOString()
      : new Date().toISOString();
  const id =
    typeof obj.id === "string" && obj.id.trim().length > 0
      ? obj.id.trim().slice(0, 200)
      : `${mode}:${puzzleId}:${completedAt}`;
  const moves =
    typeof obj.moves === "number" && Number.isFinite(obj.moves) && obj.moves >= 0
      ? Math.round(obj.moves)
      : 0;
  const seconds =
    typeof obj.seconds === "number" && Number.isFinite(obj.seconds) && obj.seconds >= 0
      ? Math.round(obj.seconds)
      : 0;
  const hintsUsed =
    typeof obj.hintsUsed === "number" && Number.isFinite(obj.hintsUsed) && obj.hintsUsed >= 0
      ? Math.round(obj.hintsUsed)
      : 0;
  const levelNumber =
    typeof obj.levelNumber === "number" && Number.isInteger(obj.levelNumber) && obj.levelNumber > 0
      ? obj.levelNumber
      : undefined;
  const date =
    typeof obj.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(obj.date.trim())
      ? obj.date.trim()
      : undefined;
  const seed =
    typeof obj.seed === "string" && obj.seed.trim().length > 0
      ? obj.seed.trim().slice(0, 128)
      : undefined;

  return {
    id,
    puzzleId,
    mode,
    ...(levelNumber !== undefined ? { levelNumber } : {}),
    difficulty,
    ...(date ? { date } : {}),
    ...(seed ? { seed } : {}),
    moves,
    seconds,
    hintsUsed,
    completedAt,
  };
}

export function mergeCompletions(
  a: PuzzleCompletionRecord[] = [],
  b: PuzzleCompletionRecord[] = [],
  limit = MAX_STORED_COMPLETIONS,
): PuzzleCompletionRecord[] {
  const byId = new Map<string, PuzzleCompletionRecord>();
  for (const raw of [...a, ...b]) {
    const rec = sanitizeCompletionRecord(raw);
    if (!rec) continue;
    if (!byId.has(rec.id)) {
      byId.set(rec.id, rec);
    }
  }
  return Array.from(byId.values())
    .sort((x, y) => y.completedAt.localeCompare(x.completedAt))
    .slice(0, limit);
}

export function createEmptyProgress(): PlayerProgress {
  return {
    campaignCompleted: [],
    masterCompleted: [],
    dailyCompletions: {},
    endlessSolved: { easy: 0, medium: 0, hard: 0, master: 0 },
    tutorialCompleted: false,
    completions: [],
    totalSolved: 0,
    updatedAt: new Date(0).toISOString(),
  };
}

export function computeTotalSolved(p: PlayerProgress): number {
  const campaignCount = new Set(p.campaignCompleted).size;
  const masterCount = new Set(p.masterCompleted ?? []).size;
  const dailyCount = Object.keys(p.dailyCompletions).length;
  const endlessCount =
    (p.endlessSolved?.easy ?? 0) +
    (p.endlessSolved?.medium ?? 0) +
    (p.endlessSolved?.hard ?? 0) +
    (p.endlessSolved?.master ?? 0);
  return Math.max(
    p.totalSolved ?? 0,
    campaignCount + masterCount + dailyCount + endlessCount,
  );
}

export function hasAnyProgressData(p: PlayerProgress): boolean {
  return (
    computeTotalSolved(p) > 0 ||
    Boolean(p.tutorialCompleted) ||
    (p.completions?.length ?? 0) > 0
  );
}

export function mergeProgress(a: PlayerProgress, b: PlayerProgress): PlayerProgress {
  const campaignCompleted = Array.from(
    new Set([...(a.campaignCompleted ?? []), ...(b.campaignCompleted ?? [])]),
  ).sort((x, y) => x - y);

  const masterCompleted = Array.from(
    new Set([...(a.masterCompleted ?? []), ...(b.masterCompleted ?? [])]),
  ).sort((x, y) => x - y);

  const dailyCompletions: Record<string, DailyCompletionRecord> = {
    ...(a.dailyCompletions ?? {}),
  };
  for (const [date, rec] of Object.entries(b.dailyCompletions ?? {})) {
    const existing = dailyCompletions[date];
    if (
      !existing ||
      rec.moves < existing.moves ||
      (rec.moves === existing.moves && rec.seconds < existing.seconds)
    ) {
      dailyCompletions[date] = rec;
    }
  }

  const endlessSolved = {
    easy: Math.max(a.endlessSolved?.easy ?? 0, b.endlessSolved?.easy ?? 0),
    medium: Math.max(a.endlessSolved?.medium ?? 0, b.endlessSolved?.medium ?? 0),
    hard: Math.max(a.endlessSolved?.hard ?? 0, b.endlessSolved?.hard ?? 0),
    master: Math.max(a.endlessSolved?.master ?? 0, b.endlessSolved?.master ?? 0),
  };

  const tutorialCompleted = Boolean(a.tutorialCompleted || b.tutorialCompleted);
  const completions = mergeCompletions(a.completions ?? [], b.completions ?? []);

  const merged: PlayerProgress = {
    campaignCompleted,
    masterCompleted,
    dailyCompletions,
    endlessSolved,
    tutorialCompleted,
    completions,
    totalSolved: 0,
    updatedAt: new Date().toISOString(),
  };
  merged.totalSolved = computeTotalSolved(merged);
  return merged;
}

export function hasUnsyncedProgress(local: PlayerProgress, cloud: PlayerProgress): boolean {
  const cloudCompletionIds = new Set((cloud.completions ?? []).map((c) => c.id));
  return local.campaignCompleted.some((level) => !cloud.campaignCompleted.includes(level)) ||
    (local.masterCompleted ?? []).some((level) => !cloud.masterCompleted?.includes(level)) ||
    Object.entries(local.dailyCompletions).some(([date, record]) => {
      const saved = cloud.dailyCompletions[date];
      return !saved ||
        record.moves < saved.moves ||
        (record.moves === saved.moves && record.seconds < saved.seconds);
    }) ||
    (["easy", "medium", "hard", "master"] as const).some(
      (difficulty) => (local.endlessSolved[difficulty] ?? 0) > (cloud.endlessSolved[difficulty] ?? 0),
    ) ||
    (Boolean(local.tutorialCompleted) && !cloud.tutorialCompleted) ||
    (local.completions ?? []).some((c) => !cloudCompletionIds.has(c.id));
}

export function getCurrentAndNextMilestone(progress: PlayerProgress): {
  current: RankMilestone | null;
  next: RankMilestone | null;
  solved: number;
  percentToNext: number;
} {
  const solved = computeTotalSolved(progress);
  let current: RankMilestone | null = null;
  let next: RankMilestone | null = null;

  for (const m of RANK_MILESTONES) {
    if (solved >= m.requiredSolved) {
      current = m;
    } else if (!next) {
      next = m;
    }
  }

  if (!next) {
    return { current, next: null, solved, percentToNext: 100 };
  }

  const prevReq = current?.requiredSolved ?? 0;
  const span = Math.max(1, next.requiredSolved - prevReq);
  const percentToNext = Math.min(
    100,
    Math.max(0, Math.round(((solved - prevReq) / span) * 100)),
  );
  return { current, next, solved, percentToNext };
}
