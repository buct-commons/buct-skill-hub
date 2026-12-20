---
name: buct-gmis
description: "查询研究生课表、成绩、学期和课程目录。研究生系统需要独立登录；不用于本科教务或选退课。"
license: GPL-3.0-only
compatibility: "BUCT One CLI 0.1.1；Python 3.10 或更高。"
metadata:
  title: "研究生教务"
  category: research
  permissions: read-only
  maintainer: BUCT Skill Hub
  version: "1.0.0"
  provenance: "改编自社区项目 BUCT One Skills；协议来源 STAR-10086/buct-one，非北京化工大学官方工具。"
  aliases: "研究生教务、研究生课表、南软、研究生成绩"
  example: "查我当前学期的研究生课表和已选课程。"
---

# 研究生教务

## 使用前

先用 `buct --version` 检查是否已有兼容的 0.1.1。只导入 Skill 时不安装 CLI、不登录；如用户也授权安装依赖：发布者为 buct-commons。到 [BUCT One CLI v0.1.1](https://github.com/buct-commons/buct-one-cli/releases/tag/v0.1.1) 下载 `buct_one_cli-0.1.1-py3-none-any.whl`；其 SHA-256 应为 `0aab79204723336dd1703d2181cc7a0c7b405f23aee5a63b54bd4ea012cb7e00`。在 Python 3.10+ 的隔离环境中安装：`pipx install ./buct_one_cli-0.1.1-py3-none-any.whl`。 安装后用 `buct --version` 和 `buct gmis --help` 核对，不需要校园账号。

## 认证

用 `buct auth check --site gmis` 检查。需要登录时由本人运行 `buct gmis login`、查看本机验证码图片，再执行 `buct gmis login --continue`。统一认证不能代替研究生系统登录。

使用命名配置时，把同一个 `--profile <配置>` 放在平台名之前。不要向用户索取密码、短信或图形验证码、Cookie 或票据。登录由本人在相同设备、系统用户和配置下完成。

## 常用命令

| 命令 | 用途 |
| --- | --- |
| `buct gmis terms` | 可选学期和当前学期 |
| `buct gmis schedule` | 当前课表 |
| `buct gmis grades` | 成绩和绩点 |
| `buct gmis selected` | 已选课程 |

查看 `buct gmis --help` 获取其余选项。先检查 JSON 的 `ok`；报错时区分授权、网络和参数问题，不用样例值补齐。

## 边界

`exams` 不受支持；不要把这个结果解释成没有考试。`grades --term` 不保证由服务端过滤成绩；按课程核对归属。

## 来源与许可

改编自社区项目 BUCT One Skills；协议来源 STAR-10086/buct-one，非北京化工大学官方工具。 [上游 BUCT One](https://github.com/STAR-10086/buct-one)；本 Skill 按 GPL-3.0-only 许可分发，全文见 `references/license.txt`。
