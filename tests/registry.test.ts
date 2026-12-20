import assert from 'node:assert/strict';
import { chmodSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, symlinkSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { test, type TestContext } from 'node:test';
import { buildRegistry, readReviews, schema } from '../scripts/build-registry.ts';
import { renderMarkdown } from '../scripts/markdown.ts';
import { zip } from '../scripts/zip.ts';
import { digest, parseSkill, readSkills } from '../scripts/validate.ts';

const source = resolve('skills');
const name = 'find-buct-skill';
const fixture = (t: TestContext) => {
  const d = mkdtempSync(join(tmpdir(), 'buct-registry-test-'));
  t.after(() => rmSync(d, { recursive: true, force: true }));
  const skill = join(d, name);
  cpSync(join(source, name), skill, { recursive: true });
  return skill;
};
const update = (skill: string, edit: (text: string) => string) => {
  const file = join(skill, 'SKILL.md');
  writeFileSync(file, edit(readFileSync(file, 'utf8')));
};

test('preview index and package type use exact digest and deterministic bytes', () => {
  const first = buildRegistry({ input: source, mode: 'preview' });
  const second = buildRegistry({ input: source, mode: 'preview' });
  assert.deepEqual(first, second);
  assert.equal(first.index.$schema, schema);
  assert.deepEqual(first.index.skills.map(({ name }) => name), readSkills(source).map(({ name }) => name));
  assert.equal(first.index.skills.find((entry) => entry.name === name)?.type, 'skill-md');
  for (const entry of first.index.skills) {
    const bytes = first.publicFiles.get(entry.url)!;
    assert.equal(digest(bytes), entry.digest);
    assert.ok(entry.url.includes(entry.digest.replace(':', '-')));
  }
  for (const { downloadZip } of first.manifest.skills) assert.equal(digest(first.publicFiles.get(downloadZip.url)!), downloadZip.digest);
});

test('a multi-file skill packages as a deterministic archive', (t) => {
  const input = mkdtempSync(join(tmpdir(), 'buct-registry-archive-'));
  t.after(() => rmSync(input, { recursive: true, force: true }));
  const skill = join(input, name);
  cpSync(join(source, name), skill, { recursive: true });
  mkdirSync(join(skill, 'references'));
  writeFileSync(join(skill, 'references', 'guide.md'), '# Guide\n');
  const first = buildRegistry({ input, mode: 'preview' });
  const second = buildRegistry({ input, mode: 'preview' });
  assert.deepEqual(first, second);
  const [entry] = first.index.skills;
  assert.equal(entry.type, 'archive');
  const bytes = first.publicFiles.get(entry.url)!;
  assert.equal(digest(bytes), entry.digest);
  assert.equal(bytes.readUInt32LE(0), 0x04034b50);
  const [manifestSkill] = first.manifest.skills;
  assert.equal(manifestSkill.references.length, 1);
  assert.match(manifestSkill.readme?.source ?? '', /第一次接触/u);
  assert.deepEqual(bytes, zip([
    { path: 'SKILL.md', bytes: readFileSync(join(source, name, 'SKILL.md')) },
    { path: 'references/guide.md', bytes: Buffer.from('# Guide\n') },
  ]));
});

test('scripts are packaged and review-bound, never rendered as reference pages', (t) => {
  const skill = fixture(t);
  const input = join(skill, '..');
  const scriptDir = join(skill, 'scripts', 'helpers');
  mkdirSync(scriptDir, { recursive: true });
  const tool = join(scriptDir, 'check-cli');
  writeFileSync(tool, '#!/bin/sh\nexit 42\n');
  writeFileSync(join(skill, 'scripts/install.md'), '# Internal implementation note\n');
  update(skill, (source) => source.replace('\nmetadata:', '\ncompatibility: Requires example-cli 2.3.4\nmetadata:'));
  const plain = parseSkill(skill);
  chmodSync(tool, 0o755);
  const executable = parseSkill(skill);
  assert.notEqual(plain.contentDigest, executable.contentDigest);
  assert.equal(executable.compatibility, 'Requires example-cli 2.3.4');
  const build = buildRegistry({ input, mode: 'preview' });
  assert.deepEqual(build, buildRegistry({ input, mode: 'preview' }));
  const [entry] = build.manifest.skills;
  assert.equal(entry.discovery.type, 'archive');
  assert.equal(entry.compatibility, executable.compatibility);
  assert.deepEqual(entry.scripts, ['scripts/helpers/check-cli', 'scripts/install.md']);
  assert.deepEqual(entry.references, []);
  const bytes = build.publicFiles.get(entry.downloadZip.url)!;
  const end = bytes.length - 22;
  const modes = new Map<string, number>();
  for (let cursor = bytes.readUInt32LE(end + 16); cursor < end;) {
    assert.equal(bytes.readUInt32LE(cursor), 0x02014b50);
    const length = bytes.readUInt16LE(cursor + 28);
    modes.set(bytes.toString('utf8', cursor + 46, cursor + 46 + length), bytes.readUInt32LE(cursor + 38) >>> 16);
    cursor += 46 + length;
  }
  assert.deepEqual([...modes], [['SKILL.md', 0o100644], ['scripts/helpers/check-cli', 0o100755], ['scripts/install.md', 0o100644]]);
});

test('README is searchable but never part of the install package', () => {
  const first = buildRegistry({ input: source, mode: 'preview' });
  const skill = first.manifest.skills.find(({ name: skillName }) => skillName === name)!;
  assert.match(skill.readme?.source ?? '', /第一次接触/u);
  const search = JSON.parse(first.publicFiles.get('/.well-known/agent-skills/search-index.json')!.toString('utf8'));
  assert.equal(search.version, 1);
  assert.deepEqual(search.skills.map(({ name }: { name: string }) => name), first.manifest.skills.map(({ name }) => name));
  assert.match(search.skills.find(({ name: skillName }) => skillName === name)!.readme, /第一次接触/u);
  assert.match(search.skills.find(({ name: skillName }) => skillName === 'buct-skill-pr')!.readme, /投稿并分享/u);
  assert.equal(skill.discovery.type, 'skill-md');
  assert.deepEqual(skill.references, []);
  assert.deepEqual(first.publicFiles.get(skill.downloadZip.url), zip([{ path: 'SKILL.md', bytes: readFileSync(join(source, name, 'SKILL.md')) }]));
});

test('README.md must be a bounded Markdown introduction', (t) => {
  const skill = fixture(t);
  const file = join(skill, 'README.md');
  const original = readFileSync(file, 'utf8');
  assert.match(parseSkill(skill).readme?.source ?? '', /^# /u);
  for (const [text, message] of [
    ['Intro\n\n## 能做什么\n- x\n', /level-1 heading/u],
    ['# Title\n\nIntro\n', /level-2 section/u],
    ['# Title\n\n## 能做什么\n- x\n', /introduction paragraph/u],
    [`# Title\n\nIntro\n\n## 能做什么\n${'x'.repeat(17 * 1024)}`, /exceeds 16 KiB/u],
  ] as const) {
    writeFileSync(file, text);
    assert.throws(() => parseSkill(skill), message);
  }
  writeFileSync(file, original);
});

test('release filters unreviewed skills, checks version binding, and excludes revoked output', () => {
  assert.equal(buildRegistry({ input: source, mode: 'release' }).index.skills.length, 0);
  const skill = parseSkill(join(source, name));
  const review = { name: skill.name, version: skill.version, contentDigest: skill.contentDigest, pullRequest: 'https://github.com/example/testing/pull/1', reviewedAt: '2026-12-19' };
  const release = buildRegistry({ input: source, mode: 'release', reviews: [review] });
  assert.equal(release.manifest.skills[0].review, review);
  assert.equal(release.publicFiles.size, 3);
  assert.throws(() => buildRegistry({ input: source, mode: 'release', reviews: [{ ...review, contentDigest: digest('different') }] }), /bump the version/u);
  const revoked = buildRegistry({ input: source, mode: 'release', reviews: [review], revocations: [{ ...review, reason: 'test withdrawal' }] });
  assert.deepEqual([...revoked.publicFiles.keys()], ['/.well-known/agent-skills/search-index.json']);
  assert.deepEqual(JSON.parse(revoked.publicFiles.get('/.well-known/agent-skills/search-index.json')!.toString('utf8')).skills, []);
  assert.deepEqual(revoked.index.skills, []);
});

test('GPL Skill keeps its license in the package and discloses campus and session permissions', (t) => {
  const skill = fixture(t);
  update(skill, (source) => source.replace('license: CC-BY-4.0', 'license: GPL-3.0-only').replace('permissions: read-only', 'permissions: campus-write'));
  assert.throws(() => parseSkill(skill), /references\/license\.txt/u);
  const license = Buffer.from('GNU GENERAL PUBLIC LICENSE\nVersion 3\nSynthetic fixture\n');
  mkdirSync(join(skill, 'references'));
  writeFileSync(join(skill, 'references/license.txt'), license);
  const build = buildRegistry({ input: join(skill, '..'), mode: 'preview' });
  const [row] = build.manifest.skills;
  assert.equal(row.permissions, 'campus-write');
  assert.equal(row.license, 'GPL-3.0-only');
  assert.deepEqual(build.publicFiles.get(row.downloadZip.url), zip([
    { path: 'SKILL.md', bytes: readFileSync(join(skill, 'SKILL.md')) },
    { path: 'references/license.txt', bytes: license },
  ]));
  update(skill, (source) => source.replace('permissions: campus-write', 'permissions: account-session'));
  assert.equal(parseSkill(skill).permissions, 'account-session');
});

test('metadata as a sequence, duplicate keys, and name mismatch are rejected', (t) => {
  const skill = fixture(t), original = readFileSync(join(skill, 'SKILL.md'), 'utf8');
  for (const [transform, message] of [[(s) => s.replace('permissions: read-only', 'permissions: [read-only]'), /string fields/u], [(s) => s.replace('version: ', 'category: intro\n  version: '), /invalid YAML/u], [(s) => s.replace('name: find-buct-skill', 'name: other'), /does not match/u]] as const satisfies readonly [(s: string) => string, RegExp][]) {
    update(skill, () => transform(original));
    assert.throws(() => parseSkill(skill), message);
  }
});

test('hidden files, symlinks, excessive size, and non-text inputs are rejected', (t) => {
  const skill = fixture(t);
  const hidden = join(skill, '.keep');
  writeFileSync(hidden, 'test');
  assert.throws(() => parseSkill(skill), /unsupported path/u);
  rmSync(hidden);
  const references = join(skill, 'references');
  symlinkSync('SKILL.md', references);
  assert.throws(() => parseSkill(skill), /unsupported file/u);
  rmSync(references);
  update(skill, (s) => `${s}\0`);
  assert.throws(() => parseSkill(skill), /non-text/u);
  update(skill, () => 'x'.repeat(2 * 1024 * 1024 + 1));
  assert.throws(() => parseSkill(skill), /exceeds limit/u);
});

test('only regular text files in scripts can be executable', (t) => {
  const skill = fixture(t), scripts = join(skill, 'scripts');
  mkdirSync(scripts);
  const script = join(scripts, 'check');
  symlinkSync('../SKILL.md', script);
  assert.throws(() => parseSkill(skill), /unsupported file scripts\/check/u);
  rmSync(script);
  writeFileSync(script, Buffer.from([0, 1, 2]));
  assert.throws(() => parseSkill(skill), /non-text/u);
  rmSync(script);
  chmodSync(join(skill, 'SKILL.md'), 0o755);
  assert.throws(() => parseSkill(skill), /executable file SKILL.md/u);
});

test('Markdown produces readable markup without raw HTML, remote media, or disguised relative navigation', () => {
  const html = renderMarkdown('# Heading\n\n**Bold** [Source](https://example.com/) [Local](references/checklist.md) ![remote](https://example.com/image.png)\n\n<span>raw</span>\n\n[Other](/arbitrary)');
  assert.match(html, /<h1>Heading<\/h1>/u);
  assert.match(html, /<strong>Bold<\/strong>/u);
  assert.match(html, /href="https:\/\/example\.com\//u);
  assert.match(html, /href="#reference-checklist.md"/u);
  assert.doesNotMatch(html, /<img|<span|href="\/arbitrary/u);
});

test('review records accept a GitHub PR or only recorded launch self-reviews', (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'buct-review-test-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const file = join(directory, 'reviews.json');
  const base = { name, version: '1.0.0', contentDigest: `sha256:${'a'.repeat(64)}`, reviewedAt: '2026-12-20' };
  writeFileSync(file, JSON.stringify([{ ...base, pullRequest: 'https://github.com/example/testing/pull/1' }]));
  assert.equal(readReviews(file).length, 1);
  const launch = readReviews('release/reviews.json').find((row) => row.name === name && row.version === '1.2.0')!;
  assert.equal(launch.approval?.kind, 'maintainer-self-review');
  for (const changed of [
    { ...launch, name: 'new-skill' }, { ...launch, version: '1.2.1' },
    { ...launch, contentDigest: base.contentDigest },
    { ...launch, approval: { ...launch.approval!, by: 'other-maintainer' } },
  ]) {
    writeFileSync(file, JSON.stringify([changed]));
    assert.throws(() => readReviews(file), /independent PR review is required/u);
    assert.throws(() => buildRegistry({ input: source, mode: 'release', reviews: [changed] }), /independent PR review is required/u);
  }
  for (const invalid of [
    base,
    { ...base, approval: { kind: 'maintainer-self-review', by: 'maintainer' } },
    { ...base, pullRequest: 'https://github.com/example/testing/pull/1', approval: { kind: 'maintainer-self-review', by: 'maintainer', note: 'both' } },
    { ...base, pullRequest: 'https://example.com/pull/1' },
  ]) {
    writeFileSync(file, JSON.stringify([invalid]));
    assert.throws(() => readReviews(file), /Invalid/u);
  }
});
