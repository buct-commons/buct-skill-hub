import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test, type TestContext } from 'node:test';
import { parseSkill } from '../scripts/validate.ts';

const audit = resolve('scripts/check-pr.ts');
const seed = resolve('skills/find-buct-skill');
function repository(t: TestContext) {
  const cwd = mkdtempSync(join(tmpdir(), 'buct-audit-fixture-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const git = (...args: string[]) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const commit = () => { git('add', '-A'); git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'fixture', '--no-gpg-sign'); return git('rev-parse', 'HEAD'); };
  git('init', '-q');
  writeFileSync(join(cwd, 'base.txt'), 'fixture');
  mkdirSync(join(cwd, 'skills'));
  return { cwd, commit, git, run: (base: string, head: string) => spawnSync(process.execPath, [audit, base, head], { cwd, encoding: 'utf8' }) };
}

test('contribution audit accepts exactly one vetted Skill from Git objects', (t) => {
  const repo = repository(t);
  const base = repo.commit();
  cpSync(seed, join(repo.cwd, 'skills/find-buct-skill'), { recursive: true });
  const result = repo.run(base, repo.commit());
  assert.equal(result.status, 0, result.stderr);
  const { name, version, contentDigest } = parseSkill(seed);
  assert.equal(result.stdout.trim(), `${name}@${version}  ${contentDigest}`);
});

test('contribution audit preserves the Git script mode without executing the script', (t) => {
  const repo = repository(t);
  const base = repo.commit();
  const location = join(repo.cwd, 'skills/find-buct-skill');
  cpSync(seed, location, { recursive: true });
  const scripts = join(location, 'scripts');
  mkdirSync(scripts);
  const script = join(scripts, 'check-cli');
  writeFileSync(script, '#!/bin/sh\ntouch script-executed\nexit 42\n');
  chmodSync(script, 0o755);
  const result = repo.run(base, repo.commit());
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, new RegExp(parseSkill(location).contentDigest));
  assert.equal(existsSync(join(repo.cwd, 'script-executed')), false);

  chmodSync(join(location, 'SKILL.md'), 0o755);
  const executableDocument = repo.run(base, repo.commit());
  assert.notEqual(executableDocument.status, 0);
  assert.match(executableDocument.stderr, /Unsupported submission file or permission/u);

  chmodSync(join(location, 'SKILL.md'), 0o644);
  symlinkSync('check-cli', join(scripts, 'shortcut'));
  const link = repo.run(base, repo.commit());
  assert.notEqual(link.status, 0);
  assert.match(link.stderr, /Unsupported submission file or permission/u);
});

test('contribution audit rejects mixed changes and no-version updates', (t) => {
  const repo = repository(t);
  const location = join(repo.cwd, 'skills/find-buct-skill');
  cpSync(seed, location, { recursive: true });
  const base = repo.commit();
  const description = join(location, 'SKILL.md');
  writeFileSync(description, `${readFileSync(description, 'utf8')}\nUpdated text.\n`);
  const result = repo.run(base, repo.commit());
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /bump their version/u);
  writeFileSync(join(repo.cwd, 'base.txt'), 'changed');
  const mixed = repo.run(base, repo.commit());
  assert.notEqual(mixed.status, 0);
  assert.match(mixed.stderr, /separately/u);
});

test('a preview seed can graduate via one version-bumped PR, reviewed against current main', (t) => {
  const repo = repository(t);
  const location = join(repo.cwd, 'skills/find-buct-skill');
  cpSync(seed, location, { recursive: true });
  const initial = repo.commit();
  const main = repo.git('branch', '--show-current');
  repo.git('switch', '-c', 'seed-review');
  const file = join(location, 'SKILL.md');
  const { version } = parseSkill(location);
  const [major, minor, patch] = version.split('.');
  const nextVersion = `${major}.${minor}.${BigInt(patch) + 1n}`;
  writeFileSync(file, readFileSync(file, 'utf8').replace(`version: "${version}"`, `version: "${nextVersion}"`));
  const proposal = repo.commit();
  assert.equal(repo.run(initial, proposal).status, 0);
  repo.git('switch', main);
  writeFileSync(join(repo.cwd, 'base.txt'), 'Main advanced');
  const advanced = repo.commit();
  const stale = repo.run(advanced, proposal);
  assert.notEqual(stale.status, 0);
  assert.match(stale.stderr, /current upstream main/u);
  repo.git('switch', 'seed-review');
  repo.git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'merge', '--no-gpg-sign', '--no-edit', main);
  const synced = repo.run(advanced, repo.git('rev-parse', 'HEAD'));
  assert.equal(synced.status, 0, synced.stderr);
  assert.ok(synced.stdout.startsWith(`find-buct-skill@${nextVersion}  sha256:`));
});
