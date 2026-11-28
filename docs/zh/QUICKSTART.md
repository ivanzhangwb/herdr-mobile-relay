# Herdr Mobile Relay 快速入门

[中文文档目录](README.md) · [英文原文](../../QUICKSTART.md)

本指南使用临时 Cloudflare 隧道将手机连到一台 Linux 或 macOS 电脑。你也可以使用[无需 Cloudflare 账户的网关](#跳过-cloudflare)，或[通过自己的 Tailscale 网络连接](#use-tailscale-instead)。电脑需要安装 Git、`curl` 和 Herdr 0.7.5 或更高版本。推荐使用 Herdr 0.9.0，以获取完整的实时 JSON 清单和工作区管理功能。

中继会分别显示已安装的 Herdr 客户端，以及正在运行的服务端版本和协议。如果客户端和服务端存在差异，**Settings**（设置）会指出具体受影响的功能，其余可用功能仍可继续使用。

## 1. 安装

```bash
herdr plugin install 0cv/herdr-mobile-relay
```

设置菜单打开后，选择 **Cloudflare → Temporary Cloudflare Tunnel**。如果菜单没有打开，请运行以下命令。

```bash
herdr plugin action invoke setup --plugin herdr-mobile-relay.events
```

如果提示缺少用户级工具，请批准安装。插件会下载经过验证的指定中继包，无需 Python、Node.js、Go 工具链或 `sudo`。

## 2. 配对手机

每种连接方式都会在确定哪个源提供手机应用后，输出二维码。

如果使用隧道，请等待临时隧道就绪，然后选择以下选项之一。

- **Use the app served by this temporary tunnel**（使用此临时隧道提供的应用），快速试用单台电脑。
- **Use another Herdr app**（使用其他 Herdr 应用），将这台电脑添加到你已在使用的应用中。

选择哪个手机应用不会改变手机连接到这台电脑的方式。WebRTC 无法提供此选项，因为网关不提供应用。使用 WebRTC 时，注册完成后才会输出二维码，应用源必须对应一个已安装的 Herdr 应用。设置流程会复用已记录的源或 `HERDR_PHONE_APP_URL` 指定的源。如果两者都没有，就会提示你提供一个源。

扫描二维码或打开完整的 HTTPS 设置链接。请妥善保管该链接，因为它的 URL 片段中包含一次性初始配对邀请，该片段始终不会随 HTTP 请求发送。已安装的应用会在注册完成后移除邀请。iOS 浏览器标签页会保留邀请而不使用它，并引导你打开已安装的应用，以免临时打开的 Safari 标签页消耗邀请。如果要将标签页本身作为设备配对，请在 **Settings** 中选择 **Pair this browser instead**（改为配对此浏览器）。每次输出的链接可在十分钟内配对一部手机。要配对下一部手机，请重新生成链接。如果已经安装应用，请用应用内的 **Scan QR Code**（扫描二维码）配对。

如果在前台运行快速入门，请保持窗格打开。按 Ctrl-C 会停止该中继。已安装的后台服务会继续运行。每条新建的临时隧道都会获得新的主机名和设置链接。

## 3. 试用

在 Herdr 中运行一个智能体，或在手机应用中点按 **＋**。你可以查看输出、发送提示词、处理审批请求、回答计划相关的问题、上传图片，以及管理智能体的生命周期。

如果使用 Pi，请在 **Settings** 中搜索 **Pi Integration**（Pi 集成），并为运行 Pi 的电脑启用它。然后在 Pi 中运行 `/reload`，或重启 Pi。此集成默认关闭，需由控制端启用。更新后，中继会将其管理的副本保持在最新状态。也可以通过命令行运行 `bash relay/setup.sh --pi-install [agent-dir]`。

对于有已发布 Piper 运行时的主机，设置流程会下载语音引擎和用于朗读回复的英语语音包，并将它们缓存在发布包之外，更新时无需重新下载。首次设置时会自动开启朗读。法语、德语、西班牙语和中文语音可在手机的 **Settings** 中按需下载，也可以使用 `relay/speech-voices.sh --languages fr` 下载。采用默认配置的 Apple Silicon Mac 使用 macOS 的 `say`。只有已安装 Piper 时，**Settings** 才会提供神经网络语音下载选项。

如果 Piper 运行时解包失败后更新过中继，请使用 `relay/speech-voices.sh --reinstall-runtime` 仅重新安装缓存的引擎。已下载的语音包会保留在原处。

## 跳过 Cloudflare

在设置菜单中选择 **WebRTC → Community WebRTC Gateway**。设置程序会检查项目公布的网关，按顺序保存网关列表，然后启动中继并输出二维码。无需账号、域名或 `cloudflared`。这些网关由项目运营，免费共享，按尽力而为的方式提供服务。

网关只转发中继流量，手机应用需要部署在其他地方。将 `HERDR_PHONE_APP_URL` 指向已安装的 Herdr 应用，或使用 `make web-deploy` 自行托管。

网关无法读取你的流量，因为它只复制手机和中继之间已经加密的数据帧。连接建立后，两端会立即尝试建立直连的 WebRTC 连接，以绕过网关。

[docs/transports.md](transports.md) 介绍了每个选项及其设置。[docs/gateway-self-hosting.md](gateway-self-hosting.md) 介绍了如何自行运行网关。

<a id="use-tailscale-instead"></a>

## 改用 Tailscale

在手机上安装 Tailscale。电脑上的 Tailscale CLI 必须为 1.52 或更高版本。登录同一个 tailnet，并在 tailnet 的 DNS 设置中启用 MagicDNS 和 HTTPS 证书。在 Linux 上，或在装有独立版或 App Store 版 Tailscale 的 macOS 上，打开插件设置菜单，选择 **Tailscale → Always on Tailscale**，确认通过 HTTPS 端口 8443 发布服务并安装后台中继服务。用手机扫描输出的二维码。设置完成后，设置窗格可能会关闭，服务会保留。要配对另一部手机，请重新打开设置并选择 **Tailscale → Choose Phone App and Show QR**。如果已完成配置，直接使用该操作显示二维码即可。

如果已选用 WebRTC 网关，确认后 **Always on Tailscale** 会取代该选择。以后要切换到其他传输方式，请先选择 **Tailscale → Turn Always on Tailscale Off**。重新安装、重启或更新服务时，可以保持此功能开启。
参见 [Tailscale 的要求和清理步骤](transports.md#tailscale-serve)。

## 将 Cloudflare 隧道设为永久隧道

要使用永久 Cloudflare 隧道，请先将一个域名添加到 Cloudflare，然后运行以下命令。

```bash
herdr plugin action invoke install-service --plugin herdr-mobile-relay.events
```

向导会创建或恢复专用隧道，安装后台用户服务，验证公开端点并输出固定二维码。在每台电脑上重复此操作，为每台电脑使用不同的主机名，然后将所有二维码添加到同一个手机应用中。

[docs/cloudflare-tunnel.md](cloudflare-tunnel.md) 还介绍了如何更改主机名、完整的操作列表，以及如何拆除隧道和卸载服务。

## 故障排查

- **端口 8375 已被占用**：停止之前通过 Quick Start 启动的实例或已安装的服务。
- **临时 URL 无法使用**：重新运行 Quick Start 以获取新的主机名。
- **网关注册超时**：检查 `HERDR_GATEWAY_URL` 和出站 HTTPS 访问。`curl -s localhost:8375/healthz` 会报告 `gateway.registered`。
- **中继更新后，应用仍显示旧版本**：在 Settings 的 Updates 下找到 **Check for Updates**，然后选择 **Load Update**。单独托管的应用必须先由配置中指定的部署所有者中继发布。
- **需要再次获取固定二维码**：调用 `setup-link`。
- **需要筛选中继日志**：参见 [Cloudflare 隧道日志](cloudflare-tunnel.md#relay-logging)。

[README.md](../../README.zh-CN.md) 提供了其余文档的索引。

## 添加 herdr-core

要访问 herdr-app 和 TUI 中的智能体，请按[第二个中继的设置步骤](herdr-core.md)操作。使用 `HERDR_RELAY_BACKEND=hc make
stable-setup` 或 `HERDR_RELAY_BACKEND=hc bash relay/tailscale-setup.sh` 安装并配对一个独立的后台服务，同时保留现有的 TUI 中继配置。
