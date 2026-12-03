import { AnimatedValue, effect, reduceMotion, Text, View } from "nsh";
import { Button } from "nsh/base";
import { clockTime, dailyDuration, type Session } from "../time";
import { Icon } from "./Icon";

const actionWidth = 80;

export function RecordRow(props: {
  day: string; row: Session; checkoutLabel: string; expanded: boolean; busy: boolean;
  onExpand: (open: boolean) => void; onDelete: () => void;
}) {
  const identity = () => props.day + "/" + props.row.id;
  let boundRow = identity();
  let expanded = props.expanded;
  const offset = new AnimatedValue(expanded ? -actionWidth : 0);
  const shift = offset.interpolate({ inputRange: [-actionWidth, 0], outputRange: [-actionWidth, 0] });
  const align = (open: boolean, immediate = false) => {
    const target = open ? -actionWidth : 0;
    if (immediate || reduceMotion()) offset.set(target);
    else void offset.timing(target, { duration: 160, easing: "easeOut" });
  };
  // A virtualized cell can be rebound to a different record while its action is open.
  effect(() => {
    const key = identity(), open = props.expanded;
    if (key !== boundRow || expanded !== open) align(open, key !== boundRow);
    boundRow = key;
    expanded = open;
  });
  const times = () => clockTime(props.row.start) + "  –  " + (props.row.end === null ? "待" + props.checkoutLabel : clockTime(props.row.end));
  const status = () => props.row.end === null ? "进行中" : dailyDuration(props.row.end - props.row.start);
  return <View testID={"record-" + props.row.id} class="min-h-14 overflow-hidden border-t border-border bg-card"
    pan={reduceMotion() ? undefined : { x: offset }} panActivation={{ activeOffsetX: 14, failOffsetY: 12 }}
    onPanEnd={event => {
      const { x, y } = event.translation;
      if (!props.busy && !event.cancelled && Math.abs(x) >= 32 && Math.abs(x) > Math.abs(y) && (x < 0) !== props.expanded) props.onExpand(x < 0);
      else align(props.expanded);
    }}>
    <Button testID={"record-action-" + props.row.id} expanded={props.expanded} disabled={props.busy}
      accessibilityLabel={times() + "，" + status()} accessibilityHint={props.expanded ? "收起删除操作" : "左滑或激活以显示删除"}
      onPress={() => props.onExpand(!props.expanded)} style={{ transform: [{ translateX: shift }] }}
      class="z-10 min-h-14 flex-row items-center justify-between gap-2 bg-card px-4 py-2 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
      <View class="shrink flex-row items-center gap-2">
        <Icon name={props.row.end === null ? "enter" : "clock"} size={17} ink={props.row.end === null ? "primary" : "muted-foreground"} />
        <Text class="shrink text-base font-semibold tabular-nums text-foreground">{times()}</Text>
      </View>
      <Text class={props.row.end === null ? "text-sm text-primary" : "text-sm text-muted-foreground"}>{status()}</Text>
    </Button>
    <View class="absolute inset-y-0 right-0 items-center justify-center bg-destructive" style={{ width: actionWidth }}>
      <If when={props.expanded} else={<Text accessible={false} accessibilityElementsHidden class="text-sm font-semibold text-destructive-foreground">删除</Text>}>
        <Button testID={"delete-" + props.row.id} accessibilityLabel="删除" accessibilityHint={"永久删除 " + clockTime(props.row.start) + " 的记录"}
          disabled={props.busy} onPress={props.onDelete} class="size-full items-center justify-center active:opacity-75 focus-visible:ring-2 focus-visible:ring-ring">
          <Text class="text-sm font-semibold text-destructive-foreground">删除</Text>
        </Button>
      </If>
    </View>
  </View>;
}
