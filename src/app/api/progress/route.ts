import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/server";
import { getSql } from "@/lib/db";
import {
  type PlayerProgress,
  createEmptyProgress,
  mergeProgress,
} from "@/lib/progress";
import { ensureProgressSchema } from "@/lib/schema";

interface DbProgressRow {
  campaign_completed: number[] | null;
  daily_completions: PlayerProgress["dailyCompletions"] | null;
  endless_solved: PlayerProgress["endlessSolved"] | null;
  total_solved: number | null;
  updated_at: string | Date | null;
}

function rowToProgress(row: DbProgressRow): PlayerProgress {
  return {
    campaignCompleted: Array.isArray(row.campaign_completed)
      ? row.campaign_completed.filter((n) => typeof n === "number")
      : [],
    dailyCompletions:
      row.daily_completions && typeof row.daily_completions === "object"
        ? row.daily_completions
        : {},
    endlessSolved: {
      easy: Number(row.endless_solved?.easy ?? 0),
      medium: Number(row.endless_solved?.medium ?? 0),
      hard: Number(row.endless_solved?.hard ?? 0),
    },
    totalSolved: Number(row.total_solved ?? 0),
    updatedAt: row.updated_at
      ? new Date(row.updated_at).toISOString()
      : new Date().toISOString(),
  };
}

export async function GET() {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const sql = getSql();
  if (!sql) {
    return NextResponse.json(
      { progress: createEmptyProgress(), synced: false },
      { status: 200 },
    );
  }

  try {
    await ensureProgressSchema();
    const rows = (await sql`
      SELECT campaign_completed, daily_completions, endless_solved, total_solved, updated_at
      FROM chroma_player_progress
      WHERE user_id = ${session.user.id}
      LIMIT 1
    `) as DbProgressRow[];

    const progress = rows[0] ? rowToProgress(rows[0]) : createEmptyProgress();
    return NextResponse.json({ progress, synced: true });
  } catch {
    return NextResponse.json(
      { error: "Failed to load cloud progress." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const sql = getSql();
  if (!sql) {
    return NextResponse.json({ synced: false }, { status: 200 });
  }

  let incoming: PlayerProgress;
  try {
    const body = (await request.json()) as { progress?: PlayerProgress };
    if (!body?.progress || typeof body.progress !== "object") {
      return NextResponse.json({ error: "Invalid progress payload." }, { status: 400 });
    }
    incoming = body.progress;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  try {
    await ensureProgressSchema();
    const existingRows = (await sql`
      SELECT campaign_completed, daily_completions, endless_solved, total_solved, updated_at
      FROM chroma_player_progress
      WHERE user_id = ${session.user.id}
      LIMIT 1
    `) as DbProgressRow[];

    const existing = existingRows[0]
      ? rowToProgress(existingRows[0])
      : createEmptyProgress();
    const merged = mergeProgress(existing, incoming);

    await sql`
      INSERT INTO chroma_player_progress (
        user_id,
        campaign_completed,
        daily_completions,
        endless_solved,
        total_solved,
        updated_at
      )
      VALUES (
        ${session.user.id},
        ${JSON.stringify(merged.campaignCompleted)}::jsonb,
        ${JSON.stringify(merged.dailyCompletions)}::jsonb,
        ${JSON.stringify(merged.endlessSolved)}::jsonb,
        ${merged.totalSolved},
        NOW()
      )
      ON CONFLICT (user_id) DO UPDATE SET
        campaign_completed = EXCLUDED.campaign_completed,
        daily_completions = EXCLUDED.daily_completions,
        endless_solved = EXCLUDED.endless_solved,
        total_solved = EXCLUDED.total_solved,
        updated_at = NOW()
    `;

    return NextResponse.json({ progress: merged, synced: true });
  } catch {
    return NextResponse.json(
      { error: "Failed to save cloud progress." },
      { status: 500 },
    );
  }
}
