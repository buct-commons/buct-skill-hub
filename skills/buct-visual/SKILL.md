---
name: buct-visual
description: "浏览校园摄影与公开画廊，按关键词筛选照片；经本人登录可查看自己的收藏与投稿、下载有权获取的原图。"
license: GPL-3.0-only
compatibility: "BUCT One CLI 0.1.1；Python 3.10 或更高。"
metadata:
  title: "视觉北化"
  category: campus
  permissions: read-only
  maintainer: BUCT Skill Hub
  version: "1.0.0"
  provenance: "改编自社区项目 BUCT One Skills；协议来源 STAR-10086/buct-one，非北京化工大学官方工具。"
  aliases: "北化照片、摄影、校园图片、视觉北化"
  example: "帮我找几张昌平校园的公开照片，不用登录或下载。"
---

# 视觉北化

## 使用前

先用 `buct --version` 检查是否已有兼容的 0.1.1。只导入 Skill 时不安装 CLI、不登录；如用户也授权安装依赖：发布者为 buct-commons。到 [BUCT One CLI v0.1.1](https://github.com/buct-commons/buct-one-cli/releases/tag/v0.1.1) 下载 `buct_one_cli-0.1.1-py3-none-any.whl`；其 SHA-256 应为 `0aab79204723336dd1703d2181cc7a0c7b405f23aee5a63b54bd4ea012cb7e00`。在 Python 3.10+ 的隔离环境中安装：`pipx install ./buct_one_cli-0.1.1-py3-none-any.whl`。 安装后用 `buct --version` 和 `buct visual --help` 核对，不需要校园账号。

## 认证

公开浏览无需登录。若读取本人数据或原图：有本人使用授权后，先运行 `buct auth check --site visual`；允许复用当前配置，再试原查询。收到 `AUTH_REQUIRED` 时，用 `--after-auth-error` 查看下一步；只将必要的登录命令交给本人在同设备终端执行。

使用命名配置时，把同一个 `--profile <配置>` 放在平台名之前。不要向用户索取密码、短信或图形验证码、Cookie 或票据。登录由本人在相同设备、系统用户和配置下完成。

## 常用命令

| 命令 | 用途 |
| --- | --- |
| `buct visual home` | 画廊首页 |
| `buct visual photos --query 校园 --limit 5` | 关键词查照片 |
| `buct visual taxonomy` | 分类与标签 |
| `buct visual photo <照片ID>` | 查看照片详情 |

查看 `buct visual --help` 获取其余选项。先检查 JSON 的 `ok`；报错时区分授权、网络和参数问题，不用样例值补齐。

## 边界

获取或下载图片不等于有第三方使用权；注明出处及可核对的授权，未经确认不要复用或转发原图。

## 来源与许可

改编自社区项目 BUCT One Skills；协议来源 STAR-10086/buct-one，非北京化工大学官方工具。 [上游 BUCT One](https://github.com/STAR-10086/buct-one)；本 Skill 按 GPL-3.0-only 许可分发，全文见 `references/license.txt`。
