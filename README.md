# BUCT Skill Hub

[![skills.sh](https://skills.sh/b/buct-commons/buct-skill-hub)](https://skills.sh/b/buct-commons/buct-skill-hub)

北化学生自发维护的非官方社区项目，不代表北京化工大学。不接入校内账号、系统或数据。

这是可离线构建的 Astro 静态 Skill 广场，站点地址为 `https://skill.buct.dev`。页面使用 Liquid Glass 组件与 WebGL，无 WebGL 时回退到 CSS；浅色和深色主题都使用纯色底，不使用校徽或官网标识。

- **自己安装**：打开 Skill 详情、选目标 Agent，复制终端命令，或下载 ZIP、核对 SHA-256 后手动解压。
- **让 Agent 查找和安装**：使用指南提供查找提示词；详情页提供指定版本的安装提示词。也可安装 `find-buct-skill` 作为常用入口。客户端实际加载以实测与客户端文档为准。
- **分享 Skill**：可安装 `buct-skill-pr` 委托 Agent 投稿，或自行 fork 后开 PR。推送到公开 fork 就会公开内容；审核、合并和分发是不同步骤。
- **脚本和外部 CLI**：Skill 可携带 `scripts/` 下的源码脚本；CLI 可由作者在 npm、GitHub Releases 等渠道分发，在 `SKILL.md` 中写明安装与验证步骤。Hub 不执行投稿脚本，也不代装外部 CLI。详见 [脚本与 CLI 依赖](docs/skill-readme-standard.md#脚本与-cli-依赖)。

## 开发与测试

在仓库目录使用 `.nvmrc` 中的 Node 版本：

```bash
npm ci --ignore-scripts --no-audit --no-fund
npm run validate
npm test
npm run build
node scripts/check-dist.ts
npm run preview -- --host 127.0.0.1
```

远程工作机的项目专用 Node 可用 `export PATH="$PWD/.tooling/node-v24.24.0-linux-x64/bin:$PATH"` 启用。无需修改系统 Node。预览资产未经过正式审核，不可上传到生产托管。

- [SPEC.md](SPEC.md)：输入、文件结构、主题与发布契约。
- [Skill README 规范](docs/skill-readme-standard.md)：README 用于人类介绍和目录搜索，不进入安装包。
- [Agent 兼容性](docs/agent-compatibility.md)：通用 `.agents/skills/` 目录与常用 Agent 的专用目录。
- [投稿 Skill](skills/buct-skill-pr/README.md)：预检、预览与一次用户确认；确认后向 GitHub 提 PR。
- [docs/runbook.md](docs/runbook.md)：验证、上线门槛、备份和撤销。
- [docs/security.md](docs/security.md)：风险边界与报告流程。

仓库级许可和维护者待确认；Skill 资产各自声明许可。第三方 Liquid Glass UI MIT 许可证见 `web/src/vendor/liquid-glass/LICENSE`。
