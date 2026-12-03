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
