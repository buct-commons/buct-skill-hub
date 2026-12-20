---
name: buct-campusnet
description: "查询本人校园网的余额、流量、账单与结算；网络条件不足时可区分实时状态和账单是否可见。"
license: GPL-3.0-only
compatibility: "BUCT One CLI 0.1.1；Python 3.10 或更高。"
metadata:
  title: "校园网账单"
  category: campus
  permissions: read-only
  maintainer: BUCT Skill Hub
  version: "1.0.0"
  provenance: "改编自社区项目 BUCT One Skills；协议来源 STAR-10086/buct-one，非北京化工大学官方工具。"
  aliases: "网费、校园网余额、流量、深澜"
  example: "帮我查校园网本月结算和剩余余额。"
---

# 校园网账单

## 使用前

先用 `buct --version` 检查是否已有兼容的 0.1.1。只导入 Skill 时不安装 CLI、不登录；如用户也授权安装依赖：发布者为 buct-commons。到 [BUCT One CLI v0.1.1](https://github.com/buct-commons/buct-one-cli/releases/tag/v0.1.1) 下载 `buct_one_cli-0.1.1-py3-none-any.whl`；其 SHA-256 应为 `0aab79204723336dd1703d2181cc7a0c7b405f23aee5a63b54bd4ea012cb7e00`。在 Python 3.10+ 的隔离环境中安装：`pipx install ./buct_one_cli-0.1.1-py3-none-any.whl`。 安装后用 `buct --version` 和 `buct campusnet --help` 核对，不需要校园账号。

## 认证

有本人使用授权后，先运行 `buct auth check --site campusnet`；允许复用当前配置，再试原查询。收到 `AUTH_REQUIRED` 时，用 `--after-auth-error` 查看下一步；只将必要的登录命令交给本人在同设备终端执行。

使用命名配置时，把同一个 `--profile <配置>` 放在平台名之前。不要向用户索取密码、短信或图形验证码、Cookie 或票据。登录由本人在相同设备、系统用户和配置下完成。

## 常用命令

| 命令 | 用途 |
| --- | --- |
| `buct campusnet snapshot` | 余额、流量与会话概况 |
| `buct campusnet billing` | 缴费记录 |
| `buct campusnet monthly` | 月度结算 |

查看 `buct campusnet --help` 获取其余选项。先检查 JSON 的 `ok`；报错时区分授权、网络和参数问题，不用样例值补齐。

## 边界

只看用户本人账户；区分校园网内可查和校园外受限。返回部分数据时说明来源与缺失项，不根据网络状态猜测账单。

## 来源与许可

改编自社区项目 BUCT One Skills；协议来源 STAR-10086/buct-one，非北京化工大学官方工具。 [上游 BUCT One](https://github.com/STAR-10086/buct-one)；本 Skill 按 GPL-3.0-only 许可分发，全文见 `references/license.txt`。
