import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSql } from "@/lib/db";
import {
  buildDailyProgressReports,
  CHROMA_LOCK_GAME_ID,
  isReportDate,
  MAX_TRANSFER_REPORTS,
  sanitizeProgressPayload,
  type GameProgressMetrics,
  type GameProgressReport,
} from "@/lib/hub-progress";
import { hasAnyProgressData } from "@/lib/progress";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 6;
const TTL_MINUTES = 10;
const CODE_RE = /^[A-Z0-9]{6}$/;
const RATE_WINDOW_SECONDS = 600;
const CREATE_RATE_MAX_ATTEMPTS = 10;
const CLAIM_RATE_MAX_ATTEMPTS = 15;

const createAttemptsByIp = new Map<string, number[]>();
const claimAttemptsByIp = new Map<string, number[]>();

function isRateLimited(req: NextRequest, attemptsByIp: Map<string, number[]>, maxAttempts: number): boolean {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    "unknown";
  const now = Date.now();
  const cutoff = now - RATE_WINDOW_SECONDS * 1000;
  const recent = (attemptsByIp.get(ip) ?? []).filter((ts) => ts > cutoff);
  if (recent.length >= maxAttempts) {
    attemptsByIp.set(ip, recent);
    return true;
  }
  recent.push(now);
  attemptsByIp.set(ip, recent);
  if (attemptsByIp.size > 2000) {
    for (const [k, v] of attemptsByIp.entries()) {
      if (v.every((ts) => ts <= cutoff)) attemptsByIp.delete(k);
    }
  }
  return false;
}

let transferSchemaReady = false;
let transferSchemaPromise: Promise<boolean> | null = null;

async function ensureTransferSchema(): Promise<boolean> {
  const sql = getSql();
  if (!sql) return false;
  if (transferSchemaReady) return true;
  if (transferSchemaPromise) return transferSchemaPromise;

  transferSchemaPromise = (async () => {
    await sql`
      CREATE TABLE IF NOT EXISTS chroma_hub_transfer_codes (
        code TEXT PRIMARY KEY,
        reports_json JSONB NOT NULL,
        progress_json JSONB,
        expires_at TIMESTAMPTZ NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`
      ALTER TABLE chroma_hub_transfer_codes
      ADD COLUMN IF NOT EXISTS progress_json JSONB
    `;
    await sql`
      CREATE INDEX IF NOT EXISTS idx_chroma_hub_transfer_codes_expires_at
      ON chroma_hub_transfer_codes (expires_at)
    `;
    transferSchemaReady = true;
    return true;
  })().catch((err) => {
    transferSchemaPromise = null;
    throw err;
  });

  return transferSchemaPromise;
}

function generateTransferCode(): string {
  const bytes = randomBytes(CODE_LENGTH);
  let out = "";
  for (let i = 0; i < CODE_LENGTH; i++) {
    out += CODE_ALPHABET[bytes[i]! % CODE_ALPHABET.length];
  }
  return out;
}

function sanitizeMetrics(raw: unknown): GameProgressMetrics | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const obj = raw as Record<string, unknown>;
  const metrics: GameProgressMetrics = {};
  if (typeof obj.solveSeconds === "number" && Number.isFinite(obj.solveSeconds) && obj.solveSeconds >= 0) {
    metrics.solveSeconds = Math.round(obj.solveSeconds);
  }
  if (typeof obj.hintsUsed === "number" && Number.isFinite(obj.hintsUsed) && obj.hintsUsed >= 0) {
    metrics.hintsUsed = Math.round(obj.hintsUsed);
  }
  if (typeof obj.moves === "number" && Number.isFinite(obj.moves) && obj.moves >= 0) {
    metrics.moves = Math.round(obj.moves);
  }
  return Object.keys(metrics).length > 0 ? metrics : undefined;
}

function sanitizeReport(raw: unknown): GameProgressReport | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const date = typeof obj.date === "string" ? obj.date.trim() : "";
  if (!isReportDate(date)) return null;
  const status = obj.status;
  if (status !== "solved") return null;
  const summaryNote =
    typeof obj.summaryNote === "string" && obj.summaryNote.trim().length > 0
      ? obj.summaryNote.trim().slice(0, 64)
      : undefined;
  const metrics = sanitizeMetrics(obj.metrics);
  const updatedAt =
    typeof obj.updatedAt === "string" && !Number.isNaN(Date.parse(obj.updatedAt))
      ? new Date(obj.updatedAt).toISOString()
      : new Date().toISOString();

  return {
    date,
    status,
    ...(summaryNote ? { summaryNote } : {}),
    ...(metrics ? { metrics } : {}),
    updatedAt,
  };
}

export async function POST(req: NextRequest) {
  if (isRateLimited(req, createAttemptsByIp, CREATE_RATE_MAX_ATTEMPTS)) {
    return NextResponse.json(
      { ok: false, reason: "rate_limited" },
      { status: 429, headers: { "Retry-After": String(RATE_WINDOW_SECONDS) } },
    );
  }

  const sql = getSql();
  if (!sql) {
    return NextResponse.json(
      { ok: false, reason: "no_database" },
      { status: 503 },
    );
  }

  let body: { reports?: unknown; progress?: unknown };
  try {
    body = (await req.json()) as { reports?: unknown; progress?: unknown };
  } catch {
    return NextResponse.json({ ok: false, reason: "invalid_json" }, { status: 400 });
  }

  const progress = sanitizeProgressPayload(body?.progress);
  const hasProgress = Boolean(progress && hasAnyProgressData(progress));

  if (!Array.isArray(body?.reports) && !hasProgress) {
    return NextResponse.json({ ok: false, reason: "missing_reports" }, { status: 400 });
  }

  const explicitReports = Array.isArray(body?.reports)
    ? body.reports
        .slice(0, MAX_TRANSFER_REPORTS)
        .map(sanitizeReport)
        .filter((r): r is GameProgressReport => r !== null)
    : [];

  const reports =
    explicitReports.length > 0
      ? explicitReports
      : progress
        ? buildDailyProgressReports(progress)
        : [];

  if (reports.length === 0 && !hasProgress) {
    return NextResponse.json({ ok: false, reason: "empty_reports" }, { status: 400 });
  }

  try {
    await ensureTransferSchema();
    await sql`DELETE FROM chroma_hub_transfer_codes WHERE expires_at <= NOW()`;

    const expiresAt = new Date(Date.now() + TTL_MINUTES * 60 * 1000);
    const reportsJson = JSON.stringify(reports);
    const progressJson = hasProgress ? JSON.stringify(progress) : null;

    for (let attempt = 0; attempt < 5; attempt++) {
      const code = generateTransferCode();
      const inserted = (await sql`
        INSERT INTO chroma_hub_transfer_codes (code, reports_json, progress_json, expires_at)
        VALUES (${code}, ${reportsJson}::jsonb, ${progressJson}::jsonb, ${expiresAt.toISOString()}::timestamptz)
        ON CONFLICT (code) DO NOTHING
        RETURNING code
      `) as unknown as Array<{ code?: string }>;

      if (inserted.length > 0) {
        return NextResponse.json({
          ok: true,
          gameId: CHROMA_LOCK_GAME_ID,
          code,
          count: reports.length > 0 ? reports.length : (progress?.totalSolved ?? 0),
          expiresAt: expiresAt.toISOString(),
          deepLink: `com.bwencke.margin://claim?game=${CHROMA_LOCK_GAME_ID}&code=${code}`,
        });
      }
    }

    return NextResponse.json({ ok: false, reason: "code_collision" }, { status: 503 });
  } catch {
    return NextResponse.json({ ok: false, reason: "db_error" }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  if (isRateLimited(req, claimAttemptsByIp, CLAIM_RATE_MAX_ATTEMPTS)) {
    return NextResponse.json(
      { claimed: false, reason: "rate_limited", reports: [] },
      { status: 429, headers: { "Retry-After": String(RATE_WINDOW_SECONDS) } },
    );
  }

  const sql = getSql();
  if (!sql) {
    return NextResponse.json(
      { claimed: false, reason: "no_database", reports: [] },
      { status: 503 },
    );
  }

  const rawCode = (req.nextUrl.searchParams.get("code") ?? "").trim().toUpperCase();
  if (!CODE_RE.test(rawCode)) {
    return NextResponse.json(
      { claimed: false, reason: "invalid_code", reports: [] },
      { status: 400 },
    );
  }

  try {
    await ensureTransferSchema();
    const rows = (await sql`
      DELETE FROM chroma_hub_transfer_codes
      WHERE code = ${rawCode}
        AND expires_at > NOW()
      RETURNING reports_json, progress_json
    `) as unknown as Array<{ reports_json?: unknown; progress_json?: unknown }>;

    if (rows.length === 0) {
      return NextResponse.json(
        { claimed: false, reason: "invalid_or_expired", reports: [] },
        { status: 404 },
      );
    }

    const rawReports = rows[0]?.reports_json;
    const reports = Array.isArray(rawReports) ? rawReports : [];
    const progress = sanitizeProgressPayload(rows[0]?.progress_json);

    return NextResponse.json({
      claimed: true,
      gameId: CHROMA_LOCK_GAME_ID,
      reports,
      ...(progress ? { progress, completions: progress.completions ?? [] } : {}),
    });
  } catch {
    return NextResponse.json(
      { claimed: false, reason: "db_error", reports: [] },
      { status: 500 },
    );
  }
}
