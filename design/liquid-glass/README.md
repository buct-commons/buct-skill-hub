> **历史原型，已废弃。** 当前视觉规范见 [根目录 DESIGN.md](../../DESIGN.md)（雾蓝灰 + 目录/详情布局）。以下内容只保留作历史记录，不参与构建，也不是现行界面要求。

# BUCT Skill Hub · Liquid Glass UI 设计稿

可点击原型，使用静态 HTML/CSS/JS。这里的玻璃外观是 CSS 设计近似；没有导入 Liquid Glass UI 源码，没有 WebGL 折射，也没有实现分发、投稿或安装。示例不代表已审核或可用的正式 Skill。

在项目根目录运行以下命令可预览；只监听回环地址，不开放公网端口：

```bash
python3 -m http.server 8765 --bind 127.0.0.1 --directory design/liquid-glass
```

## 设计映射

| 界面 | 正式 Liquid Glass UI 组件 | 保留的交互 |
| --- | --- | --- |
| 广场搜索框 | `GlassInput` | 中文关键词、清空、快捷键与搜索建议；不隐藏已有结果在弹层后面 |
| 原地分类切换 | `GlassTabs` | 全部、学业科研、校园办事、入门指南；顶栏页面入口继续用普通链接 |
| Skill 卡片、详情侧栏 | `GlassCard` | 标题、简介、分类和审核状态可读；保留可用的静态卡片 |
| 安装操作 | `GlassButton`、`GlassDialog` | 只展示安装选项，不静默执行；键盘关闭后焦点回到原按钮 |

浅蓝背景、深色文字；折射只用于操作和卡片边缘，长正文使用高对比实底。窄屏单列，没有鼠标的设备不依赖 hover；保留减少动效和 WebGL 不可用时的回退。不需要外部字体、图片或 CDN。

正式站保留 Astro 静态页面和真实 URL。按[组件库文档](https://liquidglass.onemorethink.dev/docs/installation)接入 React 19、Tailwind CSS v4 和 `@/` 路径别名；从可信固定版本按需复制上述组件和必要共享源码，保留许可证与来源记录。先核对实际 registry 依赖，再安装；不要默认引入整套组件。搜索和分类放同一个交互组件；阅读内容、导航与包链接保持普通 HTML。正式依赖、WebGL、浏览器键盘及移动端验证待接入后进行。
