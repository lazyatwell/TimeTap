# TimeTap
一款名为`TimeTap`的多端签到、签退记录的统计应用

## 技术栈
```sh
# windows install/update
irm https://nsh.dev/install.ps1 | iex
```

基于 `nsh` v0.8.0的多端应用，主要服务于安卓端


## 功能
参考 [features](./features.md)

## 开发与调试

在项目根目录使用 NSH v0.8.0。

首次开发 H5 时安装对应的 Web 运行时。
```powershell
nsh --version
nsh component add web
```
启动本地服务
```powershell
nsh dev --server-only --host 127.0.0.1 --port 18791
```

服务启动后，在浏览器[打开本地预览](http://127.0.0.1:18791/)。修改 TSX 即可热更新，在终端按 Ctrl+C 可停止服务。

打卡记录和按钮名称保存在当前浏览器的本地存储中。再次访问时使用相同的浏览器、主机名和端口，即可继续已有记录。
在打卡页点击日期可补录历史时段，统计按已签退的分钟数累计。
在「设置 → 数据备份」可下载 JSON 文件。换设备或重新安装后，在同处导入即可合并记录并恢复按钮名称和主题。

### 验证与打包

```powershell
nsh check
nsh build
nsh test
nsh test --target web
nsh package --target web
```

Web 测试使用本机安装的 Chrome、Edge 或 Chromium。静态包输出到 `.nsh/out/TimeTap/`，可用静态 HTTP 服务打开。

### Android 真机调试

启用设备的 USB 调试并连接到开发机，确认 ADB 能识别设备后，运行同一个 TSX 入口。

```powershell
adb devices
nsh run --target android
```

生成可覆盖安装的 APK 时，使用与已安装版本相同的签名。以下命令为 ARM64 真机打包并保留已有应用数据。

```powershell
nsh package --target android --abi arm64-v8a -o .nsh/out/android
adb install -r .nsh/out/android/TimeTap.apk
```

Android 将每次确认的签到和签退写入应用私有存储。「设置 → 数据备份 → 下载」打开系统文件选择器，可保存到下载目录；「导入」读取选中的备份，预览后合并。保存和选取文件使用系统授予的单文件权限。

项目已附带 Android 保存文件所需的 `android/backup/timetap-backup.aar`。修改其 Java 源码时，在配置好 JDK 17 和 Android SDK 35 后，从 [NSH v0.8.0](https://github.com/longbridge/nsh/releases/tag/v0.8.0) 的 `nsh-embed-android.zip` 取出 `nsh.aar`，运行 `python android/backup/build.py <nsh.aar 的路径>` 重新生成。
