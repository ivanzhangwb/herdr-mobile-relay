# Herdr Mobile Relay

[English](README.md) · [中文文档目录](docs/zh/README.md) · [在线演示](https://demo.herdr-mobile.dev) · [版本记录](docs/zh/CHANGELOG.md)

Herdr Mobile Relay 让你用手机查看和操作电脑上运行的 Herdr 智能体。每台 Linux 或 macOS 电脑运行自己的中继服务（relay），手机与各台电脑配对后，就能在同一个可安装的 Web 应用里看到所有工作区。智能体继续在原来的电脑上运行，你可以在手机上回复审批、补充提示词，再回到电脑上的同一会话继续工作。

## 手机上能做什么

| 场景 | 操作 |
| --- | --- |
| 找到需要处理的任务 | 按工作区和状态查看多台电脑上的智能体。等待输入的任务置顶，新结果单独计数。每部手机都可以设置自己的推送通知规则。 |
| 回应智能体 | 处理支持的审批和结构化问题，发送提示词、终端按键和斜杠命令，也可以附上截图、照片或文档。 |
| 回顾会话和代码 | 在 **Conversation** 阅读、搜索支持的智能体原生会话记录；缺少可读记录时，可切到 **Terminal** 查看终端输出。还可以只读浏览工作区文件、图片和 Git 差异，或让手机朗读回复。 |
| 管理工作现场 | 启动、重命名、清空或停止智能体。使用 Herdr TUI 时，还可以管理工作区和 Git 工作树（worktree）；具体操作取决于本机 Herdr 服务端支持的能力。 |
| 管理访问权限 | 为每部手机命名，配对为可操作的控制设备（controller）或只读设备（reader），之后可以单独撤销其访问权限。 |

## 第一次连接

以下步骤适用于 Herdr TUI。在 Linux 或 macOS 电脑上准备好 Git、`curl` 和 Herdr **0.7.5 或更高版本**。建议使用 Herdr 0.9.0 或更高版本，以使用更完整的实时状态和工作区管理功能。插件会下载并校验发布包，安装时无需 `sudo`，也无需本地 Go、Node.js 或 Python 工具链。

1. 在电脑上安装插件。安装完成后会自动打开设置菜单。

   ```bash
   herdr plugin install 0cv/herdr-mobile-relay
   ```

   如需重新打开菜单，运行 `herdr plugin action invoke setup --plugin herdr-mobile-relay.events`。

2. 首次用一台电脑体验时，选择 **Cloudflare → Temporary Cloudflare Tunnel**，再选 **Use the app served by this temporary tunnel**。中继会启动手机应用并显示配对二维码。
3. 用手机扫描二维码。iOS 用户按页面提示将应用添加到主屏幕，再从主屏幕打开以完成配对。如果已经安装了应用，直接使用应用内的 **Scan QR Code**。二维码和完整链接都含有一次性邀请，十分钟内有效，每部手机需单独配对。
4. 在电脑上的 Herdr 中运行一个智能体，然后在手机列表里打开它，查看输出或发送提示词。临时体验期间请保持设置窗格打开，`Ctrl-C` 会停止前台中继。重新启动临时隧道会生成新的地址。

**旧版升级**：从早于 0.20.0 的版本升级到当前 0.27.0 时，需要先卸载旧版，再重新安装并为每部手机配对。[升级指南](docs/zh/updates.md)

## 选择连接方式

| 方式 | 适用条件及连接行为 |
| --- | --- |
| Cloudflare Tunnel | 临时隧道适合首次试用，可同时提供手机应用和中继连接。需要固定地址时，可使用自己的 Cloudflare 账户和域名配置永久隧道。流量经 Cloudflare 转发。 |
| WebRTC 社区网关 | 已有可访问的 Herdr 手机应用地址时，选择 **WebRTC → Community WebRTC Gateway**。社区网关负责建立连接，两端随后尝试直连，直连失败时由网关转发。网关只承载中继流量，手机应用需要单独托管。 |
| 自建网关 | 有 VPS、需要自行管理网关带宽和日志时使用，支持同样的 WebRTC 直连和转发机制。[部署指南](docs/zh/gateway-self-hosting.md) |
| Tailscale Serve | 手机与电脑已加入同一 tailnet 时，选择 **Tailscale → Always on Tailscale**，通过私有 HTTPS 地址访问。 |

这些方式都在手机和中继之间对提示词、终端输出、上传内容和推送详情进行端到端加密。传输服务仍可观察连接元数据。请将配对二维码和链接视为凭据保管。[连接方式详解](docs/zh/transports.md) · [安全与配对](docs/zh/security.md)

## herdr-app 和 herdr-core

同一台电脑可以分别为 Herdr TUI 和 herdr-app／herdr-core（`hc`）运行中继。两者独立配对，后者在手机上显示为 `<主机名> (core)`。同时安装 TUI 和 herdr-app 时，可在设置菜单选择要连接的后端；仅使用 herdr-core 时，可按独立安装指南配置，通过 Tailscale 或 Cloudflare 配对。[Core 安装指南](docs/zh/herdr-core.md)

Core 中继支持查看智能体状态和终端、发送提示词和按键、启停智能体、调整会话尺寸，以及重命名和排序标签页或工作区。原生会话读取取决于智能体和会话配置。当前版本的 Core 中继尚不支持创建或关闭工作区与标签页、管理 Git 工作树或从手机发起升级。

## 代码结构与开发

| 路径 | 职责 |
| --- | --- |
| `herdr-plugin.toml`、`relay/` | 注册 Herdr 插件入口，提供安装、配对设置和后台服务管理脚本。 |
| `cmd/herdr-mobile-relay/`、`internal/` | Go 中继程序及其实现，负责对接本机 Herdr、读取会话、验证设备权限和处理手机请求。 |
| `cmd/herdr-gateway/` | 可独立部署的网关程序，为手机和中继建立连接并在需要时转发加密流量。 |
| `frontend/`、`web/` | `frontend/` 包含 Svelte 手机应用源码；`web/` 是随版本发布的前端构建产物。 |

开发时可用 `make go-check` 检查 Go 代码，用 `make frontend-check` 检查并构建前端，或用 `make check` 运行项目的完整检查。[开发指南](docs/zh/development.md)

## 更多资料

- 安装、配对与连接排障：[快速入门](docs/zh/QUICKSTART.md)
- 手机界面、通知、语音及各智能体支持情况：[手机应用指南](docs/zh/mobile-app.md)
- 手机如何连接电脑，TUI 与 herdr-app 如何收到按键：[连接原理与时序图](docs/zh/phone-relay-architecture.md)
- USB 真机测试、语言切换与主屏幕安装：[Android 真机运行指南](docs/zh/android.md)
- 自定义智能体配置目录、会话历史和斜杠命令发现：[配置目录](docs/zh/agent-directories.md) · [命令发现](docs/zh/slash-command-discovery.md)
- 许可证：[GNU Affero General Public License v3.0 或更高版本](LICENSE)
