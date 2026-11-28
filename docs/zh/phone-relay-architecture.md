# 手机怎样连接 Herdr：从扫码到终端按键

手机上的 Herdr Mobile Relay 是一个 Web App。电脑上的中继（relay）负责验证设备、读取会话状态，并将手机操作交给本机的 Herdr 后端。**每个中继进程只连接一个后端**。同一台电脑既运行 Herdr TUI 又运行 herdr-app 时，可以启动两个中继，分别扫码配对。手机上的 `studio` 和 `studio (core)` 就可以是同一台电脑上的两套会话。

![连接原理图。手机通过加密连接到所选中继。TUI 中继连接本机的 Herdr TUI，Core 中继连接 herdr-core。桌面 herdr-app 也使用这个 core。](figures/phone-relay-topology.svg)

## 从扫码到看到终端

1. **加载手机应用。** 用 Android Chrome 打开站点或从主屏幕启动 PWA。站点提供 HTML、JavaScript 等静态文件。电脑上运行的智能体、终端屏幕和工作区列表来自随后配对的中继。只打开预览就能测试语言切换；要看到实际会话，还要配对。[Android 真机运行指南](android.md)
2. **找到中继并建立信任。** 安装流程生成的二维码或链接告诉手机如何到达这个中继，并在 URL 片段中携带配对密钥材料。首次配对使用一次性邀请，之后重连使用这台设备的凭据。手机与中继通过经认证的临时 P-256 ECDH 握手派生连接密钥，确认密钥后以 AES-256-GCM 加密 WebSocket 应用消息。中继还会检查设备权限，只读设备可以看屏幕，发送按键需要控制权限。[配对与授权](security.md)
3. **选择网络路径。** 用 Cloudflare Tunnel 时，流量经过 Cloudflare 到达电脑；用 Tailscale Serve 时，手机通过同一 tailnet 访问电脑。社区网关或自建网关负责初始连接和加密信令，再尝试建立 WebRTC 直连。直连成功后，业务数据可以绕过网关；直连不可用时，加密数据仍可经网关转发。这些选择决定手机**怎样到达中继**，与中继选用 TUI 或 Core 后端相互独立。[连接方式](transports.md)
4. **选中会话并持续读取。** 中继从本机后端取得工作区、窗格或终端的初始状态，再跟踪事件。打开终端页时，手机用 `watch_pane` 关注目标。中继读取屏幕，后续可按已有内容的指纹发送 `pane_delta`；需要重新同步时再取得完整内容。因此手机切回终端时显示的是电脑会话的内容，智能体仍在电脑上运行。[终端订阅实现](../../internal/app/pane_watch.go)

## 一台电脑上的两种本地通信

| | Herdr TUI | herdr-core / herdr-app |
| --- | --- | --- |
| 中继连接谁 | 默认 `HERDR_RELAY_BACKEND=herdr`。适配器通过本机 Herdr 的 Unix socket 读取状态，部分操作调用 `herdr` CLI。 | `HERDR_RELAY_BACKEND=hc`。适配器直接连接所选 core 会话的 Unix socket，先发 `hello`，再通过 JSON-RPC 调用 core。 |
| 手机上列出的对象从哪里来 | `agent.list`、`pane.list` 等接口提供智能体和窗格信息；拓扑事件用于跟踪工作区、标签页和窗格的变化。 | `terminal.list` 提供终端清单，`events.subscribe` 订阅变化。适配器还可通过 `doc.get` 读取名为 `herdr-app` 的文档，将终端对应到桌面的工作区与标签页。 |
| 查看屏幕和发送按键 | 可通过 `pane.read` 读取目标窗格。发送普通 Enter 键时，适配器调用 `herdr pane send-keys` 并指定窗格。 | `terminal.read` 读取目标终端，`terminal.keys` 把按键交给它。桌面 herdr-app 和手机中继访问同一个 core，因此两端都能看到这个终端的新输出。 |
| 如何区分两个实例 | 手机默认显示主机名；中继默认监听 `127.0.0.1:8375`。 | 手机默认显示带 `(core)` 的主机名；Core 中继默认使用 `8377`。两个实例的配对凭据和运行目录各自独立。 |

`8375` 和 `8377` 是中继在电脑上的默认 HTTP 端口。中继到 Herdr 后端走本机 Unix socket。独立运行 `hc` 的用户也可以配对 Core 中继；这个连接不需要桌面 herdr-app 窗口转发。配置自定义 socket、会话名或第二个实例时，见 [herdr-core 安装指南](herdr-core.md)。

## 场景：在手机上让桌面的测试任务继续

假设你在电脑 `studio` 的 herdr-app 中打开了一个终端，里面的任务已经列出测试计划，正停在 `Press Enter to continue`。你离开了电脑，手上只有已配对、具有控制权限的 Android 手机。

![时序图。手机关注 Core 终端并看到等待提示；手机按 Enter 后，中继校验并调用 terminal.keys，终端继续运行，手机和 herdr-app 都看到测试输出。](figures/phone-relay-enter.svg)

1. 在手机上选择 **`studio (core)` → 目标终端**。手机关注这个终端，中继通过 `terminal.read` 读取屏幕。看到 `Press Enter to continue` 后，你能确认自己打开了正确的任务。
2. 点击手机终端按键栏的 **Enter**。手机发送 `send_keys`，指明目标并携带 `keys: ["Enter"]`。中继检查控制权限和目标，再通过本机 core socket 调用 `terminal.keys`。如果用只读设备重复这一步，请求会被中继拒绝，终端会继续等待。
3. 任务收到 Enter 后开始运行测试。**按键回执只表示这次输入操作的结果**；要判断测试是否通过，应查看随后返回的终端输出。手机通过终端订阅看到这些内容，电脑上的 herdr-app 也显示同一个终端的输出。

如果任务开在 **Herdr TUI** 中，手机应选择 **`studio`** 和对应窗格。手机仍发送 `send_keys`，变化发生在电脑这一段：TUI 中继调用 `herdr pane send-keys` 把 Enter 送到窗格，随后通过 `pane.read` 读取更新。选择 `studio (core)` 会列出另一套终端。

对应代码可从手机的[终端按键栏](../../frontend/src/components/TerminalKeys.svelte)跟到[中继按键分派](../../internal/coordinator/dispatch.go)，再分别查看 [TUI 客户端](../../internal/herdr/client.go)、[Core 终端操作](../../internal/hc/operations.go)和 [Core 工作区映射](../../internal/hc/topology.go)。
