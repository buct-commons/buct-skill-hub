---
name: buct-hub
description: "定位北化校园需求对应的平台和 Skill，适合跨平台课表、作业与校园日程。已经明确平台时，使用对应 Skill。"
license: GPL-3.0-only
compatibility: "BUCT One CLI 0.1.1；Python 3.10 或更高。"
metadata:
  title: "北化校园能力导航"
  category: intro
  permissions: read-only
  maintainer: BUCT Skill Hub
  version: "1.0.0"
  provenance: "改编自社区项目 BUCT One Skills；协议来源 STAR-10086/buct-one，非北京化工大学官方工具。"
  aliases: "校园助手、北化中枢、校园日程、跨平台"
  example: "把本周课表和北化在线待交作业汇总一下。"
---

# 北化校园能力导航

## 使用前

先用 `buct --version` 检查是否已有兼容的 0.1.1。只导入 Skill 时不安装 CLI、不登录；如用户也授权安装依赖：发布者为 buct-commons。到 [BUCT One CLI v0.1.1](https://github.com/buct-commons/buct-one-cli/releases/tag/v0.1.1) 下载 `buct_one_cli-0.1.1-py3-none-any.whl`；其 SHA-256 应为 `0aab79204723336dd1703d2181cc7a0c7b405f23aee5a63b54bd4ea012cb7e00`。在 Python 3.10+ 的隔离环境中安装：`pipx install ./buct_one_cli-0.1.1-py3-none-any.whl`。 安装后用 `buct --version` 和 `buct hub --help` 核对，不需要校园账号。

## 认证

路由不等于授权。只加载用户需求明确指向的平台 Skill；需要登录时，按该平台的说明由本人处理。

使用命名配置时，把同一个 `--profile <配置>` 放在平台名之前。不要向用户索取密码、短信或图形验证码、Cookie 或票据。登录由本人在相同设备、系统用户和配置下完成。

## 常用命令

| 命令 | 用途 |
| --- | --- |
| `buct hub platforms` | 列出 CLI 支持的平台 |
| `buct hub route "本周课表和待交作业"` | 建议目标平台，不执行查询 |
| `buct hub doctor` | 检查 CLI 和本地会话状态 |

查看 `buct hub --help` 获取其余选项。先检查 JSON 的 `ok`；报错时区分授权、网络和参数问题，不用样例值补齐。

## 边界

本科课表用 `buct-jwglxt`，研究生课表用 `buct-gmis`，作业用 `buct-theol`，校历用 `buct-portal`。校园生活可按需查一卡通、网费和电费。若缺少对应 Skill，可用 Hub 查找后单独安装。若用户要改业务记录，转交对应 Skill 的写入确认流程；不要由导航指令代办。

## 来源与许可

改编自社区项目 BUCT One Skills；协议来源 STAR-10086/buct-one，非北京化工大学官方工具。 [上游 BUCT One](https://github.com/STAR-10086/buct-one)；本 Skill 按 GPL-3.0-only 许可分发，全文见 `references/license.txt`。
