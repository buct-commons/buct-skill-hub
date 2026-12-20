import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getDiscoveryPrompt, getInstallMethods, installTargets, type InstallSpec } from '../web/src/lib/install.ts';

const spec: InstallSpec = {
  name: 'find-buct-skill', version: '1.2.0',
  discoveryDigest: `sha256:${'c'.repeat(64)}`, zipDigest: `sha256:${'d'.repeat(64)}`,
  cliVersion: '1.11.0', releaseOrigin: 'https://registry.example.net', preview: false,
};

test('release command defaults to the universal project skill directory without skipping confirmation', () => {
  const { command, prompt } = getInstallMethods(spec, 'http://127.0.0.1:3000');
  assert.equal(command, "npx skills@1.11.0 add 'https://registry.example.net' --skill find-buct-skill --agent universal --project --no-telemetry");
  assert.ok(prompt.includes(command));
  assert.ok(prompt.includes(spec.discoveryDigest));
  assert.ok(prompt.includes(spec.zipDigest));
  assert.match(prompt, /等我确认后再安装/u);
  assert.match(prompt, /若目标已有同名 Skill，先告知我并停止，不要直接覆盖/u);
  assert.match(prompt, /find-skills，请选 No/u);
  assert.match(prompt, /\.agents\/skills\/find-buct-skill/u);
});

test('ZIP instructions use the selected project path and only an exact verified release URL', () => {
  const zip = `/artifacts/${spec.name}/${spec.zipDigest.replace(':', '-')}/${spec.name}.zip`;
  const release = getInstallMethods(spec, undefined, 'claude-code', zip);
  assert.equal(release.destination, '.claude/skills/find-buct-skill/');
  assert.ok(release.prompt.includes(spec.releaseOrigin + zip));
  assert.match(release.prompt, /SHA-256.*没有越界路径或符号链接/u);
  assert.match(release.prompt, /scripts\/.*保留目录结构和脚本执行位.*不要在安装时运行脚本/u);
  assert.match(release.prompt, /只安装 Skill 时，报告缺失的 CLI 即可/u);
  assert.match(release.prompt, /复用兼容的 CLI/u);
  assert.match(release.prompt, /按作者注明的发布渠道、固定版本及验证方式操作/u);
  assert.match(release.prompt, /不要把依赖安装授权视为登录或执行业务写操作的授权/u);
  assert.match(release.prompt, /在自己的浏览器或终端完成，不索取令牌/u);
  for (const path of ['https://elsewhere.example/archive.zip', `/mirror${zip}`, zip.replace('sha256-d', 'sha256-f')]) {
    const invalid = getInstallMethods(spec, undefined, 'claude-code', path);
    assert.ok(!invalid.prompt.includes(path));
    assert.match(invalid.prompt, /请让我提供从详情页下载的 ZIP/u);
  }
  assert.doesNotMatch(getInstallMethods({ ...spec, preview: true }, 'http://localhost:4321', 'universal', zip).prompt, /https?:\/\/[^ ]+\.zip/u);
});

test('Agent discovery bootstraps from the trusted indexes without installing automatically', () => {
  const prompt = getDiscoveryPrompt(spec.releaseOrigin)!;
  for (const file of ['search-index.json', 'index.json']) assert.ok(prompt.includes(`${spec.releaseOrigin}/.well-known/agent-skills/${file}`));
  assert.match(prompt, /没有匹配就明确说没有/u);
  assert.match(prompt, /不要直接安装/u);
  assert.match(prompt, /等我明确确认/u);
  assert.match(prompt, /区分单文件和 ZIP.*scripts\/.*执行位，不运行脚本/u);
  assert.match(prompt, /只导入 Skill 时不要安装外部 CLI 或登录/u);
  assert.equal(getDiscoveryPrompt('http://127.0.0.1:4321'), null);
  assert.equal(getDiscoveryPrompt('https://example.com/subpath'), null);
});

test('incompatible agents use their own project skill directories', () => {
  assert.deepEqual(installTargets.map(({ id }) => id), ['universal', 'claude-code', 'trae-cn', 'qwen-code', 'lingma', 'codebuddy', 'iflow-cli', 'qoder-cn']);
  for (const [id, path] of [['claude-code', '.claude/skills'], ['trae-cn', '.trae/skills'], ['qwen-code', '.qwen/skills'], ['lingma', '.lingma/skills'], ['codebuddy', '.codebuddy/skills'], ['iflow-cli', '.iflow/skills'], ['qoder-cn', '.qoder/skills']] as const) {
    const { command, prompt } = getInstallMethods(spec, undefined, id);
    assert.equal(command, `npx skills@1.11.0 add 'https://registry.example.net' --skill find-buct-skill --agent ${id} --project --no-telemetry`);
    assert.ok(prompt.includes(`${path}/find-buct-skill/`));
  }
});

test('only preview on loopback can advertise a preview install command', () => {
  const preview = { ...spec, preview: true };
  for (const local of ['http://127.0.0.1:3000', 'http://localhost:3000', 'http://[::1]:3000']) {
    const { command, prompt } = getInstallMethods(preview, local);
    assert.ok(command?.includes(`'${local}'`));
    assert.match(prompt, /未经正式审核/u);
  }
  for (const invalid of [undefined, 'https://preview.example.net', 'http://localhost.example.net', 'http://localhost:3000/path', 'http://other@localhost:3000']) {
    const { command, prompt } = getInstallMethods(preview, invalid);
    assert.equal(command, null);
    assert.match(prompt, /ZIP 方式/u);
    assert.doesNotMatch(prompt, /\bnpx\b/u);
  }
});

test('no command is emitted for unconfigured or unsafe release input', () => {
  for (const override of [{ releaseOrigin: null }, { releaseOrigin: 'https://registry.example.net/path' }, { releaseOrigin: 'http://registry.example.net' }, { name: 'one;more' }, { cliVersion: 'latest' }]) {
    const { command, prompt } = getInstallMethods({ ...spec, ...override });
    assert.equal(command, null);
    assert.ok(prompt.includes(spec.zipDigest));
  }
});
