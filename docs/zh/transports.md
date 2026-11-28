# 手机如何连接到电脑

[中文文档目录](README.md) · [英文原文](../transports.md)

手机与中继之间的流量可以通过四种方式传输：Cloudflare 隧道、Tailscale Serve、社区网关，或自行运行的网关。四种方式都使用中继端到端加密。只有两种网关方式会尝试脱离原有的传输路径：手机与电脑会协商建立点对点直连，网关则保留为备用路径。Cloudflare 隧道的流量始终经过 Cloudflare，Tailscale Serve 的流量仅在 tailnet 内传输。

## 四种选择

| 选项 | 你需要准备什么 | 流量经由哪里传输 | 何时选择 |
| --- | --- | --- | --- |
| **Cloudflare 隧道** | 使用快速开始提供的临时 URL 无需任何准备。若要使用固定主机名和后台服务，则需要已添加域名的 Cloudflare 账户。 | Cloudflare 边缘网络 | 想尽快在一台电脑上试用，或想用自己的账户配置固定主机名。参见 [cloudflare-tunnel.md](cloudflare-tunnel.md)。 |
| **Tailscale Serve** | 手机和电脑都安装了 Tailscale，且位于同一个 tailnet 中，并已启用 MagicDNS 和 HTTPS 证书。 | 你的 Tailscale tailnet | 想使用私有 HTTPS，无需 Cloudflare 账户、域名或网关。 |
| **社区网关** | 无需账户或域名，但手机应用必须已经托管在某处，因为网关不托管应用。 | 在直连建立前，由项目运营的网关承载 | 免费共享，按尽力而为原则提供服务，不适合大量数据传输。想完全跳过 Cloudflare 配置时可选用。 |
| **自建网关** | 一台装有 Docker、拥有公开主机名的小型 VPS。 | 在直连建立前，由你自己的网关承载 | 需要独享带宽，并希望传输日志保留在自己的机器上。参见 [gateway-self-hosting.md](gateway-self-hosting.md)。 |

在设置菜单中选择 **Cloudflare**、**WebRTC** 或 **Tailscale**，然后在所选方式下选择一项操作。使用 **Back** 可以切换方式。Cloudflare 提供 **Temporary Cloudflare Tunnel** 和 **Stable Tunnel**。WebRTC 提供 **Community WebRTC Gateway** 和 **Deploy or Upgrade Your Own WebRTC Gateway**。Tailscale 提供 **Always on Tailscale**。完成所选操作后，中继会启动或重启，并显示供手机扫描的二维码。快速开始到此即完成。

## Tailscale Serve

在手机上安装 Tailscale。电脑上的 Tailscale CLI 必须为 1.52 或更高版本。登录同一个 tailnet，并在 tailnet 的 DNS 设置中启用 MagicDNS 和 HTTPS 证书。电脑支持 Linux 和 macOS。macOS 上可使用独立版或 App Store 版 Tailscale，使用 App Store 版时必须保持应用运行。中继使用你已安装的 Tailscale CLI，无需内嵌依赖。它依次查找 `HERDR_TAILSCALE_BIN`（可执行文件的绝对路径）、`PATH`，最后查找 `~/Applications/Tailscale.app/Contents/MacOS/Tailscale` 或 `/Applications/Tailscale.app/Contents/MacOS/Tailscale`。中继会自动设置 `TAILSCALE_BE_CLI=1`。如果 Linux 拒绝授予 Serve 所需的权限，**你**可以手动运行一次 `sudo tailscale set --operator=$USER`。设置程序不会替你执行这条命令。

**Always on Tailscale** 会先请你确认，再安装或复用现有的用户级 launchd/systemd 中继服务，默认监听 localhost 的 8375 端口，随后通过 `tailscale serve --bg` 将服务发布到 HTTPS 端口 8443。关闭设置窗格后，Serve 仍会继续运行。Tailscale 应用独立于浏览器维持 tailnet 连接，因此重新打开手机应用就能直接连接中继，无需先经过网关再建立直连。重启电脑后，用户级服务会按常规登录和启动策略恢复运行。launchd 在 macOS 用户会话中运行。Linux 上的 systemd 用户服务可能要等用户登录后才会运行，若要在登录前运行，可能需要单独配置 lingering。Tailscale 也必须处于运行状态。设置程序不会启用 lingering，也不会自动执行其他需要管理员权限的更改。选中 Tailscale 时，仍可重新安装、重启或更新现有服务。

如果当前选中了 WebRTC 网关，**Always on Tailscale** 会在你确认后将传输方式切换为 Tailscale。选择其他传输方式前，请先选择 **Tailscale → Turn Always on Tailscale Off**。从 Tailscale 切换到其他方式需要手动关闭此选项。如果已经配置好了 Tailscale，请选择 **Tailscale → Choose Phone App and Show QR**，无需重复设置。
设置程序遇到 Serve 端口冲突时会拒绝继续，发现匹配的后台路由时则会复用。移除操作仅涉及此中继映射的 HTTPS 端口，其他 Serve 端口和 Funnel 不受影响。如果无法移除 Serve 配置（包括 CLI 缺失的情况），当前选项会保留，端口映射也可能仍然存在。请恢复 Tailscale 后重试。移除成功后，即使后续安装或卸载服务失败，当前选项也会被清除。如果无法移除映射，可在执行关闭操作时设置 `HERDR_TAILSCALE_ABANDON=1`，清除当前选项并保留映射，随后手动清理 8443 端口。完整卸载时也会尝试移除同一范围内的映射，并在需要手动清理时发出警告。

## 网关路径

选择网关可以完全跳过 `cloudflared`，无需 Cloudflare 账户、域名或隧道。已经在运行网关？选择 **WebRTC → Deploy or Upgrade Your Own WebRTC Gateway**，然后选择 **I already run a gateway** 并输入网关地址。对于无人值守的安装，在中继环境中设置同一份列表：

```bash
HERDR_GATEWAY_URL=wss://gw.example.com
```

网关确认注册且手机应用的 Web 源（origin）确定后，才会打印二维码。网关只承载中继流量，不提供应用本身，因此首次运行时会询问要与哪个已安装的 Herdr 应用配对，也可以通过 `HERDR_PHONE_APP_URL` 指定。

网关不保存任何机密，也不会获知中继密钥。中继使用从该密钥派生的 ID 注册，手机响应由*中继*验证的质询，网关只转发已经加密的帧。网关是一个可自行托管的独立静态二进制文件，设置菜单也可以通过 SSH 将它部署到你自己的服务器上。

## 升级为直连

手机通过网关连接后，双方会在中继会话内协商建立直连的 WebRTC DataChannel（`herdr-dc-v1`）。直连路径会执行自己的端到端握手，并且只有在成功传输一条实际消息后才接管通信，避免尚未完全可用的对等连接导致应用失去连接。十秒后，网关会话会断开。如果直连始终未能建立，或建立后中断，手机会自动重新打开中继会话，无需重新配对。

手机上的 **Settings** 会显示每个中继当前使用的路径：通过网关中继时显示 `gateway <host>`，升级为直连并接管通信后显示 `direct, via <host>`，使用 Cloudflare 隧道、Tailscale Serve 或局域网地址时显示 `relay URL <host>`。

网关也会在 UDP 3478 端口响应地址发现请求。这让使用蜂窝网络的手机无需端口转发或路由器配置，就能连接家中的电脑。网关只回传它已经观察到的源地址，因此没有第三方服务参与。自行托管网关时，必须开放入站 UDP 3478，因为 TLS 反向代理无法转发原始 UDP 流量。

直连路径会在电脑上打开一个 UDP 套接字，而隧道只建立出站连接。仅仅能访问该套接字还不足以与中继通信。ICE 要求提供会话凭据，这些凭据仅通过经过身份验证的加密通道传输；DTLS 证书通过交换的 SDP 中的指纹固定；ICE 代理会丢弃未经请求的数据包。无论使用哪条路径，端到端握手始终是获得控制权限的唯一方式。

## 中继设置

- `HERDR_GATEWAY_URL` — 一个或多个网关基础 URL，以逗号分隔（`wss://gw.example.com,wss://backup.example.com`）。默认留空，继续使用 Cloudflare 隧道路径。中继启动时会探测每个候选网关的健康检查端点，始终只保留一条注册。发生故障后，中继会在本轮选择中排除故障网关，改用下一个健康的网关。配对二维码包含完整列表，因此任一端都可以在无需重新扫码的情况下进行故障切换。手机会在 **Settings** 中对应的中继条目下，按优先级列出所有已保存的候选网关。
- `HERDR_GATEWAY_REGISTRATION_TOKEN` — 自托管网关可选的注册密钥。在网关和中继上设置相同的值。它不会通过网络传输，也不会包含在配对链接中。留空时保持开放注册。
- `HERDR_GATEWAY_SELECTION` — 默认为 `ordered`，按配置顺序选择第一个健康的网关，因此你可以通过自行编排列表来指定优先级。`latency` 会选用延迟最低的健康网关，延迟相差不超过 20 ms 时按配置顺序选择。无需手动设置。只要列表中有多个条目，设置菜单就会询问采用哪种规则。以自有网关为主的列表默认使用 `ordered`，社区列表中的网关可以互换，因此默认使用 `latency`。菜单的状态行会显示当前生效的规则，设置过程也会输出每个候选网关实测的往返时延，供你决定排列顺序。
- `HERDR_WEBRTC_UDP_PORT` — 直连路径使用的固定 UDP 端口。`0`（默认值）表示使用临时端口。
- `HERDR_REACHABILITY_PORT_MAPPING` — 向路由器请求 PCP、NAT-PMP 或 UPnP 端口映射，以提高直连成功率。默认值为 `1`，设为 `0` 时不会与路由器通信。
- `HERDR_TRANSPORT_FORCE_RELAY` — `1` 会禁用直连升级，使所有帧都通过网关传输。

## 故障排查

- **网关始终未注册：** 检查 `HERDR_GATEWAY_URL` 和出站 HTTPS 访问是否正常。`GET /healthz` 会报告 `gateway.registered` 的值。
- **注册被拒绝并返回 `unauthorized`：** 在中继上设置与网关匹配的 `HERDR_GATEWAY_REGISTRATION_TOKEN`。如果网关配置了 `HERDR_GATEWAY_ALLOWED_RELAY_IDS`，请确认其中包含中继的完整 ID。中继会采用指数退避策略重试。修改中继的环境变量后，请重启中继。
