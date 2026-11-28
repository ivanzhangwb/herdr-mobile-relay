# 手机设备测试流程

[中文文档目录](README.md) · [英文原文](../../tests/mobile/AGENTS.md)

`.github/workflows/mobile-ci.yml` 在 Android 模拟器（固定 Chrome 版本）和 iOS 模拟器（主屏幕 Web 应用）上安装已发布版本，将其升级到待测构建，并在两个平台上并行运行发布测试场景。向 `dev` 或 `main` 推送，或者向这两个分支提交拉取请求时，`check.yml` 会调用该工作流。向拉取请求推送新提交时，会取消该拉取请求上一次运行。每次向分支推送都会触发独立运行，且该运行永远不会被取消。

## 发布基线

- `baselines.json` 首先列出最新发布版本，然后列出上一个发布版本。测试流程从列表中第一个 Web 构建产物与待测构建不同的版本开始升级。
- 发布后，将新版本加到列表首位，并移除最旧的条目。`archiveSha256` 取自该版本的 `checksums.txt`。`revision` 和 `webHash`（`web_hash`）取自 `linux_amd64` 归档中的 `release-manifest.json`。`assets`、`entry`、`build`、`script` 和 `style` 取自同一归档中的 `web/version.json`。准备作业会对照下载的归档逐一核验这些值。

## 规则

- Node 和 Bun 的版本记录在 `toolchains.json` 中，Go 的版本记录在 `go.mod` 中。工作流和设备 Action 都通过 `.github/actions/setup-toolchain` 安装这些工具，切勿在工作流中直接填写版本。
- 切勿为了让测试通过而放宽产品断言。最多重新加载 2 次、最多通过生命周期启动 2 次等限制，规定了用户实际体验必须满足的要求。
- 一旦出现 `APPIUM_TIMEOUT`，本次运行的剩余部分都必须将其视为致命错误，因为此后无法再信任驱动程序。切勿在同一次运行中重试。
- 托管环境中的 iOS 测试使用 `MOBILE_TIMING_SCALE=3`，按比例放宽各阶段和请求的时限，准入时限保持不变。发布测试场景的时限为 45 分钟，设备作业的时限为 60 分钟。
- Appium 的 iOS 远程调试器会从网页脚本的返回结果中删除名为 `ceil`、`clone`、`floor`、`round`、`scale` 和 `toString` 的属性。请勿在返回的对象中使用这些名称。
- 原始日志、截图和页面 XML 只保存在私有构件中，保留期限为一天。公开摘要只包含 `support/android-product.ts` 中的 `publicMobileSummary` 生成的受限字段。切勿在步骤日志中打印原始设备输出。
- 下载失败、运行器镜像故障或模拟器启动失败都应视为基础设施故障。重新运行整个工作流，切勿只重跑单个作业。同一提交上的两次运行都通过后，测试流程的变更才算完成。

## 测试

- 使用 `MOBILE_UNIT_FILTER='<regex>' make mobile-unit-check` 运行测试。CI 按以下名称将测试套件分为四组运行。在托管运行器上：
  - `^iOS `：约 1 分钟。
  - `^Android product/environment `：约 1 分钟。
  - `^Android production CLI `：约 18 分钟。
  - 其余测试：约 19 分钟，其中大部分时间花在 `^Native startup actual XCTest supervisor ` 上。

  先运行你修改的测试组，再在推送前运行所有组。
- 要验证新测试能捕获该缺陷，请用上一版本的源文件运行该测试，并确认测试失败。
