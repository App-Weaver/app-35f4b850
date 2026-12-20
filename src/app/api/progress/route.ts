import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/server";
import { getSql } from "@/lib/db";
import {
  type PlayerProgress,
  createEmptyProgress,
  mergeProgress,
} from "@/lib/progress";
import { readProgress } from "@/lib/progress-db";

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
    const progress = await readProgress(session.user.id, session.linkedUserIds);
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
    const existing = await readProgress(session.user.id, session.linkedUserIds);
    const merged = mergeProgress(existing, incoming);

    await sql`
      INSERT INTO chroma_player_progress (
        user_id,
        campaign_completed,
        master_completed,
        daily_completions,
        endless_solved,
        total_solved,
        updated_at
      )
      VALUES (
        ${session.user.id},
        ${JSON.stringify(merged.campaignCompleted)}::jsonb,
        ${JSON.stringify(merged.masterCompleted)}::jsonb,
        ${JSON.stringify(merged.dailyCompletions)}::jsonb,
        ${JSON.stringify(merged.endlessSolved)}::jsonb,
        ${merged.totalSolved},
        NOW()
      )
      ON CONFLICT (user_id) DO UPDATE SET
        campaign_completed = EXCLUDED.campaign_completed,
        master_completed = EXCLUDED.master_completed,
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
