import { computed, fontScale, Text, View, windowSize, type ViewStyle } from "nsh";
import { Button } from "nsh/base";
import { clockTime, dayHeading, pad } from "../time";
import { Action, narrow, shortLandscape, shortScreen } from "./Controls";
import { Icon } from "./Icon";

export function DayClock(props: {
  day: string; now: Date | null; motion: ViewStyle | undefined;
  previous: string | null; next: string | null; onPick: (day: string) => void; onCalendar: () => void;
}) {
  const compact = () => windowSize().width < 370 || (shortLandscape() && narrow());
  const today = () => props.now !== null;
  const heading = computed(() => dayHeading(props.day));
  const dateLabel = () => heading().date + "  " + heading().weekday;
  const faceHeight = () => (shortScreen() || compact() ? 96 : narrow() ? 116 : 136) * Math.max(1, fontScale());
  return <View class="flex-row items-center">
    <Action label="前一天" variant={today() ? "dial-paper" : "dial"} icon="previous" iconOnly disabled={!props.previous}
      onPress={() => { if (props.previous) props.onPick(props.previous); }} />
    <Button testID="choose-day" hasPopup accessibilityLabel={"选择日期，" + dateLabel()} onPress={props.onCalendar} style={{ minHeight: faceHeight() }}
      class={`flex-1 min-w-0 items-center justify-center overflow-hidden rounded-(--radius) active:opacity-75 focus-visible:ring-2 focus-visible:ring-ring ${today() ? "hover:bg-dial-paper-track/25" : "hover:bg-dial-track/20"}`}>
      <View testID="clock-content" class="items-center justify-center" style={props.motion}>
        <If when={props.now} else={<View class="items-center gap-1.5">
          <View class="flex-row items-center gap-1.5"><Icon name="calendar" ink="dial-muted" size={15} /><Text class="text-sm text-dial-muted">{heading().weekday}</Text></View>
          <Text class={`font-semibold tabular-nums text-dial-ink ${compact() ? "text-lg" : narrow() ? "text-xl" : "text-3xl"}`}>{heading().date}</Text>
        </View>}>{now => <View class="items-center">
          <View class="min-h-10 flex-row items-center justify-center gap-1.5">
            <Icon name="calendar" ink="dial-paper-muted" size={compact() ? 14 : 16} />
            <Text class={`font-semibold text-dial-paper-ink ${compact() ? "text-xs" : "text-sm"}`}>{dateLabel()}</Text>
          </View>
          <View class="flex-row items-end justify-center">
            <Text testID="clock" class={`font-semibold tabular-nums text-dial-paper-ink ${shortScreen() || compact() ? "text-[40px]" : narrow() ? "text-[54px]" : "text-[68px]"}`}>{clockTime(now().getHours() * 60 + now().getMinutes())}</Text>
            <Text testID="clock-seconds" class={`ml-1 font-semibold tabular-nums text-dial-paper-muted ${compact() || shortScreen() ? "mb-1 text-xl" : "mb-1.5 text-2xl"}`}>:{pad(now().getSeconds())}</Text>
          </View>
        </View>}</If>
      </View>
    </Button>
    <Action label="下一天" variant={today() ? "dial-paper" : "dial"} icon="next" iconOnly disabled={!props.next}
      onPress={() => { if (props.next) props.onPick(props.next); }} />
  </View>;
}
