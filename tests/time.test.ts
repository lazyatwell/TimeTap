import { expect, test } from "nsh/test";
import { adjacentDay, dailyDuration, defaultLabels, duration, hoursCell, monthBounds, monthIndex, monthWeeks, parseTime, recentMonths, recordTime, totalMinutes } from "../src/time";

test("minute totals, month boundaries and a Monday-first leap February", () => {
  expect(monthBounds(monthIndex("2024-02-17"))).toEqual({ start: "2024-02-01", end: "2024-02-29" });
  expect(monthBounds(monthIndex("2026-12-31") + 1).start).toBe("2027-01-01");
  expect(adjacentDay("2024-03-01", -1)).toBe("2024-02-29");
  expect(adjacentDay("2026-12-31", 1)).toBe("2027-01-01");
  expect(adjacentDay("0001-01-01", -1)).toBe(null);
  expect(adjacentDay("9999-12-31", 1)).toBe(null);
  const weeks = monthWeeks(monthIndex("2024-02-01"));
  expect(weeks[0][3]).toBe("2024-02-01");
  expect(weeks.flat().filter(Boolean).length).toBe(29);
  expect(parseTime("00:00")).toBe(0);
  expect(parseTime("23:59")).toBe(1439);
  expect(parseTime("24:00")).toBe(null);
  expect(duration(119)).toBe("1小时59分钟");
  expect(duration(120)).toBe("2小时整");
  expect([0, 29, 59, 60, 61].map(dailyDuration)).toEqual(["0分钟", "29分钟", "59分钟", "1小时整", "1小时1分钟"]);
  expect(hoursCell(0)).toBe("");
  expect(hoursCell(1)).toBe("0.02h");
  expect(hoursCell(90)).toBe("1.5h");
});

test("report presets span whole calendar months across short months, leap years and year boundaries", () => {
  expect(recentMonths("2026-12-03", 1)).toEqual({ start: "2026-12-01", end: "2026-12-31" });
  expect(recentMonths("2024-02-01", 1)).toEqual({ start: "2024-02-01", end: "2024-02-29" });
  expect(recentMonths("2025-02-28", 3)).toEqual({ start: "2024-12-01", end: "2025-02-28" });
  expect(recentMonths("2024-02-29", 12)).toEqual({ start: "2023-03-01", end: "2024-02-29" });
  expect(recentMonths("2026-04-18", 6)).toEqual({ start: "2025-11-01", end: "2026-04-30" });
  expect(recentMonths("0001-01-03", 12).start).toBe("0001-01-01");
});

test("backfill an earlier session, reject overlaps and stale confirmations", () => {
  const afternoon = [{ id: 1, start: 780, end: 840 }];
  const morning = recordTime(afternoon, null, 540, defaultLabels);
  expect(totalMinutes(morning)).toBe(60);
  expect(() => recordTime(morning, null, 550, defaultLabels)).toThrow("当天记录已更新");
  expect(() => recordTime(morning, 2, 539, defaultLabels)).toThrow("下班时间不能早于上班时间");
  expect(() => recordTime(morning, 2, 810, defaultLabels)).toThrow("重叠");
  expect(() => recordTime(afternoon, null, 800, defaultLabels)).toThrow("已在一段记录内");
  expect(totalMinutes(recordTime(morning, 2, 780, defaultLabels))).toBe(300);
  expect(recordTime(afternoon, null, 840, defaultLabels).length).toBe(2);
  const restored = [{ ...afternoon[0], id: Number.MAX_SAFE_INTEGER }];
  expect(recordTime(restored, null, 840, defaultLabels)[1].id).toBe(1);
  const zeroDuration = [{ id: 1, start: 600, end: 600 }, { id: 2, start: 540, end: null }];
  expect(totalMinutes(recordTime(zeroDuration, 2, 660, defaultLabels))).toBe(120);
});
