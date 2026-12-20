import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/server";
import { getSql } from "@/lib/db";
import {
  buildDailyProgressReports,
  buildHubCompletions,
  buildHubStats,
  CHROMA_LOCK_GAME_ID,
} from "@/lib/hub-progress";
import { readProgress } from "@/lib/progress-db";

const empty = { synced: false, gameId: CHROMA_LOCK_GAME_ID, reports: [], completions: [] };

export async function GET(request: Request) {
  const session = await getServerSession();
  if (!session) return NextResponse.json({ ...empty, reason: "unauthorized" }, { status: 401 });
  if (!getSql()) return NextResponse.json({ ...empty, reason: "db_unconfigured" });

  const rawDaysParam = new URL(request.url).searchParams.get("days");
  const parsedDays = Number.parseInt(rawDaysParam ?? "", 10);
  const days =
    rawDaysParam === "all"
      ? undefined
      : Number.isFinite(parsedDays)
        ? Math.max(1, Math.min(365, parsedDays))
        : 60;

  try {
    const progress = await readProgress(session.user.id, session.linkedUserIds);
    return NextResponse.json({
      synced: true,
      gameId: CHROMA_LOCK_GAME_ID,
      reports: buildDailyProgressReports(progress, { days }),
      stats: buildHubStats(progress),
      progress,
      completions: buildHubCompletions(progress, { days }),
    });
  } catch {
    return NextResponse.json({ ...empty, reason: "db_error" }, { status: 500 });
  }
}
