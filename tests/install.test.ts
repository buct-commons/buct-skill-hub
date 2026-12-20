import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getInstallMethods, installTargets, type InstallSpec } from '../web/src/lib/install.ts';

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
