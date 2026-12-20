export interface DailyCompletionRecord {
  date: string;
  moves: number;
  seconds: number;
  hintsUsed: number;
  completedAt: string;
}

export interface PlayerProgress {
  campaignCompleted: number[]; // level numbers 1..8
  masterCompleted?: number[]; // master level numbers 1..4
  dailyCompletions: Record<string, DailyCompletionRecord>;
  endlessSolved: {
    easy: number;
    medium: number;
    hard: number;
    master?: number;
  };
  totalSolved: number;
  updatedAt: string;
}

export interface RankMilestone {
  id: string;
  title: string;
  subtitle: string;
  requiredSolved: number;
  accentHex: string;
}

export const RANK_MILESTONES: RankMilestone[] = [
  {
    id: "apprentice",
    title: "Apprentice Lens",
    subtitle: "Complete your first optical lock",
    requiredSolved: 1,
    accentHex: "#00E5FF",
  },
  {
    id: "tuner",
    title: "Prism Tuner",
    subtitle: "Solve 3 optical locks",
    requiredSolved: 3,
    accentHex: "#10B981",
  },
  {
    id: "weaver",
    title: "Spectrum Weaver",
    subtitle: "Solve 6 optical locks",
    requiredSolved: 6,
    accentHex: "#3B82F6",
  },
  {
    id: "architect",
    title: "Chroma Architect",
    subtitle: "Solve 10 optical locks",
    requiredSolved: 10,
    accentHex: "#FF2A85",
  },
  {
    id: "obsidian",
    title: "Obsidian Master",
    subtitle: "Solve 16 optical locks",
    requiredSolved: 16,
    accentHex: "#FFE600",
  },
];

export function createEmptyProgress(): PlayerProgress {
  return {
    campaignCompleted: [],
    masterCompleted: [],
    dailyCompletions: {},
    endlessSolved: { easy: 0, medium: 0, hard: 0, master: 0 },
    totalSolved: 0,
    updatedAt: new Date(0).toISOString(),
  };
}

export function computeTotalSolved(p: PlayerProgress): number {
  const campaignCount = new Set(p.campaignCompleted).size;
  const masterCount = new Set(p.masterCompleted ?? []).size;
  const dailyCount = Object.keys(p.dailyCompletions).length;
  const endlessCount =
    (p.endlessSolved?.easy ?? 0) +
    (p.endlessSolved?.medium ?? 0) +
    (p.endlessSolved?.hard ?? 0) +
    (p.endlessSolved?.master ?? 0);
  return Math.max(
    p.totalSolved ?? 0,
    campaignCount + masterCount + dailyCount + endlessCount,
  );
}

export function mergeProgress(a: PlayerProgress, b: PlayerProgress): PlayerProgress {
  const campaignCompleted = Array.from(
    new Set([...(a.campaignCompleted ?? []), ...(b.campaignCompleted ?? [])]),
  ).sort((x, y) => x - y);

  const masterCompleted = Array.from(
    new Set([...(a.masterCompleted ?? []), ...(b.masterCompleted ?? [])]),
  ).sort((x, y) => x - y);

  const dailyCompletions: Record<string, DailyCompletionRecord> = {
    ...(a.dailyCompletions ?? {}),
  };
  for (const [date, rec] of Object.entries(b.dailyCompletions ?? {})) {
    const existing = dailyCompletions[date];
    if (!existing || rec.moves < existing.moves) {
      dailyCompletions[date] = rec;
    }
  }

  const endlessSolved = {
    easy: Math.max(a.endlessSolved?.easy ?? 0, b.endlessSolved?.easy ?? 0),
    medium: Math.max(a.endlessSolved?.medium ?? 0, b.endlessSolved?.medium ?? 0),
    hard: Math.max(a.endlessSolved?.hard ?? 0, b.endlessSolved?.hard ?? 0),
    master: Math.max(a.endlessSolved?.master ?? 0, b.endlessSolved?.master ?? 0),
  };

  const merged: PlayerProgress = {
    campaignCompleted,
    masterCompleted,
    dailyCompletions,
    endlessSolved,
    totalSolved: 0,
    updatedAt: new Date().toISOString(),
  };
  merged.totalSolved = computeTotalSolved(merged);
  return merged;
}

export function hasUnsyncedProgress(local: PlayerProgress, cloud: PlayerProgress): boolean {
  return local.campaignCompleted.some((level) => !cloud.campaignCompleted.includes(level)) ||
    (local.masterCompleted ?? []).some((level) => !cloud.masterCompleted?.includes(level)) ||
    Object.entries(local.dailyCompletions).some(([date, record]) => {
      const saved = cloud.dailyCompletions[date];
      return !saved || record.moves < saved.moves;
    }) ||
    (["easy", "medium", "hard", "master"] as const).some(
      (difficulty) => (local.endlessSolved[difficulty] ?? 0) > (cloud.endlessSolved[difficulty] ?? 0),
    );
}

export function getCurrentAndNextMilestone(progress: PlayerProgress): {
  current: RankMilestone | null;
  next: RankMilestone | null;
  solved: number;
  percentToNext: number;
} {
  const solved = computeTotalSolved(progress);
  let current: RankMilestone | null = null;
  let next: RankMilestone | null = null;

  for (const m of RANK_MILESTONES) {
    if (solved >= m.requiredSolved) {
      current = m;
    } else if (!next) {
      next = m;
    }
  }

  if (!next) {
    return { current, next: null, solved, percentToNext: 100 };
  }

  const prevReq = current?.requiredSolved ?? 0;
  const span = Math.max(1, next.requiredSolved - prevReq);
  const percentToNext = Math.min(
    100,
    Math.max(0, Math.round(((solved - prevReq) / span) * 100)),
  );
  return { current, next, solved, percentToNext };
}
