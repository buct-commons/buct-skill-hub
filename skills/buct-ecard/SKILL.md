---
name: buct-ecard
description: "查询校园卡余额、消费流水、分类统计，并管理本人本地校园卡会话；不提供充值或付款。"
license: GPL-3.0-only
compatibility: "BUCT One CLI 0.1.1；Python 3.10 或更高。"
metadata:
  title: "校园一卡通"
  category: campus
  permissions: account-session
  maintainer: BUCT Skill Hub
  version: "1.0.0"
  provenance: "改编自社区项目 BUCT One Skills；协议来源 STAR-10086/buct-one，非北京化工大学官方工具。"
  aliases: "校园卡、饭卡、校园卡余额、消费流水"
  example: "帮我查校园卡余额和上月消费趋势。"
---

# 校园一卡通

## 使用前

先用 `buct --version` 检查是否已有兼容的 0.1.1。只导入 Skill 时不安装 CLI、不登录；如用户也授权安装依赖：发布者为 buct-commons。到 [BUCT One CLI v0.1.1](https://github.com/buct-commons/buct-one-cli/releases/tag/v0.1.1) 下载 `buct_one_cli-0.1.1-py3-none-any.whl`；其 SHA-256 应为 `0aab79204723336dd1703d2181cc7a0c7b405f23aee5a63b54bd4ea012cb7e00`。在 Python 3.10+ 的隔离环境中安装：`pipx install ./buct_one_cli-0.1.1-py3-none-any.whl`。 安装后用 `buct --version` 和 `buct ecard --help` 核对，不需要校园账号。

## 认证

先 `buct auth check --site ecard`。需要登录时请本人执行 `buct ecard login`，使用本人校园卡查询密码；不通过对话传递。

使用命名配置时，把同一个 `--profile <配置>` 放在平台名之前。不要向用户索取密码、短信或图形验证码、Cookie 或票据。登录由本人在相同设备、系统用户和配置下完成。

## 常用命令

| 命令 | 用途 |
| --- | --- |
| `buct ecard status` | 检查本地会话状态 |
| `buct ecard account` | 余额与卡状态 |
| `buct ecard transactions` | 消费和充值流水 |
| `buct ecard activity` | 消费趋势与商户分类 |

查看 `buct ecard --help` 获取其余选项。先检查 JSON 的 `ok`；报错时区分授权、网络和参数问题，不用样例值补齐。

## 边界

`logout` / `clear` 修改本地会话，要在明确确认后才加 `--yes`；不会清理其他平台。密码错误或卡锁定时停止重试。

## 来源与许可

改编自社区项目 BUCT One Skills；协议来源 STAR-10086/buct-one，非北京化工大学官方工具。 [上游 BUCT One](https://github.com/STAR-10086/buct-one)；本 Skill 按 GPL-3.0-only 许可分发，全文见 `references/license.txt`。
