# 使用非默认配置目录的智能体

[中文文档目录](README.md) · [英文原文](../agent-directories.md)

本文介绍智能体使用非默认配置根目录时，中继如何查找该智能体的会话、会话记录、斜杠命令和技能。如果会话视图显示“No conversation log is available for this session”（此会话没有可用的会话日志），或者命令面板中缺少某个配置档案的命令，请参阅本文。

中继作为 launchd/systemd 用户服务在后台运行，因此不会继承 Herdr 窗格所用的 shell 环境。如果窗格设置了 `CLAUDE_CONFIG_DIR`、`PI_CODING_AGENT_DIR` 或类似变量来使用非默认配置档案（每套 Herdr 配置各用一个），窗格仍会保留 Herdr 自身报告的标题，但中继解析的会话名称和会话记录都为空，会话视图会显示“No conversation log is available for this session”。对于 Pi 和 Oh My Pi，下文的目录列表也决定从哪里发现该配置档案在文件系统中的斜杠命令和技能。如果在该配置档案中安装了由中继管理的命令集成（见下文），Pi 的实时扩展命令和提示词命令清单则由正在运行的会话提供。Claude Code 和 Qoder 分别直接从 `~/.claude` 和 `~/.qoder` 查找用户级命令和技能，因此这些列表不会改变它们的命令查找位置。命令面板会尽可能遵循特定智能体版本已经验证的原生加载行为。较新的智能体版本可能会改变边缘情况下的发现规则，而中继可能需要一段时间才能跟进。

## Pi 实时命令元数据

在 Settings（设置）中找到 **Pi Integration**，为运行 Pi 的计算机启用此功能。已配对的控制端可以为所有已知的 Pi 智能体目录安装集成，包括用户主目录下的默认目录、`PI_CODING_AGENT_DIR` 指定的目录、自动发现的命名配置档案，以及 `HERDR_PI_CONFIG_DIRS` 中列出的目录。读取者可以查看此设置，但无法修改。此设置默认关闭。如果某个配置档案的安装请求被拒绝，该配置档案的结果会说明原因。中继根据磁盘上由它管理的标记判断安装状态，这也涵盖通过 CLI 完成的安装。

也可以在计算机上为单个配置档案安装集成：

```bash
bash relay/setup.sh --pi-install /absolute/path/to/profile/agent
```

如果省略目录参数，命令会先使用 `PI_CODING_AGENT_DIR`，再回退到 `~/.pi/agent`。运行 `/reload` 或重启受影响的 Pi 窗格。运行时命令直接来自当前运行的对应 Pi 会话，无需遍历这些配置根目录。对于已迁移的配置档案，查找会话记录以及回退到文件系统查找时仍需要 `HERDR_PI_CONFIG_DIRS` 列表。在某个配置档案中安装集成，其他配置档案不会随之启用。

关闭此设置时，中继仅从已知配置档案中移除经标记验证、归中继管理的文件。通过 CLI 移除时，使用 `--pi-remove` 并传入同一个智能体目录。中继每次启动时都会刷新已安装且经标记确认归其管理的副本，包括经过验证的更新后的首次启动。中继不会接管不归它管理的目录，要在新配置档案中安装集成，必须再次明确启用。安装、更新或移除后，请重新加载 Pi。中继不会代你输入 `/reload`。Herdr 自身的扩展和设置保持原样。有关生命周期、刷新、身份检查和命令清单不完整时的排查方法，请参阅[斜杠命令发现](slash-command-discovery.md#pi-runtime-commands)。

独立运行的 Kimi Code 的命令面板遵循其原生目录顺序：先查找项目中的 `.kimi-code/skills` 和 `.agents/skills`，再查找用户的 `$KIMI_CODE_HOME/skills`（默认为 `~/.kimi-code/skills`）和 `~/.agents/skills`，最后查找 `$KIMI_CODE_HOME/config.toml` 中 `extra_skill_dirs` 指定的目录。`KIMI_CODE_HOME` 会更改 Kimi 自身的配置、会话和技能所在的位置。共享的 `~/.agents/skills` 根目录仍位于用户主目录下。

只要配置根目录仍为默认的 `~/.pi` 或 `~/.omp`，Pi 和 Oh My Pi 的命名配置档案就无需额外配置。两者都将配置档案的会话保存在 `<config root>/profiles/<name>/agent`，因此中继在查找时也会发现 `~/.omp/profiles/*/agent` 和 `~/.pi/profiles/*/agent`。中继运行期间创建的配置档案会在发现缓存刷新后被识别，无需重启。已找到的会话记录位置和会话标题最多可缓存 60 秒。未找到会话记录位置时，会在 5 秒后重试。会话记录的内容每次都从选定位置重新读取。自动发现只会展开用户主目录下的默认配置根目录。即使已将迁移后的 Pi 或 Oh My Pi 配置根目录下的 `<root>/agent` 添加到对应的 `HERDR_*_CONFIG_DIRS` 列表中，中继也不会自动发现该根目录下的配置档案。迁移后的根目录下的每个配置档案都必须以 `<root>/profiles/<name>/agent` 的形式单独列出。例如，将整个根目录迁移到 `/data/omp`，其中有一个名为 `work` 的配置档案：

```bash
HERDR_OMP_CONFIG_DIRS=/data/omp/agent:/data/omp/profiles/work/agent
```

其他情况都需要显式指定目录：

| 变量 | 在此默认目录之外添加目录 | 智能体自身的目录变量 |
| --- | --- | --- |
| `HERDR_CLAUDE_CONFIG_DIRS` | `~/.claude` | `CLAUDE_CONFIG_DIR` |
| `HERDR_QODER_CONFIG_DIRS` | `~/.qoder` | 无 |
| `HERDR_CURSOR_PROJECTS_DIRS` | `~/.cursor/projects` | 无 |
| `HERDR_CODEX_CONFIG_DIRS` | `~/.codex` | `CODEX_HOME` |
| `HERDR_PI_CONFIG_DIRS` | `~/.pi/agent` | `PI_CODING_AGENT_DIR` |
| `HERDR_OMP_CONFIG_DIRS` | `~/.omp/agent` | `PI_CODING_AGENT_DIR`（Oh My Pi 是 Pi 的分支，与 Pi 共用默认值） |
| `HERDR_OPENCODE_DATA_DIRS` | `${XDG_DATA_HOME:-~/.local/share}/opencode` | 无 |
| `HERDR_KIMI_CODE_HOME_DIRS` | `~/.kimi-code` | `KIMI_CODE_HOME` |
| `HERDR_HERMES_DATA_DIRS` | `~/.hermes` | `HERMES_HOME` |
| `HERDR_GROK_CONFIG_DIRS` | `~/.grok` | `GROK_HOME` |
| `HERDR_AGY_DATA_DIRS` | `~/.gemini/antigravity-cli`（读取 `conversations/<id>.db`） | 无 |
| `HERDR_OMO_CONFIG_DIRS` | `~/.senpi/agent` 以及受支持的 `~/.omo` 目录结构 | `OMO_CODING_AGENT_DIR`、`SENPI_CODING_AGENT_DIR`、`PI_CODING_AGENT_DIR` |

Grok 条目应指向包含 `sessions` 的配置目录，而不是 `sessions` 目录本身。读取器使用 `sessions/<encoded cwd>/<session id>/updates.jsonl` 读取会话内容，并从 `summary.json` 获取标题，不会回退到 `chat_history.jsonl`。如果已知工作区，查找范围仅限该工作区对应的编码目录，也会考虑其解析后的文件系统路径。在没有工作区信息的情况下查找历史记录时，可以按会话 ID 搜索各项目目录。

Kimi 条目应指向包含 `sessions` 的主目录，而不是 `sessions` 目录本身。读取器使用 `sessions/<workspaceId>/<sessionId>/agents/main/wire.jsonl`，并在有限范围内参考会话元数据和索引。它不会读取 Kimi 配置、凭据、二进制数据块或输入历史。如果有报告的会话 ID，就优先使用该 ID。否则，如果只有一个活跃的 Kimi 窗格，就根据其前台进程当前工作目录下已持久化且未归档的内容新旧程度来确定会话。如果同一工作目录下有多个活跃窗格，且均未报告会话 ID，就无法确定对应会话，也不会用文件修改时间来判定。参见[支持的 Kimi 历史记录](conversation-activity.md#kimi-code-recorded-history)。

有三点需要注意：

- 始终会搜索主目录下的默认位置。设置列表只会*添加*配置，不会替换默认位置。
- Cursor 条目应**直接指向 `projects` 目录**，例如 `/data/cursor/projects`。中继不会在末尾追加 `projects`。其他行的条目应填写目录路径，无需事先拼接 `projects` 或 `sessions`，中继会自行追加相应的子目录。请填写与该行「智能体自身的目录变量」相同的值。Claude、Qoder 和 Codex 使用完整的配置目录，Pi 和 Oh My Pi 则直接使用*智能体*目录，因为 `PI_CODING_AGENT_DIR` 接受的就是该目录。Cursor 没有这样的变量，其条目直接指向 `projects` 目录（见下文）。
- 中继先搜索你配置的位置，再搜索它自行发现的位置，最后搜索主目录下的默认位置。

Cursor 条目应指向存放各项目的 `<slug>/agent-transcripts` 目录树的 `projects` 目录（默认为 `~/.cursor/projects`），而不是其上一级 `.cursor` 根目录。如果 Cursor Agent 会话显示为不可用，请在此填入迁移后的 `projects` 目录。

多个条目用冒号分隔。冒号是该平台的路径列表分隔符，`PATH` 也采用同样的分隔方式。因此，目录名本身含有冒号时，无法用这种方式将其列入列表。

请在 `HERDR_RELAY_ENV` 指定的文件中设置这些变量。已安装的环境使用 `$HERDR_PLUGIN_CONFIG_DIR/relay.env`，从源码检出的环境使用 `relay/.env`。例如，如果两套 herdr 环境分别使用 `~/agents/claude-work` 和 `~/agents/claude-personal` 作为 Claude 配置目录，请添加以下内容：

```bash
HERDR_CLAUDE_CONFIG_DIRS="~/agents/claude-work:~/agents/claude-personal"
```

服务启动脚本在启用 `set -a` 的情况下加载该文件，因此文件中的每个键都会成为中继的环境变量。该文件由 bash 解析，路径中有空格时请加引号。条目开头的 `~` 或 `~/` 由中继自行按你的主目录展开，因此加引号也不影响展开。处理后的路径必须是绝对路径，否则该条目会被静默忽略。编辑完成后，请重启中继。使用 [README.md](../../README.zh-CN.md) 中的 `herdr plugin pane open` 命令重新打开设置菜单，然后再次选择你的连接方式。如果后台服务已安装，系统会重启现有服务，避免重复启动。
