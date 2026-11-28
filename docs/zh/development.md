# 本地开发

[中文文档目录](README.md) · [英文原文](../development.md)

本文介绍如何从检出的代码构建、运行和测试本项目，以及如何解决过程中遇到的本地运行问题。如果你要修改中继，请阅读本文。

## 从检出的代码运行

```bash
git clone https://github.com/0cv/herdr-mobile-relay.git
cd herdr-mobile-relay
make dev-tunnel
```

`make dev-tunnel` 会构建当前的 Go 源代码，交互式地选择 Tailscale Serve（如果可用）或临时 Cloudflare 隧道，然后构建前端。设置 `HERDR_DEV_TRANSPORT=tailscale` 或 `cloudflare` 可以跳过提示（没有终端时必须设置）。Tailscale 在 9443 端口提供 HTTPS 服务，将请求代理到本地主机 18375 端口上的开发中继。插件默认使用 UDP 端口 18376。如果 Serve 端口冲突，命令会拒绝启动。按 Ctrl-C 时，命令会尝试仅移除此开发映射。设置 `HERDR_DEV_CONFIG_DIR` 可以将隔离的状态数据从 `relay/.dev/` 改存到其他位置。开发运行始终独立于已安装的生产中继及其 8375 端口。有关 Tailscale 的前置条件，请参阅 [transports.md](transports.md#tailscale-serve)。

如果存在 Pi 智能体目录，命令会在该目录中安装或更新实时命令集成，非交互式运行时也一样。这项操作只修改共享的 Pi 配置，隔离的中继状态保持不变。隧道停止后，集成仍会保留。隧道启动后，在受影响的 Pi 窗格中运行 `/reload`。设置 `HERDR_DEV_PI_COMMANDS_INSTALL=0` 可以跳过配置修改。其他 Pi 配置需要通过 `relay/setup.sh --pi-install` 分别安装此集成。

## 常用目标

```bash
make check             # all backend, frontend, browser, and release checks
make backend-check     # format, vet, tests, race detector, shell checks
make web-release       # replace committed web/ with a verified frontend build
make web-release-check # compare and browser-test the shipped web/ bundle
make relay-plugin      # link this checkout as a Herdr plugin
make stable-setup      # run the stable tunnel wizard with the installed relay
```

## 预览演示

先构建前端，然后生成静态演示，并通过独立的环回源提供访问。

```bash
bun run --cwd frontend build
demo_dir="$(mktemp -d)/site"
node frontend/scripts/demo-site.mjs frontend/dist "$demo_dir"
PORT=4174 node frontend/scripts/browser-server.mjs "$demo_dir"
```

打开 `http://127.0.0.1:4174/`。演示使用真实的手机界面，连接在浏览器中运行的示例中继。Terminal 和 Conversation 中的回复和回答，以及智能体的启动操作，均由脚本预设。你输入的内容只保留在浏览器中，重新加载页面会重置演示场景。演示中无法使用配对、附件、通知、Read Aloud 朗读播放和更新功能。示例二维码只包含 `Herdr demo`。

演示应使用独立于手机应用的源。演示无需实时中继，也不注册 Service Worker。`make web-deploy` 只发布手机应用。

### 部署演示

`make demo-deploy` 会构建前端，在临时目录中生成演示，并将其发布到独立的 Cloudflare Pages 项目 `herdr-0cv-demo`（`https://demo.herdr-mobile.dev`）的 `main` 分支。该命令使用 `Makefile` 中通过 `WRANGLER_VERSION` 固定的 Wrangler 版本，并且仅发布生成的演示，不发布 `web/`。如需部署到其他演示项目，请使用 `make demo-deploy DEMO_PROJECT=your-demo-project`。

### 重新生成演示截图

使用[工具链](#toolchains)中指定的 Bun 和 Node.js 安装前端依赖（`bun install --frozen-lockfile --cwd frontend`）。启动支持 `linux/amd64` 的 Docker（ARM 主机上使用模拟），并在运行目标前缓存下文所列渲染镜像的对应平台版本。该目标不会拉取镜像，也无需在宿主机上运行浏览器或中继。

```bash
make demo-screenshots
```

该目标会重新构建前端，并在 `mcr.microsoft.com/playwright:v1.63.0-noble` 容器内通过环回地址提供生成的演示。镜像使用 `frontend/package.json` 中固定的 Playwright 版本。`linux/amd64` 容器提供 Chromium 及其系统字体，且无法访问外部网络。每张截图都在全新的手机浏览器上下文中拍摄，视口为 390 × 844，设备缩放比例为 2，时钟固定，区域设置为 `en-US`，时区为 UTC，并使用 Nord 主题。示例活动的日期相对于页面加载时间计算，固定截图时钟可确保每次运行的日期一致。截图脚本会操作应用控件，并确认预期内容完整出现在画面中，且包括 Herdr Nerd Symbols 在内的字体均已加载。脚本还会检查二维码 JPEG 中是否有深色定位标记和浅色留白。

十张 JPEG 必须全部在临时输出目录中通过场景检查和 780 × 1688 尺寸检查，之后才会替换 `frontend/test-results/demo/` 中的截图及 `images/` 中的对应文件。如果缺少任何场景或字体，两组文件都会保留原样。要验证结果能否复现，请运行两次，并以首次截图的哈希值为基准校验两组文件。

```bash
shots=(home.jpeg terminal.jpeg agent_plan.jpeg conversations.jpeg git-history.jpeg
       devices.jpeg devices-invite.jpeg devices-qr.jpeg speech.jpeg notifications.jpg)
hashes="$(mktemp)"
make demo-screenshots &&
  (cd frontend/test-results/demo && shasum -a 256 "${shots[@]}") > "$hashes" &&
  (cd images && shasum -a 256 -c "$hashes") &&
  make demo-screenshots &&
  (cd frontend/test-results/demo && shasum -a 256 -c "$hashes") &&
  (cd images && shasum -a 256 -c "$hashes")
```

## 启动时限

智能体启动在后端有 40 秒的时间预算，之后最多再用 12 秒传递初始提示词。手机会让启动请求保持待处理状态 60 秒，为最终响应预留 8 秒。启动成功或收到初始提示词传递警告时，原始请求都会结束。具有相同请求 ID 的重复请求会返回该结果。

## 配置档案归属与安装恢复

Clear 会使用智能体的启动配置档案启动替代实例。如果配置档案与终端、窗格、标签页和工作区的标识之间存在已验证的关联，则优先使用该档案。否则，使用与智能体报告的名称（含别名）匹配的配置档案。替代实例会运行该档案中的命令，因此原始命令行中的选项不会保留。如果没有匹配的配置档案，请求会被拒绝，且不会做出任何更改。

发现原生会话或切换到新的原生会话都不会建立归属关系。已验证的记录保存在中继运行时目录下的私有文件 `profile-ownership.json` 中。重启后，只有在中继接受的清单确认目标相同之后，才能使用这些记录。待处理的启动请求、观测信息不完整的情况以及已移除的配置档案均不视为已验证。确认目标消失或终端已被替换后，关联即失效。只读访问和显式请求的停止操作无需配置档案。

归属记录存储损坏时，已验证的关联会被禁用，因此 Clear 会使用智能体报告的名称。请保留该存储文件以供检查，并在中继停止期间恢复可信的备份。如果没有备份，操作人员可以显式归档损坏的文件，然后使用空存储重启。此后，只有新的、经过验证的启动才能重新建立归属关系。请勿将记录复制到替代终端，也不要通过编辑将待处理的启动改为已验证状态。

原生安装程序会在更改服务前暂存服务定义，并保留原有文件、激活状态以及可获取的就绪检查标识。停用旧定义之前，安装程序要求本地 `/readyz` 提供标识和清单。对于命名隧道，还要求公开端点通过就绪检查。公开端点暂时未通过就绪检查会导致本次安装失败，但不会使网络健康状态成为运行时的长期要求。网关模式无需 Cloudflare URL。

如果无法确认回滚成功，回滚使用的私有恢复目录会保留在 `$XDG_STATE_HOME/herdr-mobile-relay/recovery` 下（默认位置为 `~/.local/state/herdr-mobile-relay/recovery`）。`state` 文件记录原始路径和激活设置。若原有服务定义和环境文件存在，则分别保存在 `0` 和 `1` 中。`previous-ready.json` 文件如存在，则记录先前已验证的运行时标识。再次尝试安装前，请检查原生服务管理器和这些文件。恢复目录仍然存在，表示恢复结果尚未确认，不能据此认定服务运行正常。

常规子进程不会收到发布凭据，这些进程包括配置档案探测程序、会话读取程序、Git、剪贴板工具和语音工具。只有更新程序会被显式传入私有凭据文件的路径。插件钩子仅将原始下载凭据传给其安装程序，并在处理令牌前关闭跟踪。调整凭据传递范围时，请保留无关的 PATH、代理和智能体配置变量。

## 测试候选版本

候选版本以预发布版本的形式发布。普通中继的更新检查只会查找最新的稳定版本，因此不会安装候选版本。要运行候选版本，请执行以下命令。

```bash
herdr plugin install 0cv/herdr-mobile-relay --ref dev
```

再次运行此命令即可切换到更新的候选版本。

## 参与贡献

所有改动都合入 `dev`。请从 `dev` 创建分支，先确保 `make check` 通过，再向
`dev` 提交拉取请求。`main` 只在发布时接收来自 `dev` 的合并。以其他任何分支为来源、
以 `main` 为目标的拉取请求都无法通过检查。完整的分支和发布流程见 `AGENTS.md`。

议题和拉取请求如果连续 23 天没有活动，就会被标记为过期。此后 7 天内如果无人评论、
推送提交或更新，它们就会被关闭（`.github/workflows/stale.yml`）。添加 `keep-open`
标签可豁免此规则。

<a id="toolchains"></a>

## 工具链

后端开发使用 Go 1.27.3，前端开发使用 Node.js 26.13.0 和 Bun 1.4.4（先运行
`bun install --cwd frontend`，再运行上面的 `make` 目标）。Bun 负责安装依赖包并运行
仓库自带的脚本。Vite、ESLint、Vitest 和 Playwright 在 Node 上运行，因为只要
`PATH` 中有 Node，`bun run` 就会按这些工具的 `#!/usr/bin/env node` 行调用 Node
（如果没有 Node，则回退到 Bun）。CI 原生安装两种浏览器（`bun x playwright install
--with-deps chromium webkit`）。Fedora 不支持 `install-deps`，原生 WebKit 也会崩溃，
因此 `make frontend-browser` 通过 podman 在 Playwright 的官方容器中运行 WebKit
（Chromium 仍在宿主机上原生运行。根据 passportxyz/passport 的
fedora-install-playwright-deps.sh，其 dnf 依赖为 nspr nss dbus-libs atk
at-spi2-atk cups-libs at-spi2-core libXcomposite libXdamage libXext libXfixes
libXrandr mesa-libgbm cairo pango alsa-lib）。`make backend-check` 中针对 Pi 桥接
子进程的回归测试也要求 PATH 中有 Node.js 22 或更高版本。该测试利用 Node 对未处理的
Promise 拒绝的严格处理机制，验证格式错误的元数据请求无法终止智能体运行时。
此检查无需额外的 npm 依赖。

发布托管 Web 应用时（`make web-deploy`、`make web-preview`），命令会调用
`npx wrangler`，因此执行发布的计算机需要 Node.js 22 或更高版本。CI 和中继的
部署操作均在 Node.js 26 上测试。随后，`make web-deploy` 会针对 `WEB_ORIGIN`
运行公开构建产物验证程序（默认使用 Pages 域名，使用自定义域名时可覆盖该值）。
使用打包版本的用户无需安装任何工具链。

### Fedora 上的 WebKit 测试

请勿安装 Ubuntu 专用的 `libicu74` 或 `libjpeg-turbo8` 软件包，也不要用符号链接
将 Fedora 库映射到这些包的 ABI 名称。版本匹配的 Playwright 官方容器会提供
WebKit 及其依赖。只需安装一次 Podman（`sudo dnf install podman`）。首次运行时
会下载镜像，后续运行和重启后仍可使用缓存。升级 Playwright 版本时会下载与之匹配的新镜像。

两个浏览器测试命令共用 `frontend/scripts/run-browser-tests.sh` 包装脚本，并在
Fedora 上自动选择容器：

```bash
make frontend-browser                    # Chromium and WebKit UI journeys
make frontend-browser-attention-release  # Chromium and WebKit relay/attention tests
# Focus only on the previously blocked engine:
HERDR_WEB_ROOT=../web bun run --cwd frontend test:browser:attention --project=webkit-attention
```

注意力测试套件在宿主机上运行 Bun、Go 和隔离的中继测试环境。容器内只运行 WebKit
浏览器，Playwright 会将其回环流量转发到宿主机上的测试 HTTP 服务器和中继 WebSocket
服务器。浏览器控制端口仅在 `127.0.0.1` 上发布，端口号自动分配。包装脚本退出时会
移除容器并保留缓存的镜像。测试输出和失败跟踪记录保留在宿主机上。

界面操作流程测试套件在宿主机上运行 Chromium，并在容器中运行整个 WebKit 测试项目，
因为其中一些测试会直接启动 WebKit（`HERDR_WEBKIT_WORKERS` 用于设置容器中的工作进程
数，默认为 2）。容器无法加载宿主机的 Vite 原生绑定，因此包装脚本会先在宿主机上构建
演示站点，容器仅负责提供生成的文件。

操作流程测试位于 `frontend/tests/browser`，每个流程各占一个文件，使用
`frontend/tests/support/journey-relay.ts` 中的模拟中继。

Ubuntu CI 继续使用原生浏览器。明确需要在容器中运行 WebKit 的宿主机可以通过
`HERDR_WEBKIT_CONTAINER=1` 选择 Docker。直接调用 `playwright test` 会绕过
包装脚本，请使用 Make 目标或软件包脚本。

仅供测试使用的 `cmd/fake-herdr` 二进制程序为黑盒测试提供确定性的 Herdr CLI 行为、
Herdr 套接字 API（`fake-herdr socket-server`）、响应同步屏障和进程控制跟踪记录。

已安装 PWA 的设备 CI 见 `docs/mobile-device-ci.md`。仅在宿主机上运行的检查无法
替代在真实 Android 或 iOS 主屏幕环境中运行的测试。iOS 测试需要 macOS 和 Xcode，
且每项破坏性设备操作都要求有标记，表明对应的一次性模拟器归本次运行所有。

## Grok 历史记录测试夹具

Grok 测试夹具构建器和回归测试场景使用合成内容。
`internal/conversation/testdata/grok/rewind_updates.jsonl` 原样保留自
PR #49 的提交 `414a5c5306cf2d0f1bd4285ac46cec96266f390e`。该提交注明，这份夹具来自一份精简后的 CLI 1.0.41 捕获记录（ONE/TWO/THREE、回退、FOUR）。
此处无法取得原始捕获记录。保留该来源说明并不表示已通过独立的实时测试核实其来源，也不代表它与当前 CLI 兼容。

适配期间，以只读方式检查已安装的 Grok 可执行文件中的字符串，发现了 `SessionUpdate::ImageCompressed`、`rewind_marker`、`target_prompt_index`、`SearchReplaceOutput`、`SearchReplaceEditsApplied` 和 `tool_output_for_prompt`。
这些字符串印证了协议名称，但无法确定完整的序列化或回放规则。
保留的测试夹具提供常规的 `session/update` 消息，以及扩展方法 `_x.ai/session/update` 的完成和回退记录。合成的钩子和压缩记录使用同一组扩展方法。压缩记录出现在用户的图像和文本数据块之前，不会插在这些数据块之间。编辑测试夹具覆盖的是 `SearchReplace.EditsApplied.tool_output_for_prompt`，不涉及原始文件内容。

确定性测试套件不会启动 Grok，也不会访问现有会话。
运行 `go test ./internal/conversation -run Grok -count=1 -v` 可在本地测试回放、隔离、分页和完整文件解析场景。实时测试需要显式启用。

`TestGrokCLIIntegration` 于 2026-11-03 使用已安装的 CLI 1.0.70 通过，证实了此前在一次性会话中对交互和编辑的观察结果。该测试创建全新会话、临时工作目录和隔离的可变状态，使用所有者授权的原生登录（包括正常的令牌刷新），不会复制凭据或恢复现有会话。它验证生产代码能否查找并解析生成的 `updates.jsonl`，并验证一次用户与助手的交互、对一次性文件的精确编辑，以及对实际 `SearchReplace.EditsApplied.tool_output_for_prompt` 结果的映射。观察到的消息方法分为两组。用户和助手的数据块以及工具调用和更新使用 `session/update`，完成记录使用 `_x.ai/session/update`。图像与压缩、钩子、回退和插话行为均未经过实时验证。相关测试夹具和源码的覆盖情况不能视为在当前 CLI 上进行过实验。

获得使用原生身份验证的授权后，可运行
`HERDR_GROK_INTEGRATION=1 go test ./internal/conversation -run '^TestGrokCLIIntegration$' -count=1 -v -timeout 5m`
复现该测试。
启用后，如果 CLI 缺少所需功能、交互失败或缺少预期记录，测试会失败，不会跳过。这项实时检查不能替代完整的 Go 和前端质量检查，也不能替代对累积变更的独立审查。

## Herdr 兼容性检查

中继支持的最低 Herdr 客户端版本为 0.7.5。要使用完整的 JSON 清单和工作区管理功能，建议使用客户端 0.9.0。
已安装的客户端版本只是判断依据之一。启动时和刷新循环中，中继会探测正在运行的服务器，记录服务器版本、协议、端点代次以及各项功能的支持证据。端点代次保持稳定，并不意味着所有可选操作都受支持。

常规的智能体、窗格、工作区和标签页清单通过 JSON 操作获取。
手机终端通过 `pane.read` 读取窗格快照，必要时回退到 CLI。它不会通过 Herdr 独立的二进制直连终端传输机制连接窗格。
未探测或未公布的可选功能不视为兼容性故障。
“Settings”（设置）仅在功能不受支持或检查未成功时发出警告。`not_checked` 或 `not_advertised` 状态不会触发警告。启动和重新连接后，系统使用显式传入的空窗格 ID 检查终端读取支持。Herdr 返回 `pane_not_found` 拒绝该请求，由此确认该方法可用，同时无需读取、滚动或调整任何正在使用的窗格。重新连接后仍待完成的检查会标记为复查，不会标记为失败。事件客户端先订阅，再获取快照。重新连接时会刷新快照，不会逐条重放断线期间错过的所有通知。

按组关闭工作区时，系统会针对当前属于该工作区的成员执行一次明确的关闭操作。该操作会关闭窗格，但绝不会移除 Git 检出目录或分支。移除工作树仍是一项独立的破坏性操作。检出目录有未提交的更改时，该操作有自己的确认步骤。

协调器测试使用进程内的 `fakeBackend`（`internal/coordinator/backend_fake_test.go`），它会记录调用并执行各方法对应的钩子。需要通过 Herdr 套接字协议通信的轮询器和事件流测试使用 `startSocketFixture`（`internal/coordinator/socket_fixture_test.go`）。黑盒测试继续使用 `cmd/fake-herdr` 二进制文件。检查这些代码路径时，请勿运行生产环境中的 Herdr 命令或修改生产状态。

## 核心后端

`HERDR_RELAY_BACKEND=hc` 将后端从默认的 `herdr` 切换为 herdr-core。`HC_SOCKET_PATH` 可覆盖其会话套接字路径。有关默认设置和手动运行第二个实例的方法，请参阅 [herdr-core](herdr-core.md)。

## 隔离的核心集成测试

确保 `hc` 在 PATH 中，然后运行 `HERDR_RELAY_HC_INTEGRATION=1 go test -v ./internal/hc ./internal/app -run '^TestRealCore'`。测试会在临时目录中启动和停止自己的核心实例，并使用独立的会话和配置。测试完全不会接触默认核心实例。如果 `pi` 也在 PATH 中，测试还会使用隔离的 Pi 配置，检查在 Shell 中运行 Pi 以及将 Pi 用作终端程序时的发现机制。发布前仍需手动检查提示词和活动，因为这些测试不会启动模型交互轮次。如果未设置该环境变量或 PATH 中没有 `hc`，则跳过这些测试。如果 PATH 中没有 `pi`，也会跳过 Pi 发现检查。

## 手机端崩溃诊断

生产版前端会在 Svelte 挂载前直接注册 DOM 事件处理程序。未捕获的异常或被拒绝的 Promise 会显示在屏幕底部的 **App error** 横幅中。点按横幅可将其关闭，以便显示后续错误。手机上通常无法访问控制台，因此请在问题报告中附上横幅中的文字。

通过 `make dev-tunnel` 进行本地诊断时，请在构建前设置 `HERDR_DEV_RUNTIME=1`。这会启用 Svelte 的开发运行时，使不变量检查失败时，手机上的横幅会显示相关数据和索引。发布构建中此设置保持关闭。

## 本地运行故障排查

- **端口被占用：** `make dev-tunnel` 使用 18375，快速入门流程和已安装的服务使用 8375。请停止占用所需端口的进程。
- **Herdr 未运行：** 使用 `herdr` 启动它，然后重试操作。
- **智能体不可用：** 检查 `/healthz`。如果 Herdr 协议已更新，请运行 `herdr server live-handoff`，然后等待中继下一次轮询。
