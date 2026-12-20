import { computeTotalSolved, type DailyCompletionRecord, type PlayerProgress } from "@/lib/progress";

export const CHROMA_LOCK_GAME_ID = "chroma-lock";
export const MAX_TRANSFER_REPORTS = 60;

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

  return Object.keys(progress.dailyCompletions)
    .filter((date) => isReportDate(date) && date >= cutoffDate)
    .sort((a, b) => b.localeCompare(a))
    .slice(0, limit)
    .map((date) => dailyReport(date, progress.dailyCompletions[date]));
}

export function buildHubStats(progress: PlayerProgress) {
  const dailySeconds = Object.values(progress.dailyCompletions).map((record) => record.seconds);
  return {
    totalSolved: computeTotalSolved(progress),
    campaignCompleted: new Set(progress.campaignCompleted).size,
    bestSolveSeconds: dailySeconds.length ? Math.min(...dailySeconds) : null,
  };
}
