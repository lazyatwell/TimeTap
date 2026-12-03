import { reduceMotion, Text, View, windowSize } from "nsh";
import { DatePicker, Toggle, ToggleGroup, type CalendarEntry } from "nsh/base";
import { weekdays, type ReportMonths } from "../time";
import { narrow } from "./Controls";
import { Icon } from "./Icon";

function pickerItem(entry: CalendarEntry) {
  if (entry.kind === "previous" || entry.kind === "next") return <Icon name={entry.kind} size={16} />;
  const label = entry.kind === "weekday" ? weekdays[entry.value]
    : entry.kind === "year" || entry.kind === "yearToggle" ? entry.value + "年"
    : entry.kind === "month" || entry.kind === "monthToggle" ? entry.value + "月" : String(entry.value);
  return <Text class="text-sm text-foreground group-selected:text-primary-foreground group-disabled:opacity-40 group-data-outside:opacity-50">{label}</Text>;
}

export function DateControl(props: { label: string; value: string; minimum?: string; compact?: boolean; onChange: (day: string) => void }) {
  const compact = () => props.compact || windowSize().width < 380;
  return <View class="flex-1 min-w-0 gap-1.5">
    <Text class="text-sm text-muted-foreground">{props.label}</Text>
    <DatePicker accessibilityLabel={props.label} dateFormat="%Y-%m-%d" value={props.value}
      firstDayOfWeek={1} disabledMatcher={props.minimum ? { before: props.minimum } : null}
      onChange={event => { if (typeof event.value === "string") props.onChange(event.value); }}
      previousAccessibilityLabel="上个月" nextAccessibilityLabel="下个月"
      class="w-full rounded-(--radius) focus-within:ring-2 focus-within:ring-ring"
      trigger={<View class={`min-h-11 flex-row items-center justify-between gap-1 rounded-(--radius) border border-input bg-card ${compact() ? "px-2" : "px-3"}`}>
        <Text style={{ numberOfLines: 1 }} class={`shrink font-semibold tabular-nums text-foreground ${compact() ? "text-sm" : "text-base"}`}>{props.value}</Text>
        <If when={!props.compact}><Icon name="calendar" size={16} ink="muted-foreground" /></If>
      </View>}
      popupClass="min-w-[280px] max-w-full rounded-[18px] border border-border bg-card p-3"
      calendarClass="gap-2" headerClass="flex-row items-center justify-between" rowClass="flex-row"
      itemClass={`group ${narrow() ? "min-h-11" : "min-h-9"} flex-1 items-center justify-center rounded-lg hover:bg-muted selected:bg-primary focus-visible:ring-2 focus-visible:ring-ring`}
      renderItem={pickerItem} />
  </View>;
}

const periods: { months: ReportMonths; label: string }[] = [
  { months: 1, label: "近一月" }, { months: 3, label: "近三月" },
  { months: 6, label: "近半年" }, { months: 12, label: "近一年" },
];

export function RangeShortcuts(props: { selected: ReportMonths | null; onSelect: (months: ReportMonths) => void }) {
  return <ToggleGroup axis="horizontal" accessibilityLabel="快捷统计范围" class="flex-row items-center gap-0.5 rounded-(--radius) bg-muted p-0.5">
    <Each of={periods} key={period => period.months}>{period => (
      <Toggle accessibilityLabel={period().label} pressed={props.selected === period().months} onChange={() => props.onSelect(period().months)}
        class={`flex-1 min-w-0 h-11 items-center justify-center rounded-lg focus-visible:ring-2 focus-visible:ring-ring active:opacity-75 ${reduceMotion() ? "" : "transition-colors duration-150"} ${props.selected === period().months ? "bg-primary" : "hover:bg-card"}`}>
        <Text style={{ numberOfLines: 1 }} class={`text-sm font-semibold ${props.selected === period().months ? "text-primary-foreground" : "text-muted-foreground"}`}>{period().label}</Text>
      </Toggle>
    )}</Each>
  </ToggleGroup>;
}
