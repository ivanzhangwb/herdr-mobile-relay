# 为 herdr-core 运行第二个中继

[中文文档目录](README.md) · [英文原文](../herdr-core.md)

设置 `HERDR_RELAY_BACKEND=hc`，即可连接到 herdr-app 使用的后端 herdr-core，而非 Herdr TUI。每个中继进程只连接一个后端。要同时使用两个后端，请运行两个中继。手机会将 `<hostname>` 和 `<hostname> (core)` 显示为两台电脑。请使用设置菜单或下方的命令，分别安装和配对每个实例。

## core 支持的功能

要对照 TUI 与 Core 的本机接口，或追踪一次手机按键的去向，见[连接原理与时序图](phone-relay-architecture.md)。

- 查看智能体列表和状态，以及读取终端屏幕。
- 发送提示词，包括智能体正在等待回答时。
- 发送按键、输入不带 Enter 的文本，以及键入问题的答案。键入的文本必须为单行，且不得包含控制字符。
- 向已验证不会回显的提示输入机密信息，输入端不会持久保存这些信息。
  如果程序回显或记录机密信息，仍可能在终端输出中泄露这些信息。
- 使用 **+** 启动智能体，也可以停止或清除智能体。清除时会按智能体记录的启动配置运行，如果没有记录，则使用与智能体名称匹配的配置，因此原命令行中的选项不会保留。
  清除操作会在同一标签页中启动一个替代智能体，最多等待五秒让 herdr.app 接管新的终端，然后终止旧终端。如果未能及时确认接管，旧终端仍会被终止，标签页重新出现时可能没有名称。
  如果 herdr.app 在一分钟内接管新标签页，就会为其设置请求的名称。否则，智能体仍会启动，标签页没有名称。
  初始提示词会等到智能体报告空闲后再发送。如果未收到空闲状态，启动仍会完成，但会显示警告，提示词也不会发送。
- 在 herdr-app 中重命名标签页和工作区，以及调整它们的顺序。如果桌面端同时更改了布局，这些操作可能会被拒绝，请重试。
- 通过 Resize Session 租用窗格尺寸。设备持有租约期间，共享的 core 终端会采用手机端的尺寸，因此 herdr-app 会显示手机端的布局，与 TUI 上的 Resize Session 一样。桌面端可以通过调整窗口大小重新取得尺寸控制权。释放租约后，会恢复先前查看端的尺寸。
- 当 Pi 在已安装 Pi 桥接组件的 core 终端中运行时，可以使用 Pi 的斜杠命令，查看活动，以及在 Conversation（会话）视图中查看历史和实时内容。Pi 的会话由桥接组件提供，因此需要本版本的桥接组件。共享的 Pi 扩展由 TUI 中继管理。

手机会隐藏 core 不支持的操作，包括重命名智能体标识、创建和关闭标签页、创建和关闭工作区及工作树、切换 Pi 集成，以及从手机发起中继更新和应用部署。core 需要手动升级。

## 空闲窗格中的实时提问

core 中继采用[与 TUI 中继相同的实时对话框检测机制](mobile-app.md#live-questions-when-an-agent-looks-idle)，只读取当前终端屏幕，不读取回滚缓冲区。在 core 中继的环境中关闭探测不会影响 TUI 中继。

## core 上的会话视图

| 智能体 | 如何查找会话 | 用户需要执行的操作 |
| --- | --- | --- |
| Pi | 没有适用的会话标签时，使用 Pi 桥接组件。 | 通过管理共享扩展的 TUI 中继安装本版本的桥接组件，然后重新加载 Pi。 |
| Claude Code | `~/.claude/settings.json` 中的 `SessionStart` 钩子。 | 安装钩子并重启。 |
| Codex | 每次启动或恢复后，在首条提示词之后触发 `~/.codex/hooks.json` 中的 `SessionStart` 钩子。 | 安装钩子，启用 `[features] hooks = true`（Herdr 也会启用此设置），然后在 `/hooks` 中信任该钩子。从手机启动 Codex 无需额外操作，core 中继会添加 `--no-daemon`。从桌面端启动时，请使用 `codex --no-daemon`。 |
| Cursor | `~/.cursor/hooks.json` 中采用扁平结构的 `sessionStart` 钩子。 | 安装钩子并重启 cursor-agent。由于它不会发送 OSC 7501 状态，只有 Herdr 识别到它后才会显示。 |
| Omp | `~/.omp/agent/extensions/herdr-mobile-relay-session.ts` 中的扩展会报告会话启动和切换事件。 | 安装钩子并重启。 |
| OpenCode | `~/.config/opencode/herdr-mobile-relay-session/tui.js` 中的插件与 Herdr 的插件一同注册在 `cli.json` 中，会从当前显示的会话向上追溯到根会话。 | 安装或卸载前，先将 `cli.json` 转换为严格的 JSON（不含注释或尾随逗号）。安装钩子后重启。 |
| Qoder | `~/.qoder/settings.json` 中的 `SessionStart` 钩子会忽略子智能体事件。 | 安装钩子并重启 qodercli。 |
| agy（Antigravity CLI） | `~/.gemini/config/hooks.json` 中名为 `herdr-mobile-relay` 的钩子会读取 `conversationId`。 | 安装钩子，重启 agy 并开始新会话。`SessionStart` 仅在开始新会话时触发。 |
| Hermes | 在已配置的 Hermes 根目录下的 `runtime/active_sessions.json` 中，查找与前台进程 PID 和进程创建时间都匹配的唯一 CLI 条目。 | 无需钩子。由于它不会发送 OSC 7501 状态，只有 Herdr 识别到它后才会显示。 |
| Grok | 在 `~/.grok/active_sessions.json` 中，查找与前台进程 PID 和进程启动时间都匹配的唯一条目（时间差不超过 1 毫秒）。 | grok-build 无需钩子。 |
| Kimi | 与 TUI 相同，依据原生日志、工作目录和前台进程查找。 | kimi-code 无需钩子。发生订阅错误时，Conversation 视图无法显示对应的会话记录。 |

运行 `herdr-mobile-relay agent-hooks install`、`status` 或 `uninstall` 来管理中继的钩子。已有的其他钩子会保留，缺失的配置目录会跳过。钩子仅在 core 终端内执行操作。它们使用 `HC_TERMINAL_ID` 和 `HC_TERMINAL_SOCKET`，验证前台 PID 的进程祖先关系，并同时写入 `herdr-mobile-relay.session` 和 `herdr-mobile-relay.pid`。标签仅在该 PID 仍处于前台时有效。如果会话证据缺失、过期或无法唯一确定会话，Conversation 视图将不可用。

在 `/hooks` 中批准前，Codex 会显示“1 hook needs review before it can run”。批准记录保存在 `~/.codex/config.toml` 的 `[hooks.state]` 下。安装程序会保留该文件及现有的信任设置。在 herdr.app 中请使用 `codex --no-daemon`，因为默认的共享后台服务器会在终端外运行钩子。要仅在 Herdr 内（core 终端和 TUI 窗格）应用此设置，请将以下内容添加到 `~/.zshrc`：

```zsh
if [[ -n "$HC_TERMINAL_ID" || -n "$HERDR_PANE_ID" ]]; then
  codex() { command codex --no-daemon "$@"; }
fi
```

## 配置与隔离

Core 会将启动它的进程的环境变量传给它运行的每个终端。如果从 Herdr TUI 窗格启动 Core，每个 Core 终端都会继承该窗格的 `HERDR_PANE_ID`、`HERDR_SOCKET_PATH`、`HERDR_TAB_ID` 和 `HERDR_WORKSPACE_ID`。这些值在 Core 终端中已经失效，没有意义。在 Core 终端中，身份由 `HC_TERMINAL_ID` 和 `HC_TERMINAL_SOCKET` 标识。只要其中任一变量存在，Pi 桥接就使用这两个变量，绝不会回退到 `HERDR_*` 的值，因此 Pi 只向 Core 中继注册。

`HERDR_RELAY_BACKEND` 默认为 `herdr`，另一个可选值是 `hc`。使用 Core 时的配置如下。

| 设置 | 默认值 |
| --- | --- |
| 套接字 | 依次尝试 `HC_SOCKET_PATH`、`HC_SOCKET` 和 `$XDG_RUNTIME_DIR/herdr-core/<session>.sock`。接下来，如果 `/run/user/<uid>` 是目录，则用 `/run/user/<uid>/herdr-core/<session>.sock`，否则用 `<state home>/herdr-core/<session>/<session>.sock` |
| 会话 | `HC_SESSION`，未设置时使用 `default` |
| 状态主目录 | `XDG_STATE_HOME`，未设置时使用 `~/.local/state` |
| HTTP 端口 | `HERDR_RELAY_PORT=8377` |
| 插件 UDP 端口 | `HERDR_RELAY_PLUGIN_PORT=8378` |
| macOS 服务名称 | `com.herdr-mobile-relay-hc.service` |
| Linux 服务名称 | `herdr-mobile-relay-hc.service` |
| 运行时目录 | `$XDG_CONFIG_HOME/herdr-mobile-relay-hc`（通常为 `~/.config/herdr-mobile-relay-hc`） |
| 缓存目录 | `$XDG_CACHE_HOME/herdr-mobile-relay-hc`（通常为 `~/.cache/herdr-mobile-relay-hc`） |

中继不会读取 Core 的 `config.toml` 中的 `socket` 设置。

使用 Core 时会忽略 `HERDR_SOCKET_PATH`。显式指定的端口值优先。如果设置了 `HERDR_RELAY_ENV`，则以它所指文件的所在目录作为运行时目录，无论 `HERDR_PLUGIN_CONFIG_DIR` 如何设置。

**不要**与 TUI 实例共用以下内容：

- 运行时目录或环境变量文件，包括 `relay.pid` 和 `device-auth/`。
- 中继密钥（`HERDR_RELAY_TOKEN`）、实例 ID 或已配对设备的凭据。
- 监听端口（包括任何显式固定的 WebRTC UDP 端口）。
- 服务名称或标签，以及服务定义。

可以共用已安装的发布版本和手机应用的 Web 源（协议、主机名和端口）。在同一个手机应用中分别配对两个中继。

## 安装并配对第二个中继

使用与 TUI 中继相同的已安装发布版本。请先启动 herdr-app，或自行运行 `hc server start`。设置过程要求 Core 可访问，且不会启动或停止 Core。中继清单的就绪检查会验证连通性。对于非默认 Core，请在首次执行设置命令时指定 `HC_SESSION`、`HC_SOCKET` 或 `HC_SOCKET_PATH`。默认路径在服务环境中解析。

<a id="with-the-setup-menu"></a>

### 使用设置菜单

从 Herdr 插件打开菜单（**Herdr Mobile Relay: Setup**），也可以从已安装的发布版本打开。后一种方式也适用于装有 herdr-app 但没有 `herdr` 命令的计算机（`install.sh` 会在运行结束时打印此命令）。

```bash
bash "${HERDR_RELEASE_ROOT:-${XDG_DATA_HOME:-$HOME/.local/share}/herdr-mobile-relay}/current/relay/plugin-setup-menu.sh"
```

菜单会显示它找到的每个中继的状态，包括 **Herdr TUI relay**（手机上显示 `<host>`）和 **Herdr app relay**（手机上显示 `<host> (core)`）。如果两者都存在，菜单会先询问要用手机控制哪一个：

- **Herdr TUI**：打开常规菜单。
- **Herdr app (core)**：可使用 Cloudflare（临时隧道、稳定隧道、更改主机名、移除）或通过 8444 端口使用 Tailscale。此选项不提供 WebRTC 或应用部署。
- **Both**：选择 Cloudflare 稳定隧道或 Always on Tailscale。两种中继使用同一种传输方式，先为 TUI 中继运行设置，再为 Core 中继运行设置，每次设置完都会显示对应的二维码。临时隧道在前台运行，因此不会出现在此选项中。

每个二维码都标明会添加哪台计算机。在同一个手机应用中扫描两个二维码。按 **b** 返回第一个问题。

### 使用命令

下面的每条命令都通过 `HERDR_RELAY_BACKEND=hc` 选择 Core。Core 中继专用的环境变量文件位于 `${XDG_CONFIG_HOME:-$HOME/.config}/herdr-mobile-relay-hc/relay.env`，请使用此文件，勿使用检出目录或插件的环境变量文件。设置过程会生成新的密钥和实例 ID，并为后台服务保存后端、端口和显式设置的 `HC_SOCKET_PATH`、`HC_SOCKET` 和 `HC_SESSION`。切勿复制 TUI 的环境变量文件、隧道配置或设备状态。

### 从检出目录运行

要使用 Cloudflare 稳定隧道，请在你的 Cloudflare 区域中选择一个尚未使用的主机名：

```bash
HERDR_RELAY_BACKEND=hc make stable-setup
HERDR_RELAY_BACKEND=hc make service-status
HERDR_RELAY_BACKEND=hc make setup-link APP_URL=https://YOUR-EXISTING-PHONE-APP
```

向导会建议以 `-hc` 结尾的隧道名称和 DNS 标识，将 Core 中继专用的 Cloudflare 配置写入与 Core 环境变量文件相同的目录，并安装后台服务。它绝不会回退到 TUI 的 Cloudflare 配置。

你也可以在计算机和手机上使用 Tailscale：

```bash
HERDR_RELAY_BACKEND=hc bash relay/tailscale-setup.sh
HERDR_RELAY_BACKEND=hc make setup-link APP_URL=https://YOUR-EXISTING-PHONE-APP
```

Tailscale 设置使用 HTTPS 端口 **8444**，TUI 的 8443 端口设置保持不变。`HERDR_TAILSCALE_PORT` 可覆盖此默认值。切换传输方式之前，请先关闭 Tailscale：

```bash
HERDR_RELAY_BACKEND=hc bash relay/tailscale-off.sh
```

如果要使用临时 Cloudflare 隧道来代替后台服务，请运行：

```bash
HERDR_RELAY_BACKEND=hc make quick-start
```

### 从已安装的发布版本运行

无需检出目录或 Makefile。如果安装在其他位置，请调整共享根目录：

```bash
RELEASE="${HERDR_RELEASE_ROOT:-${XDG_DATA_HOME:-$HOME/.local/share}/herdr-mobile-relay}/current"

# Choose one transport:
HERDR_RELAY_BACKEND=hc bash "$RELEASE/relay/stable-setup.sh"
# Or:
HERDR_RELAY_BACKEND=hc bash "$RELEASE/relay/tailscale-setup.sh"

HERDR_RELAY_BACKEND=hc bash "$RELEASE/relay/service.sh" status
HERDR_RELAY_BACKEND=hc HERDR_PHONE_APP_URL=https://YOUR-EXISTING-PHONE-APP \
  bash "$RELEASE/relay/setup-link.sh"
```

要使用临时隧道，请在 `$RELEASE/relay/` 下先运行 `setup.sh --install-missing`，再运行 `start.sh`，两条命令都要加上 `HERDR_RELAY_BACKEND=hc` 前缀。

在连接 TUI 中继时使用的同一个手机应用中扫描二维码。每份邀请可在十分钟内配对一台设备。要配对另一部手机，请重新运行 `setup-link.sh` 或 `make setup-link`。core 计算机的标签会自动加上 “ (core)” 后缀。

### 管理或移除 core

| 操作 | 检出的代码 | 已安装的发行版 (`$RELEASE/relay/`) |
| --- | --- | --- |
| 安装或重新安装并重启服务 | `make service-install` | `bash "$RELEASE/relay/service.sh" install` |
| 查看状态 | `make service-status` | `bash "$RELEASE/relay/service.sh" status` |
| 查看日志 | `make service-logs` | `bash "$RELEASE/relay/service.sh" logs` |
| 轮换密钥并重新配对 | `make rotate-token` | `bash "$RELEASE/relay/rotate-token.sh"` |
| 更改 Cloudflare 主机名 | `bash relay/change-hostname.sh` | `bash "$RELEASE/relay/change-hostname.sh"` |
| 拆除稳定的 Cloudflare 隧道 | `make stable-teardown` | `bash "$RELEASE/relay/stable-teardown.sh"` |
| 关闭 Tailscale | `bash relay/tailscale-off.sh` | `bash "$RELEASE/relay/tailscale-off.sh"` |
| 仅移除服务 | `make service-uninstall` | `bash "$RELEASE/relay/service.sh" uninstall` |
| 移除 core 服务和本地状态 | `bash relay/uninstall.sh` | `bash "$RELEASE/relay/uninstall.sh"` |

**在表中的每条命令前加上 `HERDR_RELAY_BACKEND=hc`。** 移除服务前，请先关闭 Tailscale 或拆除稳定的 Cloudflare 隧道。完全卸载 core 会保留共享发行版、CLI、TUI 插件、Pi 扩展和智能体钩子。只要 core 服务仍处于安装状态，TUI 就会拒绝完全卸载，因此请先移除 core。

core 会拒绝使用 WebRTC 网关传输。Herdr 插件的构建启动器和窗格启动器仅适用于 TUI。通过手机发起更新、部署应用和管理 Pi 集成也仍然仅适用于 TUI。更新共享发行版后，两个服务都会在各自下次重启时使用更新后的版本。更新后请手动重新安装或重启 core 服务。
