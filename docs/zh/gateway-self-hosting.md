# 运行自己的网关

[中文文档目录](README.md) · [英文原文](../gateway-self-hosting.md)

网关是手机与电脑中继之间的备用连接路径。中继通过 WSS **向外**连接网关，手机**接入**网关，网关在两者之间转发加密帧。双方协商建立 WebRTC 直连后，网关只负责会合和信令。

自行运行网关可以获得专用带宽，并将传输日志保存在你控制的机器上。加密方式保持不变，任何网关都无法读取你的流量。

你需要一台装有 Docker 的小型 VPS，以及一个解析到该服务器的公网主机名。个人实例使用 1 个 vCPU 和 1–2 GB 内存即可。如果网关还要为其他人提供服务，就需要按同时连接的手机数量来配置资源，因为每部手机最多可能有 4 MiB 的数据排队等待转发。

## 从设置菜单部署网关

打开设置菜单，选择 **WebRTC → Deploy or Upgrade Your Own WebRTC
Gateway**。部署向导会询问手机连接时使用的公网主机名和服务器的 SSH 地址（`root@203.0.113.10`），然后执行以下操作：

1. 生成 Compose 部署包，其中包含 `docker-compose.yml`、Caddy TLS 配置、`.env` 和网关源代码。
2. 通过一次经过身份验证的 SSH 连接将部署包复制到服务器。如果你允许，向导也会在服务器上安装 Docker。
3. 运行 `docker compose up -d --build --force-recreate gateway caddy`，让两个容器重新加入当前的 Compose 网络，然后等待服务器上的 `/healthz` 就绪，并等待公网主机名的首张证书签发。
4. 将验证通过的 `wss://` URL 以 `HERDR_GATEWAY_URL` 为变量名写入中继环境。

镜像在服务器上用部署包中的源代码构建。服务器只需安装 Docker，无需 Go 工具链、镜像仓库凭据或 GitHub 访问权限。中继密钥始终保留在你的电脑上。

设置菜单中的 **Phone path** 一行和手机的 Settings（设置）页面都会显示当前网关报告的版本，以及经验证的插件发行版所提供的最新网关版本。设置菜单也会探测已记录的自托管网关，并在 **Own gateway** 一行显示探测结果。如果网关报告的版本较旧，请在电脑上运行 `herdr plugin install 0cv/herdr-mobile-relay`，然后选择 **WebRTC → Deploy or Upgrade Your Own WebRTC Gateway**，接受已记住的主机名、SSH 地址和目录，以复制新的源代码、重新构建镜像并重启网关。在加入版本报告功能之前部署的网关会显示为 `version unknown`，直到重新部署。

部署支持密码验证，只需验证一次，后续操作会复用同一个会话。sudo 必须能够免交互运行，因此请使用 root 或具有免密 sudo 权限的账户。

也可以直接运行向导：

```sh
bash relay/gateway-deploy.sh
```

向导总会先生成部署包。在交互模式下，随后会进行部署。在 SSH 提示处按 Enter 即可接受 `root@<hostname>`。如果没有终端，也没有已记住的服务器，向导会在生成部署包后停止，并打印手动执行 `scp` 和 `docker compose` 的步骤。

向导会记住你的回答，下次针对同一主机运行时会将它们用作默认值。要跳过所有部署提示，请设置 `HERDR_GATEWAY_DEPLOY_HOST`、`HERDR_GATEWAY_DEPLOY_SERVER`、`HERDR_GATEWAY_DEPLOY_REMOTE_DIR`（默认为 `/opt/herdr-gateway`）、`HERDR_GATEWAY_DEPLOY_EMAIL`（ACME 联系邮箱）、`HERDR_GATEWAY_DEPLOY_DIR`（本地部署包目录）以及 `HERDR_GATEWAY_DEPLOY_INSTALL_DOCKER=true`。

自建网关部署完成后，向导会显示中继和手机可用的完整网关列表，按使用优先级排列。默认情况下，你的网关排在首位，社区网关排在末尾作为冷备。你可以编辑列表，保留、添加、重新排序或移除候选网关。要进行无人值守部署，请在 `HERDR_GATEWAY_SUBSCRIPTIONS` 中以逗号分隔的形式指定同样的列表。中继会使用列表中第一个健康的网关，因此只有排在某个社区网关前面的所有网关都不健康时，才会使用该社区网关。

## DNS 和防火墙

添加一条 `A` 记录，将一个公有域名指向服务器。在 Cloudflare 中将其设为
**DNS only**（仅 DNS，灰色云朵）。启用代理后，TLS 会在边缘节点终止，
手机将信任 Cloudflare 的证书，而非网关的证书。只有服务器确实能通过 IPv6
响应时，才添加 `AAAA` 记录。如果域名发布了 `AAAA` 记录，Let's Encrypt
会优先使用 IPv6。因此，即使 IPv4 看起来正常，一条指向不可达地址的 `AAAA`
记录也会导致每次证书申请都失败。部署前请检查记录：

```sh
dig +short gw.example.com
```

开放入站 TCP 80 和 443 端口以及入站 UDP 3478 端口，并允许出站 UDP 流量。

## 网关能看到什么，不能看到什么

网关始终不会持有中继密钥、手机配对凭据或会话密钥。如果启用了注册认证，
网关会持有一个独立的共享注册令牌。该令牌不授予访问加密手机会话的权限。

网关可以看到源地址、连接时间、字节数、帧大小和收发时序，以及两个用于建立连接的值。
第一个是中继注册时使用的 22 字符 `relay_id`，由中继密钥单向派生。第二个是每部手机
需要应答的随机质询。手机以 HMAC 应答，网关没有中继密钥就无法伪造该应答。

网关无法看到帧内容（在手机与中继之间建立并终止的会话所产生的 AES-256-GCM 密文），
也无法看到通过该会话传输的 WebRTC SDP 和 ICE 候选项，以及从这些内容中获得的任何信息，
包括提示词、终端输出、上传内容和推送订阅。

网关不对手机进行认证。它会发出一个随机的 32 字节质询，并将手机的 HMAC 应答转发给中继。
**中继**在加密握手开始前验证该应答，使用的密钥只有中继和已配对的手机才能派生。
恶意网关和窃取了 `relay_id` 的攻击者仍然无法通过中继的验证。下文介绍的可选注册控制
可限制哪些计算机上的中继能够使用你的网关。

日志以 `INFO` 级别记录传输事件，中继 ID 截断为六个字符。帧字节、一次性值（nonce）和证明数据
始终不会写入日志。只有设置了 `HERDR_GATEWAY_STATE`，网关才会持久化配额统计数据，
包括中继 ID、当前 UTC 月份、已转发的总字节数，以及是否已发送警告。除此之外，网关不会持久化其他数据。

## 容量和带宽

并发连接会占用内存和文件描述符。每部已配对的手机占用两个 goroutine 和一个
4 MiB 的出站队列，因此应按手机同时在线的峰值来配置资源。月度配额单独限制中继流量。

规划时，可按每位*使用中继的*活跃用户每月 0.5–1 GB 的出站流量估算。成功建立直连的会话
几乎不消耗网关流量。网关对每个方向的中继载荷各计一次，因此从手机发往中继的字节和
反向回复的字节都会计入配额。如果主机按流量计费，请检查入站流量是否也收费，设置预算告警，
并调低 `HERDR_GATEWAY_MONTHLY_BYTES`，让网关在账单继续增长前拒绝新的网关转发连接。

添加第二个实例是为了降低延迟，而非增加容量。各个候选网关无需共享状态，因为每个中继
都维护自己的有序列表。请勿将独立实例放在同一个使用轮询解析的主机名后面。中继的注册
状态保存在接受该注册的进程中。

## 手动部署

### Docker

```sh
docker build -f Dockerfile.gateway -t herdr-gateway .
docker run -d --name herdr-gateway \
  -p 127.0.0.1:8443:8443 \
  -p 3478:3478/udp \
  -e HERDR_GATEWAY_MONTHLY_BYTES=0 \
  -e HERDR_GATEWAY_LOG_FORMAT=json \
  herdr-gateway
```

镜像为 `gcr.io/distroless/static:nonroot`，仅包含一个静态二进制文件，不含 shell。
要在重启后保留配额统计，请移除 `HERDR_GATEWAY_MONTHLY_BYTES=0`，添加 `-v
/var/lib/herdr-gateway:/state -e HERDR_GATEWAY_STATE=/state/counters.json`，并让
UID 为 65532 的用户（`nonroot`）对该目录拥有写权限。

`3478/udp` 在所有网络接口上开放，因为地址发现使用原始 UDP 流量，TLS 代理无法转发。
将 `HERDR_GATEWAY_STUN_ADDR=` 设为空值即可关闭监听器。该设置适用于自行启动的容器、
直接运行的二进制文件以及生成的 Compose 部署包。要关闭主机上的端口，请删除
`3478:3478/udp` 端口映射。

### 直接运行二进制文件

```sh
go build -trimpath -o /usr/local/bin/herdr-gateway ./cmd/herdr-gateway
```

```ini
# /etc/systemd/system/herdr-gateway.service
[Unit]
Description=Herdr blind WSS gateway
After=network-online.target

[Service]
ExecStart=/usr/local/bin/herdr-gateway
Environment=HERDR_GATEWAY_ADDR=127.0.0.1:8443
Environment=HERDR_GATEWAY_LOG_FORMAT=json
Environment=HERDR_GATEWAY_STATE=/var/lib/herdr-gateway/counters.json
Environment=HERDR_GATEWAY_TRUSTED_PROXY=true
DynamicUser=yes
StateDirectory=herdr-gateway
Restart=on-failure
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes

[Install]
WantedBy=multi-user.target
```

收到 `SIGINT` 或 `SIGTERM` 时，网关会断开中继连接，将计数器写入磁盘，并等待
正在处理的请求完成，最多等待 10 秒。

## TLS 终止

网关使用明文 HTTP，**不负责**终止 TLS。手机需要使用 `wss://`，因此应将网关绑定到回环地址，由反向代理管理证书。

```caddyfile
gw.example.com {
	reverse_proxy 127.0.0.1:8443
}
```

nginx 需要设置 WebSocket 请求头，并留出充足的读取超时时间：

```nginx
server {
    listen 443 ssl http2;
    server_name gw.example.com;

    ssl_certificate     /etc/letsencrypt/live/gw.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/gw.example.com/privkey.pem;

    location / {
        proxy_pass http://127.0.0.1:8443;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_buffering off;
        # The gateway pings relays every 30 s; anything above 120 s is safe.
        proxy_read_timeout 300s;
        proxy_send_timeout 300s;
    }
}
```

仅当网关位于单个受信任的反向代理之后时，才设置 `HERDR_GATEWAY_TRUSTED_PROXY=true`，并阻止客户端直接访问网关的监听地址。所有 `X-Forwarded-For` 请求头字段中最右侧的非空条目是该代理看到的地址，左侧的伪造条目会被忽略。代理必须将客户端地址追加到请求头末尾，或用该地址替换整个请求头。直接对外开放网关时，请保持此设置为 `false`，否则客户端可以伪造请求头，绕过按 IP 实施的限制。请勿对这些路由启用压缩，因为载荷是密文，压缩既无收益，还会泄露长度信息。

## 配置

所有配置都在启动时从环境变量读取，无命令行选项。

| 变量 | 默认值 | 含义 |
| --- | --- | --- |
| `HERDR_GATEWAY_ADDR` | `:8443` | 监听地址。位于代理之后时使用 `127.0.0.1:8443`。 |
| `HERDR_GATEWAY_STUN_ADDR` | `:3478` | 用于地址发现的 UDP 监听地址。必须能够直接访问，代理无法转发此流量。留空即禁用。 |
| `HERDR_GATEWAY_REGISTRATION_TOKEN` | 未设置 | 可选的共享注册密钥，也需在每个中继上设置。HMAC 证明缺失或无效时返回 `unauthorized`。 |
| `HERDR_GATEWAY_ALLOWED_RELAY_IDS` | 未设置 | 允许注册的完整 22 字符中继 ID，以逗号或空白字符分隔。条目无效会导致启动失败，使用其他 ID 注册会收到 `unauthorized`。 |
| `HERDR_GATEWAY_MAX_CLIENTS_PER_RELAY` | `8` | 每个中继允许的并发手机连接数。负值取消上限。拒绝时返回 `too_many_clients`。 |
| `HERDR_GATEWAY_MAX_RELAYS` | `1024` | 此网关可容纳的已注册中继数。负值取消上限。拒绝时返回 `at_capacity`。 |
| `HERDR_GATEWAY_MAX_CLIENTS` | `512` | 所有中继的手机连接总数上限。负值取消上限。拒绝时返回 `at_capacity`。 |
| `HERDR_GATEWAY_CONNECT_RATE_PER_MINUTE` | `30` | 每个客户端 IP 每分钟可发起的手机连接尝试次数。中继注册单独计数，使用相同的上限。负值取消限制。手机连接被拒绝时返回 `rate_limited`，中继注册被拒绝时返回 HTTP 429。 |
| `HERDR_GATEWAY_MONTHLY_BYTES` | `5368709120`（5 GiB） | 每个中继在每个 UTC 自然月内可双向转发的总字节数。`0` 表示无限制。 |
| `HERDR_GATEWAY_QUOTA_WARN_PERCENT` | `80` | 用量达到配额的此百分比时，中继会收到一次提示性警告。负值禁用警告。 |
| `HERDR_GATEWAY_IDLE_TIMEOUT` | `300` | 手机连接在无流量时可保持的秒数，超时即关闭。负值禁用空闲连接清理。中继链路使用 ping/pong 机制。 |
| `HERDR_GATEWAY_STATE` | 未设置 | 保存字节计数器的 JSON 文件。未设置时，计数器仅保存在内存中。 |
| `HERDR_GATEWAY_TRUSTED_PROXY` | `false` | 信任所有 `X-Forwarded-For` 请求头字段中最右侧的非空条目。仅当网关位于你控制的单个受信任代理之后，且监听地址无法直接访问时启用。 |
| `HERDR_GATEWAY_LOG_FORMAT` | `text` | 输出到标准错误流的结构化日志格式，可选 `text` 或 `json`。 |

固定设置包括协议版本 1、10 秒的 hello 消息时限、线路协议规定的每帧密文大小上限、30 秒的中继 ping 间隔（连续两次未收到 pong 就断开中继连接），以及每个 IP 每 10 秒最多一次 `/probe` 请求。

配置状态文件后，网关会在启动时加载它。只要计数器有变化，网关就会在每 30 秒的保存周期到期时以及关闭时，以 `0600` 权限原子重写该文件。文件仅保存配额统计数据。以往月份的条目在加载时会被忽略，下次写入时会被移除。

### 在私有网关对外开放前限制注册

默认开放注册，以支持社区网关和旧版中继。对于私有网关，请生成一个高强度随机密钥（例如使用 `openssl rand -hex 32`），并在网关和各个中继的服务环境中将 `HERDR_GATEWAY_REGISTRATION_TOKEN` 设为同一个值。更改后重启网关和中继。请勿将密钥写入版本控制系统、日志或手机配对链接。中继发送的是一个经过 base64url 编码的 HMAC-SHA256 证明，该证明绑定到中继的完整 ID 和网关新生成的一次性值（nonce），令牌本身从不发送。手机身份验证方式保持不变。

也可以在网关上设置 `HERDR_GATEWAY_ALLOWED_RELAY_IDS`，填入从中继状态中获取的完整中继 ID（不要使用日志中的六字符缩写），以逗号或空白字符分隔。允许列表可在未设置令牌时独立生效。如果两者都设置了，每次注册都必须通过两项检查。中继 ID 是公开信息，因此需要验证注册方是否获得授权时，请使用令牌。收到 `unauthorized` 表示中继的令牌缺失或有误，或者其中继 ID 未获准注册。请修正环境变量并重启。注册失败后会按指数退避策略重试。

对于生成的 Compose 部署包，请编辑服务器上与 `docker-compose.yml` 同目录的
`.env` 文件中的 `HERDR_GATEWAY_REGISTRATION_TOKEN` 和
`HERDR_GATEWAY_ALLOWED_RELAY_IDS`，然后在该目录中运行
`docker compose up -d gateway`，使用这些设置重新创建网关。两项默认均为空（开放注册），
也支持只配置令牌或只配置允许列表。如果允许列表包含空白字符，请加上引号，例如
`HERDR_GATEWAY_ALLOWED_RELAY_IDS="AAAAAAAAAAAAAAAAAAAAAA BBBBBBBBBBBBBBBBBBBBBB"`。
Compose 会显式将这些设置传给网关容器，中继使用的匹配令牌仍需在中继自己的服务环境中配置。
重新部署时，部署向导会保留本地和服务器现有 `.env` 文件中的注册限制和运维调优参数。
生成的网关版本、修订版本、网关镜像标签和 Caddy 镜像会根据新部署包刷新，以便升级后报告当前发布版本。
通过向导重新部署后，请手动恢复自定义的镜像版本锁定设置。全新部署会使用生成的默认值。
如果已有的 `.env` 无法读取或不是普通文件，部署会在重新创建容器之前中止。

### 向其他人开放网关

上述限制大多按中继或 IP 地址计算，对仅供自己使用的网关来说已经足够。
`HERDR_GATEWAY_MAX_RELAYS` 和 `HERDR_GATEWAY_MAX_CLIENTS` 能限制陌生人从多个地址
注册大量自行生成的中继 ID 时可占用的资源。`HERDR_GATEWAY_MAX_CLIENTS` 限制的是内存用量，而非带宽。
每个连接最多可排队积压 4 MiB 的数据，超过后就会因速度过慢而被断开，因此默认值 512
将最坏情况下的内存用量限制在约 2 GiB。请根据可用内存提高此值。

网关有意不设每个 IP 地址的*并发*上限。运营商 NAT 会让数千部互不相关的手机共用一个地址，
设置该上限会拒绝正常用户，却几乎无法阻碍拥有更多地址的攻击者。每个 IP 地址的速率限制仍然有效。

## 地址发现

网关在 UDP `HERDR_GATEWAY_STUN_ADDR` 上响应地址发现请求，使手机和中继能够获知
各自在互联网上呈现的地址，并将其作为 ICE 候选地址提供。监听器会报告它观测到的地址，
也就是 NAT 改写后的数据包源地址。整个过程无需第三方 STUN 服务。

网关的 hello 消息只通告端口。每一端都使用自己已经连接的网关主机构造地址，因此恶意网关
无法将地址发现请求重定向到第三方。响应只发送到请求的源地址，大小最多约为请求的两倍。
网关向每个源地址每 5 秒最多发送 20 个响应数据报，所有源地址合计每秒最多发送 2000 个响应数据报，因此无法利用
该监听器进行反射或放大攻击。

如果任一端阻断 UDP，或两端都位于对称型 NAT 后面，会话将继续通过中继转发。
禁用监听器后，中继仍可使用局域网候选地址以及它已获得的任何 UPnP/NAT-PMP 端口映射，
这些足以满足仅在局域网内部署的需求。

## 配额调优

1. 用量达到月度限额的 `HERDR_GATEWAY_QUOTA_WARN_PERCENT` 时，中继会收到一次提醒，并在其界面中显示。
2. 达到限额时，中继会收到一次 `quota_exceeded` 通知，**新建**手机连接会被拒绝并收到该代码。
   已建立的连接不会在会话中途断开。
3. 计数器在 UTC 时间每月月初重置。

个人或家庭使用时，请设置 `HERDR_GATEWAY_MONTHLY_BYTES=0`。多人使用时，请将每月
出站流量额度除以预计的中继数量。配额对每份转发的有效载荷按其传输方向计入一次，
因此请求及其响应都会计入同一个计数器。对于月流量额度为 1 TB、共有 20 个中继的套餐，
每个中继分配 25 GiB（`26843545600`）就比较宽裕。

如果某个中继频繁达到配额，说明它的直连路径无法建立。恢复运行该中继的计算机的网络可达性
（通过 PCP/NAT-PMP/UPnP、IPv6 或 UDP 端口转发）后，双方会合后即可直连传输会话流量，
无需再经过网关。

## 将中继指向你的网关

```sh
HERDR_GATEWAY_URL=wss://gw.example.com
```

如果网关要求注册令牌，还需在此中继的环境中设置 `HERDR_GATEWAY_REGISTRATION_TOKEN`，其值应与网关上配置的密钥相同。一个中继令牌适用于所有已配置的候选网关，因此所有要求令牌的候选网关都必须使用同一令牌。

请使用不含路径的基础 URL。中继会自动去掉末尾的斜杠并追加路由路径。已配对的手机从二维码载荷中获取同一份列表。更换网关时，中继密钥和所有手机的配对关系都会保留，只有新生成的设置链接会包含更新后的列表。

## 路由

这些路由通过 `HERDR_GATEWAY_ADDR` 提供，通常位于 TLS 代理之后。

| 路由 | 用途 |
| --- | --- |
| `GET /relay` | WebSocket。每台电脑上的中继建立一个支持多路复用的注册连接。 |
| `GET /connect` | WebSocket。承载单台手机的连接。 |
| `GET /healthz` | 检查服务是否在线，并提供粗略的负载信息。 |
| `POST /probe` | 向调用方自身的地址回发一个 UDP 数据报，让中继测试能否收到入站 UDP 流量。 |

地址发现服务在 `HERDR_GATEWAY_STUN_ADDR` 上单独监听 UDP，必须直接在宿主机上开放该 UDP 端口。

两个 WebSocket 路由都先交换 JSON 格式的问候消息，之后传输二进制帧。如果网关在协议升级后拒绝请求，会先发送 `{"type":"error","code":...}`，然后关闭连接，并将同一个错误码用作关闭原因。网关关闭期间或中继注册触发限流时，网关会在协议升级前分别返回 HTTP 503 和 429。

`/healthz` 无需身份验证，也不会暴露中继 ID、地址或字节计数，因此可以公开访问。

```json
{"ok":true,"relays":3,"clients":4,"uptime_seconds":86412,"protocol":1,"version":"0.17.0","revision":"abc123","stun_port":3478}
```

`relays` 统计当前有效的注册数，`clients` 统计与这些中继配对的手机连接总数。地址发现功能关闭时，`stun_port` 为 `0`。`protocol` 表示通信协议的兼容级别，`version` 和 `revision` 标识已部署的构建版本。只有返回 `200` 且响应包含 `ok: true` 才表示服务在线。连接失败也表示服务不可用。

## 为他人运维网关

**关注 `clients`。** 它统计通过中继路径连接的手机数。即使有很多活跃用户，这个数字通常也接近零，因为直连路径建立后，会话会在几秒内离开网关。如果计数上升后持续处于高位，应检查这批用户的直连路径是否建立失败或已被禁用。仅凭这个计数无法判断网关是否繁忙。

```sh
watch -n30 'curl -sS https://gw.example.com/healthz'
```

**将 `HERDR_GATEWAY_STATE` 指向持久化磁盘上的状态文件。** 丢失该文件会重置当月的配额用量统计，现有会话仍会继续运行。

**保持 80 端口可访问。** Caddy 会自动续期证书。如果 ACME 所需的端口关闭，导致续期受阻，就应触发告警。

**通过重新部署来升级。** 打开设置菜单并选择 **WebRTC → Deploy or Upgrade Your Own WebRTC Gateway**，或运行 `bash relay/gateway-deploy.sh`。系统会根据上次保存的选项使用同一台主机和同一个目录。当前插件会复制随附的源代码、重新构建镜像，并在现有 Compose 网络上重新创建两个容器。中继会自动重连，因此升级只会让连接在几秒内承受中继延迟，所有智能体会话都会保留。
