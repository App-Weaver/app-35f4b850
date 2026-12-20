import {
  computeTotalSolved,
  createEmptyProgress,
  mergeCompletions,
  type DailyCompletionRecord,
  type PlayerProgress,
  type PuzzleCompletionRecord,
} from "@/lib/progress";

export const CHROMA_LOCK_GAME_ID = "chroma-lock";
export const MAX_TRANSFER_REPORTS = 90;

export type GameProgressStatus = "unplayed" | "in-progress" | "solved";

export interface GameProgressMetrics {
  solveSeconds?: number;
  hintsUsed?: number;
  moves?: number;
}

export interface GameProgressReport {
  date: string;
  status: GameProgressStatus;
  summaryNote?: string;
  metrics?: GameProgressMetrics;
  updatedAt: string;
}

export function isReportDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
}

function dailyReport(date: string, record: DailyCompletionRecord): GameProgressReport {
  const label = record.moves === 1 ? "move" : "moves";
  return {
    date,
    status: "solved",
    summaryNote: `${record.moves} ${label}`,
    metrics: {
      solveSeconds: record.seconds,
      hintsUsed: record.hintsUsed,
      moves: record.moves,
    },
    updatedAt: record.completedAt,
  };
}

export function buildDailyProgressReports(
  progress: PlayerProgress,
  options: { days?: number; referenceDate?: Date; limit?: number } = {},
): GameProgressReport[] {
  const { days, referenceDate = new Date(), limit = MAX_TRANSFER_REPORTS } = options;
  const cutoff = new Date(referenceDate);
  if (days !== undefined) cutoff.setUTCDate(cutoff.getUTCDate() - days);
  const cutoffDate = days === undefined ? "" : cutoff.toISOString().slice(0, 10);
  const cutoffIso = days === undefined ? "" : cutoff.toISOString();

  return Object.keys(progress.dailyCompletions)
    .filter((date) => {
      if (!isReportDate(date)) return false;
      if (!cutoffDate) return true;
      const rec = progress.dailyCompletions[date];
      return date >= cutoffDate || (Boolean(rec?.completedAt) && rec.completedAt >= cutoffIso);
    })
    .sort((a, b) => b.localeCompare(a))
    .slice(0, limit)
    .map((date) => dailyReport(date, progress.dailyCompletions[date]));
}

export function buildHubCompletions(
  progress: PlayerProgress,
  options: { days?: number; referenceDate?: Date; limit?: number } = {},
): PuzzleCompletionRecord[] {
  const { days, referenceDate = new Date(), limit = MAX_TRANSFER_REPORTS } = options;
  const cutoffIso =
    days === undefined
      ? ""
      : new Date(referenceDate.getTime() - days * 86_400_000).toISOString();

  return mergeCompletions(progress.completions ?? [], [], limit).filter(
    (rec) => !cutoffIso || rec.completedAt >= cutoffIso,
  );
}

export function sanitizeProgressPayload(raw: unknown): PlayerProgress | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const empty = createEmptyProgress();

  const campaignCompleted = Array.isArray(obj.campaignCompleted)
    ? Array.from(
        new Set(
          obj.campaignCompleted.filter(
            (n): n is number => typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 100,
          ),
        ),
      ).sort((a, b) => a - b)
    : [];

  const masterCompleted = Array.isArray(obj.masterCompleted)
    ? Array.from(
        new Set(
          obj.masterCompleted.filter(
            (n): n is number => typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 100,
          ),
        ),
      ).sort((a, b) => a - b)
    : [];

  const dailyCompletions: Record<string, DailyCompletionRecord> = {};
  if (obj.dailyCompletions && typeof obj.dailyCompletions === "object") {
    for (const [date, value] of Object.entries(obj.dailyCompletions as Record<string, unknown>)) {
      if (!isReportDate(date) || !value || typeof value !== "object") continue;
      const rec = value as Record<string, unknown>;
      const moves = typeof rec.moves === "number" && Number.isFinite(rec.moves) && rec.moves >= 0
        ? Math.round(rec.moves)
        : 0;
      const seconds = typeof rec.seconds === "number" && Number.isFinite(rec.seconds) && rec.seconds >= 0
        ? Math.round(rec.seconds)
        : 0;
      const hintsUsed = typeof rec.hintsUsed === "number" && Number.isFinite(rec.hintsUsed) && rec.hintsUsed >= 0
        ? Math.round(rec.hintsUsed)
        : 0;
      const completedAt =
        typeof rec.completedAt === "string" && !Number.isNaN(Date.parse(rec.completedAt))
          ? new Date(rec.completedAt).toISOString()
          : new Date().toISOString();
      dailyCompletions[date] = { date, moves, seconds, hintsUsed, completedAt };
    }
  }

  const rawEndless =
    obj.endlessSolved && typeof obj.endlessSolved === "object"
      ? (obj.endlessSolved as Record<string, unknown>)
      : {};
  const toNonNegInt = (v: unknown) =>
    typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v) : 0;

  const endlessSolved = {
    easy: toNonNegInt(rawEndless.easy),
    medium: toNonNegInt(rawEndless.medium),
    hard: toNonNegInt(rawEndless.hard),
    master: toNonNegInt(rawEndless.master),
  };

  const tutorialCompleted = Boolean(obj.tutorialCompleted);
  const completions = Array.isArray(obj.completions)
    ? mergeCompletions(obj.completions as PuzzleCompletionRecord[])
    : [];

  const sanitized: PlayerProgress = {
    campaignCompleted,
    masterCompleted,
    dailyCompletions,
    endlessSolved,
    tutorialCompleted,
    completions,
    totalSolved: 0,
    updatedAt:
      typeof obj.updatedAt === "string" && !Number.isNaN(Date.parse(obj.updatedAt))
        ? new Date(obj.updatedAt).toISOString()
        : empty.updatedAt,
  };
  sanitized.totalSolved = computeTotalSolved(sanitized);
  return sanitized;
}

export function buildHubStats(progress: PlayerProgress) {
  const dailySeconds = Object.values(progress.dailyCompletions).map((record) => record.seconds);
  const endless = {
    easy: progress.endlessSolved?.easy ?? 0,
    medium: progress.endlessSolved?.medium ?? 0,
    hard: progress.endlessSolved?.hard ?? 0,
    master: progress.endlessSolved?.master ?? 0,
  };
  return {
    totalSolved: computeTotalSolved(progress),
    campaignCompleted: new Set(progress.campaignCompleted).size,
    masterCompleted: new Set(progress.masterCompleted ?? []).size,
    dailyCompleted: Object.keys(progress.dailyCompletions).length,
    endlessSolved: endless,
    tutorialCompleted: Boolean(progress.tutorialCompleted),
    bestSolveSeconds: dailySeconds.length ? Math.min(...dailySeconds) : null,
  };
}
