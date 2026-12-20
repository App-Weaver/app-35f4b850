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

  schemaInitialized = true;
  return true;
}
