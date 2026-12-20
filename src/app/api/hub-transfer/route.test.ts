import { NextRequest } from "next/server";
import { beforeEach, expect, it, vi } from "vitest";
import { GET, POST } from "./route";

const { sql } = vi.hoisted(() => ({ sql: vi.fn() }));
vi.mock("@/lib/db", () => ({ getSql: () => sql }));

const url = "http://localhost/api/hub-transfer";
const report = {
  date: "2026-06-12",
  status: "solved",
  summaryNote: "5 moves",
  metrics: { moves: 5, solveSeconds: 84, hintsUsed: 0 },
  updatedAt: "2026-06-12T13:00:00.000Z",
};

function postRequest(body: string) {
  return new NextRequest(url, { method: "POST", body });
}

beforeEach(() => {
  sql.mockReset();
});

it("issues a Margin code and claims its daily report once", async () => {
  const saved = new Map<string, unknown>();
  sql.mockImplementation(async (strings: TemplateStringsArray, ...values: string[]) => {
    const query = strings.join("?");
    if (query.includes("INSERT INTO")) {
      saved.set(values[0], JSON.parse(values[1]));
      return [{ code: values[0] }];
    }
    if (query.includes("RETURNING reports_json")) {
      const reports = saved.get(values[0]);
      saved.delete(values[0]);
      return reports ? [{ reports_json: reports }] : [];
    }
    return [];
  });
  const issued = await POST(postRequest(JSON.stringify({ reports: [report] })));
  expect(issued.status).toBe(200);
  const { code, deepLink } = await issued.json();
  expect(deepLink).toBe(`com.bwencke.margin://claim?game=chroma-lock&code=${code}`);
  const claimed = await GET(new NextRequest(`${url}?code=${code}`));
  expect(await claimed.json()).toEqual({ claimed: true, gameId: "chroma-lock", reports: [report] });
  expect((await GET(new NextRequest(`${url}?code=${code}`))).status).toBe(404);
});

it("rejects malformed JSON, empty reports, and invalid dates without writing", async () => {
  expect(await (await POST(postRequest("{"))).json()).toMatchObject({ reason: "invalid_json" });
  expect(await (await POST(postRequest("null"))).json()).toMatchObject({ reason: "missing_reports" });
  expect(await (await POST(postRequest('{"reports":[]}'))).json()).toMatchObject({ reason: "empty_reports" });
  const invalid = await POST(postRequest(JSON.stringify({ reports: [{ ...report, date: "2026-02-30" }] })));
  expect(invalid.status).toBe(400);
  expect(sql).not.toHaveBeenCalled();
});

it("returns a retryable error if the transfer database query fails", async () => {
  sql.mockRejectedValue(new Error("offline"));
  const response = await POST(postRequest(JSON.stringify({ reports: [report] })));
  expect(response.status).toBe(500);
  expect(await response.json()).toEqual({ ok: false, reason: "db_error" });
});

it("limits code creation per IP before touching the database and resets after the window", async () => {
  vi.useFakeTimers();
  try {
    sql.mockResolvedValue([{ code: "CODE42" }]);
    const request = (ip: string) => new NextRequest(url, {
      method: "POST",
      body: JSON.stringify({ reports: [report] }),
      headers: { "x-forwarded-for": ip },
    });
    for (let i = 0; i < 10; i++) {
      expect((await POST(request("192.0.2.10"))).status).toBe(200);
    }
    sql.mockClear();
    const limited = await POST(request("192.0.2.10"));
    expect(limited.status).toBe(429);
    expect(limited.headers.get("Retry-After")).toBe("600");
    expect(sql).not.toHaveBeenCalled();
    expect((await POST(request("192.0.2.11"))).status).toBe(200);
    vi.advanceTimersByTime(600_000);
    expect((await POST(request("192.0.2.10"))).status).toBe(200);
  } finally {
    vi.useRealTimers();
  }
});

it("persists and returns full progress and puzzle completions in a transfer code", async () => {
  const saved = new Map<string, { reports: unknown; progress: unknown }>();
  sql.mockImplementation(async (strings: TemplateStringsArray, ...values: Array<string | null>) => {
    const query = strings.join("?");
    if (query.includes("INSERT INTO")) {
      saved.set(values[0]!, {
        reports: JSON.parse(values[1]!),
        progress: values[2] ? JSON.parse(values[2]) : null,
      });
      return [{ code: values[0] }];
    }
    if (query.includes("RETURNING reports_json")) {
      const entry = saved.get(values[0]!);
      saved.delete(values[0]!);
      return entry
        ? [{ reports_json: entry.reports, progress_json: entry.progress }]
        : [];
    }
    return [];
  });

  const completion = {
    id: "campaign:campaign-1:2026-06-12T13:00:00.000Z",
    puzzleId: "campaign-1",
    mode: "campaign",
    levelNumber: 1,
    difficulty: "easy",
    date: "2026-06-12",
    moves: 2,
    seconds: 15,
    hintsUsed: 0,
    completedAt: "2026-06-12T13:00:00.000Z",
  };
  const progress = {
    campaignCompleted: [1, 2],
    masterCompleted: [1],
    dailyCompletions: {},
    endlessSolved: { easy: 1, medium: 0, hard: 0, master: 0 },
    tutorialCompleted: true,
    completions: [completion],
    totalSolved: 4,
    updatedAt: "2026-06-12T13:00:00.000Z",
  };

  const issued = await POST(
    new NextRequest(url, {
      method: "POST",
      body: JSON.stringify({ reports: [], progress }),
      headers: { "x-forwarded-for": "198.51.100.42" },
    }),
  );
  expect(issued.status).toBe(200);
  const { code } = await issued.json();
  const claimed = await GET(new NextRequest(`${url}?code=${code}`));
  expect(claimed.status).toBe(200);
  const claimedJson = await claimed.json();
  expect(claimedJson).toMatchObject({
    claimed: true,
    gameId: "chroma-lock",
    reports: [],
    progress: {
      campaignCompleted: [1, 2],
      masterCompleted: [1],
      tutorialCompleted: true,
      totalSolved: 4,
    },
    completions: [completion],
  });
});
