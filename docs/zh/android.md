# 在 Android 真机上运行 Herdr Mobile Relay

[中文文档目录](README.md) · [English](../android.md)

手机端是可安装到主屏幕的渐进式 Web 应用（PWA）。用 USB 可以直接在真机上测试仓库中的 `web/` 构建产物；日常使用时，可从自己的 HTTPS 站点安装。测试界面语言无需配对中继。

想了解配对后手机如何读写电脑上的终端，可对照[手机与 Herdr 的连接原理图](phone-relay-architecture.md)。

## 通过 USB 在手机上预览

1. 在电脑的仓库根目录启动预览，保持此终端运行。如果同一预览已经启动，可以直接进行下一步。

   ```sh
   PORT=4187 node frontend/scripts/browser-server.mjs web
   ```

2. 在 Android 手机上启用**开发者选项 → USB 调试**，用支持数据传输的 USB 线连接电脑。在电脑上打开另一个终端，运行 `adb devices`，并在手机上允许 USB 调试。再次运行 `adb devices`，设备序列号右侧应显示 `device`。`adb` 随 Android SDK Platform-Tools 提供；在使用 Homebrew 的 macOS 上可用 `brew install --cask android-platform-tools` 安装。

3. 在电脑上执行端口转发，然后在**手机的 Chrome** 中打开 `http://127.0.0.1:4187/`。这条规则会将手机发往本机 `4187` 端口的请求经 USB 转发到电脑的预览服务。

   ```sh
   adb reverse tcp:4187 tcp:4187
   ```

4. 打开 **Settings → App Language**，选择 **简体中文**。返回首页，确认**更多**菜单已切换为中文；刷新后，回到**设置 → 应用语言**，确认仍选中简体中文，再选择 **English** 切回英文。

测试结束后，按 `Ctrl+C` 停止预览，在电脑上运行 `adb reverse --remove tcp:4187` 移除转发。

### 测试自己修改的前端

使用项目指定的 Bun 和 Node.js 版本，在仓库根目录执行以下命令。预览服务会读取本次构建生成的 `frontend/dist/`；如果先前的服务仍在使用 `4187`，先按 `Ctrl+C` 停止它。手机端访问地址和 USB 转发规则相同。

```sh
bun install --frozen-lockfile --cwd frontend
bun run --cwd frontend build
PORT=4187 node frontend/scripts/browser-server.mjs frontend/dist
```

## 脱离 USB 使用并安装到主屏幕

将 `web/` 的内容部署到自己控制的 HTTPS 站点根目录，例如 Cloudflare Pages。用 Android Chrome 打开站点，在 **⋮ → 添加到主屏幕 → 安装** 中确认。某些 Chrome 版本将入口直接显示为**安装应用**。从桌面图标重新打开后，即可在该站点设置语言。要连接电脑上的真实会话，请继续按[快速入门](QUICKSTART.md)完成配对。

## 需要 APK 或 AAB 时

当前仓库发布的是 Web 构建产物。若需要分发 APK，或生成用于 Google Play 的 Android App Bundle（AAB），可在已部署的 HTTPS 站点基础上，另建一个 Trusted Web Activity（TWA）Android 工程。Bubblewrap 可根据站点的 Web App Manifest 创建工程；签名后，将应用包名和签名证书的 SHA-256 指纹写入站点的 `/.well-known/assetlinks.json`。使用 Play 应用签名时，线上关联使用 Play 的应用签名证书指纹。[Bubblewrap 项目与使用说明](https://github.com/GoogleChromeLabs/bubblewrap)
