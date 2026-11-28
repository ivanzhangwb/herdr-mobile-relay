# Herdr Mobile Relay 中文文档

[项目首页](../../README.zh-CN.md) · [English](../../README.md) · [版本记录](CHANGELOG.md)

第一次使用时，从[快速入门](QUICKSTART.md)开始，在电脑上启动中继，用手机扫码配对。如果使用的是 herdr-app 或独立的 `hc`，请阅读 [herdr-core 安装指南](herdr-core.md)。

## 使用手机

| 文档 | 可以查到什么 |
| --- | --- |
| [手机应用指南](mobile-app.md) | 查找等待输入的任务、回应审批、发送附件、查看终端，以及配置通知和朗读。 |
| [Android 真机运行指南](android.md) | 通过 USB 测试本地构建、验证中英文切换、安装到主屏幕，以及了解 APK 和 AAB 打包方式。 |
| [手机与 Herdr 的连接原理](phone-relay-architecture.md) | 对照架构图和时序图，追踪手机按键怎样到达 TUI 窗格或 herdr-app 的终端。 |
| [会话记录与活动状态](conversation-activity.md) | 哪些智能体支持原生会话历史，手机如何判断智能体正在工作或等待输入。 |
| [智能体配置目录](agent-directories.md) | 为使用自定义配置目录或多个配置档案的智能体指定搜索路径。 |
| [斜杠命令发现机制](slash-command-discovery.md) | 手机从哪里获取可用命令，以及如何启用 Pi 运行时命令。 |
| [终端窗格尺寸](pane-size-leasing.md) | 从手机调整终端时，窗格尺寸如何生效、共享和恢复。 |

## 连接、部署与维护

| 文档 | 可以查到什么 |
| --- | --- |
| [连接方式](transports.md) | 比较 Cloudflare、WebRTC 网关和 Tailscale，了解直连与转发的条件。 |
| [永久 Cloudflare 隧道](cloudflare-tunnel.md) | 配置固定域名和后台服务，更改主机名，查看日志或清理部署。 |
| [自建网关](gateway-self-hosting.md) | 选择 VPS、准备网络、部署并验证网关。已生成部署包的管理员可查看[网关部署包使用说明](gateway-bundle.md)。 |
| [运行时与安全](security.md) | 中继监听哪些端口，配对设备有哪些权限，传输服务能看到哪些数据。 |
| [更新与迁移](updates.md) | 校验发布包、更新手机应用和中继，以及迁移旧版安装。 |

## 开发与测试

| 文档 | 可以查到什么 |
| --- | --- |
| [开发指南](development.md) | 工具链、源码构建、本地运行和检查命令。 |
| [移动设备持续集成](mobile-device-ci.md) | 移动设备测试环境、运行流程和故障排查。 |
| [仓库协作约定](contributing.md) | 分支、提交、发布、生成文件和变更记录的维护约定。 |
| [移动测试目录约定](mobile-testing.md) | 修改 `tests/mobile/` 时适用的测试要求。 |
