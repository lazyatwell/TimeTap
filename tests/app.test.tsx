import { expect, open, test, type App } from "nsh/test";

const entry = "../App.tsx";
const day = "2026-12-03";
const dayKey = "timetap.v1.day.";
const clock = { time: new Date(2026, 11, 3, 9, 23) };
const options = { clock, locale: "zh-CN" };

test("mobile pages use the space above the bottom tabs and the wide desktop keeps its title", async () => {
  const app = await open(entry, { ...options, width: 390, height: 844 });
  for (const tab of ["打卡", "统计", "设置"]) {
    await app.press("label:" + tab);
    expect(app.shows("text:TimeTap")).toBe(false);
  }
  expect(app.shows("label:下载")).toBe(true);
  expect(app.shows("label:导入")).toBe(true);
  const desktop = await open(entry, { ...options, platform: "windows", width: 1000, height: 780 });
  await desktop.waitFor("text:TimeTap");
});

async function pickDigit(app: App, column: "hour" | "minute", digits: string) {
  const wheel = "id:" + column + "-wheel";
  await app.press(wheel + " >> text:" + digits);
  await app.waitUntil(() => app.accessibility(wheel)?.value === digits);
}

test("adjust, cancel and confirm two daily sessions, then reopen the app", async () => {
  let app = await open(entry, options);
  await app.press("id:punch");
  expect(app.accessibility("id:minute-wheel")?.value).toBe("23");
  await app.press("取消");
  expect(app.storage()[dayKey + day]).toBe(undefined);

  app.clock!.setSystemTime(new Date(2026, 11, 3, 9, 1));
  await app.press("id:punch");
  await pickDigit(app, "minute", "00");
  await app.press("确认");
  await app.waitFor("label:下班");
  app.clock!.setSystemTime(new Date(2026, 11, 3, 9, 30));
  await app.press("id:punch");
  await pickDigit(app, "hour", "08");
  await app.press("确认");
  await app.waitFor("下班时间不能早于上班时间。");
  await pickDigit(app, "hour", "10");
  await app.press("确认");
  await app.waitFor("合计 1小时30分钟");
  app.clock!.setSystemTime(new Date(2026, 11, 3, 13, 0));
  await app.press("id:punch");
  await app.press("确认");
  await app.waitFor("label:下班");
  app = await open(entry, { ...options, storage: app.storage() });
  await app.waitFor("label:下班");
  app.clock!.setSystemTime(new Date(2026, 11, 3, 14, 30));
  await app.press("id:punch");
  await app.press("确认");
  await app.waitFor("合计 3小时整");
  expect(JSON.parse(app.storage()[dayKey + day])).toEqual([
    { id: 1, start: 540, end: 630 }, { id: 2, start: 780, end: 870 },
  ]);
});

test("the clock opens the calendar and arrows and horizontal swipes change the displayed day", async () => {
  const key = dayKey + "2026-12-31";
  const app = await open(entry, { clock: { time: new Date(2027, 0, 1, 12, 37) },
    storage: { [key]: JSON.stringify([{ id: 1, start: 540, end: null }]) } });
  await app.waitFor("id:day-dial");
  const alignment = () => [app.layout("id:day-dial")?.y, app.layout("id:day-dial")?.height,
    app.layout("id:punch")?.y, app.layout("id:day-records")?.y];
  const todayLayout = alignment();
  const todayBackground = app.viewStyle("id:day-dial")?.backgroundColor;
  expect(todayBackground).toBe("#ffffffff");
  for (const target of ["id:clock", "id:clock-seconds"]) {
    await app.press(target);
    await app.waitFor("选择日期");
    await app.press("返回");
  }
  await app.press("前一天");
  await app.waitFor("label:选择日期，2026年12月31日  星期四");
  await app.waitFor("label:下班");
  expect(alignment()).toEqual(todayLayout);
  expect(app.viewStyle("id:day-dial")?.backgroundColor).toBe("#252527ff");
  expect(app.shows("id:clock")).toBe(false);
  expect(app.shows("最近一次打卡")).toBe(false);
  await app.drag("id:choose-day", { x: -90, y: 3 });
  await app.waitFor("2027年1月1日  星期五");
  await app.waitFor("label:上班");
  expect(app.viewStyle("id:day-dial")?.backgroundColor).toBe(todayBackground);
  expect(app.shows("选择日期")).toBe(false);
  await app.press("下一天");
  await app.waitFor("label:选择日期，2027年1月2日  星期六");
  expect(alignment()).toEqual(todayLayout);
  expect(app.viewStyle("id:day-dial")?.backgroundColor).toBe("#252527ff");
  expect(app.shows("id:clock")).toBe(false);
  await app.drag("id:day-dial", { x: 90, y: -2 });
  await app.waitFor("2027年1月1日  星期五");
  await app.drag("id:clock", { x: 4, y: 60 });
  expect(app.shows("2027年1月1日  星期五")).toBe(true);
  expect(app.shows("上班时间")).toBe(false);
  expect(app.shows("选择日期")).toBe(false);
});

test("rounding uses the edited wheel time, can be cancelled, and confirms the full hour immediately", async () => {
  const app = await open(entry, { clock: { time: new Date(2026, 11, 3, 12, 37) } });
  await app.press("id:punch");
  await app.setViewport(650, 320);
  await app.waitUntil(() => app.layout("id:punch-time")?.height === 120);
  expect(app.accessibility("id:hour-wheel")?.value).toBe("12");
  expect(app.accessibility("id:minute-wheel")?.value).toBe("37");
  await app.setViewport(390, 844);
  await app.press("取整");
  expect(app.accessibility("id:hour-wheel")?.value).toBe("12");
  expect(app.accessibility("id:minute-wheel")?.value).toBe("00");
  await app.press("取消");
  expect(app.storage()[dayKey + day]).toBe(undefined);
  await app.press("id:punch");
  expect(app.accessibility("id:minute-wheel")?.value).toBe("37");
  await app.scroll("id:hour-wheel", 40);
  await app.waitUntil(() => app.accessibility("id:hour-wheel")?.value !== "12");
  const hour = Number(app.accessibility("id:hour-wheel")?.value);
  await app.scroll("id:minute-wheel", 40);
  await app.waitUntil(() => app.accessibility("id:minute-wheel")?.value !== "37");
  await app.press("取整");
  await app.press("确认");
  await app.waitFor("label:下班");
  expect(JSON.parse(app.storage()[dayKey + day])[0].start).toBe(hour * 60);
  app.clock!.setSystemTime(new Date(2026, 11, 3, hour + 1, 37));
  await app.press("id:punch");
  await app.waitFor("下班时间");
  await app.press("取整");
  await app.press("取整");
  await app.press("确认");
  await app.waitFor("合计 1小时整");
});

test("year calendar, previous year, historical entry and return to today", async () => {
  const app = await open(entry, options);
  await app.press("id:choose-day");
  await app.waitFor("id:day-2026-12-02");
  await app.waitUntil(() => Math.abs(app.layout("id:month-2026-12")!.y - app.layout("id:months")!.y) < 2);
  const header = app.layout("label:上一年");
  await app.scroll("id:months", -3950);
  await app.waitFor("id:day-2026-01-01");
  expect(app.layout("label:上一年")).toEqual(header);
  await app.scroll("id:months", 3950);
  await app.waitFor("id:day-2026-12-02");
  await app.press("label:上一年");
  await app.waitFor("2025年");
  await app.press("label:下一年");
  await app.press("id:day-2026-12-02");
  await app.waitFor("历史打卡");
  await app.press("id:punch");
  await app.press("确认");
  await app.waitFor("label:下班");
  expect(JSON.parse(app.storage()[dayKey + "2026-12-02"])[0].start).toBe(563);
  await app.press("label:回到今天");
  await app.waitFor("每日打卡");
  expect(app.shows("当天还没有打卡记录")).toBe(true);
}, 60000);

test("inclusive cross-month report, disabled dates and navigation to a day", async () => {
  const app = await open(entry, { ...options, width: 1000, height: 780, storage: {
    [dayKey + day]: JSON.stringify([{ id: 1, start: 540, end: 630 }, { id: 2, start: 700, end: null }]),
    [dayKey + "2026-11-30"]: JSON.stringify([{ id: 1, start: 540, end: 570 }]),
  } });
  await app.press("role:tab[统计]");
  await app.waitFor("1.5h");
  await app.waitFor("1小时30分钟");
  expect(app.shows("0h")).toBe(false);
  await app.press("label:开始日期");
  await app.press("label:上个月");
  await app.press("role:button[2026-11-30]");
  await app.waitFor("2小时整");
  await app.press("label:结束日期");
  await app.press("label:上个月");
  expect(app.enabled("role:button[2026-11-29]")).toBe(false);
  await app.press("role:button[2026-11-30]");
  await app.waitFor("0小时30分钟");
  expect(app.shows("id:day-2026-11-29")).toBe(false);
  await app.press("id:day-2026-11-30");
  await app.waitFor("历史打卡");
  await app.waitFor("合计 30分钟");
  await app.press("role:tab[统计]");
  await app.waitFor("0小时30分钟");
});

test("all four report shortcuts update both dates and the inclusive total, and manual dates clear the selection", async () => {
  const session = (length: number) => JSON.stringify([{ id: 1, start: 540, end: 540 + length }]);
  const app = await open(entry, { ...options, width: 390, height: 844, storage: {
    [dayKey + day]: session(60), [dayKey + "2026-12-31"]: session(240), [dayKey + "2026-10-01"]: session(15),
    [dayKey + "2026-07-01"]: session(30), [dayKey + "2026-01-01"]: session(45),
    [dayKey + "2025-12-31"]: session(120), [dayKey + "2027-01-01"]: session(90),
  } });
  await app.press("role:tab[统计]");
  await app.waitFor("5小时整");
  expect(app.accessibility("label:近一月")?.pressed).toBe("true");
  for (const [label, start, total] of [
    ["近一月", "2026-12-01", "5小时整"], ["近三月", "2026-10-01", "5小时15分钟"],
    ["近半年", "2026-07-01", "5小时45分钟"], ["近一年", "2026-01-01", "6小时30分钟"],
  ]) {
    await app.press("label:" + label);
    await app.waitFor(start);
    await app.waitFor("2026-12-31");
    await app.waitFor(total);
    await app.waitFor("id:day-" + start);
    expect(app.accessibility("label:" + label)?.pressed).toBe("true");
  }
  await app.press("role:tab[打卡]");
  await app.press("role:tab[统计]");
  expect(app.accessibility("label:近一年")?.pressed).toBe("true");
  await app.scroll("id:months", 1100);
  await app.press("label:近一月");
  await app.waitUntil(() => Math.abs(app.layout("id:month-2026-12")!.y - app.layout("id:months")!.y) < 2);
  await app.press("label:结束日期");
  await app.press("role:button[2026-12-02]");
  await app.waitFor("0小时整");
  expect(app.accessibility("label:近一月")?.pressed).toBe("false");
  await app.press("label:近一月");
  app.clock!.setSystemTime(new Date(2026, 11, 4, 0, 0));
  await app.clock!.fastForward(1100);
  await app.waitFor("2026-12-01");
  await app.waitFor("5小时整");
  await app.setViewport(650, 320);
  await app.waitUntil(() => (app.layout("id:months")?.height ?? 0) >= 150);
  expect(app.accessibility("label:近一月")?.pressed).toBe("true");
  await app.press("label:近三月");
  app.clock!.setSystemTime(new Date(2027, 0, 1, 0, 0));
  await app.clock!.fastForward(1100);
  await app.waitFor("2026-11-01");
  await app.waitFor("2027-01-31");
  await app.waitFor("6小时30分钟");
}, 60000);

test("unclosed sessions keep dates red alongside completed hours until check-out", async () => {
  const app = await open(entry, { ...options, colorScheme: "dark", reducedMotion: true, storage: {
    [dayKey + "2026-12-01"]: JSON.stringify([{ id: 1, start: 540, end: null }]),
    [dayKey + "2026-12-02"]: JSON.stringify([{ id: 1, start: 540, end: 540 }]),
    [dayKey + day]: JSON.stringify([{ id: 1, start: 540, end: 600 }, { id: 2, start: 660, end: null }]),
  } });
  await app.press("role:tab[统计]");
  await app.waitFor("label:查看 2026-12-01，未下班");
  const red = app.viewStyle("id:day-2026-12-01")?.backgroundColor;
  const empty = app.viewStyle("id:day-2026-12-04")?.backgroundColor;
  expect(red === empty).toBe(false);
  expect(app.viewStyle("id:day-2026-12-02")?.backgroundColor).toBe(empty);
  expect(app.accessibility("id:day-" + day)?.label).toBe("查看 " + day + "，1h，未下班");
  expect(app.viewStyle("id:day-" + day)?.backgroundColor).toBe(red);
  await app.waitFor("id:day-2026-12-03 >> text:1h");
  await app.press("id:day-2026-12-01");
  await app.waitFor("历史打卡");
  expect(app.viewStyle("id:day-dial")?.backgroundColor).toBe("#252527ff");
  await app.press("id:punch");
  await app.press("确认");
  await app.waitFor("合计 23分钟");
  await app.press("role:tab[统计]");
  await app.waitFor("label:查看 2026-12-01，0.38h");
  expect(app.viewStyle("id:day-2026-12-01")?.backgroundColor === red).toBe(false);
  await app.waitFor("1小时23分钟");
  await app.press("id:day-" + day);
  app.clock!.setSystemTime(new Date(2026, 11, 3, 12, 0));
  await app.press("id:punch");
  await app.press("确认");
  await app.waitFor("合计 2小时整");
  await app.press("role:tab[统计]");
  await app.waitFor("label:查看 2026-12-03，2h");
  expect(app.viewStyle("id:day-" + day)?.backgroundColor === red).toBe(false);
  await app.waitFor("2小时23分钟");
});

test("a record swipe reveals one delete action, and deleting updates the day, report and saved records", async () => {
  const yesterday = "2026-12-02";
  const morning = { id: 1, start: 480, end: 540 };
  const afternoon = { id: 2, start: 600, end: 720 };
  const pending = { id: 3, start: 780, end: null };
  let app = await open(entry, { ...options, width: 390, height: 844, storage: {
    [dayKey + day]: JSON.stringify([morning, afternoon, pending]), [dayKey + yesterday]: JSON.stringify([morning]),
  } });
  await app.waitFor("合计 3小时整");
  await app.drag("id:record-1", { x: -96, y: 1 });
  await app.waitFor("id:delete-1");
  await app.drag("id:record-1", { x: 85, y: 1 });
  await app.waitFor("id:delete-1", { state: "gone" });
  await app.drag("id:record-1", { x: -90, y: 2 });
  await app.drag("id:record-2", { x: -90, y: 2 });
  await app.waitFor("id:delete-2");
  expect(app.shows("id:delete-1")).toBe(false);
  expect(JSON.parse(app.storage()[dayKey + day])).toEqual([morning, afternoon, pending]);
  await app.press("id:delete-2");
  await app.waitFor("合计 1小时整");
  expect(JSON.parse(app.storage()[dayKey + day])).toEqual([morning, pending]);
  await app.press("role:tab[统计]");
  await app.waitFor("label:查看 2026-12-03，1h，未下班");
  await app.waitFor("2小时整");
  await app.press("id:day-" + day);
  await app.drag("id:record-3", { x: -100, y: 1 });
  await app.press("id:delete-3");
  await app.waitFor("label:上班");
  await app.press("role:tab[统计]");
  await app.waitFor("label:查看 2026-12-03，1h");
  await app.press("id:day-" + day);
  await app.press("id:record-action-1");
  await app.press("id:delete-1");
  await app.waitFor("当天还没有打卡记录");
  expect(app.storage()[dayKey + day]).toBe(undefined);
  app = await open(entry, { ...options, storage: app.storage() });
  await app.waitFor("当天还没有打卡记录");
  await app.press("前一天");
  await app.waitFor("合计 1小时整");
  expect(app.shows("id:delete-1")).toBe(false);
  expect(JSON.parse(app.storage()[dayKey + yesterday])).toEqual([morning]);
}, 60000);

test("theme defaults to light, persists explicit choices, and follows system changes only when selected", async () => {
  let app = await open(entry, { ...options, colorScheme: "dark" });
  const background = () => app.viewStyle("id:app-surface")?.backgroundColor;
  await app.waitFor("每日打卡");
  expect(background()).toBe("#f5f5f7ff");
  await app.press("role:tab[设置]");
  expect(app.accessibility("role:radio[浅色]")?.checked).toBe("true");
  await app.press("role:radio[深色]");
  await app.waitUntil(() => background() === "#151516ff");
  expect(app.storage()["timetap.v1.theme"]).toBe("dark");
  app = await open(entry, { ...options, storage: app.storage(), colorScheme: "light" });
  await app.waitFor("每日打卡");
  expect(background()).toBe("#151516ff");
  expect(app.viewStyle("id:day-dial")?.backgroundColor).toBe("#ffffffff");
  await app.press("role:tab[设置]");
  await app.press("role:radio[跟随系统]");
  await app.waitUntil(() => background() === "#f5f5f7ff");
  await app.setColorScheme("dark");
  await app.waitUntil(() => background() === "#151516ff");
  expect(app.accessibility("role:radio[跟随系统]")?.checked).toBe("true");
  app = await open(entry, { ...options, storage: app.storage(), colorScheme: "dark" });
  await app.press("role:tab[设置]");
  expect(app.accessibility("role:radio[跟随系统]")?.checked).toBe("true");
  await app.press("role:radio[浅色]");
  await app.waitUntil(() => background() === "#f5f5f7ff");
  expect(app.storage()["timetap.v1.theme"]).toBe("light");
});

test("the date picker shows red dots without captions, and historical warnings follow the saved checkout name", async () => {
  const past = "2026-12-02";
  const row = { id: 1, start: 480, end: 509 };
  const pending = { id: 2, start: 530, end: null };
  const app = await open(entry, { ...options, reducedMotion: true, storage: {
    [dayKey + past]: JSON.stringify([row, pending]), [dayKey + day]: JSON.stringify([pending]),
  } });
  await app.press("id:clock");
  const cell = "id:day-" + past, dot = "id:dot-" + past;
  await app.waitFor(dot);
  expect(app.viewStyle(cell)?.backgroundColor).toBe("#fbe5e4ff");
  expect(app.viewStyle(dot)?.backgroundColor).toBe("#982b27ff");
  expect(app.viewStyle("id:dot-" + day)?.backgroundColor).toBe("#982b27ff");
  expect(app.shows(cell + " >> text:未下班")).toBe(false);
  await app.press(cell);
  await app.waitFor("合计 29分钟");
  await app.waitFor("id:record-1 >> text:29分钟");
  await app.press("role:tab[设置]");
  await app.clear("label:签退文案");
  await app.type("label:签退文案", "结束当日值班工作");
  await app.press("保存");
  await app.waitFor("设置已保存");
  await app.setViewport(320, 568);
  await app.press("role:tab[统计]");
  await app.waitFor(cell + " >> text:未结束当日值班工作");
  expect(app.accessibility(cell)?.label).toBe("查看 " + past + "，0.48h，未结束当日值班工作");
  expect((app.layout(cell + " >> text:未结束当日值班工作")?.height ?? 0) > 16).toBe(true);
  await app.press(cell);
  await app.press("id:record-action-2");
  await app.press("id:delete-2");
  await app.waitFor("label:上班");
  await app.press("id:choose-day");
  await app.waitFor(dot);
  expect(app.viewStyle(cell)?.backgroundColor === "#fbe5e4ff").toBe(false);
  await app.press("id:day-" + day);
  await app.press("id:punch");
  await app.press("确认");
  await app.waitFor("合计 33分钟");
  await app.press("id:choose-day");
  await app.waitFor("id:dot-" + day);
  expect(app.viewStyle("id:day-" + day)?.backgroundColor === "#fbe5e4ff").toBe(false);
  expect(app.viewStyle(dot)?.backgroundColor).toBe("#0066ccff");
}, 60000);

test("custom action labels survive a restart and blank names are rejected", async () => {
  let app = await open(entry, { ...options, colorScheme: "dark", reducedMotion: true });
  await app.press("role:tab[设置]");
  await app.clear("label:签到文案");
  await app.press("保存");
  await app.waitFor("请填写两个按钮名称。");
  await app.type("label:签到文案", "到岗");
  await app.clear("label:签退文案");
  await app.type("label:签退文案", "离岗");
  await app.press("保存");
  await app.waitFor("设置已保存");
  app = await open(entry, { ...options, storage: app.storage(), colorScheme: "dark", reducedMotion: true });
  await app.waitFor("label:到岗");
  await app.press("id:punch");
  await app.waitFor("到岗时间");
  await app.press("确认");
  await app.waitFor("label:离岗");
});

test("restored days and an explicitly saved historical checkout name remain editable after restart", async () => {
  const prefix = "timetap.data.a9eab3aa-5c2b-4e48-8f8f-b2ca9aa04ec6.";
  const app = await open(entry, { ...options, storage: {
    "timetap.active": prefix,
    [prefix + "labels"]: JSON.stringify({ checkIn: "签到", checkOut: "签退" }),
    [prefix + "day." + day]: JSON.stringify([{ id: 1, start: 540, end: null }]),
    [dayKey + day]: JSON.stringify([{ id: 4, start: 10, end: 100 }]),
  } });
  await app.waitFor("label:签退");
  await app.press("role:tab[统计]");
  await app.waitFor("label:查看 " + day + "，未签退");
  await app.press("id:day-" + day);
  await app.press("id:punch");
  await app.press("确认");
  await app.waitFor("合计 23分钟");
  expect(JSON.parse(app.storage()[prefix + "day." + day])).toEqual([{ id: 1, start: 540, end: 563 }]);
});

test("the records scroll independently from the date and action", async () => {
  const sessions = Array.from({ length: 24 }, (_, i) => ({ id: i + 1, start: i * 30, end: i * 30 + 10 }));
  const app = await open(entry, { ...options, width: 360, height: 640, storage: { [dayKey + day]: JSON.stringify(sessions) } });
  await app.waitFor("id:records");
  const button = app.layout("id:punch");
  const date = app.layout("id:choose-day");
  await app.scroll("id:records", 1800);
  await app.waitFor("text:/00:00.*00:10/");
  expect(app.layout("id:punch")).toEqual(button);
  expect(app.layout("id:choose-day")).toEqual(date);
});

test("a short landscape screen keeps the clock and a scrollable list of complete records side by side", async () => {
  const rows = Array.from({ length: 16 }, (_, i) => ({ id: i + 1, start: i * 30, end: i * 30 + 10 }));
  const app = await open(entry, { ...options, width: 780, height: 360, storage: { [dayKey + day]: JSON.stringify(rows) } });
  await app.waitFor("id:records");
  const dial = app.layout("id:day-dial")!;
  const list = app.layout("id:records")!;
  expect(list.x >= dial.x + dial.width - 1).toBe(true);
  expect(list.height >= 114).toBe(true);
  await app.scroll("id:records", 1500);
  await app.waitFor("text:/00:00.*00:10/");
  expect(app.layout("id:day-dial")).toEqual(dial);
});

test("a confirmation crossing midnight is saved to the day shown in the dialog", async () => {
  const app = await open(entry, { clock: { time: new Date(2026, 11, 31, 23, 59, 50) } });
  await app.press("id:punch");
  await app.clock!.fastForward(20000);
  await app.press("确认");
  await app.waitFor("label:上班");
  expect(JSON.parse(app.storage()[dayKey + "2026-12-31"])[0].start).toBe(1439);
  expect(app.storage()[dayKey + "2027-01-01"]).toBe(undefined);
  await app.press("role:tab[统计]");
  await app.waitFor("2027-01-01");
  await app.waitFor("2027-01-31");
});
