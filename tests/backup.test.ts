import { expect, test } from "nsh/test";
import { exportFile, mergeBackup, parseBackup, type BackupData } from "../src/backup";
import { defaultLabels } from "../src/time";

const day = "2024-02-29";
const morning = { id: 1, start: 480, end: 509 };
const evening = { id: 2, start: 780, end: null };
const data: BackupData = { labels: { checkIn: "到岗", checkOut: "离岗" }, theme: "system", days: { [day]: [morning, evening] } };

test("JSON backups round-trip a leap day, pending sessions, custom labels and theme", () => {
  const file = exportFile(data, new Date(2026, 11, 3, 9, 5, 4));
  expect(file.name).toBe("TimeTap-2026-12-03-090504.json");
  expect(parseBackup("\uFEFF" + file.json)).toEqual(data);
  const empty: BackupData = { days: {}, labels: defaultLabels, theme: "light" };
  expect(parseBackup(exportFile(empty).json)).toEqual(empty);
});

test("invalid backups are rejected before import", () => {
  const json = JSON.parse(exportFile(data).json);
  expect(() => parseBackup("{")).toThrow("无法解析");
  expect(() => parseBackup("{}")).toThrow("TimeTap");
  expect(() => parseBackup(JSON.stringify({ ...json, version: 2 }))).toThrow("版本");
  expect(() => parseBackup(JSON.stringify({ ...json, theme: "auto" }))).toThrow("格式");
  expect(() => parseBackup(JSON.stringify({ ...json, labels: { checkIn: " ", checkOut: "离岗" } }))).toThrow("格式");
  expect(() => parseBackup(JSON.stringify({ ...json, days: { "2025-02-29": [morning] } }))).toThrow("日期");
  for (const rows of [
    [morning, morning], [{ ...morning, start: -1 }], [{ ...morning, end: 1440 }],
    [{ ...morning, end: 478 }], [morning, { ...evening, start: 490 }],
    [evening, { ...evening, id: 3 }], [morning, { id: 3, start: 508, end: 510 }],
  ]) expect(() => parseBackup(JSON.stringify({ ...json, days: { [day]: rows } }))).toThrow(day);
});

test("merges are idempotent, complete pending sessions and preserve local records on conflicts", () => {
  const complete = { ...evening, end: 830 };
  const extra = { id: 3, start: 900, end: 960 };
  const local = { [day]: [morning, evening, extra], "2024-02-28": [morning] };
  const backup = { ...data, days: { [day]: [{ ...morning, id: 5 }, complete,
    { id: 3, start: 840, end: 885 }, { id: 4, start: 905, end: 930 }] } };
  const first = mergeBackup(local, backup);
  expect(first.report).toEqual({ added: 1, completed: 1, repeated: 1, conflicts: 1, conflictDays: [day] });
  expect(first.data.days["2024-02-28"]).toEqual([morning]);
  expect(first.data.days[day]).toEqual([morning, complete, { id: 4, start: 840, end: 885 }, extra]);
  expect(first.data.theme).toBe("system");
  expect(mergeBackup(first.data.days, backup).data).toEqual(first.data);
  expect(mergeBackup(first.data.days, data).data.days).toEqual(first.data.days);
  const zero = { id: 1, start: 480, end: 480 };
  expect(mergeBackup({ [day]: [zero] }, { ...data, days: { [day]: [{ ...zero, end: null }] } }).data.days[day]).toEqual([zero]);
  const reopened = { id: 2, start: 480, end: null };
  expect(mergeBackup({ [day]: [zero] }, { ...data, days: { [day]: [zero, reopened] } }).data.days[day]).toEqual([zero, reopened]);
});
