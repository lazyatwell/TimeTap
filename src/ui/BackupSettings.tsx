import { host, Picker, signal, Text, View } from "nsh";
import { parseBackup, type BackupData } from "../backup";
import { currentBackupFile, restoreBackup } from "../store";
import { Action, Message, Modal } from "./Controls";

interface Preview {
  name: string;
  data: BackupData;
  dates: number;
  records: number;
}

export function BackupSettings(props: { onRestored: () => void }) {
  type ShareMode = "none" | "file" | "text";
  const mode = signal<ShareMode | null>(host.available() ? null : "none");
  const preview = signal<Preview | null>(null);
  const busy = signal(false);
  const message = signal("");
  const error = signal("");
  if (host.available()) void host.call<ShareMode>("backup.shareMode").then(value => mode.set(value)).catch(() => mode.set("none"));

  const begin = () => {
    if (busy()) return false;
    busy.set(true);
    error.set("");
    message.set("");
    return true;
  };
  const send = async (share: boolean) => {
    if (!begin()) return;
    try {
      const file = currentBackupFile();
      if (share) {
        const result = await host.call<string>("backup.share", file, { timeout: 0 });
        message.set(result === "cancelled" ? "已取消分享。" : "备份已分享。");
      } else {
        await host.call("backup.download", file);
        message.set("已开始下载 " + file.name);
      }
    } catch {
      error.set(share ? "分享未完成，可下载 JSON 后从文件管理器分享。" : "下载未完成，请检查浏览器的下载权限后重试。");
    } finally { busy.set(false); }
  };
  const choose = async () => {
    if (!begin()) return;
    try {
      const [picked] = await Picker.pickFiles({ multiple: false, filters: [{ name: "JSON 备份", extensions: ["json"] }] });
      if (!picked) return;
      if (!picked.file) throw new Error("文件过大，无法读取。");
      const data = parseBackup(await picked.file.text());
      const dates = Object.values(data.days);
      preview.set({ name: picked.name, data, dates: dates.length, records: dates.reduce((sum, rows) => sum + rows.length, 0) });
    } catch (reason) {
      error.set(reason instanceof Error ? reason.message : "无法读取备份文件。");
    } finally { busy.set(false); }
  };
  const confirm = async () => {
    const selected = preview();
    if (!selected || !begin()) return;
    try {
      const result = await restoreBackup(selected.data);
      props.onRestored();
      let summary = "导入完成。新增 " + result.added + " 条，补全 " + result.completed + " 条，重复 " + result.repeated + " 条。";
      if (result.conflicts) summary += "已保留本机记录，跳过 " + result.conflicts + " 条冲突记录（" + result.conflictDays.slice(0, 3).join("、") + (result.conflictDays.length > 3 ? "等" : "") + "）。";
      message.set(summary);
    } catch (reason) {
      error.set(reason instanceof Error ? reason.message : "导入失败，请重试。");
    } finally { preview.set(null); busy.set(false); }
  };
  return <View class="mt-4 rounded-[18px] border border-border bg-card p-5 gap-3">
    <Text role="header" accessibilityLevel={2} class="text-xl font-semibold text-foreground">数据备份</Text>
    <Text class="text-sm text-muted-foreground">备份包含全部打卡记录、打卡按钮名称和主题。</Text>
    <View class="flex-row flex-wrap gap-2">
      <Action label="下载 JSON" onPress={() => send(false)} disabled={busy()} />
      <Action label="导入 JSON" onPress={choose} disabled={busy()} hasPopup />
      <If when={mode() === "file" || mode() === "text"}><Action label={mode() === "file" ? "分享 JSON" : "分享 JSON 文本"} onPress={() => send(true)} disabled={busy()} /></If>
    </View>
    <If when={mode() === "none"}><Text class="text-sm text-muted-foreground">下载的文件可从系统文件管理器分享。</Text></If>
    <Message text={error() || message()} error={!!error()} />
    <If when={preview()}>{item => <Modal open title="导入备份" busy={busy()} onClose={() => { if (!busy()) preview.set(null); }}>
      <View class="gap-2">
        <Text style={{ numberOfLines: 1 }} class="text-sm text-muted-foreground">{item().name}</Text>
        <Text class="text-base font-semibold text-foreground">{item().dates} 个日期，共 {item().records} 条记录</Text>
        <Text class="text-sm text-foreground">合并到本机记录，跳过重复和冲突的时段。按钮名称和主题将使用备份中的设置。</Text>
      </View>
      <View class="flex-row justify-end gap-2">
        <Action label="取消" onPress={() => preview.set(null)} disabled={busy()} />
        <Action label="确认导入" variant="primary" onPress={confirm} disabled={busy()} />
      </View>
    </Modal>}</If>
  </View>;
}
