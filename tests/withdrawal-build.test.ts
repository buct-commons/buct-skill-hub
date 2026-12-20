import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { basename, join, resolve, sep } from 'node:path';
import { test } from 'node:test';
import { auditBundle, auditOrigin, parseReleaseManifest } from '../scripts/check-promotion.ts';

test('release can withdraw the entire catalog and no longer serve its old URLs', async (t) => {
  const scratch = mkdtempSync(join(tmpdir(), 'buct-withdrawal-build-'));
  t.after(() => rmSync(scratch, { recursive: true, force: true }));
  const repo = join(scratch, 'repo');
  mkdirSync(repo);
  // This fixture has its own history and never touches the real index or worktree.
  for (const path of ['.gitignore', 'astro.config.mjs', 'tsconfig.json', 'package.json', 'release', 'scripts', 'skills', 'web']) {
    cpSync(path, join(repo, path), { recursive: true, filter: (entry) => !basename(entry).startsWith('.generated') });
  }
  symlinkSync(resolve('node_modules'), join(repo, 'node_modules'), 'dir');
  const env = { ...process.env, ASTRO_TELEMETRY_DISABLED: '1', GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' };
  delete env.BUCT_PREVIOUS_DIST;
  const run = (command: string, ...args: string[]) => execFileSync(command, args, { cwd: repo, env, encoding: 'utf8', timeout: 30_000 });
  const commit = (message: string) => {
    run('git', 'add', '.');
    run('git', '-c', 'user.name=Build Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', message);
  };
  const build = () => {
    run(process.execPath, 'scripts/build-registry.ts', '--release');
    run(process.execPath, 'node_modules/.bin/astro', 'build');
    return run(process.execPath, 'scripts/check-dist.ts', '--release');
  };

  run('git', 'init', '-q');
  commit('Fixture with live catalog');
  build();
  const dist = join(repo, 'dist');
  const before = parseReleaseManifest(readFileSync(join(dist, 'release-manifest.json')));
  assert.ok(before.skills.length > 0);
  const revocations = before.skills.map(({ name, version }) => ({ name, version, reason: 'Fixture withdrawal' }));
  env.BUCT_PREVIOUS_DIST = join(scratch, 'previous-dist');
  renameSync(dist, env.BUCT_PREVIOUS_DIST);
  writeFileSync(join(repo, 'release/revocations.json'), JSON.stringify(revocations));
  commit('Fixture withdrawal');

  assert.match(build(), /verified 0 detail routes/u);
  assert.match(readFileSync(join(dist, 'index.html'), 'utf8'), /暂无可安装的 Skill/u);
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
