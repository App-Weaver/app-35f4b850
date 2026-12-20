import { getSql } from "@/lib/db";

let schemaInitialized = false;

export async function ensureProgressSchema(): Promise<boolean> {
  const sql = getSql();
  if (!sql) return false;
  if (schemaInitialized) return true;

  await sql`
    CREATE TABLE IF NOT EXISTS chroma_player_progress (
      user_id TEXT PRIMARY KEY,
      campaign_completed JSONB NOT NULL DEFAULT '[]'::jsonb,
      daily_completions JSONB NOT NULL DEFAULT '{}'::jsonb,
      endless_solved JSONB NOT NULL DEFAULT '{"easy":0,"medium":0,"hard":0}'::jsonb,
      total_solved INTEGER NOT NULL DEFAULT 0,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    ALTER TABLE chroma_player_progress
    ADD COLUMN IF NOT EXISTS master_completed JSONB NOT NULL DEFAULT '[]'::jsonb
  `;
  await sql`
    ALTER TABLE chroma_player_progress
    ADD COLUMN IF NOT EXISTS tutorial_completed BOOLEAN NOT NULL DEFAULT FALSE
  `;
  await sql`
    ALTER TABLE chroma_player_progress
    ADD COLUMN IF NOT EXISTS completions JSONB NOT NULL DEFAULT '[]'::jsonb
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS chroma_puzzle_completions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      puzzle_id TEXT NOT NULL,
      mode TEXT NOT NULL,
      level_number INTEGER,
      difficulty TEXT NOT NULL,
      puzzle_date TEXT,
      seed TEXT,
      moves INTEGER NOT NULL DEFAULT 0,
      seconds INTEGER NOT NULL DEFAULT 0,
      hints_used INTEGER NOT NULL DEFAULT 0,
      completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS idx_chroma_puzzle_completions_user_completed
    ON chroma_puzzle_completions (user_id, completed_at DESC)
  `;

  schemaInitialized = true;
  return true;
}
