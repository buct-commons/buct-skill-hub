---
name: buct-electricity
description: "按校区、楼栋和房间查找电表，查询授权房间的电量或电费余量；东区可区分照明与空调表。"
license: GPL-3.0-only
compatibility: "BUCT One CLI 0.1.1；Python 3.10 或更高。"
metadata:
  title: "宿舍电费"
  category: campus
  permissions: read-only
  maintainer: BUCT Skill Hub
  version: "1.0.0"
  provenance: "改编自社区项目 BUCT One Skills；协议来源 STAR-10086/buct-one，非北京化工大学官方工具。"
  aliases: "宿舍电费、电量、电表、双表"
  example: "帮我查我宿舍的照明和空调表还有多少余量。"
---

# 宿舍电费

## 使用前

先用 `buct --version` 检查是否已有兼容的 0.1.1。只导入 Skill 时不安装 CLI、不登录；如用户也授权安装依赖：发布者为 buct-commons。到 [BUCT One CLI v0.1.1](https://github.com/buct-commons/buct-one-cli/releases/tag/v0.1.1) 下载 `buct_one_cli-0.1.1-py3-none-any.whl`；其 SHA-256 应为 `0aab79204723336dd1703d2181cc7a0c7b405f23aee5a63b54bd4ea012cb7e00`。在 Python 3.10+ 的隔离环境中安装：`pipx install ./buct_one_cli-0.1.1-py3-none-any.whl`。 安装后用 `buct --version` 和 `buct electricity --help` 核对，不需要校园账号。

## 认证

离线字典不需登录。联网查余量只查本人有权限的房间；若网关要求额外授权或维护者配置，停止并报明条件，不收集或转移凭据。

使用命名配置时，把同一个 `--profile <配置>` 放在平台名之前。不要向用户索取密码、短信或图形验证码、Cookie 或票据。登录由本人在相同设备、系统用户和配置下完成。

## 常用命令

| 命令 | 用途 |
| --- | --- |
| `buct electricity buildings` | 从离线字典查楼栋 |
| `buct electricity rooms --campus 东区 --room <房号>` | 在离线字典查房间或电表编号 |
| `buct electricity balance --help` | 查看余额查询所需参数 |

查看 `buct electricity --help` 获取其余选项。先检查 JSON 的 `ok`；报错时区分授权、网络和参数问题，不用样例值补齐。

## 边界

同名房间先核对校区、楼栋和电表类型。没有确认的结果就报告未查到，不将离线房间信息当余额。

## 来源与许可

改编自社区项目 BUCT One Skills；协议来源 STAR-10086/buct-one，非北京化工大学官方工具。 [上游 BUCT One](https://github.com/STAR-10086/buct-one)；本 Skill 按 GPL-3.0-only 许可分发，全文见 `references/license.txt`。
