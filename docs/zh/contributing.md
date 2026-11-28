# 仓库协作约定

[中文文档目录](README.md) · [英文原文](../../AGENTS.md)

更改行为前，先阅读 `README.md` 和 `QUICKSTART.md`。`docs/` 存放项目中较大功能模块的设计说明。

## 分支和拉取请求

- 从 `dev` 创建分支，并向 `dev` 提交拉取请求。`main` 只接受来自 `dev` 的合并，由 GitHub 规则集和 “Pull requests into main come from dev” 检查强制执行。
- 将 `dev` 合并到 `main` 时，必须创建合并提交，禁止压缩合并，以保留两个分支的共同历史。
- 禁止直接推送到 `dev` 或 `main`，也禁止强制推送。只有在用户明确要求时，才可创建、移动或删除标签。
- 在 `dev` 上准备发布。先在 `herdr-plugin.toml`、`CHANGELOG.md` 和 `README.md` 中更新版本，再运行 `make web-release`。然后将 `dev` 合并到 `main`，并在 `main` 上打上 `vX.Y.Z` 标签。该标签会触发 `.github/workflows/release.yml`。
- 发布后，将新版本添加到 `tests/mobile/baselines.json` 的首位，并移除最旧的条目。手机实机测试流程会安装一个近期发布的版本，再将其升级到待测构建。详见 `tests/mobile/AGENTS.md`。

## 命令

- 使用 `make check` 运行全部检查。
- 使用 `make go-check` 检查 Go 1.27.3 代码（gofmt、vet、测试和竞态检测）。
- 使用 `make shell-check` 检查 Shell 脚本和 Pi 桥接组件。
- 使用 `make frontend-check` 检查前端（Bun 1.4.4、Node 26.13.0），包括 lint、svelte-check、单元测试、构建和体积预算检查。使用 `make frontend-browser` 运行浏览器测试。
- 使用 `make mobile-ci-check` 检查手机测试框架。使用 `MOBILE_UNIT_FILTER='<regex>' make mobile-unit-check` 运行指定的单元测试组。
- 修改测试文件后，运行该文件中的测试，并反复调整，直到测试通过。

## 生成文件

- `web/` 是已提交到仓库的发布包，禁止手动编辑。`make web-release` 会更新 `frontend/build-versions.json`，构建前端并替换 `web/`。`frontend/dist` 和 `web/` 的内容必须保持一致。
- 首次加载的资源经 gzip 压缩后不得超过 170 KiB（`frontend/scripts/check-size.mjs`）。仅升级依赖就可能超出这个限制。
- 必须通过 `go mod tidy` 更新 `go.sum`，禁止手动修改。

## 代码

- 将改动控制在必要范围内，并遵循周围代码的风格和约定。
- 优先使用提前返回来减少条件嵌套，并显式处理错误。
- 让代码本身清楚表达意图。只在某处行为容易出乎读者预料时添加注释，用一两行浅显的文字说明。
- 兼容性由迁移和发布工具处理，禁止编写向后兼容代码。
- 添加新依赖须有充分理由。依赖必须固定到确切版本，GitHub Actions 必须固定到提交 SHA。
- 在前端代码中使用语义化 HTML 和 ARIA 属性。

## Git

多个智能体会话可能共享同一个检出目录。改动他人变更的命令会破坏他们的工作。

- 暂存时显式指定路径。禁止使用 `git add -A`、`git add .`、`git reset --hard`、`git checkout .`、`git clean` 或 `git stash`。
- 只有在用户要求或授权时才提交。提交信息使用 `type(scope): summary` 格式，类型可选 `feat`、`fix`、`docs`、`test`、`ci` 或 `chore`。摘要应描述改动带来的效果。
- 将拉取请求和议题的评论写入文件，再通过 `--body-file` 发布。

## 变更日志

- `CHANGELOG.md` 在 `## [Unreleased]` 下的 `### Added`、`### Changed`、`### Fixed` 和 `### Removed` 小节中记录面向用户的变更。
- 参照现有条目，用浅显的语言说明用户会看到哪些变化以及变更原因。省略仅涉及 CI、测试或重构的改动。
- 禁止编辑已发布版本的小节。

## 移动设备 CI

修改 `tests/mobile/` 或 `.github/workflows/mobile-ci.yml` 前，先阅读 `tests/mobile/AGENTS.md`。

## 提示词

`.pi/prompts/` 提供 `/learn`（将不易察觉的经验教训记录到 AGENTS.md 文件中）、`/rmslop`（从分支差异中移除带有 AI 写作痕迹的冗余内容）和 `/changelog`（起草 `## [Unreleased]` 条目）。

## 用户指令优先

如果用户的指令与本文件冲突，请先取得用户的明确确认，再按其指令执行。
