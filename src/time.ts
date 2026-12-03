/** A local calendar day owns its sessions. Times are whole minutes after midnight. */
export interface Session {
  id: number;
  start: number;
  end: number | null;
}

export interface Labels {
  checkIn: string;
  checkOut: string;
}

export const defaultLabels: Labels = { checkIn: "上班", checkOut: "下班" };
export const weekdays = ["日", "一", "二", "三", "四", "五", "六"];
export const pad = (value: number) => String(value).padStart(2, "0");

export function localDay(date: Date): string {
  return [String(date.getFullYear()).padStart(4, "0"), pad(date.getMonth() + 1), pad(date.getDate())].join("-");
}

export function monthIndex(day: string): number {
  return Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7)) - 1;
}

export function monthKey(index: number): string {
  return String(Math.floor(index / 12)).padStart(4, "0") + "-" + pad(index % 12 + 1);
}

// Calendar arithmetic uses civil days, independent of the device's UTC offset or DST.
function civilDate(index: number, day: number): Date {
  const date = new Date(0);
  date.setUTCFullYear(Math.floor(index / 12), index % 12, day);
  return date;
}

export function adjacentDay(day: string, step: -1 | 1): string | null {
  const date = civilDate(monthIndex(day), Number(day.slice(8)) + step);
  const year = date.getUTCFullYear();
  return year >= 1 && year <= 9999 ? date.toISOString().slice(0, 10) : null;
}

export function monthBounds(index: number) {
  const prefix = monthKey(index);
  return { start: prefix + "-01", end: prefix + "-" + pad(civilDate(index + 1, 0).getUTCDate()) };
}

export type ReportMonths = 1 | 3 | 6 | 12;
export interface DateRange { start: string; end: string }

export function recentMonths(today: string, months: ReportMonths): DateRange {
  const current = monthIndex(today);
  const first = Math.max(monthIndex("0001-01-01"), current - months + 1);
  return { start: monthKey(first) + "-01", end: monthBounds(current).end };
}

export function monthWeeks(index: number): (string | null)[][] {
  const offset = (civilDate(index, 1).getUTCDay() + 6) % 7;
  const last = civilDate(index + 1, 0).getUTCDate();
  const prefix = monthKey(index);
  return Array.from({ length: Math.ceil((last + offset) / 7) }, (_, week) =>
    Array.from({ length: 7 }, (_, column) => {
      const day = week * 7 + column - offset + 1;
      return day > 0 && day <= last ? prefix + "-" + pad(day) : null;
    }),
  );
}

export function dayHeading(day: string) {
  const date = Number(day.slice(8));
  const weekday = civilDate(monthIndex(day), date).getUTCDay();
  return { date: day.slice(0, 4) + "年" + Number(day.slice(5, 7)) + "月" + date + "日", weekday: "星期" + weekdays[weekday] };
}

export function displayDay(day: string): string {
  const heading = dayHeading(day);
  return heading.date + "  " + heading.weekday;
}

export function clockTime(minutes: number): string {
  return pad(Math.floor(minutes / 60)) + ":" + pad(minutes % 60);
}

export function parseTime(value: string): number | null {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return null;
  return Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
}

export function duration(minutes: number): string {
  const remainder = minutes % 60;
  return Math.floor(minutes / 60) + "小时" + (remainder ? remainder + "分钟" : "整");
}

export function dailyDuration(minutes: number): string {
  return minutes < 60 ? minutes + "分钟" : duration(minutes);
}

export function hoursCell(minutes: number): string {
  return minutes ? Number((minutes / 60).toFixed(2)) + "h" : "";
}

export function totalMinutes(sessions: Session[]): number {
  return sessions.reduce((sum, row) => sum + (row.end === null ? 0 : row.end - row.start), 0);
}

export function openSession(sessions: Session[]) {
  return sessions.find((row) => row.end === null);
}

/** Apply exactly the action the user confirmed, even if another view changed the day. */
export function recordTime(sessions: Session[], expectedOpen: number | null, minute: number, labels: Labels): Session[] {
  if (!Number.isInteger(minute) || minute < 0 || minute >= 1440) throw new Error("请输入有效的 24 小时时间。");
  const open = openSession(sessions);
  if ((open?.id ?? null) !== expectedOpen) throw new Error("当天记录已更新，请重新打开时间确认框。");
  if (open) {
    if (minute < open.start) throw new Error(labels.checkOut + "时间不能早于" + labels.checkIn + "时间。");
    if (sessions.some(row => row.end !== null && Math.max(row.start, open.start) < Math.min(row.end, minute))) {
      throw new Error("这段时间与已有记录重叠，请调整时间。");
    }
    return sessions.map(row => row.id === open.id ? { ...row, end: minute } : row);
  }
  if (sessions.some(row => row.end !== null && minute >= row.start && minute < row.end)) {
    throw new Error("该时间已在一段记录内，请调整时间。");
  }
  const lastId = sessions.reduce((max, row) => Math.max(max, row.id), 0);
  let id = lastId + 1;
  if (!Number.isSafeInteger(id)) {
    const used = new Set(sessions.map(row => row.id));
    id = 1;
    while (used.has(id)) id++;
  }
  return [...sessions, { id, start: minute, end: null }].sort((a, b) => a.start - b.start || a.id - b.id);
}
