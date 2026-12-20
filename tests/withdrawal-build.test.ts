import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { basename, join, resolve, sep } from 'node:path';
import { test } from 'node:test';
import { auditBundle, auditOrigin, parseReleaseManifest } from '../scripts/check-promotion.ts';
import { parseSkill } from '../scripts/validate.ts';

const testSkills = ['fixture-single', 'fixture-archive'];

test('release can withdraw the entire catalog and no longer serve its old URLs', async (t) => {
  const scratch = mkdtempSync(join(tmpdir(), 'buct-withdrawal-build-'));
  t.after(() => rmSync(scratch, { recursive: true, force: true }));
  const repo = join(scratch, 'repo');
  mkdirSync(repo);
  // Use the real site but a fixed synthetic inventory, independent of withdrawals.
  for (const path of ['.gitignore', 'astro.config.mjs', 'tsconfig.json', 'package.json', 'scripts', 'web']) {
    cpSync(path, join(repo, path), { recursive: true, filter: (entry) => !basename(entry).startsWith('.generated') });
  }
  mkdirSync(join(repo, 'release'));
  cpSync('release/project.json', join(repo, 'release/project.json'));
  writeFileSync(join(repo, 'release/revocations.json'), '[]\n');
  const reviews = testSkills.map((name, i) => {
    const skillDir = join(repo, 'skills', name);
    mkdirSync(skillDir, { recursive: true });
    writeFileSync(join(skillDir, 'SKILL.md'), `---
name: ${name}
description: Synthetic withdrawal regression fixture.
license: CC-BY-4.0
metadata:
  category: intro
  permissions: read-only
  maintainer: Build fixture
  version: "1.0.0"
  provenance: Synthetic test input, not for publication.
---

# Fixture for withdrawal testing

Use only in the isolated test build.
`);
    if (i) {
      mkdirSync(join(skillDir, 'references'));
      writeFileSync(join(skillDir, 'references', 'guide.md'), '# Synthetic reference\n');
    }
    const { version, contentDigest } = parseSkill(skillDir);
    return { name, version, contentDigest, pullRequest: `https://github.com/example/testing/pull/${i + 1}`, reviewedAt: '2026-12-20T00:00:00Z' };
  });
  writeFileSync(join(repo, 'release/reviews.json'), JSON.stringify(reviews));
  const dependencies = resolve('node_modules');
  const fixtureDependencies = join(repo, 'node_modules');
  mkdirSync(fixtureDependencies);
  for (const entry of readdirSync(dependencies, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.name === 'astro') continue;
    symlinkSync(join(dependencies, entry.name), join(fixtureDependencies, entry.name), 'junction');
  }
  // ClientRouter has Astro virtual styles. Keep the component and its Vite metadata under the same fixture root.
  cpSync(join(dependencies, 'astro'), join(fixtureDependencies, 'astro'), { recursive: true, dereference: true });
  const env = { ...process.env, ASTRO_TELEMETRY_DISABLED: '1', GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' };
  delete env.BUCT_PREVIOUS_DIST;
  const run = (command: string, ...args: string[]) => execFileSync(command, args, { cwd: repo, env, encoding: 'utf8', timeout: 30_000 });
  const commit = (message: string) => {
    run('git', 'add', '.');
    run('git', '-c', 'user.name=Build Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', message);
  };
  const build = () => {
    run(process.execPath, 'scripts/build-registry.ts', '--release');
    run(process.execPath, 'node_modules/astro/bin/astro.mjs', 'build');
    return run(process.execPath, 'scripts/check-dist.ts', '--release');
  };

  run('git', 'init', '-q');
  commit('Fixture with live catalog');
  build();
  const dist = join(repo, 'dist');
  const before = parseReleaseManifest(readFileSync(join(dist, 'release-manifest.json')));
  assert.deepEqual(before.skills.map(({ name }) => name).sort(), [...testSkills].sort());
  assert.deepEqual(new Set(before.skills.map(({ discovery }) => discovery.type)), new Set(['skill-md', 'archive']));
  const revocations = before.skills.map(({ name, version }) => ({ name, version, reason: 'Fixture withdrawal' }));
  env.BUCT_PREVIOUS_DIST = join(scratch, 'previous-dist');
  renameSync(dist, env.BUCT_PREVIOUS_DIST);
  writeFileSync(join(repo, 'release/revocations.json'), JSON.stringify(revocations));
  commit('Fixture withdrawal');

  assert.match(build(), /verified 0 detail routes/u);
  assert.match(readFileSync(join(dist, 'index.html'), 'utf8'), /暂无可安装的 Skill/u);
  assert.doesNotMatch(readFileSync(join(dist, 'guide/index.html'), 'utf8'), /href="\/skills\/find-buct-skill\//u);
  assert.doesNotMatch(readFileSync(join(dist, 'contribute/index.html'), 'utf8'), /href="\/skills\/buct-skill-pr\//u);
  assert.deepEqual(JSON.parse(readFileSync(join(dist, '.well-known/agent-skills/search-index.json'), 'utf8')).skills, []);
  const bundle = auditBundle(dist, revocations, [before]);
  assert.equal(bundle.pages, 0);
  assert.equal(bundle.packages, 0);
  const former = new Set(before.skills.flatMap(({ name, discovery, downloadZip }) => [`/skills/${name}/`, discovery.url, downloadZip.url]));
  assert.deepEqual(bundle.withdrawn, former);

  const server = createServer((req, res) => {
    const pathname = new URL(req.url ?? '/', 'http://127.0.0.1').pathname;
    const file = resolve(dist, `.${pathname}`, ...(pathname.endsWith('/') ? ['index.html'] : []));
    if (!file.startsWith(dist + sep)) return res.writeHead(404).end();
    try { res.end(readFileSync(file)); }
    catch (error) { res.writeHead((error as NodeJS.ErrnoException).code === 'ENOENT' ? 404 : 500).end(); }
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  t.after(() => { server.close(); server.closeAllConnections(); });
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  await auditOrigin(`http://127.0.0.1:${address.port}`, bundle, true);
});
