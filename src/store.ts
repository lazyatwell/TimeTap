import { batch, cleanup, host, platform, signal, Storage } from "nsh";
import { exportFile, mergeBackup, type BackupData, type ThemePreference } from "./backup";
import { defaultLabels, recordTime, type Labels, type Session } from "./time";

export type { ThemePreference } from "./backup";
const originalPrefix = "timetap.v1.";
const activeKey = "timetap.active";
let activePrefix = originalPrefix;
const empty: Session[] = [];
const days = signal<Record<string, Session[]>>({});
const labels = signal<Labels>(defaultLabels);
const theme = signal<ThemePreference>("light");
const ready = signal(false);
const loadError = signal("");

export const allDays = () => days();
export const sessionsFor = (day: string) => days()[day] ?? empty;
export const actionLabels = () => labels();
export const themePreference = () => theme();
export const storeReady = () => ready();
export const storageError = () => loadError();
export const currentBackupFile = () => exportFile({ days: days(), labels: labels(), theme: theme() });

function readSessions(raw: string | null): Session[] {
  if (raw === null) return empty;
  const rows: unknown = JSON.parse(raw);
  const validMinute = (n: unknown) => typeof n === "number" && Number.isInteger(n) && n >= 0 && n < 1440;
  if (!Array.isArray(rows) || !rows.every(row => row && Number.isInteger(row.id) && validMinute(row.start)
    && (row.end === null || (validMinute(row.end) && row.end >= row.start)))) {
    throw new Error("无法读取打卡记录。");
  }
  return rows;
}

function readLabels(raw: string | null): Labels {
  if (raw === null) return defaultLabels;
  const value = JSON.parse(raw);
  if (typeof value?.checkIn !== "string" || typeof value?.checkOut !== "string") throw new Error("无法读取设置。");
  return value;
}

function applyDay(day: string, rows: Session[]) {
  days.update(previous => {
    const next = { ...previous };
    if (rows.length) next[day] = rows;
    else delete next[day];
    return next;
  });
}

let revision = 0;
async function readPrefix() {
  const prefix = await Storage.getItem(activeKey);
  if (prefix === null) return originalPrefix;
  if (!/^timetap\.data\.[0-9a-f-]{36}\.$/i.test(prefix)) throw new Error("无法读取本机记录。");
  return prefix;
}

async function readData(prefix: string): Promise<BackupData> {
  const dayPrefix = prefix + "day.";
  const keys = (await Storage.keys()).filter(key => key.startsWith(dayPrefix)).sort();
  const entries = await Promise.all(keys.map(async key => [key.slice(dayPrefix.length), readSessions(await Storage.getItem(key))] as const));
  const savedLabels = readLabels(await Storage.getItem(prefix + "labels"));
  const savedTheme = await Storage.getItem(prefix + "theme");
  return { days: Object.fromEntries(entries.filter(([, rows]) => rows.length)), labels: savedLabels,
    theme: savedTheme === "dark" || savedTheme === "system" ? savedTheme : "light" };
}

function publish(prefix: string, data: BackupData) {
  activePrefix = prefix;
  batch(() => {
    days.set(data.days);
    labels.set(data.labels);
    theme.set(data.theme);
    loadError.set("");
    ready.set(true);
  });
}

export async function loadStore() {
  const generation = ++revision;
  try {
    const prefix = await readPrefix();
    const data = await readData(prefix);
    if (generation === revision) publish(prefix, data);
  } catch {
    if (generation !== revision) return;
    ready.set(false);
    loadError.set("无法读取本机记录，请重试。");
  }
}

export function connectStore() {
  const stop = Storage.on("change", event => {
    if (!event.key || event.key === activeKey || event.key.startsWith(activePrefix)) void loadStore();
  });
  cleanup(stop);
  void loadStore();
}

// The local queue also works on native hosts. A Web Lock coordinates writers in other H5 tabs.
let pendingWrite = Promise.resolve();
function serialize<T>(job: (locked: boolean) => Promise<T>): Promise<T> {
  const write = pendingWrite.then(async () => {
    const locked = platform.os === "web" && host.available() &&
      await host.call<boolean>("storage.acquireWrite", null, { timeout: 0 }).catch(() => false);
    try { return await job(locked); }
    finally { if (locked) await host.call("storage.releaseWrite"); }
  });
  pendingWrite = write.then(() => {}, () => {});
  return write;
}

function updateDay(day: string, change: (rows: Session[]) => Session[]): Promise<void> {
  return serialize(async () => {
    const key = await readPrefix() + "day." + day;
    let latest: Session[];
    try {
      latest = readSessions(await Storage.getItem(key));
    } catch {
      throw new Error("无法读取当天记录，请重试。");
    }
    const next = change(latest);
    if (next !== latest) {
      try {
        if (next.length) await Storage.setItem(key, JSON.stringify(next));
        else await Storage.removeItem(key);
      } catch {
        throw new Error("保存失败，请检查本机存储空间和权限后重试。");
      }
    }
    applyDay(day, next);
  });
}

export function savePunch(day: string, expectedOpen: number | null, minute: number) {
  return updateDay(day, rows => recordTime(rows, expectedOpen, minute, labels()));
}

export function deleteSession(day: string, expected: Session) {
  return updateDay(day, rows => {
    const current = rows.find(row => row.id === expected.id);
    if (!current) return rows;
    if (current.start !== expected.start || current.end !== expected.end) {
      throw new Error("这条记录已更新，请重新查看后删除。");
    }
    return rows.filter(row => row.id !== expected.id);
  });
}

export function saveTheme(value: ThemePreference) {
  return serialize(async () => {
    try { await Storage.setItem(await readPrefix() + "theme", value); }
    catch { throw new Error("主题未能保存，请重试。"); }
    theme.set(value);
  });
}

export async function saveLabels(value: Labels) {
  const next = { checkIn: value.checkIn.trim(), checkOut: value.checkOut.trim() };
  if (!next.checkIn || !next.checkOut) throw new Error("请填写两个按钮名称。");
  return serialize(async () => {
    try { await Storage.setItem(await readPrefix() + "labels", JSON.stringify(next)); }
    catch { throw new Error("设置未能保存，请检查本机存储权限后重试。"); }
    labels.set(next);
  });
}

function storedEntries(data: BackupData): [string, string][] {
  return [["labels", JSON.stringify(data.labels)], ["theme", data.theme],
    ...Object.entries(data.days).map(([day, rows]): [string, string] => ["day." + day, JSON.stringify(rows)])];
}

async function discard(keys: string[]) {
  await Promise.all(keys.map(key => Storage.removeItem(key).catch(() => {})));
}

export function restoreBackup(backup: BackupData) {
  return serialize(async locked => {
    const previous = await readPrefix();
    if (locked) {
      // A closed tab can leave a partial, unpublished import. No other tab is writing under this lock.
      const keys = await Storage.keys();
      await discard(keys.filter(key => /^timetap\.data\.[0-9a-f-]{36}\.(?:day\.\d{4}-\d{2}-\d{2}|labels|theme)$/i.test(key) && !key.startsWith(previous)));
    }
    const before = await readData(previous);
    const { data, report } = mergeBackup(before.days, backup);
    if (!report.added && !report.completed && before.theme === data.theme &&
      before.labels.checkIn === data.labels.checkIn && before.labels.checkOut === data.labels.checkOut) return report;

    // Stage every key first. One pointer write commits records and preferences together.
    const prefix = "timetap.data." + crypto.randomUUID() + ".";
    const staged: string[] = [];
    const changed = new Error("本机记录已更新，请重新导入。");
    try {
      for (const [suffix, value] of storedEntries(data)) {
        await Storage.setItem(prefix + suffix, value);
        staged.push(prefix + suffix);
      }
      if (previous !== await readPrefix() || JSON.stringify(before) !== JSON.stringify(await readData(previous))) {
        throw changed;
      }
      await Storage.setItem(activeKey, prefix);
    } catch (error) {
      await discard(staged);
      if (error === changed) throw error;
      throw new Error("导入未完成，请检查本机存储空间和权限后重试。");
    }
    ++revision;
    publish(prefix, data);
    await discard([previous + "labels", previous + "theme", ...Object.keys(before.days).map(day => previous + "day." + day)]);
    return report;
  });
}
