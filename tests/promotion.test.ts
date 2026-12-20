import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { test, type TestContext } from 'node:test';
import { buildRegistry, readReviews } from '../scripts/build-registry.ts';
import { auditBundle, auditOrigin, parseReleaseManifest } from '../scripts/check-promotion.ts';
import { parseSkill } from '../scripts/validate.ts';

const source = resolve('skills');
const skill = parseSkill(join(source, 'find-buct-skill'));
const review = { name: skill.name, version: skill.version, contentDigest: skill.contentDigest, pullRequest: 'https://github.com/example/fixture/pull/1', reviewedAt: '2026-12-19T01:00:00Z' };
const revoked = [{ name: skill.name, version: skill.version, reason: 'test withdrawal' }];
const current = 'a'.repeat(40);

function fixture(t: TestContext, directory: string, withdrawals = [] as typeof revoked) {
  const root = join(directory, withdrawals.length ? 'withdrawn' : 'active');
  const { manifest, index, publicFiles } = buildRegistry({ input: source, mode: 'release', commit: current, reviews: [review], revocations: withdrawals });
  const write = (path: string, bytes: string | Buffer) => {
    const output = join(root, path);
    mkdirSync(dirname(output), { recursive: true });
    writeFileSync(output, bytes);
  };
  write('/release-manifest.json', JSON.stringify(manifest));
  write('/.well-known/agent-skills/index.json', JSON.stringify(index));
  write('/index.html', '<h1>BUCT catalog</h1>');
  for (const row of manifest.skills) write(`/skills/${row.name}/index.html`, `<h1>${row.title}</h1>`);
  for (const [path, bytes] of publicFiles) write(path, bytes);
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return { root, write, manifest: parseReleaseManifest(Buffer.from(JSON.stringify(manifest))) };
}

function scratch(t: TestContext) {
  const path = mkdtempSync(join(tmpdir(), 'buct-promotion-test-'));
  t.after(() => rmSync(path, { recursive: true, force: true }));
  return path;
}

test('promotion refuses revoked versions and files missing from the release inventory', (t) => {
  const active = fixture(t, scratch(t));
  assert.equal(auditBundle(active.root, []).pages, 1);
  assert.throws(() => auditBundle(active.root, revoked), /Revoked version/u);
  const extra = '/artifacts/stray/old.zip';
  active.write(extra, 'unlisted archive');
  assert.throws(() => auditBundle(active.root, []), /Unlisted artifact/u);
  rmSync(join(active.root, extra));
  active.write('/skills/stray/index.html', 'unlisted page');
  assert.throws(() => auditBundle(active.root, []), /Unlisted detail file/u);
});

test('promotion accepts recorded launch self-review and rejects an unapproved binding', () => {
  const launch = readReviews('release/reviews.json').find((entry) => entry.name === skill.name && entry.version === '1.2.0');
  assert.ok(launch?.approval);
  const { manifest } = buildRegistry({ input: source, mode: 'release', commit: current, reviews: [review] });
  const [row] = manifest.skills;
  // Exercise the historical review binding on a fixture manifest, not today's Skill checkout.
  Object.assign(row, { version: launch.version, contentDigest: launch.contentDigest, review: launch });
  assert.equal(parseReleaseManifest(Buffer.from(JSON.stringify(manifest))).skills[0].review.approval?.kind, 'maintainer-self-review');
  row.version = '99.0.0';
  row.review = { ...row.review!, version: row.version };
  assert.throws(() => parseReleaseManifest(Buffer.from(JSON.stringify(manifest))), /independent PR review is required/u);
});

test('promotion detects stale hosted bytes and revoked URLs returning successful content', async (t) => {
  const root = scratch(t);
  const active = fixture(t, root);
  const withdrawn = fixture(t, root, revoked);
  const bundle = auditBundle(withdrawn.root, revoked, [active.manifest]);
  const oldPackage = active.manifest.skills[0].downloadZip.url;
  assert.deepEqual(bundle.withdrawn, new Set([active.manifest.skills[0].discovery.url, oldPackage, `/skills/${skill.name}/`]));
  let stale: string | undefined;
  let failureStatus = 404;
  const server = createServer((req, res) => {
    const path = req.url ?? '/';
    if (stale === path) return res.writeHead(200).end('stale body');
    if (!bundle.expectedFiles.has(path)) return res.writeHead(failureStatus).end();
    res.end(readFileSync(join(withdrawn.root, path === '/' ? 'index.html' : path)));
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  t.after(() => { server.close(); server.closeAllConnections(); });
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const origin = `http://127.0.0.1:${address.port}`;
  await auditOrigin(origin, bundle, true);
  failureStatus = 410;
  await auditOrigin(origin, bundle, true);
  stale = oldPackage;
  await assert.rejects(auditOrigin(origin, bundle, true), /revoked address still served \(200\)/u);
  stale = '/';
  await assert.rejects(auditOrigin(origin, bundle, true), /hosted bytes differ/u);
});
