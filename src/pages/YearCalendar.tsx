import { reduceMotion, safeArea, signal, Text, View, windowSize } from "nsh";
import { Dialog } from "nsh/base";
import { monthIndex } from "../time";
import { Action, narrow } from "../ui/Controls";
import { MonthList } from "../ui/MonthList";

const titleHeight = 68;
const yearHeight = 60;

export function YearCalendar(props: {
  selected: string; today: string; totals: Record<string, number>; onPick: (day: string) => void; onClose: () => void;
}) {
  const year = signal(Number(props.selected.slice(0, 4)));
  const dialogHeight = () => narrow() ? windowSize().height : Math.min(840, Math.round(windowSize().height * 0.88));
  // The last month needs enough trailing space to sit directly below the fixed year bar.
  const monthHeight = () => Math.max(0, dialogHeight() - titleHeight - yearHeight
    - (narrow() ? safeArea().top + safeArea().bottom : 2));
  const prefix = () => String(year()).padStart(4, "0");
  return <Dialog open accessibilityLabel="选择日期" presentation="fullScreen" animation={reduceMotion() ? "none" : "fade"}
    onOpenChange={event => { if (!event.open) props.onClose(); }} backdropClass="bg-scrim" style={{ height: dialogHeight() }}
    class={narrow() ? "w-full bg-card pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
      : "self-center my-auto w-[600px] rounded-[18px] border border-border bg-card"}>
    <View class="flex-row items-center justify-between border-b border-border px-3" style={{ height: titleHeight }}>
      <Action label="返回" icon="previous" variant="quiet" onPress={props.onClose} />
      <Text role="header" accessibilityLevel={1} class="text-lg font-semibold text-foreground">选择日期</Text>
      <Action label="今天" variant="quiet" onPress={() => props.onPick(props.today)} />
    </View>
    <View class="flex-row items-center justify-between px-5" style={{ height: yearHeight }}>
      <Action label="上一年" icon="previous" iconOnly onPress={() => year.update(y => y - 1)} disabled={year() <= 1} />
      <Text role="header" accessibilityLevel={2} class="text-2xl font-semibold tabular-nums text-foreground">{year()}年</Text>
      <Action label="下一年" icon="next" iconOnly onPress={() => year.update(y => y + 1)} disabled={year() >= 9999} />
    </View>
    <View class="flex-1 min-h-0 px-4">
      <MonthList first={year() * 12} last={year() * 12 + 11} start={prefix() + "-01-01"} end={prefix() + "-12-31"}
        initial={monthIndex(props.selected) % 12} viewportHeight={monthHeight()} today={props.today} selected={props.selected}
        totals={props.totals} onPick={props.onPick} />
    </View>
  </Dialog>;
}
