import { platform, reduceMotion, Text, View, windowSize, type JSX } from "nsh";
import { Button, Dialog, Input, Tab, Tabs } from "nsh/base";
import { Icon, type IconName } from "./Icon";

export const narrow = () => windowSize().width < 680;
export const bottomNavigation = () => !platform.desktop || narrow();
export const shortScreen = () => windowSize().height < 680;
export const shortLandscape = () => {
  const { width, height } = windowSize();
  return width >= 480 && height < 520 && width > height;
};
const focus = "focus-visible:ring-2 focus-visible:ring-ring";
const feedback = () => reduceMotion() ? "" : "transition-colors duration-150";

type ActionVariant = "primary" | "secondary" | "quiet" | "dial" | "dial-paper";
const actions: Record<ActionVariant, string> = {
  primary: "bg-primary hover:opacity-95 active:opacity-80",
  secondary: "bg-muted hover:bg-accent active:opacity-70",
  quiet: "hover:bg-muted active:bg-accent",
  dial: "hover:bg-dial-track active:opacity-75",
  "dial-paper": "hover:bg-dial-paper-track/30 active:opacity-75",
};

export function Action(props: {
  label: string; onPress: () => void; variant?: ActionVariant; icon?: IconName; after?: IconName;
  large?: boolean; iconOnly?: boolean; disabled?: boolean; testID?: string; hasPopup?: boolean;
}) {
  const ink = () => props.variant === "dial" ? "dial-ink" : props.variant === "dial-paper" ? "dial-paper-ink"
    : props.variant === "primary" ? "primary-foreground" : "foreground";
  return (
    <Button accessibilityLabel={props.label} testID={props.testID} disabled={props.disabled} hasPopup={props.hasPopup}
      onPress={() => props.onPress()}
      class={`flex-row items-center justify-center gap-2 rounded-full max-w-full disabled:opacity-45 ${focus} ${feedback()} ${actions[props.variant ?? "secondary"]} ${props.iconOnly ? "h-11 w-11" : props.large ? "h-12 min-w-40 px-7" : "min-h-11 px-4"}`}>
      <If when={props.icon}>{(name) => <Icon name={name()} ink={ink()} size={props.large ? 21 : 17} />}</If>
      <If when={!props.iconOnly}>
        <Text style={{ numberOfLines: 1 }} class={`shrink font-semibold ${props.large ? "text-lg" : "text-sm"} text-${ink()}`}>{props.label}</Text>
      </If>
      <If when={props.after}>{(name) => <Icon name={name()} ink={ink()} size={15} />}</If>
    </Button>
  );
}

export type Section = "daily" | "stats" | "settings";
const sections: { value: Section; title: string; icon: IconName }[] = [
  { value: "daily", title: "打卡", icon: "clock" },
  { value: "stats", title: "统计", icon: "chart" },
  { value: "settings", title: "设置", icon: "settings" },
];

export function Navigation(props: { current: Section; onChange: (section: Section) => void }) {
  return (
    <Tabs orientation="horizontal" accessibilityLabel="主导航"
      class={bottomNavigation() ? "flex-row w-full px-2" : "flex-row gap-1"}
      indicatorClass={bottomNavigation() ? "top-0 h-[2px] mx-6 bg-primary" : "inset-y-1 rounded-full bg-accent"}>
      <Each of={sections} key={item => item.value}>{(item) => (
        <Tab selected={props.current === item().value} accessibilityLabel={item().title}
          onPress={() => props.onChange(item().value)}
          class={`${bottomNavigation() ? "flex-1 h-14 gap-0.5" : "h-11 flex-row gap-2 px-4"} items-center justify-center rounded-lg active:opacity-70 ${focus}`}>
          <Icon name={item().icon} size={bottomNavigation() ? 20 : 17} ink={props.current === item().value ? "primary" : "muted-foreground"} />
          <Text class={`${bottomNavigation() ? "text-xs" : "text-sm"} ${props.current === item().value ? "text-primary font-semibold" : "text-muted-foreground"}`}>{item().title}</Text>
        </Tab>
      )}</Each>
    </Tabs>
  );
}

export function PageHeading(props: { title: string; children?: JSX.Element }) {
  return <View class="flex-row items-center justify-between gap-3">
    <Text role="header" accessibilityLevel={1} class={narrow() ? "text-2xl font-semibold text-foreground" : "text-3xl font-semibold text-foreground"}>{props.title}</Text>
    {props.children}
  </View>;
}

export function Message(props: { text: string; error?: boolean }) {
  return <If when={props.text}><Text accessibilityLiveRegion="polite"
    class={props.error ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>{props.text}</Text></If>;
}

export function TextField(props: { label: string; value: string; onChange: (value: string) => void; onSubmit?: () => void }) {
  return <View class="gap-2">
    <Text class="text-sm font-semibold text-foreground">{props.label}</Text>
    <Input accessibilityLabel={props.label} value={props.value} onChange={event => props.onChange(event.value)} onSubmit={props.onSubmit}
      selectTextOnFocus class="h-12 rounded-(--radius) border border-input bg-card px-4 text-base text-foreground focus:border-primary" />
  </View>;
}

export function Modal(props: { open: boolean; title: string; busy?: boolean; onClose: () => void; children?: JSX.Element }) {
  return <Dialog open={props.open} accessibilityLabel={props.title} presentation="fullScreen"
    animation={reduceMotion() ? "none" : "fade"} closeOnEscape={!props.busy} closeOnBackdropPress={!props.busy}
    onOpenChange={event => { if (!event.open) props.onClose(); }}
    backdropClass="bg-scrim"
    class={`self-center my-auto w-[90%] max-w-[400px] rounded-[18px] border border-border bg-card ${windowSize().height < 480 ? "p-4 gap-2" : "p-6 gap-5"}`}>
    <Text role="header" accessibilityLevel={2} class="text-2xl font-semibold text-foreground">{props.title}</Text>
    {props.children}
  </Dialog>;
}
