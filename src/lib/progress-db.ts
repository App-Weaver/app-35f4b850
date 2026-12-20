import { getSql } from "@/lib/db";
import { createEmptyProgress, mergeProgress, type PlayerProgress } from "@/lib/progress";
import { ensureProgressSchema } from "@/lib/schema";

interface DbProgressRow {
  campaign_completed: number[] | null;
  master_completed: number[] | null;
  daily_completions: PlayerProgress["dailyCompletions"] | null;
  endless_solved: PlayerProgress["endlessSolved"] | null;
  total_solved: number | null;
  updated_at: string | Date | null;
}

function rowToProgress(row: DbProgressRow): PlayerProgress {
  return {
    campaignCompleted: Array.isArray(row.campaign_completed) ? row.campaign_completed : [],
    masterCompleted: Array.isArray(row.master_completed) ? row.master_completed : [],
    dailyCompletions: row.daily_completions ?? {},
    endlessSolved: {
      easy: Number(row.endless_solved?.easy ?? 0),
      medium: Number(row.endless_solved?.medium ?? 0),
      hard: Number(row.endless_solved?.hard ?? 0),
      master: Number(row.endless_solved?.master ?? 0),
    },
    totalSolved: Number(row.total_solved ?? 0),
    updatedAt: row.updated_at
      ? new Date(row.updated_at).toISOString()
      : createEmptyProgress().updatedAt,
  };
}

export async function readProgress(userId: string, linkedUserIds: string[] = []): Promise<PlayerProgress> {
  const sql = getSql();
  if (!sql) return createEmptyProgress();
  await ensureProgressSchema();
  const rows = (await sql`
    SELECT campaign_completed, master_completed, daily_completions, endless_solved, total_solved, updated_at
    FROM chroma_player_progress
    WHERE user_id = ANY(${[userId, ...linkedUserIds]}::text[])
    ORDER BY (user_id = ${userId}) DESC
  `) as DbProgressRow[];
  return rows.map(rowToProgress).reduce(
    (progress, other) => progress ? mergeProgress(progress, other) : other,
    undefined as PlayerProgress | undefined,
  ) ?? createEmptyProgress();
}
