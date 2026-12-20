# 查找并使用 BUCT Skill

帮助同学和 Agent 在 skill.buct.dev 上找到合适的 Skill，核对来源与摘要，再决定是否下载或安装。

## 能做什么

- 在 BUCT Skill Hub 按任务查找 Skill
- 说明候选 Skill 的用途、版本、来源、许可和权限披露
- 核对单文件或 ZIP 的 SHA-256，安装到 `.agents/skills/` 或常用 Agent 的专用目录；保留 `references/`、`scripts/` 和脚本执行位
- 识别外部 CLI，优先复用现有版本；需要安装时按作者注明的渠道和版本处理
- 通过 `README` 和搜索索引帮助 Agent 理解一个 Skill 适合什么场景

## 支持的 Agent

- 通用 `.agents/skills/`：Codex、Cursor、GitHub Copilot、Gemini CLI、Cline、OpenCode、Kimi Code CLI 等
- 专用目录：Claude Code、Trae / Trae CN、Qwen Code、通义灵码、CodeBuddy、iFlow CLI、Qoder / Qoder CN

## 适合谁

- 第一次接触 BUCT Skill Hub 的同学
- 想让 Agent 代为查找、了解或安装 Skill 的使用者

## 使用前准备

- 能访问 `https://skill.buct.dev`
- 用命令安装需要 Node.js 和 npm；手动安装单文件或 ZIP 不需要
- 准备好要解决的具体任务或问题

## 不做什么

- 不替用户跳过确认，不覆盖同名 Skill，也不在安装时运行脚本
- 只导入 Skill 时，不自动安装外部 CLI 或登录
- 不索要校园账号、密码、令牌或登录态
- 不保证第三方 Skill 的安全性、准确性或内容时效

## 示例

> 帮我在 skill.buct.dev 上找一个适合当前任务的 Skill，说明它是什么、在哪里下载，以及安装前需要我确认什么。

## 来源与许可

由 BUCT Skill Hub 社区原创维护，非北京化工大学官方指南；内容采用 CC-BY-4.0。
