import { Scroll, signal, Text, View } from "nsh";
import { actionLabels, saveLabels, saveTheme, themePreference, type ThemePreference } from "../store";
import { BackupSettings } from "../ui/BackupSettings";
import { Action, Message, PageHeading, TextField } from "../ui/Controls";
import { ThemePicker } from "../ui/ThemePicker";

export function Settings() {
  const checkIn = signal(actionLabels().checkIn);
  const checkOut = signal(actionLabels().checkOut);
  const busy = signal(false);
  const error = signal("");
  const saved = signal(false);
  const themeError = signal("");
  const chooseTheme = async (value: ThemePreference) => {
    themeError.set("");
    try { await saveTheme(value); }
    catch (reason) { themeError.set(reason instanceof Error ? reason.message : "主题未能保存，请重试。"); }
  };
  const changed = () => checkIn() !== actionLabels().checkIn || checkOut() !== actionLabels().checkOut;
  const edit = () => { error.set(""); saved.set(false); };
  const save = async () => {
    if (busy()) return;
    busy.set(true);
    try {
      await saveLabels({ checkIn: checkIn(), checkOut: checkOut() });
      checkIn.set(actionLabels().checkIn);
      checkOut.set(actionLabels().checkOut);
      error.set("");
      saved.set(true);
    } catch (reason) {
      error.set(reason instanceof Error ? reason.message : "保存失败，请重试。");
    } finally {
      busy.set(false);
    }
  };
  return <View class="flex-1 gap-4">
    <PageHeading title="设置" />
    <Scroll class="flex-1" keyboardDismissMode="on-drag">
      <View class="mb-4 rounded-[18px] border border-border bg-card p-5 gap-3">
        <Text role="header" accessibilityLevel={2} class="text-xl font-semibold text-foreground">主题</Text>
        <ThemePicker value={themePreference()} onChange={chooseTheme} />
        <Message text={themeError()} error />
      </View>
      <View class="rounded-[18px] border border-border bg-card p-5 gap-5">
        <Text role="header" accessibilityLevel={2} class="text-xl font-semibold text-foreground">打卡按钮名称</Text>
        <TextField label="签到文案" value={checkIn()} onChange={value => { checkIn.set(value); edit(); }} />
        <TextField label="签退文案" value={checkOut()} onChange={value => { checkOut.set(value); edit(); }} onSubmit={save} />
        <Message text={error() || (saved() ? "设置已保存" : "")} error={!!error()} />
        <View class="items-start"><Action label="保存" variant="primary" disabled={busy() || !changed()} onPress={save} /></View>
      </View>
      <BackupSettings onRestored={() => {
        checkIn.set(actionLabels().checkIn);
        checkOut.set(actionLabels().checkOut);
        edit();
        themeError.set("");
      }} />
    </Scroll>
  </View>;
}
