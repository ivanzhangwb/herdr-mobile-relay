# @HOST@ 上的 Herdr 网关

[中文文档目录](README.md) · [英文原文](../../relay/gateway-bundle/README.md)

这是网关部署包说明模板的中文版。`relay/gateway-deploy.sh` 生成实际部署包时，会把下文的占位符替换为你的主机名、部署目录等值。执行命令时请使用部署包中的实际值。

部署包含两个容器：Herdr 网关监听回环地址，Caddy 在网关前端终止 TLS。网关只在手机和中继之间转发加密帧，不保存密钥，也无法读取帧的内容。

@EMAIL_NOTE@

## 开始之前

- 一台安装了 Docker 和 Compose 插件的 VPS。1 个 vCPU 和 1–2 GB 内存就足够了。有关配置规格和供应商的说明，请参阅仓库中的 `docs/gateway-self-hosting.md`。
- 为 **@HOST@** 添加指向该 VPS 的 DNS `A` 记录。如果有 IPv6，也请添加 `AAAA` 记录。
- 在防火墙中开放入站 **TCP 80 和 443** 及入站 **UDP 3478**，并允许**出站 UDP**。80 端口用于 ACME 验证，443 端口承载手机的全部操作流量，UDP 3478 用于响应地址发现请求，`POST /probe` 则发送出站 UDP 数据包，让中继测试自身的可达性。

即使没有对等端直接拨号连接 UDP 3478，也值得开放这个端口。两个位于 NAT 后的对等端都不知道自己在互联网上呈现的地址，因此都无法告诉对方该往哪里发包。双方各自向网关查询，网关返回它观测到的地址，随后双方就可以直接连接，省去经由这台服务器转发的开销。该端口直接发布在宿主机上，因为原始 UDP 流量无法通过 Caddy 的 TLS 代理。

## 启动网关

设置菜单中的 **WebRTC → Deploy or Upgrade Your Own WebRTC Gateway** 会通过 SSH 将此目录复制到服务器，启动部署并验证是否正常运行。也可以手动执行相同的步骤：

```sh
# 1. from this computer
scp -r @BUNDLE@ root@@HOST@:/opt/herdr-gateway

# 2. on the server
cd /opt/herdr-gateway
docker compose up -d --build --force-recreate gateway caddy
```

首次运行 `up` 时，会使用部署包中的 `gateway-source/` 目录构建网关镜像。在小型服务器上，这通常需要一两分钟。构建过程无需从 GitHub 获取内容，服务器也无需安装 Go 工具链。

如果服务器使用 `ufw`：

```sh
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 3478/udp
```

## 验证网关是否正常

```sh
curl @HTTPS@/healthz
```

预期返回以 `{"ok":true` 开头的 JSON。DNS 解析生效且证书签发后，这条命令才能成功。在服务器本机运行 `curl
http://127.0.0.1:8443/healthz` 会立即收到响应，即使 TLS 尚未就绪，也能确认网关正在运行。

查看日志：

```sh
docker compose logs -f --tail=50
```

## 让中继使用此网关

在运行中继的计算机上，打开插件菜单，选择 **WebRTC → Deploy or Upgrade Your Own WebRTC Gateway → I already run a gateway**，然后输入：

```
@HOST@
```

配置界面会先检查 `/healthz`，通过后才保存设置，并将 `HERDR_GATEWAY_URL=@WSS@` 写入中继的环境。手动设置该变量也有同样的效果。无需重新配对。切换网关后，中继密钥保持不变，手机会从下一个二维码或设置链接中获取新的基础地址。

## 日常维护

- **调整限额**：编辑 `.env`，然后运行 `docker compose up -d`。
- **更新网关**：运行 `docker compose build --pull gateway && docker compose
  up -d`。
- **使用向导重新部署**：现有的本地和服务器 `.env` 文件中的注册控制设置和运维人员可调参数会保留。自动生成的网关版本、修订版本、网关镜像标签和 Caddy 镜像会按新的部署包更新。如果要继续固定使用自定义镜像版本，请在向导完成重新部署后重新应用相应设置。
- **配额**：转发字节计数保存在 `gateway-state` 卷中，重启后仍会保留。证书保存在 `caddy-data` 卷中，请保留该卷，以便续签时沿用已有数据。
- **扩展到更多区域**：各网关之间不共享状态。使用独立主机名的第二套部署完全独立，每个中继都可以指向离自己最近的网关。
