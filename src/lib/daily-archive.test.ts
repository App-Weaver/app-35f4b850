import { describe, expect, it } from "vitest";
import {
  findNextUnsolvedArchiveDate,
  formatShortArchiveDate,
  getArchiveDates,
  getArchiveLaunchDate,
  shiftIsoDate,
} from "./daily-archive";

describe("daily-archive utilities", () => {
  it("reads a past date from a hub launch URL", () => {
    expect(getArchiveLaunchDate(new URLSearchParams("hub=1&archive=2024-02-29"), "2024-03-01"))
      .toBe("2024-02-29");
  });

  it.each(["hub=1", "archive=2024-03-01", "archive=2024-03-02", "archive=2024-02-30", "archive=yesterday"])(
    "ignores URLs without a valid past date (%s)",
    (query) => {
      expect(getArchiveLaunchDate(new URLSearchParams(query), "2024-03-01")).toBeNull();
    },
  );

  it("shifts ISO dates cleanly across month and leap-year boundaries", () => {
    expect(shiftIsoDate("2026-03-01", -1)).toBe("2026-02-28");
    expect(shiftIsoDate("2024-03-01", -1)).toBe("2024-02-29");
    expect(shiftIsoDate("2026-01-01", -1)).toBe("2025-12-31");
  });

  it("generates deterministic archive dates newest-first", () => {
    expect(getArchiveDates("2026-06-12", 4)).toEqual([
      "2026-06-12",
      "2026-06-11",
      "2026-06-10",
      "2026-06-09",
    ]);
  });

  it("finds the most recent unsolved archive date excluding the current puzzle", () => {
    const completions = {
      "2026-06-12": { date: "2026-06-12" },
      "2026-06-11": { date: "2026-06-11" },
    };
    expect(findNextUnsolvedArchiveDate("2026-06-12", completions, "2026-06-12", 5)).toBe(
      "2026-06-10",
    );
    expect(
      findNextUnsolvedArchiveDate("2026-06-12", completions, "2026-06-10", 5),
    ).toBe("2026-06-09");
    expect(
      findNextUnsolvedArchiveDate("2026-06-12", completions, undefined, 2),
    ).toBeNull();
  });

  it("formats short weekday and month-day labels", () => {
    expect(formatShortArchiveDate("2026-06-12")).toEqual({
      weekday: "Fri",
      monthDay: "Jun 12",
    });
  });
});
