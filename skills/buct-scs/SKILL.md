---
name: buct-scs
description: "查看第二课堂活动、五育综测与自评记录。可在本人确认后提交、撤销或上传指定证明。"
license: GPL-3.0-only
compatibility: "BUCT One CLI 0.1.1；Python 3.10 或更高。"
metadata:
  title: "第二课堂与五育综测"
  category: research
  permissions: campus-write
  maintainer: BUCT Skill Hub
  version: "1.0.0"
  provenance: "改编自社区项目 BUCT One Skills；协议来源 STAR-10086/buct-one，非北京化工大学官方工具。"
  aliases: "二课、五育综测、德智体美劳、自评申报"
  example: "查看我的五育综测分项和当前自评窗口，先不提交。"
---

# 第二课堂与五育综测

## 使用前

先用 `buct --version` 检查是否已有兼容的 0.1.1。只导入 Skill 时不安装 CLI、不登录；如用户也授权安装依赖：发布者为 buct-commons。到 [BUCT One CLI v0.1.1](https://github.com/buct-commons/buct-one-cli/releases/tag/v0.1.1) 下载 `buct_one_cli-0.1.1-py3-none-any.whl`；其 SHA-256 应为 `0aab79204723336dd1703d2181cc7a0c7b405f23aee5a63b54bd4ea012cb7e00`。在 Python 3.10+ 的隔离环境中安装：`pipx install ./buct_one_cli-0.1.1-py3-none-any.whl`。 安装后用 `buct --version` 和 `buct scs --help` 核对，不需要校园账号。

## 认证

有本人使用授权后，先运行 `buct auth check --site scs`；允许复用当前配置，再试原查询。收到 `AUTH_REQUIRED` 时，用 `--after-auth-error` 查看下一步；只将必要的登录命令交给本人在同设备终端执行。

使用命名配置时，把同一个 `--profile <配置>` 放在平台名之前。不要向用户索取密码、短信或图形验证码、Cookie 或票据。登录由本人在相同设备、系统用户和配置下完成。

## 常用命令

| 命令 | 用途 |
| --- | --- |
| `buct scs overview` | 综测和分项概况 |
| `buct scs activities` | 第二课堂活动 |
| `buct scs self-eval window` | 自评窗口 |
| `buct scs self-eval history` | 自评历史 |

查看 `buct scs --help` 获取其余选项。先检查 JSON 的 `ok`；报错时区分授权、网络和参数问题，不用样例值补齐。

## 边界

上传、提交和撤销前，先确认本人、学期、项目、文件及影响。收到明确确认后才能按帮助加入 `--yes`；不批量提报或传未授权的证明。

## 来源与许可

改编自社区项目 BUCT One Skills；协议来源 STAR-10086/buct-one，非北京化工大学官方工具。 [上游 BUCT One](https://github.com/STAR-10086/buct-one)；本 Skill 按 GPL-3.0-only 许可分发，全文见 `references/license.txt`。
