import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { check, digest, isScriptPath, readSkills } from './validate.ts';
import { renderMarkdown } from './markdown.ts';
import { zip } from './zip.ts';
import { readPrevious, type RetainedAsset } from './retained.ts';

export const schema = 'https://schemas.agentskills.io/discovery/0.2.0/schema.json';
export type ReviewApproval = { kind: 'maintainer-self-review'; by: string; note: string };
export type Review = { name: string; version: string; contentDigest: string; reviewedAt: string; pullRequest?: string; approval?: ReviewApproval };
export type Revocation = { name: string; version: string; reason: string };
type Mode = 'preview' | 'release';
const hashPattern = /^sha256:[0-9a-f]{64}$/u;
const pullRequestPattern = /^https:\/\/github\.com\/[a-z0-9_.-]+\/[a-z0-9_.-]+\/pull\/[1-9]\d*$/iu;
const textValue = (value: unknown, max: number) => typeof value === 'string' && value === value.trim() && value.length > 0 && value.length <= max;
const key = ({ name, version }: { name: string; version: string }) => `${name}@${version}`;
const artifactUrl = (name: string, hash: string, file: string) => `/artifacts/${name}/${hash.replace(':', '-')}/${file}`;

export function validReviewApproval(value: unknown): value is ReviewApproval {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  return row.kind === 'maintainer-self-review' && textValue(row.by, 100) && textValue(row.note, 500) && Object.keys(row).every((field) => ['kind', 'by', 'note'].includes(field));
}
// Closed carry-forward list for the launch. New or changed content requires a PR review.
const launchSelfReviews = new Map([
  ['find-buct-skill@1.0.0', 'sha256:f14d0b7f0cf3e8d8d81ca2e66ce7c09f38e7c4c7a239fdd43405ec9139ceadbf'],
  ['find-buct-skill@1.1.0', 'sha256:6939fbc2747fcc5603ac91712eb01dde03217e2d7d1265f6b5fac85dc3cfa34f'],
  ['find-buct-skill@1.2.0', 'sha256:63422b66c76adcbf7a397c918b6f2dcfef496cea2b41c92dc1e8468e3d8f541d'],
  ['buct-skill-pr@1.0.0', 'sha256:d7578e02f4c4c9de32edcac25acbc062da754ec0161b95b05e57fdcf8563919d'],
]);

export function checkReviewPolicy(review: Review) {
  if (!review.approval) return;
  check(review.approval.by === 'markyangkp' && launchSelfReviews.get(key(review)) === review.contentDigest,
    `${key(review)}: self-review is only allowed for recorded launch content; an independent PR review is required`);
}

export const validReview = (row: Review) => {
  const value = row as unknown as Record<string, unknown>;
  const pull = value.pullRequest, approval = value.approval;
  return hashPattern.test(value.contentDigest as string) && typeof value.reviewedAt === 'string' && /^\d{4}-\d\d-\d\d(?:T\d\d:\d\d:\d\dZ)?$/u.test(value.reviewedAt) && Number.isFinite(Date.parse(value.reviewedAt))
    && ((pull === undefined && validReviewApproval(approval)) || (approval === undefined && typeof pull === 'string' && pullRequestPattern.test(pull)));
};

function parseRecords<T extends {name: string; version: string}>(file: string, isRecord: (data: T) => boolean): T[] {
  const rows: unknown = JSON.parse(readFileSync(file, 'utf8'));
  check(Array.isArray(rows) && rows.every((row) => row && typeof row.name === 'string' && typeof row.version === 'string' && isRecord(row)), `Invalid ${file}`);
  check(new Set(rows.map(key)).size === rows.length, `Duplicate skill version in ${file}`);
  return rows;
}
export function readReviews(path: string) {
  const reviews = parseRecords<Review>(path, validReview);
  reviews.forEach(checkReviewPolicy);
  return reviews;
}
export const readRevocations = (path: string) => parseRecords<Revocation>(path, (row) => typeof row.reason === 'string' && row.reason.trim().length > 0);

export function buildRegistry({ input, mode, reviews = [], revocations = [], commit = null, previous = [] }: { input: string; mode: Mode; reviews?: Review[]; revocations?: Revocation[]; commit?: string | null; previous?: RetainedAsset[] }) {
  if (mode === 'release') reviews.forEach(checkReviewPolicy);
  const rows = readSkills(input);
  const approved = new Map(reviews.map((entry) => [key(entry), entry]));
  const withdrawn = new Set(revocations.map(key));
  const withdrawnReviewed = reviews.filter((entry) => withdrawn.has(key(entry))).length;
  const publicFiles = new Map<string, Buffer>();
  const items = rows.filter((row) => !withdrawn.has(key(row))).flatMap((row) => {
    const review = approved.get(key(row));
    check(!review || review.contentDigest === row.contentDigest, `${key(row)}: bytes no longer match reviewed version; bump the version`);
    if (mode === 'release' && !review) return [];
    const packageFiles = row.files.filter((file) => file.path !== 'README.md');
    const zipped = zip(packageFiles);
    const zipDigest = digest(zipped);
    const zipUrl = artifactUrl(row.name, zipDigest, `${row.name}.zip`);
    publicFiles.set(zipUrl, zipped);
    let pkg = { type: 'archive', url: zipUrl, digest: zipDigest } as { type: 'skill-md' | 'archive'; url: string; digest: string };
    if (packageFiles.length === 1) {
      const sha = digest(row.primary.bytes);
      pkg = { type: 'skill-md', url: artifactUrl(row.name, sha, 'SKILL.md'), digest: sha };
      publicFiles.set(pkg.url, row.primary.bytes);
    }
    return [{
      name: row.name, title: row.title, description: row.description, category: row.category,
      permissions: row.permissions, aliases: row.aliases, version: row.version, license: row.license,
      maintainer: row.maintainer, provenance: row.provenance, example: row.example, review: review ?? null,
      contentDigest: row.contentDigest, markdown: row.primary.source, bodyHtml: renderMarkdown(row.body),
      readme: row.readme ? { source: row.readme.source, html: renderMarkdown(row.readme.source) } : null,
      compatibility: row.compatibility, scripts: packageFiles.filter((file) => isScriptPath(file.path)).map((file) => file.path),
      references: row.files.filter((file) => file.path.startsWith('references/')).map((file) => ({ path: file.path, html: file.path.endsWith('.md') ? renderMarkdown(file.source) : null, text: file.path.endsWith('.txt') ? file.source : null })),
      downloadZip: { url: zipUrl, digest: zipDigest }, discovery: pkg,
    }];
  });
  const retained: Omit<RetainedAsset, 'bytes'>[] = [];
  for (const { bytes, ...asset } of previous) {
    if (mode !== 'release' || withdrawn.has(key(asset)) || publicFiles.has(asset.url)) continue;
    publicFiles.set(asset.url, bytes);
    retained.push(asset);
  }
  const searchIndex = { version: 1, skills: items.map(({ name, title, description, aliases, category, version, readme }) => ({ name, title, description, aliases, category, version, url: `/skills/${name}/`, readme: readme?.source ?? null })) };
  publicFiles.set('/.well-known/agent-skills/search-index.json', Buffer.from(`${JSON.stringify(searchIndex, null, 2)}\n`));
  const manifest = { version: 1, mode, commit, withdrawnReviewed, retained, skills: items };
  const index = { $schema: schema, skills: manifest.skills.map(({ name, description, discovery }) => ({ name, description, ...discovery })) };
  return { manifest, index, publicFiles };
}

export type Catalog = ReturnType<typeof buildRegistry>['manifest'];
export type CatalogItem = Catalog['skills'][number];

const sourceCommit = (root: string) => {
  const result = spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8', cwd: root });
  return result.status === 0 ? result.stdout.trim() : null;
};
const save = (path: string, content: Buffer | string) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
};
const json = (entry: unknown) => `${JSON.stringify(entry, null, 2)}\n`;

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const root = fileURLToPath(new URL('..', import.meta.url));
    const args = process.argv.slice(2);
    check(args.length === 0 || args.join(' ') === '--release', 'Usage: npm run registry -- [--release]');
    const mode = args.length ? 'release' : 'preview';
    const commit = sourceCommit(root);
    if (mode === 'release') {
      check(commit, 'Release requires a committed source');
      check(execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8', cwd: root }).trim() === '', 'Release requires a clean worktree');
    }
    const revocations = readRevocations(join(root, 'release/revocations.json'));
    const previous = mode === 'release' && process.env.BUCT_PREVIOUS_DIST ? readPrevious(process.env.BUCT_PREVIOUS_DIST, revocations) : [];
    const { manifest, index, publicFiles } = buildRegistry({ input: join(root, 'skills'), mode, commit,
      reviews: readReviews(join(root, 'release/reviews.json')), revocations, previous });
    check(index.skills.length > 0 || mode === 'release' && manifest.withdrawnReviewed > 0, 'No reviewed skills are eligible for release');
    const web = join(root, 'web');
    const output = join(web, '.generated');
    if (existsSync(output)) check(lstatSync(output).isDirectory(), 'Generated output is not a real directory');
    const staging = mkdtempSync(join(web, '.generated-stage-'));
    try {
      save(join(staging, 'catalog.json'), json(manifest));
      save(join(staging, 'public/.well-known/agent-skills/index.json'), json(index));
      save(join(staging, 'public/release-manifest.json'), json({ ...manifest, skills: manifest.skills.map(({ name, version, review, contentDigest, discovery, downloadZip, license, provenance }) => ({ name, version, review, contentDigest, discovery, downloadZip, license, provenance })) }));
      for (const [url, bytes] of publicFiles) save(join(staging, 'public', url), bytes);
      // Both paths are generator-owned beneath the verified web directory.
      const previous = join(staging, 'previous');
      if (existsSync(output)) renameSync(output, previous);
      const ready = join(staging, 'ready');
      mkdirSync(ready);
      try {
        renameSync(join(staging, 'catalog.json'), join(ready, 'catalog.json'));
        renameSync(join(staging, 'public'), join(ready, 'public'));
        renameSync(ready, output);
      } catch (error) {
        if (existsSync(previous) && !existsSync(output)) renameSync(previous, output);
        throw error;
      }
    } finally { rmSync(staging, { recursive: true, force: true }); }
    console.log(`${mode}: ${index.skills.length} Skills, ${publicFiles.size} public files`);
  } catch (error) { console.error((error as Error).message); process.exitCode = 1; }
}
