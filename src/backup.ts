import { localDay, monthBounds, monthIndex, pad, type Labels, type Session } from "./time";

export type ThemePreference = "light" | "dark" | "system";
export interface BackupData {
  days: Record<string, Session[]>;
  labels: Labels;
  theme: ThemePreference;
}

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function validMinute(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value < 1440;
}

function validDay(value: string): boolean {
  if (!/^(?!0000)\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(value)) return false;
  const bounds = monthBounds(monthIndex(value));
  return value >= bounds.start && value <= bounds.end;
}

function parseRows(day: string, value: unknown): Session[] {
  const invalid = () => new Error(day + " 的打卡记录无效或时段重叠。");
  if (!Array.isArray(value)) throw invalid();
  const ids = new Set<number>();
  const rows = value.map((row: unknown): Session => {
    if (!object(row) || typeof row.id !== "number" || !Number.isSafeInteger(row.id) || row.id <= 0 || ids.has(row.id)
      || !validMinute(row.start) || (row.end !== null && (!validMinute(row.end) || row.end < row.start))) throw invalid();
    ids.add(row.id);
    return { id: row.id, start: row.start, end: row.end };
  }).sort((a, b) => a.start - b.start || a.id - b.id);
  let end = -1;
  let pending: Session | undefined;
  for (const row of rows) {
    if (row.end === null) {
      if (pending) throw invalid();
      pending = row;
    } else if (row.end > row.start) {
      if (row.start < end) throw invalid();
      end = row.end;
    }
  }
  const openStart = pending?.start;
  if (openStart !== undefined && rows.some(row => row.end !== null && openStart >= row.start && openStart < row.end)) throw invalid();
  return rows;
}

export function exportFile(data: BackupData, date = new Date()) {
  return {
    name: `TimeTap-${localDay(date)}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}.json`,
    json: JSON.stringify({ format: "TimeTap", version: 1, exportedAt: date.toISOString(), ...data }, null, 2),
  };
}

export function parseBackup(text: string): BackupData {
  let input: unknown;
  try { input = JSON.parse(text.replace(/^\uFEFF/, "")); } catch { throw new Error("无法解析文件，请选择有效的 TimeTap 备份。"); }
  if (!object(input) || input.format !== "TimeTap") throw new Error("请选择 TimeTap 导出的备份文件。");
  if (input.version !== 1) throw new Error("当前版本无法读取这个备份版本。");
  if (!object(input.days) || !object(input.labels) || typeof input.labels.checkIn !== "string" || !input.labels.checkIn.trim()
    || typeof input.labels.checkOut !== "string" || !input.labels.checkOut.trim()
    || (input.theme !== "light" && input.theme !== "dark" && input.theme !== "system")) throw new Error("备份的记录或设置格式不完整。");
  const days: Record<string, Session[]> = {};
  for (const [day, data] of Object.entries(input.days)) {
    if (!validDay(day)) throw new Error("备份包含无效日期。");
    const rows = parseRows(day, data);
    if (rows.length) days[day] = rows;
  }
  return { days, labels: { checkIn: input.labels.checkIn.trim(), checkOut: input.labels.checkOut.trim() }, theme: input.theme };
}

function overlaps(a: Session, b: Session): boolean {
  if (a.end === null) return b.end === null || (a.start >= b.start && a.start < b.end);
  if (b.end === null) return b.start >= a.start && b.start < a.end;
  return Math.max(a.start, b.start) < Math.min(a.end, b.end);
}

export function mergeBackup(local: Record<string, Session[]>, backup: BackupData) {
  const days = { ...local };
  const report = { added: 0, completed: 0, repeated: 0, conflicts: 0, conflictDays: [] as string[] };
  for (const [day, imported] of Object.entries(backup.days)) {
    if (!days[day]?.length) {
      days[day] = imported;
      report.added += imported.length;
      continue;
    }
    const rows = [...days[day]];
    const used = new Set(rows.map(row => row.id));
    const matched = new Set<number>();
    let freeId = 1;
    for (const incoming of imported) {
      const exact = rows.find(row => !matched.has(row.id) && row.start === incoming.start && row.end === incoming.end);
      if (exact) { matched.add(exact.id); report.repeated++; continue; }
      // An older backup must not reopen a session that has since been completed.
      if (incoming.end === null && rows.some(row => !matched.has(row.id) && row.start === incoming.start && row.end !== null &&
        (row.end > row.start || row.id === incoming.id))) {
        report.repeated++; continue;
      }
      const pending = incoming.end !== null && !imported.some(row => row.start === incoming.start && row.end === null)
        ? rows.find(row => row.start === incoming.start && row.end === null) : undefined;
      if (rows.some(row => row !== pending && overlaps(row, incoming))) {
        if (report.conflictDays.at(-1) !== day) report.conflictDays.push(day);
        report.conflicts++; continue;
      }
      if (pending) {
        rows[rows.indexOf(pending)] = { ...pending, end: incoming.end };
        matched.add(pending.id); report.completed++;
      } else {
        while (used.has(freeId)) freeId++;
        const id = used.has(incoming.id) ? freeId : incoming.id;
        rows.push({ ...incoming, id }); used.add(id); matched.add(id); report.added++;
      }
    }
    days[day] = rows.sort((a, b) => a.start - b.start || a.id - b.id);
  }
  return { data: { ...backup, days }, report };
}
