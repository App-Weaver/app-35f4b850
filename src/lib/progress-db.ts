import { getSql } from "@/lib/db";
import {
  createEmptyProgress,
  hasUnsyncedProgress,
  mergeCompletions,
  mergeProgress,
  type PlayerProgress,
  type PuzzleCompletionRecord,
} from "@/lib/progress";
import { ensureProgressSchema } from "@/lib/schema";

interface DbProgressRow {
  user_id: string;
  revision: string;
  campaign_completed: number[] | null;
  master_completed: number[] | null;
  daily_completions: PlayerProgress["dailyCompletions"] | null;
  endless_solved: PlayerProgress["endlessSolved"] | null;
  tutorial_completed?: boolean | null;
  completions?: PuzzleCompletionRecord[] | null;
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
    tutorialCompleted: Boolean(row.tutorial_completed),
    completions: Array.isArray(row.completions) ? mergeCompletions(row.completions) : [],
    totalSolved: Number(row.total_solved ?? 0),
    updatedAt: row.updated_at
      ? new Date(row.updated_at).toISOString()
      : createEmptyProgress().updatedAt,
  };
}

async function readProgressSnapshot(userId: string, linkedUserIds: string[]) {
  const sql = getSql();
  if (!sql) return { progress: createEmptyProgress(), revision: null, needsBackfill: false };
  await ensureProgressSchema();
  const rows = (await sql`
    SELECT user_id, xmin::text AS revision, campaign_completed, master_completed,
      daily_completions, endless_solved, tutorial_completed, completions,
      total_solved, updated_at
    FROM chroma_player_progress
    WHERE user_id = ANY(${[userId, ...linkedUserIds]}::text[])
    ORDER BY (user_id = ${userId}) DESC
  `) as DbProgressRow[];
  const progress = rows.map(rowToProgress).reduce(
    (progress, other) => progress ? mergeProgress(progress, other) : other,
    undefined as PlayerProgress | undefined,
  ) ?? createEmptyProgress();
  const primary = rows.find((row) => row.user_id === userId);
  const revision = primary?.revision ?? null;
  const needsBackfill = rows.some((row) => row.user_id !== userId) &&
    hasUnsyncedProgress(progress, primary ? rowToProgress(primary) : createEmptyProgress());
  return { progress, revision, needsBackfill };
}

async function persistPuzzleCompletions(
  userId: string,
  completions: PuzzleCompletionRecord[],
): Promise<void> {
  const sql = getSql();
  if (!sql || completions.length === 0) return;

  for (const rec of completions) {
    await sql`
      INSERT INTO chroma_puzzle_completions (
        id, user_id, puzzle_id, mode, level_number, difficulty,
        puzzle_date, seed, moves, seconds, hints_used, completed_at
      ) VALUES (
        ${rec.id}, ${userId}, ${rec.puzzleId}, ${rec.mode}, ${rec.levelNumber ?? null},
        ${rec.difficulty}, ${rec.date ?? null}, ${rec.seed ?? null},
        ${rec.moves}, ${rec.seconds}, ${rec.hintsUsed}, ${rec.completedAt}::timestamptz
      )
      ON CONFLICT (id) DO NOTHING
    `;
  }
}

export async function readProgress(userId: string, linkedUserIds: string[] = []): Promise<PlayerProgress> {
  return (await readProgressSnapshot(userId, linkedUserIds)).progress;
}

export async function readCloudProgress(userId: string, linkedUserIds: string[] = []) {
  const { progress, needsBackfill } = await readProgressSnapshot(userId, linkedUserIds);
  return { progress, needsBackfill };
}

export async function saveCloudProgress(
  userId: string,
  linkedUserIds: string[],
  incoming: PlayerProgress,
): Promise<PlayerProgress | null> {
  const sql = getSql();
  if (!sql) return null;

  for (let attempt = 0; attempt < 5; attempt++) {
    const { progress, revision } = await readProgressSnapshot(userId, linkedUserIds);
    const merged = mergeProgress(progress, incoming);
    const existingIds = new Set((progress.completions ?? []).map((c) => c.id));
    const newCompletions = (merged.completions ?? []).filter((c) => !existingIds.has(c.id));
    const rows = await sql`
      INSERT INTO chroma_player_progress (
        user_id, campaign_completed, master_completed, daily_completions,
        endless_solved, tutorial_completed, completions, total_solved, updated_at
      ) VALUES (
        ${userId}, ${JSON.stringify(merged.campaignCompleted)}::jsonb,
        ${JSON.stringify(merged.masterCompleted)}::jsonb, ${JSON.stringify(merged.dailyCompletions)}::jsonb,
        ${JSON.stringify(merged.endlessSolved)}::jsonb, ${Boolean(merged.tutorialCompleted)},
        ${JSON.stringify(merged.completions ?? [])}::jsonb, ${merged.totalSolved}, NOW()
      )
      ON CONFLICT (user_id) DO UPDATE SET
        campaign_completed = EXCLUDED.campaign_completed,
        master_completed = EXCLUDED.master_completed,
        daily_completions = EXCLUDED.daily_completions,
        endless_solved = EXCLUDED.endless_solved,
        tutorial_completed = EXCLUDED.tutorial_completed,
        completions = EXCLUDED.completions,
        total_solved = EXCLUDED.total_solved,
        updated_at = NOW()
      WHERE chroma_player_progress.xmin::text = ${revision}
      RETURNING user_id
    `;
    if (rows.length > 0) {
      if (newCompletions.length > 0) {
        await persistPuzzleCompletions(userId, newCompletions);
      }
      return merged;
    }
  }

  return null;
}
