import { AnimatedValue, computed, List, reduceMotion, signal, Text, View, type ViewStyle } from "nsh";
import { actionLabels, deleteSession, savePunch, sessionsFor } from "../store";
import { adjacentDay, dailyDuration, displayDay, openSession, totalMinutes, type Session } from "../time";
import { Action, Message, Modal, narrow, PageHeading, shortLandscape, shortScreen } from "../ui/Controls";
import { DayClock } from "../ui/DayClock";
import { Icon } from "../ui/Icon";
import { RecordRow } from "../ui/RecordRow";
import { TimeWheels, type TimeWheelsRef } from "../ui/TimeWheels";
import { YearCalendar } from "./YearCalendar";

interface Draft {
  day: string;
  expectedOpen: number | null;
  time: number;
  label: string;
}

function PunchForm(props: { draft: Draft; onClose: () => void }) {
  let wheels: TimeWheelsRef | undefined;
  const value = signal(props.draft.time);
  const error = signal("");
  const busy = signal(false);
  const submit = async () => {
    if (busy()) return;
    busy.set(true);
    try {
      await savePunch(props.draft.day, props.draft.expectedOpen, value());
      props.onClose();
    } catch (reason) {
      error.set(reason instanceof Error ? reason.message : "保存失败，请重试。");
    } finally {
      busy.set(false);
    }
  };
  return <Modal open title={props.draft.label + "时间"} busy={busy()} onClose={props.onClose}>
    <Text class="text-sm text-muted-foreground">{displayDay(props.draft.day)}</Text>
    <TimeWheels value={value()} onChange={time => value.set(time)} onReady={picker => { wheels = picker; }} />
    <Message text={error()} error />
    <View class="flex-row justify-between items-center gap-2">
      <Action label="取整" disabled={busy()} onPress={() => wheels?.roundDown()} />
      <View class="flex-row gap-2">
        <Action label="取消" disabled={busy()} onPress={props.onClose} />
        <Action label="确认" variant="primary" disabled={busy()} onPress={submit} />
      </View>
    </View>
  </Modal>;
}

const ticks = Array.from({ length: 25 }, (_, i) => i);
const scaleLabels = ["00", "06", "12", "18", "24"];
const position = (minute: number): `${number}%` => `${minute * 100 / 1440}%`;
const dayMotion = { travel: 48, duration: 220 };

function Timeline(props: { rows: Session[]; now: number | null; motion: ViewStyle | undefined }) {
  const track = () => props.now !== null ? "bg-dial-paper-track" : "bg-dial-track";
  return <View accessible={false} accessibilityElementsHidden class="gap-1" style={props.motion}>
    <View class="h-3 justify-center">
      <View class={`h-[2px] ${track()}`} />
      <View class="absolute inset-0 flex-row items-center justify-between">
        <Each of={ticks}>{tick => <View class={tick() % 6 === 0 ? (props.now !== null ? "h-2 w-px bg-dial-paper-muted" : "h-2 w-px bg-dial-muted") : `h-1 w-px ${track()}`} />}</Each>
      </View>
      <Each of={props.rows} key={row => row.id}>{row => (
        <View class={`absolute h-1 rounded-full ${props.now !== null ? "bg-dial-paper-mark" : "bg-dial-mark"}`} style={{ left: position(row().start),
          width: position(Math.max(0, (row().end ?? props.now ?? row().start) - row().start)) }} />
      )}</Each>
      <If when={props.now !== null}><View class="absolute h-3 w-[2px] bg-dial-paper-mark" style={{ left: position(props.now ?? 0) }} /></If>
    </View>
    <View class="flex-row justify-between"><Each of={scaleLabels}>{hour => <Text class={`text-xs tabular-nums ${props.now !== null ? "text-dial-paper-muted" : "text-dial-muted"}`}>{hour()}</Text>}</Each></View>
  </View>;
}

export function Daily(props: {
  day: string; today: string; now: Date; totals: Record<string, number>; onPick: (day: string) => void;
}) {
  const calendar = signal(false);
  const draft = signal<Draft | null>(null);
  const revealed = signal<{day: string; row: Session} | null>(null);
  const deleting = signal(false);
  const deleteError = signal("");
  const pickDay = (day: string) => {
    revealed.set(null);
    deleteError.set("");
    props.onPick(day);
  };
  const remove = async (id: number) => {
    const target = revealed();
    if (deleting() || !target || target.day !== props.day || target.row.id !== id) return;
    deleting.set(true);
    deleteError.set("");
    try {
      await deleteSession(target.day, target.row);
      if (revealed() === target) revealed.set(null);
    } catch (reason) {
      if (props.day === target.day) deleteError.set(reason instanceof Error ? reason.message : "删除失败，请重试。");
    } finally { deleting.set(false); }
  };
  const rows = computed(() => sessionsFor(props.day));
  const latestFirst = computed(() => [...rows()].reverse());
  const pending = computed(() => openSession(rows()));
  const isToday = () => props.day === props.today;
  const previous = computed(() => adjacentDay(props.day, -1));
  const next = computed(() => adjacentDay(props.day, 1));
  const slide = new AnimatedValue(0);
  const travel = dayMotion.travel;
  const shift = slide.interpolate({ inputRange: [-travel, travel], outputRange: [-travel, travel] });
  const opacity = slide.interpolate({ inputRange: [-travel, 0, travel], outputRange: [0.45, 1, 0.45] });
  const animatedFace: ViewStyle = { opacity, transform: [{ translateX: shift }] };
  const settle = () => {
    if (reduceMotion()) slide.set(0);
    else void slide.timing(0, { duration: dayMotion.duration, easing: "easeOut" });
  };
  const turn = (day: string) => {
    if (!reduceMotion()) slide.set(day > props.day ? travel : -travel);
    pickDay(day);
    settle();
  };
  const label = () => pending() ? actionLabels().checkOut : actionLabels().checkIn;
  const nowMinute = () => props.now.getHours() * 60 + props.now.getMinutes();
  const start = () => {
    const now = new Date();
    draft.set({ day: props.day, expectedOpen: pending()?.id ?? null, time: now.getHours() * 60 + now.getMinutes(), label: label() });
  };
  const select = (day: string) => { pickDay(day); calendar.set(false); };
  return <View class={`flex-1 min-h-0 ${shortLandscape() ? "flex-row gap-2" : shortScreen() ? "gap-2" : "gap-4"}`}>
    <View class={`${shortScreen() ? "gap-2" : "gap-4"} ${shortLandscape() ? "w-[52%] min-w-0" : ""}`}>
      <PageHeading title={props.day < props.today ? "历史打卡" : "每日打卡"}>
        <If when={!isToday()} else={<View class="min-h-11 shrink flex-row items-center gap-2">
          <View class={pending() ? "size-2 rounded-full bg-primary" : "size-2 rounded-full bg-muted-foreground"} />
          <Text style={{ numberOfLines: 1 }} class="shrink text-sm text-muted-foreground">{pending() ? "记录中" : rows().length ? "已" + actionLabels().checkOut : "待" + actionLabels().checkIn}</Text>
        </View>}>
          <Action label="回到今天" icon="clock" variant="quiet" onPress={() => pickDay(props.today)} />
        </If>
      </PageHeading>
      <View testID="day-dial" pan={reduceMotion() ? undefined : { x: slide }} panActivation={{ activeOffsetX: 16, failOffsetY: 14 }}
        onPanEnd={e => {
          const { x, y } = e.translation;
          const day = x < 0 ? next() : previous();
          if (day && !e.cancelled && Math.abs(x) >= 40 && Math.abs(x) > Math.abs(y)) turn(day);
          else settle();
        }}
        class={`rounded-[18px] border overflow-hidden ${isToday() ? "border-border bg-dial-paper" : "border-dial bg-dial"} ${shortLandscape() && narrow() ? "px-2 py-2 gap-1" : shortScreen() ? "px-5 py-2 gap-1" : narrow() ? "px-5 py-4 gap-3" : "px-9 py-5 gap-4"}`}>
        <DayClock day={props.day} now={isToday() ? props.now : null} motion={reduceMotion() ? undefined : animatedFace}
          previous={previous()} next={next()} onPick={turn} onCalendar={() => calendar.set(true)} />
        <View class="items-center">
          <Action label={label()} icon={pending() ? "exit" : "enter"} variant="primary" large hasPopup testID="punch" onPress={start} />
        </View>
        <If when={!shortScreen()}><Timeline rows={rows()} now={isToday() ? nowMinute() : null} motion={reduceMotion() ? undefined : animatedFace} /></If>
      </View>
    </View>
    <View testID="day-records" class="flex-1 min-h-0 min-w-0 rounded-[18px] border border-border bg-card overflow-hidden">
      <View class="flex-row items-center justify-between gap-2 px-4 py-3">
        <Text role="header" accessibilityLevel={2} class="text-lg font-semibold text-foreground">{isToday() ? "今日记录" : "当日记录"}</Text>
        <Text class="text-sm text-muted-foreground">合计 {dailyDuration(totalMinutes(rows()))}</Text>
      </View>
      <If when={deleteError()}><View class="px-4 pb-2"><Message text={deleteError()} error /></View></If>
      <If when={rows().length > 0} else={<View class="flex-1 items-center justify-center gap-2 border-t border-border">
        <View class="size-10 items-center justify-center rounded-full bg-muted"><Icon name="records" ink="muted-foreground" /></View>
        <Text class="text-sm text-muted-foreground">当天还没有打卡记录</Text>
      </View>}>
        <List each={latestFirst()} keyExtractor={row => props.day + "/" + row.id} estimatedItemSize={57} class="flex-1 min-h-0" testID="records">
          {row => <RecordRow day={props.day} row={row()} checkoutLabel={actionLabels().checkOut} busy={deleting()}
            expanded={revealed()?.day === props.day && revealed()?.row.id === row().id}
            onExpand={open => { deleteError.set(""); revealed.set(open ? { day: props.day, row: row() } : null); }} onDelete={() => remove(row().id)} />}
        </List>
      </If>
    </View>
    <If when={draft()}>{value => <PunchForm draft={value()} onClose={() => draft.set(null)} />}</If>
    <If when={calendar()}><YearCalendar selected={props.day} today={props.today} totals={props.totals} onPick={select} onClose={() => calendar.set(false)} /></If>
  </View>;
}
