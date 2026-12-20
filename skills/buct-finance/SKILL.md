---
name: buct-finance
description: "查询本人学生收入、实收、退费及减免明细。不提供报销、审批、支付或修改。"
license: GPL-3.0-only
compatibility: "BUCT One CLI 0.1.1；Python 3.10 或更高。"
metadata:
  title: "我的财务"
  category: campus
  permissions: read-only
  maintainer: BUCT Skill Hub
  version: "1.0.0"
  provenance: "改编自社区项目 BUCT One Skills；协议来源 STAR-10086/buct-one，非北京化工大学官方工具。"
  aliases: "财务查询、学费、学生收入、退费、减免"
  example: "帮我看看今年有没有到账的退费。"
---

# 我的财务

## 使用前

先用 `buct --version` 检查是否已有兼容的 0.1.1。只导入 Skill 时不安装 CLI、不登录；如用户也授权安装依赖：发布者为 buct-commons。到 [BUCT One CLI v0.1.1](https://github.com/buct-commons/buct-one-cli/releases/tag/v0.1.1) 下载 `buct_one_cli-0.1.1-py3-none-any.whl`；其 SHA-256 应为 `0aab79204723336dd1703d2181cc7a0c7b405f23aee5a63b54bd4ea012cb7e00`。在 Python 3.10+ 的隔离环境中安装：`pipx install ./buct_one_cli-0.1.1-py3-none-any.whl`。 安装后用 `buct --version` 和 `buct finance --help` 核对，不需要校园账号。

## 认证

有本人使用授权后，先运行 `buct auth check --site finance`；允许复用当前配置，再试原查询。收到 `AUTH_REQUIRED` 时，用 `--after-auth-error` 查看下一步；只将必要的登录命令交给本人在同设备终端执行。

使用命名配置时，把同一个 `--profile <配置>` 放在平台名之前。不要向用户索取密码、短信或图形验证码、Cookie 或票据。登录由本人在相同设备、系统用户和配置下完成。

## 常用命令

| 命令 | 用途 |
| --- | --- |
| `buct finance menu` | 可用查询菜单 |
| `buct finance income` | 学生收入明细 |
| `buct finance receipts` | 学生实收明细 |
| `buct finance refunds` | 退费明细 |
| `buct finance waivers` | 减免明细 |

查看 `buct finance --help` 获取其余选项。先检查 JSON 的 `ok`；报错时区分授权、网络和参数问题，不用样例值补齐。

## 边界

给出用户所问的明细或汇总，并说明查询年份；不披露无关的身份、付款及账户信息。

## 来源与许可

改编自社区项目 BUCT One Skills；协议来源 STAR-10086/buct-one，非北京化工大学官方工具。 [上游 BUCT One](https://github.com/STAR-10086/buct-one)；本 Skill 按 GPL-3.0-only 许可分发，全文见 `references/license.txt`。
