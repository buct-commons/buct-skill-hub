export type InstallSpec = {
  name: string;
  version: string;
  discoveryDigest: string;
  zipDigest: string;
  cliVersion: string;
  releaseOrigin: string | null;
  preview: boolean;
};

export type InstallTarget = { id: string; label: string; path: string; note: string; writeVerified?: true };

export const installTargets: readonly InstallTarget[] = [
  { id: 'universal', label: '通用 Agent', path: '.agents/skills', writeVerified: true, note: '供读取 .agents/skills/ 的 Agent 使用。' },
  { id: 'claude-code', label: 'Claude Code', path: '.claude/skills', writeVerified: true, note: '使用 Claude Code 的项目级目录。' },
  { id: 'trae-cn', label: 'Trae / Trae CN', path: '.trae/skills', note: 'Trae 使用自己的项目级目录。' },
  { id: 'qwen-code', label: 'Qwen Code', path: '.qwen/skills', note: 'Qwen Code 使用自己的项目级目录。' },
  { id: 'lingma', label: '通义灵码 Lingma', path: '.lingma/skills', note: '通义灵码使用自己的项目级目录。' },
  { id: 'codebuddy', label: 'CodeBuddy', path: '.codebuddy/skills', note: 'CodeBuddy 使用自己的项目级目录。' },
  { id: 'iflow-cli', label: 'iFlow CLI', path: '.iflow/skills', note: 'iFlow CLI 使用自己的项目级目录。' },
  { id: 'qoder-cn', label: 'Qoder / Qoder CN', path: '.qoder/skills', writeVerified: true, note: 'Qoder 使用自己的项目级目录。' },
];

function installOrigin(value: string | null, preview: boolean) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.origin !== value) return null;
    if (preview) return ['http:', 'https:'].includes(url.protocol) && /^(localhost|127\.0\.0\.1|\[::1\])$/u.test(url.hostname) ? url.origin : null;
    return url.protocol === 'https:' && !url.port && /^[a-z0-9.-]+$/u.test(url.hostname) ? url.origin : null;
  } catch { return null; }
}

export function getInstallMethods(spec: InstallSpec, browserOrigin?: string, targetId = installTargets[0].id) {
  const origin = installOrigin(spec.preview ? browserOrigin ?? null : spec.releaseOrigin, spec.preview);
  const target = installTargets.find((item) => item.id === targetId) ?? installTargets[0];
  const command = origin && /^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(spec.name) && /^\d+\.\d+\.\d+$/u.test(spec.cliVersion) && /^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(target.id)
    ? `npx skills@${spec.cliVersion} add '${origin}' --skill ${spec.name} --agent ${target.id} --project --no-telemetry`
    : null;
  const prompt = [
    `请帮我在当前项目中为 ${target.label} 安装 BUCT Skill Hub 的 ${spec.name}（v${spec.version}）。${spec.preview ? '这是开发预览，未经正式审核。' : ''}`,
    `请先说明目标项目、安装来源和预计写入路径（${target.path}/${spec.name}/），等我确认后再安装。若目标已有同名 Skill，先告知我并停止，不要直接覆盖。只安装这一个 Skill，不做全局安装，不跳过确认，不执行 Skill 正文中的操作。`,
    ...(command ? [
      `如果能访问 ${origin}，先核对发现索引中该 Skill 的分发摘要为 ${spec.discoveryDigest}。确认后，在目标项目目录运行：`,
      command,
      '如果 CLI 另问要不要安装 find-skills，请选 No；它不是我请求安装的 Skill。',
      '如果你和浏览器不在同一环境、无法访问该地址或 CLI 不可用，请改用下面的 ZIP 方式；如果摘要不符，请停止。',
    ] : []),
    `ZIP 方式：请让我提供从详情页下载的 ZIP。核对 SHA-256（${spec.zipDigest}），检查文件清单，确认后将 SKILL.md 和所有引用文件解压到当前项目的 ${target.path}/${spec.name}/。如已存在同名 Skill，不要直接覆盖。`,
    `如果 ${target.label} 不读取 ${target.path}/，请先说明，并按该 Agent 的官方目录说明处理，不要写入未知位置。`,
    '最后告诉我实际安装的版本、路径和核对结果；未成功就说明原因。',
  ].join('\n\n');
  return { command, prompt };
}
