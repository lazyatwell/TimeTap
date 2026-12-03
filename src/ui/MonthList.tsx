import { computed, effect, List, Text, View, type ListRef } from "nsh";
import { Button } from "nsh/base";
import { actionLabels, allDays } from "../store";
import { hoursCell, monthKey, monthWeeks, openSession } from "../time";

const week = ["一", "二", "三", "四", "五", "六", "日"];

interface MonthProps {
  start: string; end: string; selected?: string; today: string;
  totals: Record<string, number>; stats?: boolean; pendingDays?: ReadonlySet<string>; onPick: (day: string) => void;
}

function Day(props: MonthProps & { day: string }) {
  const selected = () => props.day === props.selected;
  const today = () => props.day === props.today;
  const minutes = () => props.totals[props.day] ?? 0;
  const missing = () => props.pendingDays?.has(props.day) === true;
  const missingText = () => "未" + actionLabels().checkOut;
  const recorded = () => props.totals[props.day] !== undefined;
  return <Button testID={"day-" + props.day}
    selected={selected()} accessibilityLabel={(props.stats ? "查看 " : "选择 ") + props.day + (minutes() ? "，" + hoursCell(minutes()) : "") + (missing() ? "，" + missingText() : "")}
    onPress={() => props.onPick(props.day)}
    class={`flex-1 min-w-0 mx-0.5 my-0.5 rounded-lg items-center justify-center gap-0.5 focus-visible:ring-2 focus-visible:ring-ring active:opacity-70 ${missing() ? "bg-missing-checkout hover:opacity-85" : selected() ? "bg-primary" : minutes() || (!props.stats && recorded()) ? "bg-accent hover:bg-muted" : "bg-muted hover:bg-accent"} ${missing() && selected() ? "border border-missing-checkout-ink" : ""}`}>
    <Text class={`text-base tabular-nums ${missing() ? "text-missing-checkout-ink font-semibold" : selected() ? "text-primary-foreground font-semibold" : today() || minutes() ? "text-primary font-semibold" : "text-muted-foreground"}`}>{Number(props.day.slice(8))}</Text>
    <If when={props.stats && missing()}><Text class="w-full text-center text-xs font-semibold text-missing-checkout-ink">{missingText()}</Text></If>
    <If when={props.stats && minutes() > 0}><Text class={`text-xs font-semibold ${missing() ? "text-missing-checkout-ink" : "text-primary"}`}>{hoursCell(minutes())}</Text></If>
    <If when={!props.stats && recorded()}><View testID={"dot-" + props.day} class={`size-1.5 rounded-full ${missing() ? "bg-missing-checkout-dot" : selected() ? "bg-primary-foreground" : "bg-primary"}`} /></If>
  </Button>;
}

function Month(props: MonthProps & { index: number; minHeight?: number }) {
  const inRange = (day: string | null) => day !== null && day >= props.start && day <= props.end;
  const weeks = computed(() => monthWeeks(props.index).filter(days => days.some(inRange)));
  const weekHeight = (days: (string | null)[]) => {
    if (!props.stats) return 48;
    return days.some(day => day && inRange(day) && props.pendingDays?.has(day) && props.totals[day] > 0) ? 72 : 54;
  };
  return <View testID={"month-" + monthKey(props.index)} class="pb-5" style={{ minHeight: props.minHeight ?? 0 }}>
    <Text role="header" accessibilityLevel={2} class="py-2 text-lg font-semibold text-foreground">
      {props.stats ? Math.floor(props.index / 12) + "年 " : ""}{props.index % 12 + 1}月
    </Text>
    <View class="flex-row items-center h-7">
      <Each of={week}>{day => <Text class="flex-1 text-center text-xs text-muted-foreground">{day()}</Text>}</Each>
    </View>
    <Each of={weeks()} key={(_, i) => i}>{days => (
      <View class="flex-row" style={{ minHeight: weekHeight(days()) }}>
        <Each of={days()} key={(_, i) => i}>{day => (
          <If when={inRange(day())} else={<View class="flex-1 mx-0.5" />}>
            <Day {...props} day={day()!} />
          </If>
        )}</Each>
      </View>
    )}</Each>
  </View>;
}

export function MonthList(props: MonthProps & { first: number; last: number; initial?: number; viewportHeight?: number }) {
  const months = computed(() => Array.from({ length: props.last - props.first + 1 }, (_, i) => props.first + i));
  const pendingDays = computed(() => new Set(Object.entries(allDays()).filter(([, rows]) => openSession(rows)).map(([day]) => day)));
  let list: ListRef | undefined;
  effect(() => {
    if (props.stats && props.start <= props.end) list?.scrollToIndex({ index: 0, animated: false });
  });
  return <List ref={node => { list = node; }} each={months()} keyExtractor={monthKey} initialScrollIndex={props.initial ?? 0}
    estimatedItemSize={props.stats ? 365 : 320} testID="months" class="flex-1 min-h-0">
    {index => <Month {...props} pendingDays={pendingDays()} index={index()} minHeight={index() === props.last ? props.viewportHeight : undefined} />}
  </List>;
}
