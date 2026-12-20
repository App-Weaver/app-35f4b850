import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/server";
import { getSql } from "@/lib/db";
import {
  type PlayerProgress,
  createEmptyProgress,
} from "@/lib/progress";
import { readCloudProgress, saveCloudProgress } from "@/lib/progress-db";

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
    const snapshot = await readCloudProgress(session.user.id, session.linkedUserIds);
    return NextResponse.json({ ...snapshot, synced: true });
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
    const progress = await saveCloudProgress(session.user.id, session.linkedUserIds ?? [], incoming);
    if (!progress) {
      return NextResponse.json({ error: "Cloud progress changed. Please retry." }, { status: 409 });
    }
    return NextResponse.json({ progress, synced: true });
  } catch {
    return NextResponse.json(
      { error: "Failed to save cloud progress." },
      { status: 500 },
    );
  }
}
