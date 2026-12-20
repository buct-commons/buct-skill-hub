import { lstatSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkReviewPolicy, readRevocations, schema, validReview, type Review, type Revocation } from './build-registry.ts';
import { check, digest } from './validate.ts';

const namePattern = /^(?=.{1,64}$)[a-z0-9]+(?:-[a-z0-9]+)*$/u;
const versionPattern = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/u;
const hashPattern = /^sha256:[0-9a-f]{64}$/u;
const indexFile = '/.well-known/agent-skills/index.json';
const manifestFile = '/release-manifest.json';
type Version = { name: string; version: string };
type Asset = { url: string; digest: string };
type Skill = Version & { review: Review; contentDigest: string; discovery: Asset & { type: 'skill-md' | 'archive' }; downloadZip: Asset };
type Manifest = { version: 1; mode: 'release'; commit: string; withdrawnReviewed: number; skills: Skill[]; retained: (Version & Asset)[] };
const versionKey = ({ name, version }: Version) => `${name}@${version}`;
const isRecord = (data: unknown): data is Record<string, unknown> => Boolean(data) && typeof data === 'object' && !Array.isArray(data);

function version(data: unknown): asserts data is Record<string, unknown> & Version {
  check(isRecord(data) && typeof data.name === 'string' && namePattern.test(data.name) && typeof data.version === 'string' && versionPattern.test(data.version), 'Manifest has an invalid skill name or version');
}
function artifact(name: string, data: unknown, kind?: 'skill-md' | 'archive'): asserts data is Asset {
  check(isRecord(data) && typeof data.digest === 'string' && hashPattern.test(data.digest), `${name}: invalid manifest artifact digest`);
  const prefix = `/artifacts/${name}/${data.digest.replace(':', '-')}/`;
  const allowed = kind === 'skill-md' ? ['SKILL.md'] : kind === 'archive' ? [`${name}.zip`] : ['SKILL.md', `${name}.zip`];
  check(allowed.some((suffix) => data.url === prefix + suffix), `${name}: invalid manifest artifact location`);
}

export function parseReleaseManifest(bytes: Buffer): Manifest {
  const data: unknown = JSON.parse(bytes.toString('utf8'));
  check(isRecord(data) && data.version === 1 && data.mode === 'release' && typeof data.commit === 'string' && /^[0-9a-f]{40}$/u.test(data.commit) && Array.isArray(data.skills) && Array.isArray(data.retained), 'Expected a production release manifest');
  check(typeof data.withdrawnReviewed === 'number' && Number.isSafeInteger(data.withdrawnReviewed) && data.withdrawnReviewed >= 0 && (data.skills.length > 0 || data.withdrawnReviewed > 0), 'Release requires reviewed content or a withdrawal');
  const names = new Set<string>();
  for (const row of data.skills as unknown[]) {
    version(row);
    check(!names.has(row.name), `${row.name}: duplicate active skill`);
    names.add(row.name);
    check(typeof row.contentDigest === 'string' && hashPattern.test(row.contentDigest), `${row.name}: invalid reviewed digest`);
    const review = row.review;
    check(isRecord(review) && review.name === row.name && review.version === row.version && review.contentDigest === row.contentDigest && validReview(review as Review), `${row.name}: missing review bound to active version`);
    checkReviewPolicy(review as Review);
    const discovery = row.discovery;
    check(isRecord(discovery) && (discovery.type === 'skill-md' || discovery.type === 'archive'), `${row.name}: invalid discovery type`);
    artifact(row.name, discovery, discovery.type);
    artifact(row.name, row.downloadZip, 'archive');
  }
  for (const row of data.retained as unknown[]) { version(row); artifact(row.name, row); }
  return data as Manifest;
}

const allArtifacts = ({ skills, retained }: Manifest) => [
  ...skills.flatMap(({ name, version, discovery, downloadZip }) => [discovery, downloadZip].map(({ url, digest }) => ({ name, version, url, digest }))),
  ...retained,
];
const pagePath = (name: string) => `/skills/${name}/index.html`;
const publicPage = (name: string) => `/skills/${name}/`;

function directoryFiles(root: string, path: string): string[] {
  const directory = join(root, path);
  let info: ReturnType<typeof lstatSync>;
  try { info = lstatSync(directory); } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
  check(info.isDirectory(), `Expected a real directory at ${path}`);
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const child = `${path}/${entry.name}`;
    check(entry.isFile() || entry.isDirectory(), `Unexpected file type at ${child}`);
    return entry.isDirectory() ? directoryFiles(root, child) : [child];
  });
}

export function auditBundle(directory: string, revocations: Revocation[], previous: Manifest[] = []) {
  check(lstatSync(directory).isDirectory(), 'Bundle path must be a directory');
  const file = (path: string) => {
    const local = join(directory, path);
    check(lstatSync(local).isFile(), `Bundle member is not a regular file: ${path}`);
    return readFileSync(local);
  };
  const revoked = new Set(revocations.map(versionKey));
  const manifestBytes = file(manifestFile);
  const manifest = parseReleaseManifest(manifestBytes);
  const indexBytes = file(indexFile);
  const index: unknown = JSON.parse(indexBytes.toString('utf8'));
  check(isRecord(index) && index.$schema === schema && Array.isArray(index.skills) && index.skills.length === manifest.skills.length, 'Discovery index does not match the candidate');
  const activeNames = new Set(manifest.skills.map(({ name }) => name));
  const expectedFiles = new Map<string, string>([[manifestFile, digest(manifestBytes)], [indexFile, digest(indexBytes)], ['/', digest(file('/index.html'))]]);
  const expectedPackages = new Set<string>();
  const expectedPages = new Set<string>();
  for (const [i, skill] of manifest.skills.entries()) {
    const row = index.skills[i] as unknown;
    check(isRecord(row) && row.name === skill.name && row.type === skill.discovery.type && row.url === skill.discovery.url && row.digest === skill.discovery.digest && typeof row.description === 'string' && row.description.length > 0, `${skill.name}: published discovery disagrees with manifest`);
    const path = pagePath(skill.name);
    expectedPages.add(path);
    expectedFiles.set(publicPage(skill.name), digest(file(path)));
  }
  for (const asset of allArtifacts(manifest)) {
    check(!revoked.has(versionKey(asset)), `Revoked version in candidate: ${versionKey(asset)}`);
    if (expectedPackages.has(asset.url)) continue;
    expectedPackages.add(asset.url);
    check(digest(file(asset.url)) === asset.digest, `Artifact bytes disagree with candidate: ${asset.url}`);
    expectedFiles.set(asset.url, asset.digest);
  }
  for (const path of directoryFiles(directory, '/artifacts')) check(expectedPackages.has(path), `Unlisted artifact in candidate: ${path}`);
  for (const path of directoryFiles(directory, '/skills')) check(expectedPages.has(path), `Unlisted detail file in candidate: ${path}`);

  const withdrawn = new Set<string>();
  for (const past of previous) {
    for (const asset of allArtifacts(past)) if (revoked.has(versionKey(asset))) {
      check(!expectedPackages.has(asset.url), `Retained URL from a revoked version: ${asset.url}`);
      withdrawn.add(asset.url);
    }
    for (const skill of past.skills) if (revoked.has(versionKey(skill)) && !activeNames.has(skill.name)) withdrawn.add(publicPage(skill.name));
  }
  return { commit: manifest.commit, expectedFiles, withdrawn, packages: expectedPackages.size, pages: expectedPages.size };
}

export async function auditOrigin(address: string, bundle: ReturnType<typeof auditBundle>, local: boolean) {
  const origin = new URL(address);
  check(origin.origin === address && (local ? origin.protocol === 'http:' && origin.hostname === '127.0.0.1' : origin.protocol === 'https:'), 'Expected the exact HTTPS origin; --local only permits http://127.0.0.1');
  const request = (path: string) => fetch(new URL(path, origin), { redirect: 'manual', signal: AbortSignal.timeout(12_000) });
  for (const [path, expected] of bundle.expectedFiles) {
    const response = await request(path);
    check(response.ok, `${path}: expected candidate response, got ${response.status}`);
    check(digest(Buffer.from(await response.arrayBuffer())) === expected, `${path}: hosted bytes differ from candidate`);
  }
  for (const path of bundle.withdrawn) {
    const response = await request(path);
    await response.body?.cancel();
    check(response.status === 404 || response.status === 410, `${path}: revoked address still served (${response.status})`);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2);
    let directory = 'dist', revocationFile: string | undefined, address: string | undefined, local = false;
    const previous: Manifest[] = [];
    for (let i = 0; i < args.length; i++) {
      const flag = args[i];
      if (flag === '--local') { local = true; continue; }
      check(['--dist', '--revocations', '--previous-manifest', '--origin'].includes(flag) && args[i + 1] && !args[i + 1].startsWith('--'), `Unknown or incomplete argument: ${flag}`);
      const value = args[++i];
      if (flag === '--dist') directory = value;
      else if (flag === '--revocations') revocationFile = value;
      else if (flag === '--origin') address = value;
      else previous.push(parseReleaseManifest(readFileSync(value)));
    }
    check(revocationFile && (!local || address), 'Usage: node scripts/check-promotion.ts --revocations <latest.json> [--dist dir] [--previous-manifest path]... [--origin URL [--local]]');
    const bundle = auditBundle(directory, readRevocations(revocationFile), previous);
    if (address) await auditOrigin(address, bundle, local);
    console.log(`${bundle.commit}: verified ${bundle.pages} skill pages, ${bundle.packages} artifacts and ${bundle.withdrawn.size} known revoked URLs${address ? ' on the supplied origin' : ' in the bundle'}`);
  } catch (error) { console.error((error as Error).message); process.exitCode = 1; }
}
