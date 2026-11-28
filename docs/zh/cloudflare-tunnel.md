# 配置稳定的 Cloudflare 隧道

[中文文档目录](README.md) · [英文原文](../cloudflare-tunnel.md)

通过专用 Cloudflare Tunnel 为一台电脑分配永久主机名，并让中继作为后台服务运行。只有在希望关闭窗格后仍能访问中继时，才需要阅读本页。

## 何时需要本页

快速入门中的临时隧道需要保持窗格打开，并且每次启动都会获得新的主机名。稳定配置会在你控制的域名下创建专用隧道，安装用户级服务，并在重启后继续使用同一个主机名。你需要一个已添加域名的 Cloudflare 账户。

## 运行向导

将域名添加到 Cloudflare，然后运行：

```bash
herdr plugin action invoke install-service --plugin herdr-mobile-relay.events
```

向导结束时会显示私密的手机配对二维码。每台电脑运行一次，为每台电脑使用不同的主机名，然后将所有二维码都添加到同一个手机应用中。

`#setup=...` 之前的网址是手机应用的源。所有电脑都必须使用完全相同的源，因为已安装应用的身份和中继存储都按源隔离。中继自身的 `wss://` 主机名仍保留在私密的 URL 片段中。在新电脑上，向导会检查 `https://herdr.<authorized-zone>` 是否已有 Herdr 应用，找到后就会使用它。在设置菜单中，选择 **Cloudflare → Choose Phone App and Show QR**（选择手机应用并显示二维码）来保留或更改此源。仅在负责发布应用更新的那台电脑上使用 **Cloudflare → Configure App Deployment**（配置应用部署）。以这台电脑配置的部署源为准，即使由中继托管的旧版应用在后台重新连接，也无法替换该源。
显示当前源时，选项 **1** 会保留它，选项 **2** 会主动切换到此中继的主机名，选项 **3** 则会选择另一个应用。

每次通过 `cloudflared` 登录只能授权一个 DNS 区域。向导会从 `~/.cloudflared/cert.pem` 读取并预选该域名。要使用 Cloudflare 的账户和区域选择器替换当前授权，请选择 **Sign in to Cloudflare for another domain**（登录 Cloudflare 以授权另一个域名）。如果无法确定证书对应的区域，仍可手动输入域名。

如果能读取已授权的区域，向导会在创建隧道之前拒绝该区域之外的主机名。无论能否读取区域，向导随后都会将 `cloudflared` 报告的 CNAME 与请求的主机名逐字比对，因为 CLI 可能会悄悄追加旧区域的域名，却仍报告执行成功。如果先前的一次运行遇到了这个问题，向导会指出需要删除的错误记录，并在正确的区域获得授权后继续使用同一条隧道。

如果 `CLOUDFLARED_CONFIG` 或 `~/.cloudflared/config-herdr-mobile-relay.yml` 已存在，向导会先显示该配置中的隧道、主机名和公共 DNS 状态，再询问是否复用。向导不会在无人值守时自动采用现有配置。要在自动化流程中明确允许复用，请设置 `HERDR_STABLE_REUSE_CONFIG=1`。

## 常用操作

```bash
herdr plugin action invoke setup-link --plugin herdr-mobile-relay.events
herdr plugin action invoke change-hostname --plugin herdr-mobile-relay.events
herdr plugin action invoke status --plugin herdr-mobile-relay.events
herdr plugin action invoke configure-app-deploy --plugin herdr-mobile-relay.events
herdr plugin action invoke stable-teardown --plugin herdr-mobile-relay.events
herdr plugin action invoke uninstall --plugin herdr-mobile-relay.events
```

`setup-link` 会重新显示私密的手机配对二维码和设置链接。`status` 会报告当前状态。`configure-app-deploy` 会将此稳定中继设为单独托管在 Cloudflare Pages 上的应用的部署所有者。详见 [docs/updates.md](updates.md)。

`change-hostname` 会将新名称（例如另一个域名下的主机名）路由到同一条隧道，并重写入口规则，从而将中继迁移到新名称。隧道、隧道凭据和中继令牌都会保留，因此手机只需使用新链接。在 Cloudflare 中删除旧记录之前，该记录仍会响应请求。

隧道的源站证书只覆盖一个区域。`cloudflared` 会把该区域之外的主机名变成该区域下的子域名。例如，请求 `relay.new.example` 时，实际得到的是 `relay.new.example.old.example`。稳定隧道的配置流程和 `change-hostname` 都会在能够确定已授权区域时读取它，在创建错误路由前拒绝该主机名，并提供登录以授权正确区域的选项。旧证书会作为备份保留，因为之前区域中的路由可能仍需要它。如果迁移后的主机名始终未能通过公共健康检查，系统会恢复之前的本地配置。

## 拆除

如果卸载时还需要移除相关的 Cloudflare 资源，请先运行 `stable-teardown`。明确输入 `teardown` 确认后，该命令会移除经验证的 Herdr 稳定模式状态中记录的服务、隧道、配置、凭据以及匹配的本地配置指针。历史遗留的 `created_by_wizard` 标记不作为此操作的授权依据。先前从现有配置接管的中继仍是当前配置的中继，因此也会被移除。状态归属标记、服务环境匹配检查以及 Herdr 隧道名称的命名空间可保护无关资源。

`cloudflared` 无法可靠地删除 DNS 路由。如果记录仍然存在，拆除命令会保留诊断状态，并明确指出需要在 Cloudflare 控制台中删除的记录。删除该记录后，再次运行拆除命令以完成操作。如果需要保留隧道并为其更名，请使用 `change-hostname`。

完整卸载会移除服务、发布版本、中继状态、推送凭据和缓存。如果能连接到 Herdr，还会移除插件注册。如果无法连接，则会输出供手动执行的命令。

<a id="relay-logging"></a>

## 中继日志

中继默认使用 `info` 日志级别，因此常规清单诊断的 `debug` 日志不会显示。要诊断服务，请在生成的运行时环境文件中设置 `HERDR_RELAY_LOG_LEVEL=debug`，诊断结束后恢复为 `info`。该文件由 `HERDR_RELAY_ENV` 指定，通常由安装程序管理。在终端中导出变量不会影响已经运行的服务。使用 `ExecStart=... serve` 的自定义服务单元必须通过自身的 `Environment=` 或 `EnvironmentFile=` 设置该变量，因为它不经过插件包装程序。对于已安装的服务单元，修改文件后请运行 `systemctl --user restart <your-unit>` 重启服务。

已安装的服务单元通常名为 `herdr-mobile-relay.service`。请将下列命令中的单元名替换为你自己的名称，例如 `herdr-mobile-relay-ts.service`。

```bash
journalctl --user -u <your-unit> -p warning --since '1 hour ago' --no-pager
journalctl --user -u <your-unit> -f
journalctl --user -u <your-unit> -o json --since '5 minutes ago' --no-pager
```

在 Linux 上，如果服务单元保留默认的 `SyslogLevelPrefix=yes`，写入 journal 的中继标准错误日志会自动带上优先级前缀。终端日志、文件日志和 macOS 上的日志仍不带前缀。JSON 只控制输出格式，不影响日志详细程度或 journal 优先级。前缀用于设置 journal 优先级。slog 属性仍保留在 `MESSAGE` 中，不会成为独立的 journal 字段。`-p warning` 会筛选 `journalctl` 显示的记录，日志级别则决定哪些记录会被输出和存储。`info` 仍包含警告，因此这一设置不会减少反复出现的服务中断警告。

清单轮询会立即进行首次尝试，随后按配置的正常间隔运行。事件流正常时，则按 15 秒的间隔进行状态校准。如果 `agent.list` 或 `workspace.list` 失败，自动重试会从正常运行时的间隔开始指数退避。每次尝试失败后，下一次重试的等待时间都会翻倍，最长为 60 秒。例如，正常间隔为 2 秒时，等待时间依次为 4、8、16、32 秒，随后为 60 秒。两项必需的数据拉取均成功后，退避状态会重置，轮询恢复正常间隔。每次失败的尝试仍会记为 WARN 日志，变化仅在于尝试的时间。可选的标签页或窗格回退操作失败，以及提交过时的拓扑，都不计为上游服务中断导致的失败。

即使处于退避期间，`Wake()` 仍会请求立即刷新，并合并重叠的请求。因此，在手机上手动刷新、中继操作成功、拓扑变化或 UDP 重新同步，都可能在下一次自动重试之前触发一次尝试。这是预期行为。已连接的手机也会每隔 120 秒请求一次刷新，因此在服务中断期间，多部手机的自动唤醒请求可能交错发生。唤醒请求没有统一的频率限制。Herdr 事件流的重连循环独立运行，行为保持不变，因此在服务中断期间，有关事件流不可用或连接断开的警告仍可能按原有频率出现。

## 故障排查

- **没有设置菜单：**调用 `setup` 操作：
  `herdr plugin action invoke setup --plugin herdr-mobile-relay.events`。
- **稳定版设置中途停止：**保留当前设置状态，并原样重新运行输出的命令。
- **需要稳定版二维码：**调用 `setup-link` 操作。
- **主机名被追加了错误的 DNS 区域：**删除向导指出的多余记录，为正确的区域授权，然后重新运行设置。

[QUICKSTART.md](QUICKSTART.md) 介绍了首次设置时也可能遇到的故障。

扫描二维码会导入中继 URL、标签和中继密钥，因此请对二维码和设置链接保密。
