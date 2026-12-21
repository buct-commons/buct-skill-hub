# AGENTS.md

给在本仓库工作的编码 Agent 的上手说明。详细契约以 [README.md](README.md)、[SPEC.md](SPEC.md)、[docs/runbook.md](docs/runbook.md)、[docs/security.md](docs/security.md) 和 [docs/skill-readme-standard.md](docs/skill-readme-standard.md) 为准。

## 项目概览

- BUCT Skill Hub 是北化学生自发维护的非官方社区项目，不代表北京化工大学。
- 这是可离线构建的 Astro 静态 Skill 广场，线上站点为 `https://skill.buct.dev`。
- 站点只展示、分发和索引 Skill，不接入校内账号、系统或数据；不使用校徽或官方标识。
- Hub 及 CI 不执行投稿脚本，也不代装外部 CLI；`scripts/` 只是随包分发的源码。
- `README.md` 只用于人类介绍和目录搜索，不进入安装包；影响安装或运行的内容必须写在 `SKILL.md` 或其随包参考文档中。

## 项目文件图

```text
.
├── skills/                      # 正式 Skill 唯一源目录（一个目录 = 一个 Skill）
│   ├── <name>/
│   │   ├── SKILL.md             # 必需：YAML frontmatter + Agent 使用说明
│   │   ├── README.md            # 可选：人类介绍与搜索材料（不进入安装包）
│   │   ├── references/          # 可选：随包分发的 Markdown/文本参考资料
│   │   └── scripts/             # 可选：UTF-8 源码脚本，可保留执行位（不自动执行）
│   ├── buct-*/                  # 校园平台相关 Skill
│   └── find-buct-skill/         # 目录查找与安装引导 Skill
├── web/
│   └── src/
│       ├── components/          # Catalog、InstallPanel、CopyButton 等组件
│       ├── layouts/             # Base.astro：页面骨架、主题与元数据
│       ├── lib/                 # catalog / install 等前端逻辑
│       ├── pages/               # Astro 页面、详情页与 robots/sitemap/llms 输出
│       ├── styles/              # tokens.css、site.css
│       └── assets/              # 静态视觉资源
├── scripts/                     # 可信校验、构建、审核与发布检查工具
│   ├── validate.ts              # Skill 目录与元数据校验
│   ├── zip.ts / markdown.ts     # 确定性 ZIP 打包与受限 Markdown 渲染
│   ├── build-registry.ts        # 生成页面、发现索引、搜索索引与发布清单
│   ├── check-pr.ts              # 基于 base 代码审计 PR 的 Git 对象
│   ├── verify-reviews.ts        # 核对 release/reviews.json 与公开 PR 审核
│   ├── check-dist.ts            # 检查构建产物、索引与摘要
│   ├── check-promotion.ts       # 上线前/后的发布与撤销核对
│   ├── check-http.ts            # HTTP 类型、CORS、缓存、404 检查
│   └── project.ts / retained.ts # 项目配置与保留包逻辑
├── tests/                       # node:test 测试 + browser-smoke.py 浏览器冒烟
├── release/                     # 审核与发布台账
│   ├── project.json             # 仓库、生产 origin、固定 CLI 版本、投稿源 commit
│   ├── reviews.json             # name + version + 内容摘要的审核记录
│   └── revocations.json         # 撤销清单
├── docs/                        # 规范、Agent 兼容性、安全边界与运维手册
├── design/liquid-glass/         # 历史视觉原型（已废弃，不参与构建）
├── .github/workflows/           # PR 可信审核、release-candidate 工作流
├── README.md / SPEC.md / DESIGN.md # 项目说明、技术契约与视觉规范
├── package.json / package-lock.json / .nvmrc
├── astro.config.mjs / tsconfig.json / vercel.json
└── skills.sh.json               # skills.sh 发现配置
```

以下为本地或生成内容，不要提交：`dist/`、`.astro/`、`.generated/`、`.generated-stage-*/`、`node_modules/`、`.tooling/`、`.vercel/`、`.env*`（`.env.example` 除外）、`PLAN.md`。不要手改生成产物，修改来源后重新构建。

## 环境与常用命令

使用 `.nvmrc` 指定的 Node（`24.24.0`）与 npm（`11.21.3`）。

```bash
npm ci --ignore-scripts --no-audit --no-fund
npm run validate                 # 校验 skills/
npm test                         # node:test 测试
npm run build                    # 预览构建（noindex）
node scripts/check-dist.ts       # 检查预览产物
npm run build:release            # 正式构建（排除未审核内容）
node scripts/check-dist.ts --release
python3 tests/browser-smoke.py --dist dist
npm run preview -- --host 127.0.0.1
```

发布检查使用 `node scripts/verify-reviews.ts`、`node scripts/check-promotion.ts ...`（参数见 [docs/runbook.md](docs/runbook.md)）。浏览器冒烟默认 Firefox；也可用 `BUCT_CHROME` 指定 Chromium，不要求 WebGL。预览产物未经正式审核，不可上传到生产托管。

## 硬性规则

- UI 设计以根目录 `DESIGN.md` 为唯一视觉基准：雾蓝灰单色 token、平面表面、目录列表 / 详情侧栏。不要重新引入液态玻璃、WebGL、北化蓝大标题或场景卡；不要使用校徽或官方标识。
- 任何 Skill 内容变化（包括 `README.md`、`references/`、`scripts/` 或脚本执行位）都会改变摘要，必须提升 SemVer 并重新审核，不得复用已发布的 `name + version`。
- Skill 目录只允许 UTF-8 普通文件：`SKILL.md`、可选 `README.md`、`references/`、`scripts/`；总量不超过 2 MiB / 128 个文件，`README.md` 不超过 16 KiB。拒绝隐藏文件、二进制、符号链接和越界路径；只有 `scripts/` 下的文件可以带执行位。
- `release/reviews.json` 只能记录真实审核。`reviewedAt` 必须来自被采用的 GitHub 审核记录的 `submitted_at`；不得伪造或由 PR 创建/合并时间推算。`maintainer-self-review` 仅限构建器中已明确授权的固定条目、版本、摘要和维护者。
- 不得削弱 PR CI 的信任模型：`pull_request_target` 工作流基于 base 代码，只把 head 当作 Git 对象数据读取，绝不 checkout、执行 head 的代码、脚本或依赖，也不向它暴露秘密。保持工作流 `permissions` 最小化和 action 版本固定。
- 撤销与回退必须以最新的 `release/revocations.json` 为准，不得裸回退到旧静态快照；旧公开 URL 必须以 404/410 和下架验证为准，不能拿本地测试冒充托管处置。
- 不提交密钥、Cookie、会话凭据、个人信息或未公开资料；不要读取或输出 `.env.local` 的内容。
- 用户要求删除的文件按用户要求处理；不要擅自引入 `PLAN.md` 等过程文档。

## 修改与验证

- 改 `skills/<name>/`：做单 Skill 改动，运行 `npm run validate` 和相关 `npm test`；PR 只包含该 Skill 目录。
- 改 `scripts/`、`web/`、`tests/`：运行 `npm test`；涉及站点或产物时再跑 `npm run build` 与 `node scripts/check-dist.ts`，涉及交互时跑浏览器冒烟。
- 改发布、审核、撤销逻辑：运行对应测试，并按需检查 `verify-reviews.ts`、`check-promotion.ts`；本地构建成功不能替代 `release-candidate` 工作流。
- 只跑与改动相关的检查并如实报告命令与结果；不要声称未实际执行过的验证。

## Git 与 PR 流程

- 从最新 `origin/main` 开聚焦分支，先同步再提交 PR；旧分支开 PR 前必须合并或 rebase 最新 `main`，避免回退已合并改动。
- 推送前确认 `git status` 干净、暂存区只包含本次改动；不要提交生成物或本地配置。
- PR CI 会运行可信审核并发布 `buct/trusted-audit` 状态；合并前等待检查通过并确认 PR 可合并。
- Skill 投稿 PR 与发布台账 PR 分开：Skill PR 合并后，由维护者另开只改 `release/reviews.json` 的 PR 记录审核。
- 普通改动按仓库历史使用 squash merge；合并后不自动部署。正式发布只能在 `main` 上由维护者手动触发 `release-candidate` 并在人工确认后上线。
- 文档与 UI 文案保持中文；代码标识与必要注释保持清晰、可读，沿用现有风格。
