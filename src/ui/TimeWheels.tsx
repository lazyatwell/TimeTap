import { AnimatedValue, effect, reduceMotion, Scroll, Text, View, windowSize, type ScrollRef } from "nsh";
import { pad } from "../time";

const rowHeight = 40;
const wheelPadding = rowHeight * 2;
const wheelHeight = wheelPadding * 2 + rowHeight;
const hours = Array.from({ length: 24 }, (_, n) => n);
const minutes = Array.from({ length: 60 }, (_, n) => n);
const keys = ["up", "down", "home", "end", ...Array.from({ length: 10 }, (_, n) => String(n))];

interface WheelHandle {
  focus(): void;
  moveTo(value: number): void;
}

export interface TimeWheelsRef {
  roundDown(): void;
}

function Digit(props: { number: number; offset: AnimatedValue; onPick: (n: number) => void }) {
  const center = props.number * rowHeight;
  const range = [-2, -1, 0, 1, 2].map(distance => center + distance * rowHeight);
  const opacity = props.offset.interpolate({ inputRange: range, outputRange: [0.27, 0.56, 1, 0.56, 0.27] });
  const scale = props.offset.interpolate({ inputRange: range, outputRange: [0.70, 0.87, 1, 0.87, 0.70] });
  return <View focusable={false} importantForAccessibility="no-hide-descendants" onPress={() => props.onPick(props.number)}
    class="items-center justify-center" style={{ height: rowHeight }}>
    <Text class="text-[30px] font-semibold tabular-nums text-foreground"
      style={{ opacity, transform: [{ scale }] }}>{pad(props.number)}</Text>
  </View>;
}

function Wheel(props: {
  label: string; testID: string; numbers: number[]; value: number; onChange: (n: number) => void;
  onReady: (wheel: WheelHandle) => void; onComplete?: () => void;
}) {
  const initial = props.value * rowHeight;
  const offset = new AnimatedValue(initial);
  let scroll: ScrollRef | undefined;
  let reported = props.value;
  let destination: number | null = null;
  let digits = "";
  let lastKey = 0;
  const last = props.numbers.length - 1;
  const clamp = (n: number) => Math.min(last, Math.max(0, n));

  const moveTo = (value: number) => {
    reported = value;
    destination = value * rowHeight;
    scroll?.scrollTo({ y: destination, animated: !reduceMotion() });
  };
  const choose = (n: number) => {
    const value = clamp(n);
    moveTo(value);
    props.onChange(value);
  };
  effect(() => {
    const value = props.value;
    if (value !== reported) moveTo(value);
  });

  const observe = (y: number) => {
    // A programmed move has already selected its destination, including for an immediate Confirm.
    if (destination !== null) {
      if (Math.abs(y - destination) < 0.5) destination = null;
      return;
    }
    const nearest = clamp(Math.round(y / rowHeight));
    if (nearest !== reported) {
      reported = nearest;
      props.onChange(nearest);
    }
  };
  const keyDown = (key: string) => {
    if (/^\d$/.test(key)) {
      const now = Date.now();
      digits = (now - lastKey < 1000 ? digits : "") + key;
      if (Number(digits) > last) digits = key;
      lastKey = now;
      const value = Number(digits);
      choose(value);
      if (digits.length === 2 || value * 10 > last) {
        digits = "";
        props.onComplete?.();
      }
      return;
    }
    digits = "";
    if (key === "ArrowUp") choose(props.value + 1);
    if (key === "ArrowDown") choose(props.value - 1);
    if (key === "Home") choose(0);
    if (key === "End") choose(last);
  };
  return <Scroll ref={node => { scroll = node; props.onReady({ focus: () => node.focus(), moveTo }); }} testID={props.testID} focusable
    role="spinbutton" accessibilityLabel={props.label} accessibilityValue={{ min: 0, max: last, now: props.value, text: pad(props.value) }}
    accessibilityActions={[{ name: "increment", label: "增加" }, { name: "decrement", label: "减少" }]}
    onAccessibilityAction={e => { if (e.actionName === "increment") choose(props.value + 1); if (e.actionName === "decrement") choose(props.value - 1); }}
    captureKeys={keys} onKeyDown={e => keyDown(e.key)} onBlur={() => { digits = ""; }}
    contentOffset={{ y: initial }} scrollValue={offset} scrollbar={false} bounces={false} decelerationRate="fast"
    snapToInterval={rowHeight} snapToAlignment="start" scrollEventThrottle={16}
    onScrollDragStart={() => { destination = null; }} onWheel={() => { destination = null; }}
    onScroll={e => observe(e.offset.y)}
    onScrollEnd={e => {
      observe(e.offset.y);
      if (destination === null && Math.abs(e.offset.y - reported * rowHeight) > 0.5) moveTo(reported);
    }}
    class="w-20 rounded-(--radius) focus-visible:ring-2 focus-visible:ring-ring" style={{ height: wheelHeight }}>
    <View style={{ height: wheelPadding }} />
    <Each of={props.numbers}>{n => <Digit number={n()} offset={offset} onPick={value => { scroll?.focus(); choose(value); }} />}</Each>
    <View style={{ height: wheelPadding }} />
  </Scroll>;
}

export function TimeWheels(props: { value: number; onChange: (value: number) => void; onReady: (picker: TimeWheelsRef) => void }) {
  const visiblePadding = () => windowSize().height < 520 ? rowHeight : wheelPadding;
  let hourColumn: WheelHandle | undefined;
  let minuteColumn: WheelHandle | undefined;
  props.onReady({
    roundDown() {
      const hour = Math.floor(props.value / 60);
      // Stop momentum on both columns, even when the selected minute is already zero.
      hourColumn?.moveTo(hour);
      minuteColumn?.moveTo(0);
      props.onChange(hour * 60);
    },
  });
  // Crop around the same center in landscape. Resizing a scroll column itself would shift its selected row.
  return <View testID="punch-time" class="self-center w-full max-w-[232px] overflow-hidden"
    style={{ height: visiblePadding() * 2 + rowHeight }}>
    <View class="absolute inset-x-0 rounded-(--radius) bg-muted" style={{ top: visiblePadding(), height: rowHeight, pointerEvents: "none" }} />
    <View class="absolute inset-x-0 flex-row items-center justify-center gap-1" style={{ top: visiblePadding() - wheelPadding, height: wheelHeight }}>
      <Wheel label="小时" testID="hour-wheel" numbers={hours} value={Math.floor(props.value / 60)}
        onReady={wheel => { hourColumn = wheel; }} onChange={hour => props.onChange(hour * 60 + props.value % 60)}
        onComplete={() => minuteColumn?.focus()} />
      <Text accessible={false} class="text-2xl font-semibold text-foreground">:</Text>
      <Wheel label="分钟" testID="minute-wheel" numbers={minutes} value={props.value % 60}
        onReady={node => { minuteColumn = node; }} onChange={minute => props.onChange(Math.floor(props.value / 60) * 60 + minute)} />
    </View>
  </View>;
}
