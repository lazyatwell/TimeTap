import { host, Picker, platform, signal, Text, View } from "nsh";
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
  const webHost = platform.os === "web" && host.available();
  const mode = signal<ShareMode | null>(webHost ? null : "none");
  const preview = signal<Preview | null>(null);
  const busy = signal(false);
  const message = signal("");
  const error = signal("");
  if (webHost) void host.call<ShareMode>("backup.shareMode").then(value => mode.set(value)).catch(() => mode.set("none"));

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
        const result = await host.call<string>("backup.download", file, { timeout: 0 });
        if (platform.os === "android") {
          if (result !== "saved" && result !== "cancelled") throw new Error("保存结果未知。");
          message.set(result === "cancelled" ? "已取消保存。" : "备份已保存到所选位置。");
        } else {
          message.set("已开始下载备份。");
        }
      }
    } catch {
      error.set(share ? "分享未完成，可下载后从文件管理器分享。" : "备份未能保存，请检查存储空间或更换保存位置后重试。");
    } finally { busy.set(false); }
  };
  const choose = async () => {
    if (!begin()) return;
    try {
      const [picked] = await Picker.pickFiles({ multiple: false, filters: [{ name: "TimeTap 备份", extensions: ["json"] }] });
      if (!picked) { message.set("已取消导入。"); return; }
      if (!picked.file) throw new Error("文件过大，无法读取。");
      const data = parseBackup(await picked.file.text());
      const dates = Object.values(data.days);
      preview.set({
        name: picked.name.replace(/\.json$/i, "") || "备份文件",
        data, dates: dates.length,
        records: dates.reduce((sum, rows) => sum + rows.length, 0),
      });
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
      <Action label="下载" onPress={() => send(false)} disabled={busy()} hasPopup={platform.os === "android"} />
      <Action label="导入" onPress={choose} disabled={busy()} hasPopup />
      <If when={mode() === "file" || mode() === "text"}><Action label={mode() === "file" ? "分享" : "分享文本"} onPress={() => send(true)} disabled={busy()} /></If>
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
