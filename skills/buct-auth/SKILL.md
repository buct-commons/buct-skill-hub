---
name: buct-auth
description: "检查北化校园平台登录状态，区分本地账号配置，并指导本人完成必要的登录或验证。适合会话过期和授权故障，不查询业务数据。"
license: GPL-3.0-only
compatibility: "BUCT One CLI 0.1.1；Python 3.10 或更高。"
metadata:
  title: "北化账号与会话"
  category: intro
  permissions: account-session
  maintainer: BUCT Skill Hub
  version: "1.0.0"
  provenance: "改编自社区项目 BUCT One Skills；协议来源 STAR-10086/buct-one，非北京化工大学官方工具。"
  aliases: "北化登录、统一认证、会话、验证码"
  example: "帮我检查北化在线是否需要重新登录。"
---

# 北化账号与会话

## 使用前

先用 `buct --version` 检查是否已有兼容的 0.1.1。只导入 Skill 时不安装 CLI、不登录；如用户也授权安装依赖：发布者为 buct-commons。到 [BUCT One CLI v0.1.1](https://github.com/buct-commons/buct-one-cli/releases/tag/v0.1.1) 下载 `buct_one_cli-0.1.1-py3-none-any.whl`；其 SHA-256 应为 `0aab79204723336dd1703d2181cc7a0c7b405f23aee5a63b54bd4ea012cb7e00`。在 Python 3.10+ 的隔离环境中安装：`pipx install ./buct_one_cli-0.1.1-py3-none-any.whl`。 安装后用 `buct --version` 和 `buct auth --help` 核对，不需要校园账号。

## 认证

只检查目标平台，`cached` / `on_demand` 不代表服务端验证成功。若返回 `user_action_required`，人工核对下一步，只向本人展示对应命令，不代填凭据。

使用命名配置时，把同一个 `--profile <配置>` 放在平台名之前。不要向用户索取密码、短信或图形验证码、Cookie 或票据。登录由本人在相同设备、系统用户和配置下完成。

## 常用命令

| 命令 | 用途 |
| --- | --- |
| `buct auth check --site theol` | 检查目标平台；把 theol 换成需要访问的站点 |
| `buct auth status` | 查看本地会话概况，不输出凭据 |

查看 `buct auth --help` 获取其余选项。先检查 JSON 的 `ok`；报错时区分授权、网络和参数问题，不用样例值补齐。

## 边界

本人登录：统一认证 `buct auth login --service theol`（按目标替换）；只有要求短信时再运行 `buct auth verify`。研究生 `buct gmis login` 然后 `buct gmis login --continue`；一卡通 `buct ecard login`。不同人用不同的 `--profile`。不要导出或转移会话。

## 来源与许可

改编自社区项目 BUCT One Skills；协议来源 STAR-10086/buct-one，非北京化工大学官方工具。 [上游 BUCT One](https://github.com/STAR-10086/buct-one)；本 Skill 按 GPL-3.0-only 许可分发，全文见 `references/license.txt`。
