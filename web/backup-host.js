function shareMode() {
  if (typeof navigator === "undefined" || typeof navigator.share !== "function") return "none";
  if (typeof File === "function" && navigator.canShare?.({ files: [jsonFile("TimeTap.json", "{}")] })) return "file";
  return !navigator.canShare || navigator.canShare({ text: "{}" }) ? "text" : "none";
}

function jsonFile(name, json) {
  return new File([json], name, { type: "application/json" });
}

function download({ name, json }) {
  const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  try { link.click(); }
  finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
}

async function share({ name, json }) {
  const mode = shareMode();
  if (mode === "none") throw new Error("分享不可用");
  try {
    await navigator.share(mode === "file" ? { files: [jsonFile(name, json)] } : { text: json });
    return "shared";
  } catch (error) {
    if (error?.name === "AbortError") return "cancelled";
    throw error;
  }
}

export function createHost() {
  let releaseWrite;
  function acquireWrite() {
    if (typeof navigator === "undefined" || !navigator.locks) return false;
    return new Promise((acquired, reject) => {
      navigator.locks.request("app.timetap.checkin.storage", () => new Promise(release => {
        releaseWrite = release;
        acquired(true);
      })).catch(reject);
    });
  }
  return {
    call(name, data) {
      switch (name) {
        case "backup.shareMode": return shareMode();
        case "backup.download": download(data); return true;
        case "backup.share": return share(data);
        case "storage.acquireWrite": return acquireWrite();
        case "storage.releaseWrite": releaseWrite?.(); releaseWrite = undefined; return true;
        default: throw new Error("未知的备份操作");
      }
    },
  };
}
