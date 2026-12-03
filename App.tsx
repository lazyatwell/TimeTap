import { cleanup, computed, effect, lifecycle, mount, setColorScheme, signal, Text, View } from "nsh";
import { Daily } from "./src/pages/Daily";
import { Settings } from "./src/pages/Settings";
import { Statistics } from "./src/pages/Statistics";
import { allDays, connectStore, loadStore, storageError, storeReady, themePreference } from "./src/store";
import { localDay, recentMonths, totalMinutes, type DateRange, type ReportMonths } from "./src/time";
import { Action, bottomNavigation, Message, narrow, Navigation, shortScreen, type Section } from "./src/ui/Controls";
import { Icon } from "./src/ui/Icon";

function App() {
  connectStore();
  effect(() => setColorScheme(themePreference()));
  const now = signal(new Date());
  effect(() => {
    if (lifecycle() !== "active") return;
    now.set(new Date());
    const timer = setInterval(() => now.set(new Date()), 1000);
    cleanup(() => clearInterval(timer));
  });
  const today = computed(() => localDay(now()));
  const section = signal<Section>("daily");
  const selected = signal<string | null>(null);
  const reportFilter = signal<DateRange | ReportMonths>(1);
  const range = computed(() => {
    const filter = reportFilter();
    return typeof filter === "number" ? recentMonths(today(), filter) : filter;
  });
  const totals = computed(() => Object.fromEntries(Object.entries(allDays()).map(([day, rows]) => [day, totalMinutes(rows)])));
  const pick = (day: string) => { selected.set(day === today() ? null : day); section.set("daily"); };
  const navigation = () => <Navigation current={section()} onChange={value => section.set(value)} />;

  return <View testID="app-surface" class="flex-1 min-h-0 bg-background pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]">
    <If when={!bottomNavigation()}><View class="border-b border-border bg-card">
      <View class={`w-full max-w-[960px] self-center flex-row items-center justify-between px-5 ${shortScreen() ? "h-11" : "h-16"}`}>
        <View class="flex-row items-center gap-2">
          <View class="size-8 items-center justify-center rounded-lg bg-primary"><Icon name="clock" size={24} ink="primary-foreground" /></View>
          <Text class="text-xl font-semibold text-foreground">TimeTap</Text>
        </View>
        {navigation()}
      </View>
    </View></If>
    <View class={`flex-1 min-h-0 w-full max-w-[860px] self-center ${shortScreen() ? "px-3 py-2" : narrow() ? "px-4 py-4" : "px-6 py-7"}`}>
      <If when={storeReady()} else={<View class="flex-1 items-center justify-center gap-3">
        <Message text={storageError() || "正在读取本机记录…"} error={!!storageError()} />
        <If when={storageError()}><Action label="重试" onPress={loadStore} /></If>
      </View>}>
        <If when={section() === "daily"}><Daily day={selected() ?? today()} today={today()} now={now()} totals={totals()} onPick={pick} /></If>
        <If when={section() === "stats"}><Statistics range={range()} filter={reportFilter()} today={today()} totals={totals()} onRange={value => reportFilter.set(value)} onPick={pick} /></If>
        <If when={section() === "settings"}><Settings /></If>
      </If>
    </View>
    <View class="bg-card pb-[env(safe-area-inset-bottom)]">
      <If when={bottomNavigation()}><View class="border-t border-border">{navigation()}</View></If>
    </View>
  </View>;
}

mount(App);
