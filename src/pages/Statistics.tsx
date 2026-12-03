import { computed, Text, View, windowSize } from "nsh";
import { duration, monthIndex, type DateRange, type ReportMonths } from "../time";
import { PageHeading, shortScreen } from "../ui/Controls";
import { DateControl, RangeShortcuts } from "../ui/DateControl";
import { Icon } from "../ui/Icon";
import { MonthList } from "../ui/MonthList";

function ReportTotal(props: { minutes: number; compact?: boolean }) {
  return <View class={props.compact ? "shrink min-w-0 items-end" : "flex-row items-center justify-between rounded-[18px] bg-dial px-5 py-4"}>
    <View class="flex-row items-center gap-2">
      <If when={!props.compact}><Icon name="chart" ink="dial-muted" size={18} /></If>
      <Text class={props.compact ? "text-xs text-muted-foreground" : "text-sm text-dial-muted"}>累计工时</Text>
    </View>
    <Text testID="range-total" accessibilityLiveRegion="polite" class={`font-semibold tabular-nums ${props.compact ? "text-base text-foreground" : "text-xl text-dial-ink"}`}>{duration(props.minutes)}</Text>
  </View>;
}

export function Statistics(props: {
  range: DateRange; filter: DateRange | ReportMonths; today: string; totals: Record<string, number>;
  onRange: (range: DateRange | ReportMonths) => void; onPick: (day: string) => void;
}) {
  const landscape = () => windowSize().width >= 480 && windowSize().height < 520 && windowSize().width > windowSize().height;
  const sideBySide = () => windowSize().width >= 740 && !landscape();
  const total = computed(() => Object.entries(props.totals).reduce((sum, [day, minutes]) =>
    day >= props.range.start && day <= props.range.end ? sum + minutes : sum, 0));
  return <View class={`flex-1 min-h-0 ${landscape() ? "flex-row gap-2" : shortScreen() ? "gap-2" : "gap-4"}`}>
    <View class={`${shortScreen() ? "gap-2" : "gap-4"} ${landscape() ? "w-[46%] min-w-[228px] max-w-[360px]" : ""}`}>
      <PageHeading title="工时统计"><If when={landscape()}><ReportTotal compact minutes={total()} /></If></PageHeading>
      <View class={`rounded-[18px] border border-border bg-card ${shortScreen() ? "p-2 gap-2" : "p-3 gap-3"} ${sideBySide() ? "flex-row items-end" : ""}`}>
        <View class={`flex-row gap-2 ${sideBySide() ? "flex-1" : ""}`}>
          <DateControl label="开始日期" value={props.range.start} compact={landscape()}
            onChange={start => props.onRange({ start, end: start > props.range.end ? start : props.range.end })} />
          <DateControl label="结束日期" value={props.range.end} minimum={props.range.start} compact={landscape()}
            onChange={end => { if (end >= props.range.start) props.onRange({ start: props.range.start, end }); }} />
        </View>
        <View class={sideBySide() ? "flex-1" : ""}>
          <RangeShortcuts selected={typeof props.filter === "number" ? props.filter : null} onSelect={props.onRange} />
        </View>
      </View>
    </View>
    <View class={`flex-1 min-h-0 min-w-0 rounded-[18px] border border-border bg-card pt-2 overflow-hidden ${landscape() || windowSize().width < 380 ? "px-1" : "px-4"}`}>
      <MonthList first={monthIndex(props.range.start)} last={monthIndex(props.range.end)} start={props.range.start}
        end={props.range.end} today={props.today} totals={props.totals} stats onPick={props.onPick} />
    </View>
    <If when={!landscape()}><ReportTotal minutes={total()} /></If>
  </View>;
}
