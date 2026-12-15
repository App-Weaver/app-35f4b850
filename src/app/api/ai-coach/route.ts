import { NextResponse } from "next/server";
import { runAppAi } from "@/lib/app-ai";

interface CoachRequestBody {
  puzzleTitle?: string;
  nudgeMessage?: string;
  cluesSatisfied?: number;
  totalClues?: number;
  remainingPieces?: string;
}

export async function POST(request: Request) {
  let body: CoachRequestBody;
  try {
    body = (await request.json()) as CoachRequestBody;
  } catch {
    return NextResponse.json(
      { ok: false, message: "Invalid request body." },
      { status: 400 },
    );
  }

  const nudge = typeof body.nudgeMessage === "string" ? body.nudgeMessage.trim() : "";
  if (!nudge) {
    return NextResponse.json(
      { ok: false, message: "No active deduction to coach right now." },
      { status: 400 },
    );
  }

  const title = typeof body.puzzleTitle === "string" ? body.puzzleTitle.slice(0, 60) : "Chroma Lock";
  const satisfied = Number.isFinite(body.cluesSatisfied) ? Number(body.cluesSatisfied) : 0;
  const total = Number.isFinite(body.totalClues) ? Number(body.totalClues) : 0;
  const pieces =
    typeof body.remainingPieces === "string" ? body.remainingPieces.slice(0, 120) : "";

  const input = [
    `Puzzle: ${title}`,
    `Progress: ${satisfied}/${total} clues locked.`,
    pieces ? `Remaining inventory: ${pieces}` : "",
    `Solver deduction: ${nudge}`,
  ]
    .filter(Boolean)
    .join("\n")
    .slice(0, 1000);

  const result = await runAppAi({
    operation: "rewrite",
    input,
    instructions:
      "Rewrite the solver deduction into one crisp, encouraging 1-2 sentence logic coaching tip for a CMY light-beam puzzle player. Do not reveal exact solution coordinates beyond what is already in the deduction. Plain text only.",
    maxOutputTokens: 120,
  });

  if (!result.ok) {
    return NextResponse.json(
      { ok: false, code: result.code, message: result.message },
      { status: result.status },
    );
  }

  return NextResponse.json({ ok: true, tip: result.output });
}
