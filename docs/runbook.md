# 发布与运行手册

## 当前上线状态（2026-12-20）

- 站点：`https://skill.buct.dev`（Vercel 项目 `buct-skill-hub`）
- 发布产物对应提交：`957967304f68cb4a02b0c57f1b87ded6b1c27846`
- 正式 Skill：`buct-skill-pr@1.0.0`（intro，`github-pr` 权限披露）、`find-buct-skill@1.2.0`（intro，只读用途）
- 审核方式：项目所有者明确授权，两个初始发布版本均记录为维护者自审（`approval.kind = "maintainer-self-review"`），不是独立 GitHub PR 审核；后续 Skill 变更仍需独立审核。
- 已核对：`npm run validate`、`npm test`（21 项）、`npm run build:release`、`node scripts/check-dist.ts --release`、`node scripts/check-promotion.ts --origin https://skill.buct.dev`、生产 HTTP 类型/CORS/缓存/404 检查，以及 `skills@1.11.0` 从生产索引安装并核对摘要；`universal`、`claude-code`、`qoder-cn` 的安装路径实测通过，安装目录只包含 `SKILL.md`，不含 `README.md`。
- 已实测从生产环境用 `skills@1.11.0` 安装 `buct-skill-pr@1.0.0` 到 `.agents/skills/buct-skill-pr/SKILL.md`，元数据与摘要一致，未安装 `README.md`；「投稿」页同时链接 `/skills/buct-skill-pr/` 和固定提交 `ff5c345df23cd8292e4c610aa51dce797051bfb5/skills/buct-skill-pr`。
- 已上线浅色/深色主题切换：首次绘制前应用保存或系统偏好，`localStorage` 跨页面持久化，同步更新玻璃光学、`color-scheme` 和 `theme-color`；浏览器冒烟测试覆盖主题切换、跨页持久化及 WebGL 玻璃保持可用。
- 已提供 `/.well-known/agent-skills/search-index.json`、`/robots.txt`、`/sitemap.xml`、`/llms.txt`；安装面板支持通用 `.agents/skills/` 及常用国内 Agent 的专用目录。

## 本地证据

预览构建后运行 `node scripts/check-dist.ts`，正式构建加 `--release`，检查页面、包、索引和摘要。运行 `python3 tests/browser-smoke.py --dist <产物目录>` 验证搜索、分类、移动端、安装与复制。默认使用 Firefox；也可用 `BUCT_CHROME` 指定支持 WebGL2 的 Chromium 路径，此时冒烟测试会要求真实玻璃折射可用。预览命令应指向回环地址，正式命令应指向配置的公开站点。

启动只监听回环的静态服务器后，用 `node scripts/check-http.ts http://127.0.0.1:8766 --local` 验证 HTTP。另在空项目由用户交互确认安装正式 Skill，不启用全局或静默安装。

## 公网上线门槛

1. 确定 GitHub Org 与公开上游，配置至少两位 owner、独立 CODEOWNERS（见同目录示例）、main 必需审核、旧批准失效、要求分支及时同步及限制绕过。可信状态为 `buct/trusted-audit`（预期来源为 GitHub Actions）：用无上游写权限的测试账号实测 fork、开 PR、失败重试与真实合并门禁。当前上游仓库为 `buct-commons/buct-skill-hub`；初始上线采用维护者自审，仍需完成上述治理配置、真实投稿实测并接受独立审核后才能对外承诺完整投稿流程。
2. 为正式 Skill 指定维护人，独立核对来源与许可，更新 `release/reviews.json`；`reviewedAt` 必须为被采用的 GitHub 审核记录的 `submitted_at`。`release/project.json` 只填经核验的 HTTPS 站点根 origin 及投稿工具源 commit。
3. 用同一份受控候选在两个校园网络和不同时段验证：无代理机器访问站点，npm 下载固定 CLI，发现索引，包下载，目标 Agent 实装。给所有子过程记结果；主站或完整备份的根路径没通过，不能声称通过。Vercel 和 Pages 不预定主备，默认 Pages 子路径仅作网页/手动下载候选。
4. 由维护者在受保护 main 手动触发 release-candidate，取同一候选归档上线；不允许 PR 预览或直接从源码分支自动部署。托管后跑 `node scripts/check-http.ts <https-origin>`；实际测 CORS、缓存、正确类型、HEAD、404、镜像和交接。当前初始发布使用 `vercel build --prod` 生成 `.vercel/output` 后执行 `vercel deploy --prebuilt --prod`，发布的是 `00c5bdb5f49ec88c0554db30c275245315ec01dc` 的发行产物；后续仍应按候选流程人工确认后发布。

## 首次入库与正式发布

- 先确认仓库可见性、源码许可和首次推送授权。早期预览内容不应被当作审核证据；`release/reviews.json` 只记录真实审核。
- 启用 `main` 门禁后，每个 Skill 变更从当前 `main` 开独立 PR，只改自己的 Skill 目录。确认真实维护人、公开来源和许可，提升版本，至少由一位非作者维护者在 PR 最新提交上批准。若 `main` 前移，先同步分支，再复审新提交。
- PR 合并后，由维护者另开发布台账 PR 更新 `release/reviews.json`，不混入任何 Skill 源文件。用可信检查输出的内容摘要、已合并 PR 的链接和 GitHub 审核时间填记录；不能用 PR 创建日期、合并日期或人工估计时间代替审核时间。
- 在实际运行过投稿与发布流程之前，不移除开发预览标志，不公开承诺可投稿或安装。
- 初始 `find-buct-skill@1.0.0` 经项目所有者明确授权，采用 `approval.kind = "maintainer-self-review"` 的维护者自审记录上线；这不等同于 GitHub 独立审核，页面、清单和本手册都要如实标注，后续 Skill 仍需独立审核。

既有维护者自审只允许在构建器中固定的四组条目、版本、摘要和维护者身份，不得为新版本补一条自审来替代独立 PR 审核。普通正式构建与晋升检查都会检查该例外；GitHub 审核证据仍由候选工作流核实。不要用本地构建成功代替候选工作流通过。

含 `scripts/` 的投稿助手上线顺序：先审核并合入 Hub 的校验、打包和页面改动，再分别审核 `buct-skill-pr@1.1.0` 与 `find-buct-skill@1.3.0` 的独立内容 PR。两个版本都录入真实审核记录后，再制作并验收发行候选；不要发布只合入了新版正文、尚无审核记录的中间态，以免从正式目录移除原有入口。

## 撤销与回退

维护者在受保护分支提交撤销记录，例如 `{ "name": "skill-id", "version": "1.0.0", "reason": "public advisory reference" }`。复验当前候选只有未撤销内容。移除项目控制的旧公开下载、过期备份和可公开预览；必要时先暂停入口，能清缓存时清缓存。用源站和外部网络分别验证旧 URL 不再由项目提供，并发布公告和卸载说明。私下留证，不把内容挂在取证链接上。

部署、回滚和备份都用**最新撤销清单**检查候选清单。不可裸回退到旧静态快照。普通切换若需要保留旧包，必须确保它对应获准的上一版本、未被撤销，且不复用 URL。上线前需真实演练一次，不能把本地单元测试当作托管处置成功。

本地重建时将 `BUCT_PREVIOUS_DIST` 指向已核验的上一份生产产物目录（不得指向预览）。构建只接续其未撤销、摘要匹配的包，不导回旧清单或旧页面。撤销最后一个已审核版本也可生成空索引，sitemap 只保留公共页面。`npm test` 在隔离仓库构建撤销前后两个版本，验收旧详情、SKILL.md 和 ZIP 的回环 404；托管后仍需按下方流程验证所有公开入口。从未有任何审核记录的项目不能生成正式空发布。

切换前用 `check-promotion.ts` 检查待上线的候选包；切换后再加 `--origin`，逐个核对主站与支持完整发现的备份。`--revocations` 必须指向可信 `main` **最新**版本，不使用候选包自身的撤销记录。保留仍可能被公开访问的历史发布清单，重复传入 `--previous-manifest`；没有提供对应清单就不能宣称旧 URL 已验收。

```bash
node scripts/check-promotion.ts --dist dist \
  --revocations release/revocations.json \
  --previous-manifest /path/to/previous/release-manifest.json
```

上线后追加 `--origin https://<主站域名>`；只接受旧 URL 返回 404 或 410，不把重定向、权限错误或假 404 页面算作成功。另跑 `check-http.ts` 验证 HTTP 类型及响应头。
