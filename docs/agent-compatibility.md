# Agent 兼容性

站点的安装面板默认选择 **通用 Agent**，对应 `skills@1.11.0` 的 `--agent universal`，写入项目级目录：

```text
.agents/skills/<name>/
```

## 读取通用目录的常用 Agent

固定版本 CLI 将以下 Agent 归为使用 `.agents/skills/` 的一组；客户端实际加载仍以对应版本的验收为准：

- Codex
- Cursor
- GitHub Copilot
- Gemini CLI
- Cline
- OpenCode
- Kimi Code CLI
- Antigravity

完整支持列表以 `skills` CLI 的 [Supported agents](https://github.com/vercel-labs/skills/blob/main/docs/agents.md) 为准。

## 需要专用目录的常用 Agent

固定版本 CLI 为以下 Agent 使用专用路径。请在安装面板中选择对应目标，或把 `--agent` 替换为下表的值：

| Agent | `--agent` | 项目级目录 |
| --- | --- | --- |
| Claude Code | `claude-code` | `.claude/skills/` |
| Trae / Trae CN | `trae-cn` | `.trae/skills/` |
| Qwen Code | `qwen-code` | `.qwen/skills/` |
| 通义灵码 Lingma | `lingma` | `.lingma/skills/` |
| CodeBuddy | `codebuddy` | `.codebuddy/skills/` |
| iFlow CLI | `iflow-cli` | `.iflow/skills/` |
| Qoder / Qoder CN | `qoder-cn` | `.qoder/skills/` |

## 已验证的范围

- 2026-12-20 已从生产站用固定版本 CLI 验证 `universal`、`claude-code`、`qoder-cn` 的项目级写入。确认目录和文件正确，不等同于对应客户端已经发现并加载 Skill。
- 其他安装目标的路径来自固定版本 CLI 的 Agent 配置；尚无本站的安装实测或客户端加载验收。记录客户端及版本、发现结果、实测时间后，再标为已验收。

## 安装命令

通用 Agent：

```bash
npx skills@1.11.0 add 'https://skill.buct.dev' --skill <name> --agent universal --project --no-telemetry
```

专用 Agent：把 `--agent universal` 替换为表中的值，例如 Claude Code：

```bash
npx skills@1.11.0 add 'https://skill.buct.dev' --skill <name> --agent claude-code --project --no-telemetry
```

如手动下载 ZIP，请把 `SKILL.md`、可选的 `references/` 和 `scripts/` 放到对应 Agent 的**项目级目录**下，保留目录结构，不在解压时运行脚本。`skills` CLI 支持更多 Agent，若使用未列出的常见 Agent，请先查其官方文档确认目录，再决定是否用 `--agent <id>`。
