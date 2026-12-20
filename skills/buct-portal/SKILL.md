---
name: buct-portal
description: "查询校历、教学周、通知公告、个人日程、在借图书和办事入口。适用于“i北化在哪办”“这周第几周”等问题。"
license: GPL-3.0-only
compatibility: "BUCT One CLI 0.1.1；Python 3.10 或更高。"
metadata:
  title: "i北化信息门户"
  category: campus
  permissions: read-only
  maintainer: BUCT Skill Hub
  version: "1.0.0"
  provenance: "改编自社区项目 BUCT One Skills；协议来源 STAR-10086/buct-one，非北京化工大学官方工具。"
  aliases: "i北化、校历、教学周、借书、校内通知"
  example: "帮我查本周教学周和校内活动。"
---

# i北化信息门户

## 使用前

先用 `buct --version` 检查是否已有兼容的 0.1.1。只导入 Skill 时不安装 CLI、不登录；如用户也授权安装依赖：发布者为 buct-commons。到 [BUCT One CLI v0.1.1](https://github.com/buct-commons/buct-one-cli/releases/tag/v0.1.1) 下载 `buct_one_cli-0.1.1-py3-none-any.whl`；其 SHA-256 应为 `0aab79204723336dd1703d2181cc7a0c7b405f23aee5a63b54bd4ea012cb7e00`。在 Python 3.10+ 的隔离环境中安装：`pipx install ./buct_one_cli-0.1.1-py3-none-any.whl`。 安装后用 `buct --version` 和 `buct portal --help` 核对，不需要校园账号。

## 认证

有本人使用授权后，先运行 `buct auth check --site portal`；允许复用当前配置，再试原查询。收到 `AUTH_REQUIRED` 时，用 `--after-auth-error` 查看下一步；只将必要的登录命令交给本人在同设备终端执行。

使用命名配置时，把同一个 `--profile <配置>` 放在平台名之前。不要向用户索取密码、短信或图形验证码、Cookie 或票据。登录由本人在相同设备、系统用户和配置下完成。

## 常用命令

| 命令 | 用途 |
| --- | --- |
| `buct portal calendar` | 校历与教学周 |
| `buct portal news list --column notice --limit 10` | 最近通知公告 |
| `buct portal schedule` | 当前周日程 |
| `buct portal books` | 本人在借图书及应还日期 |
| `buct portal services --keyword 证明` | 筛选办事服务入口 |

查看 `buct portal --help` 获取其余选项。先检查 JSON 的 `ok`；报错时区分授权、网络和参数问题，不用样例值补齐。

## 边界

按北京时间解释日期和教学周。校内公告如有非公开内容，不能默认转发或公开。

## 来源与许可

改编自社区项目 BUCT One Skills；协议来源 STAR-10086/buct-one，非北京化工大学官方工具。 [上游 BUCT One](https://github.com/STAR-10086/buct-one)；本 Skill 按 GPL-3.0-only 许可分发，全文见 `references/license.txt`。
