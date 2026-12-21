# BUCT Skill Hub 雾蓝灰视觉重构实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 以雾蓝灰和 SkillHub 式目录/详情布局替换 Liquid Glass 界面，保留真实搜索、审核、权限、安装、复制和主题行为。
**Architecture:** 在 `web/src/styles/tokens.css` 集中管理浅深色变量；Astro 提供完整静态内容，React 只负责目录筛选、安装选项、复制和弹窗。移除 GlassSurface、vendor 液态玻璃、WebGL 和旧场景资产，不改安装与发布数据逻辑。
**Tech Stack:** Astro 7.5.2、React 19.3.1、TypeScript、原生 HTML/CSS、Node 24.24.0、npm 11.21.3。
**设计基准:** [DESIGN.md](../../../DESIGN.md) 与 [双页面参考稿](../../design/reference.html)。本方案已由用户定稿，并于 2026-12-21 在分支 `feat/slate-ui-redesign` 落地；保留以下步骤作审查和回溯清单。

---

## 0. 范围与验收约束

**必须完成**

- 目录页采用标题说明、分类工具行、整宽搜索、纵向列表；详情页采用紧凑标题、左正文、右安装侧栏。
- 全站只使用 DESIGN.md 的雾蓝灰 token；不再有北化蓝、绿色系、场景卡、巨型 Hero、液态玻璃或 WebGL。
- 搜索、别名/README、分类组合、结果数、空结果重置、主题持久化、详情返回原位、Agent 切换、三种安装、复制失败回退、许可证深链接和纯文本弹窗均可用。
- 审核限定语、权限披露、CLI 证据、脚本提示、预览告警、安装来源与确认范围不被删减。

**明确不做**

- 不改 Skill 内容、构建索引、审核/撤销/发布逻辑、CLI 版本和命令生成。
- 不加评分、下载量、收藏、评论、热榜、登录、支付、推荐算法、校徽、远程字体/图片或新 UI 库。
- 不手改 `dist/`、`.generated/`，不部署生产，不触发 release-candidate。

**开工前**

- [ ] 从最新 `origin/main` 开独立分支，确认工作树干净；不要提交 `.tooling/`、`.superpowers/`、`.taste-skill/` 或预览生成物。
- [ ] `export PATH="$PWD/.tooling/node-v24.24.0-linux-x64/bin:$PATH"`，确认 `node -v` 为 `v24.24.0`。
- [ ] 先跑基线 `npm test`、`npm run build`、`node scripts/check-dist.ts`、`python3 tests/browser-smoke.py --dist dist` 并记录。旧浏览器测试包含玻璃断言，后续必须随新界面改写，不能删除行为覆盖来求通过。
- [ ] 阅读 DESIGN.md、`docs/design/reference.html` 与现有 `Catalog.tsx`、`InstallPanel.tsx`、`CopyButton.tsx`、`Base.astro`、`site.css`、详情 Astro 页面。

## 1. 文件职责

| 路径 | 动作 | 责任 |
| --- | --- | --- |
| `web/src/styles/tokens.css` | 新建 | 浅深色 token 唯一来源 |
| `web/src/styles/site.css` | 重写 | 页头、目录列表、详情双栏、安装侧栏、正文、状态与响应式 |
| `web/src/layouts/Base.astro` | 修改 | 公共壳、主题 meta、导航与转场选择器 |
| `web/src/components/Catalog.tsx` | 重写标记 | 参考式目录、筛选与空状态，保留现有搜索计算 |
| `web/src/components/InstallPanel.tsx` | 重写标记 | 安装侧栏、原生 select、真实三种安装与 dialog |
| `web/src/components/CopyButton.tsx` | 修改 | 去玻璃按钮，保留复制状态与失败选中文本 |
| `web/src/components/AgentDiscovery.tsx` | 微调 | 复用新按钮/代码样式，数据不变 |
| `web/src/pages/skills/[name].astro` | 修改 | 详情标题、锚点、正文、侧栏和真实事实数据 |
| `web/src/pages/index.astro` | 按需微调 | 保留 list 字段映射与 Catalog 入口 |
| `web/src/pages/guide.astro`、`about.astro`、`contribute.astro` | 修改 | 去玻璃壳和英文眉题，保留内容/锚点 |
| `web/src/components/GlassSurface.tsx` | 删除 | 新组件全部迁移后删除 |
| `web/src/vendor/liquid-glass/**`、`web/src/vendor/README.md`、`web/src/assets/glass-scene.svg` | 删除 | 移除不再使用的玻璃资产 |
| `package.json`、`package-lock.json` | 修改 | 仅移除无引用的 `@ui-sdk/core`、`@ui-sdk/react` |
| `tests/browser-smoke.py` | 修改 | 更新钩子、视觉断言，保留全部行为覆盖 |
| `README.md`、`SPEC.md`、`AGENTS.md`、`docs/runbook.md` | 修改 | 用雾蓝灰/平面/无 WebGL 替换旧玻璃说明并链接 DESIGN.md |
| `design/liquid-glass/README.md` | 标注历史 | 首行注明已被根 DESIGN.md 取代 |

## 2. 实施步骤

### Task 1：Token 与公共壳

**Files:** Create `web/src/styles/tokens.css`; Modify `web/src/styles/site.css`、`web/src/layouts/Base.astro`

- [ ] 将 DESIGN.md §3.2 的变量写入 `tokens.css`，不得在各组件另起一套色值。
- [ ] 在 Base 先导入 tokens 再导入 site；head 初始 `theme-color=#F6F7F8`，首次绘制和切换脚本使用浅色 `#F6F7F8`、深色 `#11171B`。保留 `buct-theme`、`color-scheme`、系统偏好和 `aria-pressed`。
- [ ] 页头按参考稿实现：1280px 容器、桌面 76px、项目自有线框标记、导航「全部 Skill / 使用指南 / 关于」、主题按钮和「分享 Skill」。`about.astro` 传 `active="about"`，页脚保留非官方声明与链接。
- [ ] 删除 `.glass-*`、`--glass-*`、`body::before` 场景、backdrop blur、静态表面阴影、旧灰蓝配色。静态卡片/列表不投阴影，只有弹窗可有中性阴影。
- [ ] 建立全局排版与焦点：系统无衬线、16px 正文、13px 最小辅助文字、3px `--dark` 焦点环、44px 触控目标。
- [ ] 手机页头改为两行，品牌与操作第一行、导航第二行，不允许品牌逐字换行。
- [ ] `prefers-reduced-motion` 关闭共享元素/进入动画/平滑滚动；`forced-colors` 保留边界和焦点。

### Task 2：目录页

**Files:** Modify `web/src/components/Catalog.tsx`、`web/src/styles/site.css`

- [ ] 保留 `ListItem`、`labels`、`icons`、`filters`、`lastFilters`、`useLayoutEffect`、`index`、`terms`、`results`、`reset` 和 `changeFilters`，不重写搜索规则。
- [ ] 用 `.page-intro` 输出 `全部 Skill` 与真实总数说明；不要 Hero、场景卡或英文眉题。
- [ ] `.catalog-toolbar` 左侧使用 `role=group aria-label="Skill 分类"` 的 button + `aria-pressed`，右侧链接 `/guide/#agent-discovery` 文案「请 Agent 找技能 →」。
- [ ] 搜索改为 `#skill-search` 原生 `type=search`，保留受控 query 和 placeholder。外层 `.catalog-search` 高 48px，有功能性边界和 focus-within。
- [ ] 列表容器 `.skill-list`，每条 `article.skill-row` 保留 `data-skill-name`；内部使用 `.skill-icon`、`.skill-title`、`.tag`、`.skill-description`、`.skill-meta`。链接 `.skill-title` 指向真实详情。
- [ ] 图标只用 `Icon.tsx` 的线框图形与 `--dark/--mid/--light2` 三阶底；标题 16px，描述 14px，元信息 13px。右侧只显示现有 preview/review/version 文案，不加统计。
- [ ] 空状态使用 `#empty` 或统一 `.empty-state`，显示说明与「查看全部技能」重置按钮，保持搜索+分类组合和恢复逻辑。
- [ ] ≤760px：工具行纵向、Agent 链接满宽、图标 42px、审核版本移到第二行；描述最多两行。320px 无横向溢出。
- [ ] 若保留共享元素转场，将 Base 中 `.skill-card` 全部改为 `.skill-row`，详情目标改为 `.detail-hero`；继续保存并恢复滚动与筛选。

### Task 3：详情与安装侧栏

**Files:** Modify `web/src/pages/skills/[name].astro`、`web/src/components/InstallPanel.tsx`、`web/src/components/CopyButton.tsx`、`web/src/styles/site.css`

- [ ] 详情输出 `.breadcrumb`、`.detail-hero`、64px 图标、28px 标题、slug、真实权限/审核/许可 badges、描述与兼容性标签。标题旁「前往安装 ↓」链接 `#install`。
- [ ] 内容导航使用锚点：概述 / 安装 / Skill 正文 / 来源与审核 / 参考资料；不得做成无脚本时隐藏内容的互斥 Tab。
- [ ] 桌面 `.detail-layout` 为 `minmax(0,1fr) 360px`、48px 间距；左栏放 README、示例、正文、许可和参考资料，正文 16px/1.85。
- [ ] 右侧 `.install-sidebar` 顺序固定：权限与运行要求 → Agent 提示词 → 终端命令 → ZIP → 来源与审核。权限、compatibility、scripts 必须在安装操作之前可读，保留「权限说明不是运行沙箱」。
- [ ] 保留 `browserOrigin`、`targetId`、`target`、`getInstallMethods` 和 `installTargets`。原生 select 继续使用 `#install-target` 与 `#install-target-evidence`，不得写死路径、命令或摘要。
- [ ] Agent 卡使用 `.agent-select` 和 `.copy-prompt`；终端卡使用 `.command-preview`、`.copy-command`，保留 `find-skills` 选 No 提示；ZIP 卡保留 `.install-zip a[download]`、`.install-zip-digest` 与手动安装说明。三种方式始终全部可读。
- [ ] CopyButton 改为普通 button，成功文案保持「安装命令已复制。」「安装提示词已复制。」；失败仍打开对应 details、聚焦 pre、选择全文并用 role=status 提示。
- [ ] 纯文本使用原生 `<dialog class="install-dialog">`：触发按钮 `.plain-text-trigger`、内容 `.modal-methods pre`、复制与关闭按钮；支持 Escape、焦点圈定和关闭后焦点恢复。
- [ ] ≤760px：安装侧栏 `order:-1`，位于长正文之前；图标 54px、标题 25px；命令/哈希/URL 可换行。

### Task 4：信息页与公共行为

**Files:** Modify `web/src/pages/guide.astro`、`about.astro`、`contribute.astro`、`web/src/components/AgentDiscovery.tsx`

- [ ] 去 GlassSurface，将内容放入语义 `<article class="reading-panel info-page prose">`；去掉 `GET STARTED`、`ABOUT BUCT SKILL HUB`、`CONTRIBUTE` 眉题。
- [ ] 原文、链接、安全说明、投稿 helper 版本判断与隐私事实不改。保留 `#agent-discovery` 等锚点和合理 `scroll-margin-top`。
- [ ] AgentDiscovery 复用新 CopyButton、details 与代码样式；查找提示词仍来自 `getDiscoveryPrompt`。
- [ ] 验证跨页导航、`aria-current`、header/footer `transition:persist`、目录筛选返回、主题跨页保持。

### Task 5：清理玻璃与文档

**Files:** Delete `web/src/components/GlassSurface.tsx`、`web/src/vendor/liquid-glass/**`、`web/src/vendor/README.md`、`web/src/assets/glass-scene.svg`; Modify dependencies and docs

- [ ] 在受版本控制的源码/测试/文档搜索 `GlassSurface|data-glass|glass-|@ui-sdk|WebGL|liquid-glass`，确认新代码没有引用后删除对应文件。不要碰 `.tooling/` 或 `.git/` 的内部副本。
- [ ] 确认无 import 后执行 `npm uninstall @ui-sdk/core @ui-sdk/react`，检查 package 与 lock；不要误删 React、Astro 集成或仍使用的 Tailwind 集成。
- [ ] README/SPEC/AGENTS/docs/runbook 改为「雾蓝灰、平面 CSS、无 WebGL、原生可访问组件」，链接根 DESIGN.md；旧浏览器证据不得继续声称真实折射。
- [ ] `design/liquid-glass/README.md` 首行标记为历史原型，已由根 DESIGN.md 取代。

### Task 6：测试与定稿验收

**Files:** Modify `tests/browser-smoke.py`

- [ ] 更新钩子：`.search-glass input` → `#skill-search`；`.category-tabs [role=radio]` → `.category-tabs button[aria-pressed]`；`.skill-card .card-link` → `.skill-row .skill-title`；`.empty-card` → `#empty`/`.empty-state`；`.brand-button` → `.copy-command`；`.prompt-button` → `.copy-prompt`。
- [ ] 删除 `data-glass-ready/host`、WebGL 必须可用、玻璃 rim/blur/canvas 等断言，替换为无 `[data-glass-surface]`、无玻璃 canvas、无 backdrop filter、静态表面无阴影、token 背景和 theme-color 正确的断言。
- [ ] 保留原行为覆盖：无脚本目录/详情/ZIP、搜索与分类、空结果、主题存储与跨页、返回滚动与筛选、转场 reduced-motion、Agent 切换、复制文本与失败兜底、ZIP digest、许可证展开/深链接、dialog 焦点恢复。
- [ ] 运行：

~~~bash
export PATH="$PWD/.tooling/node-v24.24.0-linux-x64/bin:$PATH"
npm test
npm run build
node scripts/check-dist.ts
python3 tests/browser-smoke.py --dist dist
~~~

预期四条命令退出码均为 0。浏览器不可用时只如实记录未执行，不得声称通过。
- [ ] 用真实 dist 检查 1440/768/390/320 的浅深色目录和详情，对照 DESIGN.md §10 逐项验收。重点检查手机安装前置、长命令/摘要换行、无旧色系和玻璃残留。
- [ ] `git diff --check`；`git status --short` 只能包含本计划源码、测试与文档。提交前交维护者审查，未经另行授权不 push、不发布。

## 3. 完成定义

只有以下四项同时成立才算完成：

1. 生产页面与定稿参考稿的结构、雾蓝灰 token、响应式和双主题一致。
2. 旧玻璃/WebGL/多色 Hero 与场景卡完全移除，没有永久双轨样式。
3. 搜索到安装、审核、权限和复制等现有行为没有缩水，浏览器测试覆盖真实路径。
4. 文档、依赖、test hooks 与新界面一致，指定验证命令真实通过。
